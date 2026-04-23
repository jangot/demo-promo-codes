import { Injectable } from '@nestjs/common';
import { Activation, Prisma, PromoCode } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateActivationDto } from './dto/create-activation.dto';
import { ActivationDomainError } from './errors/activation-domain.error';

@Injectable()
export class ActivationsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateActivationDto): Promise<Activation> {
    return this.prisma.$transaction(async (tx) => {
      const [promo] = await tx.$queryRaw<PromoCode[]>`
        SELECT *
        FROM promo_codes
        WHERE code = ${dto.code}
        FOR UPDATE
      `;

      if (!promo) {
        throw new ActivationDomainError(
          'PROMO_NOT_FOUND',
          'Promo code not found',
        );
      }

      if (promo.expiresAt < new Date()) {
        throw new ActivationDomainError('PROMO_EXPIRED', 'Promo code expired');
      }

      if (promo.activatedCount >= promo.activationLimit) {
        throw new ActivationDomainError(
          'PROMO_LIMIT_EXCEEDED',
          'Activation limit exceeded',
        );
      }

      let activation: Activation;
      try {
        activation = await tx.activation.create({
          data: {
            promoCodeId: promo.id,
            email: dto.email,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ActivationDomainError(
            'PROMO_ALREADY_ACTIVATED',
            'Promo code already activated by this email',
          );
        }
        throw error;
      }

      await tx.promoCode.update({
        where: { id: promo.id },
        data: { activatedCount: { increment: 1 } },
      });

      return activation;
    });
  }
}
