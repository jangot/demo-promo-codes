import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { CustomValidationPipe } from '../src/common/pipes/custom-validation.pipe';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Concurrent activation (e2e)', () => {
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
        findUnique: jest.fn(({ where }: { where: { id: number } }) =>
          Promise.resolve(
            promoCodes.find((item) => item.id === where.id) ?? null,
          ),
        ),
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
    await app.listen(0);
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

  it('allows only one success for activationLimit=1 with different emails', async () => {
    const createPromoResponse = await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'CONCURRENT_LIMIT_1',
        discountPercent: 10,
        activationLimit: 1,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .expect(201);

    const promoCode = createPromoResponse.body as {
      data: { id: number; code: string };
    };
    const requests = Array.from({ length: 10 }, (_, i) =>
      request(app.getHttpServer())
        .post('/activations')
        .send({ code: promoCode.data.code, email: `u${i}@mail.test` }),
    );

    const results = await Promise.all(requests);
    const success = results.filter((res) => res.status === 201).length;
    const conflicts = results.filter((res) => res.status === 409).length;
    const successBodies = results
      .filter((res) => res.status === 201)
      .map(
        (res) =>
          res.body as {
            data?: { email?: string; createdAt?: string; promoCodeId?: number };
          },
      );

    expect(success).toBe(1);
    expect(conflicts).toBe(9);
    expect(
      successBodies.every(
        (body) =>
          /^u\d+@mail\.test$/.test(body.data?.email ?? '') &&
          typeof body.data?.createdAt === 'string' &&
          typeof body.data?.promoCodeId === 'number',
      ),
    ).toBe(true);
    expect(
      results
        .filter((res) => res.status === 409)
        .every(
          (res) =>
            (res.body as { error?: { code?: string } }).error?.code ===
            'PROMO_LIMIT_EXCEEDED',
        ),
    ).toBe(true);

    const promoInDb = promoCodes.find((item) => item.id === promoCode.data.id);
    expect(promoInDb?.activatedCount).toBe(1);
  });

  it('returns PROMO_ALREADY_ACTIVATED for concurrent requests with the same email', async () => {
    const createPromoResponse = await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'CONCURRENT_SAME_EMAIL',
        discountPercent: 15,
        activationLimit: 10,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .expect(201);

    const promoCode = createPromoResponse.body as {
      data: { id: number; code: string };
    };
    const requests = Array.from({ length: 10 }, () =>
      request(app.getHttpServer())
        .post('/activations')
        .send({ code: promoCode.data.code, email: 'one-user@mail.test' }),
    );

    const results = await Promise.all(requests);
    const success = results.filter((res) => res.status === 201).length;
    const conflicts = results.filter((res) => res.status === 409).length;
    const conflictBodies = results
      .filter((res) => res.status === 409)
      .map((res) => res.body as { error?: { code?: string } });

    expect(success).toBe(1);
    expect(conflicts).toBe(9);
    expect(
      conflictBodies.every(
        (body) => body.error?.code === 'PROMO_ALREADY_ACTIVATED',
      ),
    ).toBe(true);

    const promoInDb = promoCodes.find((item) => item.id === promoCode.data.id);
    expect(promoInDb?.activatedCount).toBe(1);
  });
});
