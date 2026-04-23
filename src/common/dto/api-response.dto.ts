import { Type } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';

export class ApiResponseDto<TData, TMeta = undefined> {
  @ApiProperty({ description: 'Response payload' })
  data: TData;

  @ApiPropertyOptional({ description: 'Response metadata' })
  meta?: TMeta;
}

export function ApiEnvelopeSchema(
  dataDto: Type<unknown>,
  metaDto?: Type<unknown>,
) {
  const decorators = metaDto
    ? ApiExtraModels(ApiResponseDto, dataDto, metaDto)
    : ApiExtraModels(ApiResponseDto, dataDto);

  const schema = {
    allOf: [
      { $ref: getSchemaPath(ApiResponseDto) },
      {
        properties: {
          data: { $ref: getSchemaPath(dataDto) },
          ...(metaDto ? { meta: { $ref: getSchemaPath(metaDto) } } : {}),
        },
      },
    ],
  };

  return { decorators, schema };
}
