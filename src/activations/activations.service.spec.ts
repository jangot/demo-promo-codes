import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { ActivationsService } from './activations.service';
import { ActivationDomainError } from './errors/activation-domain.error';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  $transaction: jest.fn(),
};

describe('ActivationsService', () => {
  let service: ActivationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivationsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ActivationsService>(ActivationsService);
    jest.clearAllMocks();
  });

  it('creates activation and increments activatedCount on happy path', async () => {
    const futureDate = new Date(Date.now() + 60_000);
    const tx = {
      $queryRaw: jest.fn(),
      activation: {
        create: jest.fn(),
      },
      promoCode: {
        update: jest.fn(),
      },
    };
    const promo = {
      id: 1,
      code: 'SPRING',
      activationLimit: 2,
      activatedCount: 1,
      expiresAt: futureDate,
    };
    const activation = {
      id: 10,
      promoCodeId: 1,
      email: 'user@test.dev',
      createdAt: new Date(),
    };

    mockPrismaService.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => unknown) => callback(tx),
    );
    tx.$queryRaw.mockResolvedValue([promo]);
    tx.activation.create.mockResolvedValue(activation);
    tx.promoCode.update.mockResolvedValue({});

    const result = await service.create({
      code: 'SPRING',
      email: 'user@test.dev',
    });

    expect(result).toEqual(activation);
    expect(tx.activation.create).toHaveBeenCalledWith({
      data: { promoCodeId: 1, email: 'user@test.dev' },
    });
    expect(tx.promoCode.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { activatedCount: { increment: 1 } },
    });
  });

  it('throws PROMO_NOT_FOUND when promo does not exist', async () => {
    const tx = {
      $queryRaw: jest.fn(),
      activation: {
        create: jest.fn(),
      },
      promoCode: {
        update: jest.fn(),
      },
    };
    mockPrismaService.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => unknown) => callback(tx),
    );
    tx.$queryRaw.mockResolvedValue([]);

    await expect(
      service.create({ code: 'UNKNOWN', email: 'user@test.dev' }),
    ).rejects.toMatchObject({
      code: 'PROMO_NOT_FOUND',
      message: 'Promo code not found',
    });
    await expect(
      service.create({ code: 'UNKNOWN', email: 'user@test.dev' }),
    ).rejects.toBeInstanceOf(ActivationDomainError);
  });

  it('throws PROMO_EXPIRED when promo is expired', async () => {
    const tx = {
      $queryRaw: jest.fn(),
      activation: {
        create: jest.fn(),
      },
      promoCode: {
        update: jest.fn(),
      },
    };
    mockPrismaService.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => unknown) => callback(tx),
    );
    tx.$queryRaw.mockResolvedValue([
      {
        id: 1,
        code: 'OLD',
        activationLimit: 2,
        activatedCount: 0,
        expiresAt: new Date(Date.now() - 60_000),
      },
    ]);

    await expect(
      service.create({ code: 'OLD', email: 'user@test.dev' }),
    ).rejects.toMatchObject({
      code: 'PROMO_EXPIRED',
      message: 'Promo code expired',
    });
  });

  it('throws PROMO_LIMIT_EXCEEDED when limit reached', async () => {
    const tx = {
      $queryRaw: jest.fn(),
      activation: {
        create: jest.fn(),
      },
      promoCode: {
        update: jest.fn(),
      },
    };
    const futureDate = new Date(Date.now() + 60_000);
    mockPrismaService.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => unknown) => callback(tx),
    );
    tx.$queryRaw.mockResolvedValue([
      {
        id: 1,
        code: 'SPRING',
        activationLimit: 1,
        activatedCount: 1,
        expiresAt: futureDate,
      },
    ]);

    await expect(
      service.create({ code: 'SPRING', email: 'user@test.dev' }),
    ).rejects.toMatchObject({
      code: 'PROMO_LIMIT_EXCEEDED',
      message: 'Activation limit exceeded',
    });
  });

  it('throws PROMO_ALREADY_ACTIVATED for Prisma P2002', async () => {
    const tx = {
      $queryRaw: jest.fn(),
      activation: {
        create: jest.fn(),
      },
      promoCode: {
        update: jest.fn(),
      },
    };
    const futureDate = new Date(Date.now() + 60_000);
    mockPrismaService.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => unknown) => callback(tx),
    );
    tx.$queryRaw.mockResolvedValue([
      {
        id: 1,
        code: 'SPRING',
        activationLimit: 3,
        activatedCount: 1,
        expiresAt: futureDate,
      },
    ]);
    tx.activation.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.create({ code: 'SPRING', email: 'user@test.dev' }),
    ).rejects.toMatchObject({
      code: 'PROMO_ALREADY_ACTIVATED',
      message: 'Promo code already activated by this email',
    });
  });
});
