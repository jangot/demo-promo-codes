import { Module } from '@nestjs/common';
import { PromoCodesController } from './promo-codes.controller';
import { PromoCodesService } from './services/promo-codes.service';
import { PromoCodeListFilterPipe } from './pipes/promo-code-list-filter.pipe';
import { PromoCodesFactoryService } from './services/promo-codes-factory.service';
import { PromoCodesTransformerService } from './services/promo-codes-transformer.service';

@Module({
  controllers: [PromoCodesController],
  providers: [
    PromoCodesService,
    PromoCodeListFilterPipe,
    PromoCodesFactoryService,
    PromoCodesTransformerService,
  ],
})
export class PromoCodesModule {}
