import { Body, Controller, Post, UseFilters } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import {
  ApiEnvelopeSchema,
  ApiResponseDto,
} from '../common/dto/api-response.dto';
import { ApiErrorEnvelopeDto } from '../common/filters/all-exceptions.filter';
import { ActivationsService } from './activations.service';
import { ActivationResponseDto } from './dto/activation-response.dto';
import { CreateActivationDto } from './dto/create-activation.dto';
import { ActivationDomainExceptionFilter } from './filters/activation-domain-exception.filter';

@ApiTags('activations')
@ApiExtraModels(ApiResponseDto, ActivationResponseDto, ApiErrorEnvelopeDto)
@UseFilters(ActivationDomainExceptionFilter)
@Controller('activations')
export class ActivationsController {
  constructor(private readonly activationsService: ActivationsService) {}

  @Post()
  @ApiOperation({ summary: 'Activate a promo code' })
  @ApiBody({ type: CreateActivationDto })
  @ApiCreatedResponse({
    description: 'Activation successful',
    schema: ApiEnvelopeSchema(ActivationResponseDto).schema,
  })
  @ApiBadRequestResponse({
    description: 'Request validation error',
    type: ApiErrorEnvelopeDto,
  })
  @ApiConflictResponse({
    description:
      'Promo code unavailable for activation (PROMO_EXPIRED, PROMO_LIMIT_EXCEEDED, PROMO_ALREADY_ACTIVATED)',
    type: ApiErrorEnvelopeDto,
  })
  @ApiNotFoundResponse({
    description: 'Promo code not found (PROMO_NOT_FOUND)',
    type: ApiErrorEnvelopeDto,
  })
  async create(
    @Body() dto: CreateActivationDto,
  ): Promise<ApiResponseDto<ActivationResponseDto>> {
    const activation = await this.activationsService.create(dto);
    return {
      data: plainToInstance(ActivationResponseDto, activation),
    };
  }
}
