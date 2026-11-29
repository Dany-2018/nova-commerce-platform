import { createHash, randomBytes } from 'node:crypto';
import { Result, success, failure } from '../../../shared/domain/result';
export type Status = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
export type FaultCode = 'NOT_FOUND' | 'EXPIRED' | 'CONFLICT' | 'OUT_OF_STOCK' | 'INVALID_AMOUNT' | 'PRICE_CHANGED' | 'CONSENT_REQUIRED' | 'PROVIDER_UNAVAILABLE';
export class CheckoutFault extends Error {
  constructor(readonly code: FaultCode) { super(code); }
}
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
export const newToken = () => randomBytes(32).toString('hex');
export interface CustomerInput { name: string; email: string; phone: string; address: string; city: string; department: string }
export interface PayInput { cardToken: string; installments: number; expectedTotalCents: number; idempotencyKey: string; acceptanceToken: string; personalAuthToken: string; acceptedTerms: boolean; acceptedPersonalData: boolean }
export interface Amounts { subtotalCents: number; baseFeeCents: number; deliveryFeeCents: number; totalCents: number; currency: string }
export const BASE_FEE_CENTS = 500000;
export const DELIVERY_FEE_CENTS = 1200000;
export function calculateAmounts(price: number, quantity: number, currency: string): Result<Amounts, FaultCode> {
  const subtotalCents = price * quantity;
  const totalCents = subtotalCents + BASE_FEE_CENTS + DELIVERY_FEE_CENTS;
  if (!Number.isSafeInteger(price) || price <= 0 || !Number.isSafeInteger(quantity) || quantity !== 1 || currency !== 'COP' || !Number.isSafeInteger(totalCents) || totalCents > 2147483647) return failure('INVALID_AMOUNT');
  return success({ subtotalCents, totalCents, baseFeeCents: BASE_FEE_CENTS, deliveryFeeCents: DELIVERY_FEE_CENTS, currency });
}
export function validatePayment(input: PayInput): Result<PayInput, FaultCode> {
  return input.acceptedTerms && input.acceptedPersonalData ? success(input) : failure('CONSENT_REQUIRED');
}
export const fingerprint = (input: PayInput) => sha256(JSON.stringify([input.cardToken, input.installments, input.expectedTotalCents, input.acceptanceToken, input.personalAuthToken]));
export interface PaymentView extends Amounts { reference: string; status: Status; submissionStatus: string; providerId: string | null; deliveryCreated: boolean }
export interface Charge { id: string; reference: string; totalCents: number; currency: string; email: string }
export interface ProviderResult { id: string; reference: string; amountInCents: number; currency: string; status: Status }
export interface GatewayConfig { baseUrl: string; publicKey: string; acceptance: { token: string; permalink: string }; personalData: { token: string; permalink: string } }
