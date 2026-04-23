import {
  IsString,
  IsNotEmpty,
  IsInt,
  Min,
  Max,
  IsDateString,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePromoCodeDto {
  @ApiProperty({
    example: 'SPRING-2026',
    description: 'Unique promo code',
  })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    example: 15,
    description: 'Discount percentage from 1 to 100',
    minimum: 1,
    maximum: 100,
  })
  @IsInt()
  @Min(1)
  @Max(100)
  discountPercent: number;

  @ApiProperty({
    example: 100,
    description: 'Promo code activation limit',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  activationLimit: number;

  @ApiProperty({
    example: '2026-12-31T23:59:59.000Z',
    description: 'Expiration date in ISO format',
    format: 'date-time',
  })
  @IsDateString()
  expiresAt: string;
}
