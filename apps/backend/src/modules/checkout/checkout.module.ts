import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { CatalogModule } from '../catalog/catalog.module';
import { CheckoutUseCases } from './application/checkout.use-cases';
import { CHECKOUT_REPOSITORY, CheckoutRepository, PAYMENT_GATEWAY, PaymentGateway } from './domain/ports';
import { PrismaCheckoutRepository } from './infrastructure/prisma-checkout.repository';
import { SandboxGateway } from './infrastructure/payment.gateway';
import { CheckoutController } from './presentation/checkout.controller';
@Module({ imports: [CatalogModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }])], controllers: [CheckoutController], providers: [
  { provide: CHECKOUT_REPOSITORY, useClass: PrismaCheckoutRepository },
  { provide: PAYMENT_GATEWAY, useClass: SandboxGateway },
  { provide: CheckoutUseCases, useFactory: (repository: CheckoutRepository, gateway: PaymentGateway) => new CheckoutUseCases(repository, gateway), inject: [CHECKOUT_REPOSITORY, PAYMENT_GATEWAY] },
] })
export class CheckoutModule {}
