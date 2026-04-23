import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class ActivationResponseDto {
  @ApiProperty({ example: 1, description: 'Activation ID' })
  id: number;

  @ApiProperty({ example: 10, description: 'Promo code ID' })
  promoCodeId: number;

  @ApiProperty({
    example: 'user@example.com',
    description: 'User email',
  })
  email: string;

  @ApiProperty({
    example: '2026-01-01T10:00:00.000Z',
    description: 'Activation date and time',
    format: 'date-time',
  })
  @Transform(({ value }: { value: Date }) => value.toISOString())
  createdAt: string;
}
