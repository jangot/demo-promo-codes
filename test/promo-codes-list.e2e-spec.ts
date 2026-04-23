import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { CustomValidationPipe } from '../src/common/pipes/custom-validation.pipe';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Promo codes list (e2e)', () => {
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
  let promoCodeIdSeq = 0;

  beforeAll(async () => {
    promoCodes = [];
    const prismaMock = {
      promoCode: {
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          const code = String(data.code);
          const exists = promoCodes.some((item) => item.code === code);
          if (exists) {
            throw new Prisma.PrismaClientKnownRequestError(
              'Unique constraint failed on the fields: (`code`)',
              { code: 'P2002', clientVersion: 'test' },
            );
          }
          const now = new Date();
          const promo = {
            id: ++promoCodeIdSeq,
            code,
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
        findMany: jest.fn(
          ({
            where,
            take,
            skip,
          }: {
            where?: { code?: { contains: string; mode: string } };
            take: number;
            skip: number;
          }) => {
            const filtered = where?.code?.contains
              ? promoCodes.filter((item) =>
                  item.code
                    .toLowerCase()
                    .includes(where.code?.contains.toLowerCase() ?? ''),
                )
              : promoCodes;
            const ordered = [...filtered].sort((a, b) => b.id - a.id);
            return Promise.resolve(ordered.slice(skip, skip + take));
          },
        ),
        count: jest.fn(
          ({
            where,
          }: {
            where?: { code?: { contains: string; mode: string } };
          }) => {
            const filtered = where?.code?.contains
              ? promoCodes.filter((item) =>
                  item.code
                    .toLowerCase()
                    .includes(where.code?.contains.toLowerCase() ?? ''),
                )
              : promoCodes;
            return Promise.resolve(filtered.length);
          },
        ),
      },
      activation: {
        deleteMany: jest.fn(),
      },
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
    promoCodeIdSeq = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /promo-codes returns paginated envelope', async () => {
    await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'SAVE10',
        discountPercent: 10,
        activationLimit: 5,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });
    await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'SAVE20',
        discountPercent: 20,
        activationLimit: 5,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });
    await request(app.getHttpServer())
      .post('/promo-codes')
      .send({
        code: 'SAVE30',
        discountPercent: 30,
        activationLimit: 5,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      });

    const response = await request(app.getHttpServer())
      .get('/promo-codes?take=2&skip=0')
      .expect(200);
    const body: unknown = response.body;

    if (
      typeof body !== 'object' ||
      body === null ||
      !('data' in body) ||
      !('meta' in body) ||
      !Array.isArray((body as { data?: unknown }).data)
    ) {
      throw new Error(
        'Expected promo-codes list response to contain data and meta',
      );
    }
    const normalizedBody = body as {
      data: unknown[];
      meta: { count: number; take: number; skip: number };
    };
    const data = normalizedBody.data;
    expect(data).toHaveLength(2);
    expect(normalizedBody.meta).toEqual({ count: 3, take: 2, skip: 0 });
  });

  it('GET /promo-codes validates query params', async () => {
    const response = await request(app.getHttpServer())
      .get('/promo-codes?take=0&skip=-1')
      .expect(400);
    const body: unknown = response.body;

    if (typeof body !== 'object' || body === null || !('error' in body)) {
      throw new Error('Expected validation error response with error envelope');
    }
    const normalizedBody = body as {
      error: {
        code: string;
        message: string;
        validationItems?: Array<{ field: string; errors: string[] }>;
      };
    };
    expect(normalizedBody.error.code).toBe('VALIDATION_ERROR');
    expect(normalizedBody.error.message).toBe('Validation failed');
    expect(Array.isArray(normalizedBody.error.validationItems)).toBe(true);
    const validationMessages =
      normalizedBody.error.validationItems?.flatMap((item) => item.errors) ??
      [];
    expect(validationMessages).toContain('skip must not be less than 0');
    expect(validationMessages).toContain('take must not be less than 1');
  });

  it('POST /promo-codes returns 409 for duplicate code', async () => {
    const payload = {
      code: 'SAVE10',
      discountPercent: 10,
      activationLimit: 5,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    };

    await request(app.getHttpServer())
      .post('/promo-codes')
      .send(payload)
      .expect(201);
    const response = await request(app.getHttpServer())
      .post('/promo-codes')
      .send(payload)
      .expect(409);

    const body: unknown = response.body;
    if (
      typeof body !== 'object' ||
      body === null ||
      !('error' in body) ||
      typeof (body as { error?: unknown }).error !== 'object'
    ) {
      throw new Error('Expected duplicate error response with code field');
    }

    const normalizedBody = body as {
      error: { message?: unknown; code: string };
    };
    expect(normalizedBody.error.code).toBe('PROMO_CODE_ALREADY_EXISTS');
    expect(typeof normalizedBody.error.message).toBe('string');
    expect(String(normalizedBody.error.message)).toContain('already exists');
  });
});
