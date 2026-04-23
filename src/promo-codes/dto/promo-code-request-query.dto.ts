import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class PromoCodeRequestQueryDto {
  @ApiPropertyOptional({
    example: 0,
    description: 'Pagination offset',
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip?: number;

  @ApiPropertyOptional({
    example: 50,
    description: 'Page size',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take?: number;

  @ApiPropertyOptional({
    example: 'SAVE',
    description: 'Filter by promo code substring',
  })
  @IsOptional()
  @IsString()
  code?: string;
}
