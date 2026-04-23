import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PromoCodeDomainError } from '../errors/promo-code-domain.error';

@Injectable()
export class PromoCodesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.PromoCodeCreateInput) {
    try {
      return await this.prisma.promoCode.create({ data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PromoCodeDomainError(
          'PROMO_CODE_ALREADY_EXISTS',
          `Promo code with code ${data.code} already exists`,
        );
      }
      throw error;
    }
  }

  async findOne(id: number) {
    const promoCode = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!promoCode) {
      throw new PromoCodeDomainError(
        'PROMO_NOT_FOUND',
        `Promo code with id ${id} not found`,
      );
    }
    return promoCode;
  }

  async update(id: number, data: Prisma.PromoCodeUpdateInput) {
    await this.findOne(id);
    return this.prisma.promoCode.update({ where: { id }, data });
  }

  async remove(id: number) {
    await this.findOne(id);
    try {
      return await this.prisma.promoCode.delete({ where: { id } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new PromoCodeDomainError(
          'PROMO_CODE_HAS_ACTIVATIONS',
          `Promo code with id ${id} cannot be deleted because it has activations`,
        );
      }
      throw error;
    }
  }
}
