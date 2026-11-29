import { Body, Controller, UseGuards, Get, Header, Headers, HttpCode, HttpException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CheckoutUseCases } from '../application/checkout.use-cases';
import { CheckoutFault } from '../domain/checkout';
import { CreateCheckoutDto, PayDto, SummaryDto } from './checkout.dto';
function token(value?: string) { if (!value || !/^[a-f0-9]{64}$/.test(value)) throw new HttpException({ code: 'INVALID_SESSION' }, 401); return value; }
async function respond<T>(fn: () => Promise<T>) {
  try { return await fn(); } catch (error) {
    if (!(error instanceof CheckoutFault)) throw error;
    const status = { NOT_FOUND: 404, EXPIRED: 410, CONFLICT: 409, OUT_OF_STOCK: 409, INVALID_AMOUNT: 422, PRICE_CHANGED: 409, CONSENT_REQUIRED: 422, PROVIDER_UNAVAILABLE: 503 }[error.code];
    throw new HttpException({ code: error.code, message: error.message }, status);
  }
}
@ApiTags('Checkout')
@Controller('checkouts')
@UseGuards(ThrottlerGuard)
export class CheckoutController {
  constructor(private readonly checkout: CheckoutUseCases) {}
  @Get('payment-config') @Header('Cache-Control', 'no-store') config() { return respond(() => this.checkout.config()); }
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post() create(@Body() dto: CreateCheckoutDto) { return respond(() => this.checkout.create(dto.productId)); }
  @Get(':id') @Header('Cache-Control', 'no-store') @ApiHeader({name:'x-checkout-token', required:true}) get(@Param('id', ParseUUIDPipe) id: string, @Headers('x-checkout-token') auth?: string) { return respond(() => this.checkout.get(id, token(auth))); }
  @Post(':id/summary') @HttpCode(200) @ApiHeader({name:'x-checkout-token', required:true}) summary(@Param('id', ParseUUIDPipe) id: string, @Headers('x-checkout-token') auth: string, @Body() dto: SummaryDto) { return respond(() => this.checkout.summary(id, token(auth), dto)); }
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post(':id/pay') @HttpCode(202) @ApiHeader({name:'x-checkout-token', required:true}) pay(@Param('id', ParseUUIDPipe) id: string, @Headers('x-checkout-token') auth: string, @Body() dto: PayDto) { return respond(() => this.checkout.pay(id, token(auth), dto)); }
  @Get(':id/transactions/:reference') @Header('Cache-Control', 'no-store') @ApiHeader({name:'x-checkout-token', required:true}) status(@Param('id', ParseUUIDPipe) id: string, @Param('reference') ref: string, @Headers('x-checkout-token') auth: string) { return respond(() => this.checkout.status(id, token(auth), ref)); }
  @Post(':id/transactions/:reference/reconcile') @HttpCode(200) @ApiHeader({name:'x-checkout-token', required:true}) reconcile(@Param('id', ParseUUIDPipe) id: string, @Param('reference') ref: string, @Headers('x-checkout-token') auth: string) { return respond(() => this.checkout.reconcile(id, token(auth), ref)); }
}
