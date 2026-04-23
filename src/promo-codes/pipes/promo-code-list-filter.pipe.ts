import { Injectable, PipeTransform } from '@nestjs/common';
import { PromoCodeRequestQueryDto } from '../dto/promo-code-request-query.dto';

@Injectable()
export class PromoCodeListFilterPipe implements PipeTransform<
  PromoCodeRequestQueryDto,
  PromoCodeRequestQueryDto
> {
  transform(value: PromoCodeRequestQueryDto): PromoCodeRequestQueryDto {
    return {
      ...value,
      code: value.code?.trim() || undefined,
    };
  }
}
