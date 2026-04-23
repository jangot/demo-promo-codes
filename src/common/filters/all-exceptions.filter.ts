import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Response } from 'express';
import {
  ApiValidationItem,
  BaseApiExceptionFilter,
} from './base-api-exception.filter';

export class ValidationItemDto {
  @ApiProperty({ example: 'take', description: 'Field with validation error' })
  field: string;

  @ApiProperty({
    type: [String],
    example: ['take must not be less than 1'],
    description: 'Field error messages',
  })
  errors: string[];
}

export class ApiErrorDto {
  @ApiProperty({ example: 'PROMO_LIMIT_EXCEEDED', description: 'Error code' })
  code: string;

  @ApiProperty({
    example: 'Activation limit exceeded',
    description: 'Error description',
  })
  message: string;

  @ApiPropertyOptional({
    type: [ValidationItemDto],
    description: 'Validation errors by field',
  })
  validationItems?: ValidationItemDto[];
}

export class ApiErrorEnvelopeDto {
  @ApiProperty({ type: () => ApiErrorDto })
  error: ApiErrorDto;
}

@Catch()
export class AllExceptionsFilter
  extends BaseApiExceptionFilter
  implements ExceptionFilter
{
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      response
        .status(exception.getStatus())
        .json(this.normalizeHttpExceptionResponse(exception));
      return;
    }

    this.logger.error(
      'Unhandled non-HTTP exception',
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
      this.buildErrorBody({
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      }),
    );
  }

  private normalizeHttpExceptionResponse(exception: HttpException) {
    const payload = exception.getResponse();

    if (typeof payload === 'string') {
      return this.buildErrorBody({
        code: 'HTTP_ERROR',
        message: payload,
      });
    }

    if (typeof payload !== 'object' || payload === null) {
      return this.buildErrorBody({
        code: 'HTTP_ERROR',
        message: exception.message,
      });
    }

    const normalizedPayload = payload as {
      error?: {
        code?: unknown;
        message?: unknown;
        validationItems?: unknown;
      };
      code?: unknown;
      message?: unknown;
    };

    if (
      normalizedPayload.error &&
      typeof normalizedPayload.error.code === 'string' &&
      typeof normalizedPayload.error.message === 'string'
    ) {
      const validationItems = this.normalizeValidationItems(
        normalizedPayload.error.validationItems,
      );
      return this.buildErrorBody({
        code: normalizedPayload.error.code,
        message: normalizedPayload.error.message,
        ...(validationItems ? { validationItems } : {}),
      });
    }

    if (
      typeof normalizedPayload.code === 'string' &&
      typeof normalizedPayload.message === 'string'
    ) {
      return this.buildErrorBody({
        code: normalizedPayload.code,
        message: normalizedPayload.message,
      });
    }

    return this.buildErrorBody({
      code: 'HTTP_ERROR',
      message: exception.message,
    });
  }

  private normalizeValidationItems(
    value: unknown,
  ): ApiValidationItem[] | undefined {
    if (!Array.isArray(value)) {
      return undefined;
    }

    const validationItems = value
      .map((item) => {
        if (
          typeof item !== 'object' ||
          item === null ||
          !('field' in item) ||
          !('errors' in item)
        ) {
          return null;
        }

        const candidate = item as { field: unknown; errors: unknown };
        if (
          typeof candidate.field !== 'string' ||
          !Array.isArray(candidate.errors) ||
          candidate.errors.some((message) => typeof message !== 'string')
        ) {
          return null;
        }

        return {
          field: candidate.field,
          errors: candidate.errors,
        };
      })
      .filter((item): item is ApiValidationItem => item !== null);

    return validationItems.length > 0 ? validationItems : undefined;
  }
}
