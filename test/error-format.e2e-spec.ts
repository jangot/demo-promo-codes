import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { CustomValidationPipe } from '../src/common/pipes/custom-validation.pipe';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Error format (e2e)', () => {
  let app: INestApplication<App>;
  let promoCodes: Array<{
    id: number;
    code: string;
    discountPercent: number;
    activationLimit: number;
    activatedCount: number;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
  }>;
  let activations: Array<{
    id: number;
    promoCodeId: number;
    email: string;
    createdAt: Date;
  }>;
  let promoCodeIdSeq = 0;
  let activationIdSeq = 0;

  beforeAll(async () => {
    promoCodes = [];
    activations = [];
    const updatePromoCodeActivatedCount = ({
      where,
      data,
    }: {
      where: { id: number };
      data: { activatedCount?: { increment: number } };
    }) => {
      const promo = promoCodes.find((item) => item.id === where.id);
      if (!promo) {
        return Promise.reject(new Error('Promo not found'));
      }

      if (data.activatedCount?.increment) {
        promo.activatedCount += data.activatedCount.increment;
      }

      promo.updatedAt = new Date();
      return Promise.resolve(promo);
    };

    const prismaMock = {
      promoCode: {
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          const now = new Date();
          const promo = {
            id: ++promoCodeIdSeq,
            code: String(data.code),
            discountPercent: Number(data.discountPercent),
            activationLimit: Number(data.activationLimit),
            activatedCount: 0,
            expiresAt: new Date(String(data.expiresAt)),
            createdAt: now,
            updatedAt: now,
          };
          promoCodes.push(promo);
          return Promise.resolve(promo);
        }),
        deleteMany: jest.fn(() => {
          promoCodes = [];
          return Promise.resolve({ count: 0 });
        }),
        update: jest.fn(updatePromoCodeActivatedCount),
      },
      activation: {
        deleteMany: jest.fn(() => {
          activations = [];
          return Promise.resolve({ count: 0 });
        }),
      },
      $transaction: jest.fn(
        async (
          callback: (tx: {
            $queryRaw: (
              strings: TemplateStringsArray,
              code: string,
            ) => Promise<typeof promoCodes>;
            activation: {
              create: (args: {
                data: { promoCodeId: number; email: string };
              }) => Promise<(typeof activations)[number]>;
            };
            promoCode: {
              update: (args: {
                where: { id: number };
                data: { activatedCount: { increment: number } };
              }) => Promise<(typeof promoCodes)[number]>;
            };
          }) => Promise<unknown>,
        ) => {
          const tx = {
            $queryRaw: jest.fn(
              (_strings: TemplateStringsArray, code: string) => {
                const promo = promoCodes.find((item) => item.code === code);
                return Promise.resolve(promo ? [promo] : []);
              },
            ),
            activation: {
              create: jest.fn(
                ({
                  data,
                }: {
                  data: { promoCodeId: number; email: string };
                }) => {
                  const exists = activations.some(
                    (item) =>
                      item.promoCodeId === data.promoCodeId &&
                      item.email === data.email,
                  );

                  if (exists) {
                    throw new Prisma.PrismaClientKnownRequestError(
                      'Unique constraint failed',
                      {
                        code: 'P2002',
                        clientVersion: 'test',
                      },
                    );
                  }

                  const activation = {
                    id: ++activationIdSeq,
                    promoCodeId: data.promoCodeId,
                    email: data.email,
                    createdAt: new Date(),
                  };
                  activations.push(activation);
                  return Promise.resolve(activation);
                },
              ),
            },
            promoCode: {
              update: jest.fn(updatePromoCodeActivatedCount),
            },
          };

          return callback(tx);
        },
      ),
    } as unknown as PrismaService;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new CustomValidationPipe());
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();
  });

  beforeEach(() => {
    promoCodes = [];
    activations = [];
    promoCodeIdSeq = 0;
    activationIdSeq = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns PROMO_NOT_FOUND for missing promo on activation', async () => {
    const response = await request(app.getHttpServer())
      .post('/activations')
      .send({ code: 'UNKNOWN', email: 'user@example.com' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        message: 'Promo code not found',
        code: 'PROMO_NOT_FOUND',
      },
    });
  });

  it('returns unified validation payload for dto validation problems', async () => {
    const response = await request(app.getHttpServer())
      .post('/promo-codes')
      .send({});
    const body = response.body as {
      error?: unknown;
    };

    expect(response.status).toBe(400);
    expect(typeof body.error).toBe('object');
    if (
      typeof body.error !== 'object' ||
      body.error === null ||
      !('code' in body.error) ||
      !('message' in body.error) ||
      !('validationItems' in body.error)
    ) {
      throw new Error('Expected unified validation error payload');
    }
    const normalizedError = body.error as {
      code: string;
      message: string;
      validationItems: unknown[];
    };
    expect(normalizedError.code).toBe('VALIDATION_ERROR');
    expect(normalizedError.message).toBe('Validation failed');
    expect(Array.isArray(normalizedError.validationItems)).toBe(true);
  });

  it('returns PROMO_EXPIRED for expired promo activation', async () => {
    await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'EXPIRED10',
        discountPercent: 10,
        activationLimit: 2,
        expiresAt: new Date(Date.now() - 60_000).toISOString(),
      });

    const response = await request(app.getHttpServer())
      .post('/activations')
      .send({ code: 'EXPIRED10', email: 'expired@example.com' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        message: 'Promo code expired',
        code: 'PROMO_EXPIRED',
      },
    });
  });

  it('returns PROMO_LIMIT_EXCEEDED when activation limit is reached', async () => {
    await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'LIMITED10',
        discountPercent: 10,
        activationLimit: 1,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });

    const firstActivationResponse = await request(app.getHttpServer())
      .post('/activations')
      .send({ code: 'LIMITED10', email: 'first@example.com' })
      .expect(201);
    const firstActivationBody: unknown = firstActivationResponse.body;
    if (
      typeof firstActivationBody !== 'object' ||
      firstActivationBody === null ||
      !('data' in firstActivationBody)
    ) {
      throw new Error('Expected activation response envelope with data field');
    }
    const normalizedActivationBody = firstActivationBody as {
      data: {
        id: number;
        promoCodeId: number;
        email: string;
        createdAt: string;
      };
    };
    expect(normalizedActivationBody.data.email).toBe('first@example.com');
    expect(typeof normalizedActivationBody.data.id).toBe('number');
    expect(typeof normalizedActivationBody.data.promoCodeId).toBe('number');
    expect(typeof normalizedActivationBody.data.createdAt).toBe('string');

    const response = await request(app.getHttpServer())
      .post('/activations')
      .send({ code: 'LIMITED10', email: 'second@example.com' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        message: 'Activation limit exceeded',
        code: 'PROMO_LIMIT_EXCEEDED',
      },
    });
  });

  it('returns PROMO_ALREADY_ACTIVATED for Prisma P2002 duplicate', async () => {
    await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'UNIQUE10',
        discountPercent: 10,
        activationLimit: 2,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });

    await request(app.getHttpServer())
      .post('/activations')
      .send({ code: 'UNIQUE10', email: 'duplicate@example.com' })
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/activations')
      .send({ code: 'UNIQUE10', email: 'duplicate@example.com' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        message: 'Promo code already activated by this email',
        code: 'PROMO_ALREADY_ACTIVATED',
      },
    });
  });
});
