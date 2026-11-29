import { CheckoutModule } from './modules/checkout/checkout.module';
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { CatalogModule } from './modules/catalog/catalog.module';
@Module({ imports: [CatalogModule, CheckoutModule], controllers: [HealthController] })
export class AppModule {}
