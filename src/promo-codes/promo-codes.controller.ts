import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  Query,
  UseFilters,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  ApiEnvelopeSchema,
  ApiResponseDto,
} from '../common/dto/api-response.dto';
import { ApiErrorEnvelopeDto } from '../common/filters/all-exceptions.filter';
import { PromoCodesService } from './services/promo-codes.service';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { PromoCodeRequestQueryDto } from './dto/promo-code-request-query.dto';
import { PromoCodeResponseDto } from './dto/promo-code-response.dto';
import { PromoCodeResponseMetaDto } from './dto/promo-code-response-meta.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';
import { PromoCodeListFilterPipe } from './pipes/promo-code-list-filter.pipe';
import { PromoCodeDomainExceptionFilter } from './filters/promo-code-domain-exception.filter';
import { PromoCodesFactoryService } from './services/promo-codes-factory.service';
import { PromoCodesTransformerService } from './services/promo-codes-transformer.service';

@ApiTags('promo-codes')
@ApiExtraModels(
  ApiResponseDto,
  PromoCodeResponseDto,
  PromoCodeResponseMetaDto,
  ApiErrorEnvelopeDto,
)
@UseFilters(PromoCodeDomainExceptionFilter)
@Controller('promo-codes')
export class PromoCodesController {
  constructor(
    private readonly promoCodesService: PromoCodesService,
    private readonly promoCodesFactory: PromoCodesFactoryService,
    private readonly promoCodesTransformer: PromoCodesTransformerService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a promo code' })
  @ApiBody({ type: CreatePromoCodeDto })
  @ApiCreatedResponse({
    description: 'Promo code created',
    schema: ApiEnvelopeSchema(PromoCodeResponseDto).schema,
  })
  @ApiBadRequestResponse({
    description: 'Validation error',
    type: ApiErrorEnvelopeDto,
  })
  @ApiConflictResponse({
    description: 'A promo code with this code already exists',
    type: ApiErrorEnvelopeDto,
  })
  async create(
    @Body() dto: CreatePromoCodeDto,
  ): Promise<ApiResponseDto<PromoCodeResponseDto>> {
    const created = await this.promoCodesService.create(
      this.promoCodesTransformer.toCreateInput(dto),
    );

    return { data: plainToInstance(PromoCodeResponseDto, created) };
  }

  @Get()
  @ApiOperation({ summary: 'Get promo code list' })
  @ApiQuery({ name: 'skip', required: false, type: Number, example: 0 })
  @ApiQuery({ name: 'take', required: false, type: Number, example: 50 })
  @ApiQuery({ name: 'code', required: false, type: String, example: 'SAVE' })
  @ApiOkResponse({
    description: 'Promo code list',
    schema: {
      allOf: [
        ...ApiEnvelopeSchema(PromoCodeResponseDto, PromoCodeResponseMetaDto)
          .schema.allOf,
        {
          properties: {
            data: {
              type: 'array',
              items: { $ref: '#/components/schemas/PromoCodeResponseDto' },
            },
          },
        },
      ],
    },
  })
  @ApiBadRequestResponse({
    description: 'Query parameter validation error',
    type: ApiErrorEnvelopeDto,
  })
  async findAll(
    @Query(PromoCodeListFilterPipe) query: PromoCodeRequestQueryDto,
  ): Promise<ApiResponseDto<PromoCodeResponseDto[], PromoCodeResponseMetaDto>> {
    const { take = 50, skip = 0 } = query;
    const retriever = this.promoCodesFactory.getListRetriever(query);
    const [items, count] = await Promise.all([
      retriever.getItems(take, skip),
      retriever.getCount(),
    ]);

    return {
      data: plainToInstance(PromoCodeResponseDto, items),
      meta: { count, take, skip },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get promo code by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Promo code found',
    schema: ApiEnvelopeSchema(PromoCodeResponseDto).schema,
  })
  @ApiBadRequestResponse({
    description: 'Invalid id',
    type: ApiErrorEnvelopeDto,
  })
  @ApiNotFoundResponse({
    description: 'Promo code not found',
    type: ApiErrorEnvelopeDto,
  })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ApiResponseDto<PromoCodeResponseDto>> {
    const promoCode = await this.promoCodesService.findOne(id);

    return { data: plainToInstance(PromoCodeResponseDto, promoCode) };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update promo code by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiBody({ type: UpdatePromoCodeDto })
  @ApiOkResponse({
    description: 'Promo code updated',
    schema: ApiEnvelopeSchema(PromoCodeResponseDto).schema,
  })
  @ApiBadRequestResponse({
    description: 'Request validation error',
    type: ApiErrorEnvelopeDto,
  })
  @ApiNotFoundResponse({
    description: 'Promo code not found',
    type: ApiErrorEnvelopeDto,
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePromoCodeDto,
  ): Promise<ApiResponseDto<PromoCodeResponseDto>> {
    const result = await this.promoCodesService.update(
      id,
      this.promoCodesTransformer.toUpdateInput(dto),
    );

    return { data: plainToInstance(PromoCodeResponseDto, result) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete promo code by ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({
    description: 'Promo code deleted',
    schema: ApiEnvelopeSchema(PromoCodeResponseDto).schema,
  })
  @ApiBadRequestResponse({
    description: 'Invalid id',
    type: ApiErrorEnvelopeDto,
  })
  @ApiNotFoundResponse({
    description: 'Promo code not found',
    type: ApiErrorEnvelopeDto,
  })
  @ApiConflictResponse({
    description: 'Promo code has activations and cannot be deleted',
    type: ApiErrorEnvelopeDto,
  })
  async remove(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ApiResponseDto<PromoCodeResponseDto>> {
    const removed = await this.promoCodesService.remove(id);

    return { data: plainToInstance(PromoCodeResponseDto, removed) };
  }
}
