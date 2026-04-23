import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateActivationDto {
  @ApiProperty({
    example: 'SPRING-2026',
    description: 'Promo code to activate',
  })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({
    example: 'user@example.com',
    description: 'Email of the user activating the promo code',
  })
  @IsEmail()
  email!: string;
}
