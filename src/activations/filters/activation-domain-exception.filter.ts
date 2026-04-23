import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { BaseApiExceptionFilter } from '../../common/filters/base-api-exception.filter';
import {
  ActivationDomainError,
  ActivationErrorCode,
} from '../errors/activation-domain.error';

const ACTIVATION_ERROR_STATUS: Record<ActivationErrorCode, HttpStatus> = {
  PROMO_NOT_FOUND: HttpStatus.NOT_FOUND,
  PROMO_EXPIRED: HttpStatus.CONFLICT,
  PROMO_LIMIT_EXCEEDED: HttpStatus.CONFLICT,
  PROMO_ALREADY_ACTIVATED: HttpStatus.CONFLICT,
};

@Catch(ActivationDomainError)
export class ActivationDomainExceptionFilter
  extends BaseApiExceptionFilter
  implements ExceptionFilter
{
  catch(exception: ActivationDomainError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      ACTIVATION_ERROR_STATUS[exception.code] ?? HttpStatus.CONFLICT;

    response.status(status).json(this.buildErrorBody(exception));
  }
}
