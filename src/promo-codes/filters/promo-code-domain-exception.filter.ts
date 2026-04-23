import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { BaseApiExceptionFilter } from '../../common/filters/base-api-exception.filter';
import {
  PromoCodeDomainError,
  PromoCodeErrorCode,
} from '../errors/promo-code-domain.error';

const PROMO_CODE_ERROR_STATUS: Record<PromoCodeErrorCode, HttpStatus> = {
  PROMO_NOT_FOUND: HttpStatus.NOT_FOUND,
  PROMO_CODE_ALREADY_EXISTS: HttpStatus.CONFLICT,
  PROMO_CODE_HAS_ACTIVATIONS: HttpStatus.CONFLICT,
};

@Catch(PromoCodeDomainError)
export class PromoCodeDomainExceptionFilter
  extends BaseApiExceptionFilter
  implements ExceptionFilter
{
  catch(exception: PromoCodeDomainError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      PROMO_CODE_ERROR_STATUS[exception.code] ?? HttpStatus.CONFLICT;

    response.status(status).json(this.buildErrorBody(exception));
  }
}
