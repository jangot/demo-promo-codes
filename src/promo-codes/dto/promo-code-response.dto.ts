import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class PromoCodeResponseDto {
  @ApiProperty({ example: 1, description: 'Promo code ID' })
  id: number;

  @ApiProperty({ example: 'SPRING-2026', description: 'Promo code' })
  code: string;

  @ApiProperty({ example: 15, description: 'Discount percentage' })
  discountPercent: number;

  @ApiProperty({ example: 100, description: 'Activation limit' })
  activationLimit: number;

  @ApiProperty({ example: 1, description: 'Current activation count' })
  activatedCount: number;

  @ApiProperty({
    example: '2026-12-31T23:59:59.000Z',
    description: 'Promo code expiration date',
    format: 'date-time',
  })
  @Transform(({ value }: { value: Date }) => value.toISOString())
  expiresAt: string;

  @ApiProperty({
    example: '2026-01-01T10:00:00.000Z',
    description: 'Creation date',
    format: 'date-time',
  })
  @Transform(({ value }: { value: Date }) => value.toISOString())
  createdAt: string;

  @ApiProperty({
    example: '2026-01-02T10:00:00.000Z',
    description: 'Last update date',
    format: 'date-time',
  })
  @Transform(({ value }: { value: Date }) => value.toISOString())
  updatedAt: string;
}
