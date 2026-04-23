import { ApiProperty } from '@nestjs/swagger';

export class PromoCodeResponseMetaDto {
  @ApiProperty({ example: 120, description: 'Total number of records' })
  count: number;

  @ApiProperty({ example: 50, description: 'Page size' })
  take: number;

  @ApiProperty({ example: 0, description: 'Offset' })
  skip: number;
}
