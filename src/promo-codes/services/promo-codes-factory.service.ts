import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PromoCodeRequestQueryDto } from '../dto/promo-code-request-query.dto';

@Injectable()
export class PromoCodesFactoryService {
  constructor(private readonly prisma: PrismaService) {}

  getListRetriever(query: PromoCodeRequestQueryDto) {
    const where: Prisma.PromoCodeWhereInput = {
      ...(query.code
        ? { code: { contains: query.code, mode: 'insensitive' } }
        : {}),
    };

    return {
      getItems: (take: number, skip: number) =>
        this.prisma.promoCode.findMany({
          where,
          take,
          skip,
          orderBy: { id: 'desc' },
        }),
      getCount: () => this.prisma.promoCode.count({ where }),
    };
  }
}
