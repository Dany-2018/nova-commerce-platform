import { Charge, CustomerInput, GatewayConfig, PayInput, PaymentView, ProviderResult } from './checkout';
export const CHECKOUT_REPOSITORY = Symbol('CHECKOUT_REPOSITORY');
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
export interface CheckoutRepository {
  create(productId: string, token: string): Promise<unknown>;
  get(id: string, token: string): Promise<unknown>;
  summary(id: string, token: string, input: CustomerInput): Promise<unknown>;
  prepare(id: string, token: string, input: PayInput): Promise<{ charge: Charge; submit: boolean; view: PaymentView }>;
  transaction(id: string, token: string, reference: string): Promise<{ charge: Charge; view: PaymentView }>;
  finalize(charge: Charge, result: ProviderResult): Promise<PaymentView>;
  uncertain(charge: Charge): Promise<PaymentView>;
}
export interface PaymentGateway {
  config(): Promise<GatewayConfig>;
  assertConfigured(): void;
  submit(charge: Charge, input: PayInput): Promise<ProviderResult>;
  lookup(id: string): Promise<ProviderResult>;
}
