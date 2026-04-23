import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PromoCodesService } from './promo-codes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PromoCodeDomainError } from '../errors/promo-code-domain.error';

const mockPrismaService = {
  promoCode: {
    create: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('PromoCodesService', () => {
  let service: PromoCodesService;
  const existingPromo = {
    id: 1,
    code: 'SAVE10',
    discountPercent: 10,
    activationLimit: 5,
    activatedCount: 0,
    expiresAt: new Date('2027-01-01T00:00:00.000Z'),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PromoCodesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<PromoCodesService>(PromoCodesService);
    jest.clearAllMocks();
  });

  it('create — returns created promo code', async () => {
    const dto = {
      code: 'SAVE10',
      discountPercent: 10,
      activationLimit: 5,
      expiresAt: new Date('2027-01-01T00:00:00.000Z'),
    };
    const result = {
      id: 1,
      ...dto,
      activatedCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockPrismaService.promoCode.create.mockResolvedValue(result);
    expect(await service.create(dto)).toEqual(result);
  });

  it('create — throws PROMO_CODE_ALREADY_EXISTS on duplicate code', async () => {
    const dto = {
      code: 'SAVE10',
      discountPercent: 10,
      activationLimit: 5,
      expiresAt: new Date('2027-01-01T00:00:00.000Z'),
    };

    const duplicateError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`code`)',
      { code: 'P2002', clientVersion: 'test' },
    );
    mockPrismaService.promoCode.create.mockRejectedValue(duplicateError);

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      PromoCodeDomainError,
    );
    await expect(service.create(dto)).rejects.toMatchObject({
      code: 'PROMO_CODE_ALREADY_EXISTS',
      message: 'Promo code with code SAVE10 already exists',
    });
  });

  describe('findOne', () => {
    it('returns promo code', async () => {
      mockPrismaService.promoCode.findUnique.mockResolvedValue(existingPromo);

      await expect(service.findOne(1)).resolves.toEqual(existingPromo);
    });

    it('throws PROMO_NOT_FOUND when promo does not exist', async () => {
      mockPrismaService.promoCode.findUnique.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toBeInstanceOf(
        PromoCodeDomainError,
      );
      await expect(service.findOne(999)).rejects.toMatchObject({
        code: 'PROMO_NOT_FOUND',
        message: 'Promo code with id 999 not found',
      });
    });
  });

  describe('update', () => {
    it('updates promo code when it exists', async () => {
      const updateDto = { discountPercent: 15 };
      const updatedPromo = { ...existingPromo, ...updateDto };

      mockPrismaService.promoCode.findUnique.mockResolvedValue(existingPromo);
      mockPrismaService.promoCode.update.mockResolvedValue(updatedPromo);

      await expect(service.update(1, updateDto)).resolves.toEqual(updatedPromo);
      expect(mockPrismaService.promoCode.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: updateDto,
      });
    });

    it('throws PROMO_NOT_FOUND when promo does not exist', async () => {
      mockPrismaService.promoCode.findUnique.mockResolvedValue(null);

      await expect(service.update(999, {})).rejects.toMatchObject({
        code: 'PROMO_NOT_FOUND',
        message: 'Promo code with id 999 not found',
      });
    });
  });

  describe('remove', () => {
    it('removes promo code when it exists', async () => {
      mockPrismaService.promoCode.findUnique.mockResolvedValue(existingPromo);
      mockPrismaService.promoCode.delete.mockResolvedValue(existingPromo);

      await expect(service.remove(1)).resolves.toEqual(existingPromo);
      expect(mockPrismaService.promoCode.delete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('throws PROMO_NOT_FOUND when promo does not exist', async () => {
      mockPrismaService.promoCode.findUnique.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toMatchObject({
        code: 'PROMO_NOT_FOUND',
        message: 'Promo code with id 999 not found',
      });
    });

    it('throws PROMO_CODE_HAS_ACTIVATIONS when promo has activations', async () => {
      mockPrismaService.promoCode.findUnique.mockResolvedValue(existingPromo);
      const relationError = new Prisma.PrismaClientKnownRequestError(
        'Foreign key constraint violated',
        { code: 'P2003', clientVersion: 'test' },
      );
      mockPrismaService.promoCode.delete.mockRejectedValue(relationError);

      await expect(service.remove(1)).rejects.toMatchObject({
        code: 'PROMO_CODE_HAS_ACTIVATIONS',
        message:
          'Promo code with id 1 cannot be deleted because it has activations',
      });
    });
  });
});
