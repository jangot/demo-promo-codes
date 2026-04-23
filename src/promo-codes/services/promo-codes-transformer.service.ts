import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreatePromoCodeDto } from '../dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from '../dto/update-promo-code.dto';

@Injectable()
export class PromoCodesTransformerService {
  toCreateInput(dto: CreatePromoCodeDto): Prisma.PromoCodeCreateInput {
    return {
      ...dto,
      expiresAt: new Date(dto.expiresAt),
    };
  }

  toUpdateInput(dto: UpdatePromoCodeDto): Prisma.PromoCodeUpdateInput {
    return {
      ...dto,
      ...(dto.expiresAt ? { expiresAt: new Date(dto.expiresAt) } : {}),
    };
  }
}
