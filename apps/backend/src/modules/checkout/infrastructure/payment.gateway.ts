import { Charge, CheckoutFault, GatewayConfig, PayInput, ProviderResult, sha256, Status } from '../domain/checkout';
import { PaymentGateway } from '../domain/ports';
const UAT = 'https://api-sandbox.co.uat.wompi.dev/v1';
const states: Status[] = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'];
export class SandboxGateway implements PaymentGateway {
  private settings() {
    const { PAYMENT_API_BASE_URL: baseUrl, PAYMENT_PUBLIC_KEY: publicKey, PAYMENT_PRIVATE_KEY: privateKey, PAYMENT_INTEGRITY_SECRET: integrity } = process.env;
    if (baseUrl !== UAT || !publicKey?.startsWith('pub_stagtest_') || !privateKey?.startsWith('prv_stagtest_') || !integrity?.startsWith('stagtest_integrity_')) throw new CheckoutFault('PROVIDER_UNAVAILABLE');
    return { baseUrl, publicKey, privateKey, integrity };
  }
  assertConfigured() { this.settings(); }
  private async request(path: string, init: RequestInit) {
    const response = await fetch(this.settings().baseUrl + path, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new CheckoutFault('PROVIDER_UNAVAILABLE');
    return (await response.json()).data;
  }
  async config(): Promise<GatewayConfig> {
    const { baseUrl, publicKey } = this.settings();
    const data = await this.request('/merchants/info', { headers: { 'x-merchant-public-key': publicKey } });
    const acceptance = data?.presigned_acceptance;
    const personalData = data?.presigned_personal_data_auth;
    if (!acceptance?.acceptance_token || !personalData?.acceptance_token || !acceptance.permalink || !personalData.permalink) throw new CheckoutFault('PROVIDER_UNAVAILABLE');
    return { baseUrl, publicKey, acceptance: { token: acceptance.acceptance_token, permalink: acceptance.permalink }, personalData: { token: personalData.acceptance_token, permalink: personalData.permalink } };
  }
  private parse(data: any): ProviderResult {
    if (typeof data?.id !== 'string' || !data.id || typeof data.reference !== 'string' || !Number.isSafeInteger(data.amount_in_cents) || typeof data.currency !== 'string' || !states.includes(data.status)) throw new CheckoutFault('PROVIDER_UNAVAILABLE');
    return { id: data.id, reference: data.reference, amountInCents: data.amount_in_cents, currency: data.currency, status: data.status };
  }
  async submit(charge: Charge, input: PayInput) {
    const { privateKey, integrity } = this.settings();
    const data = await this.request('/transactions', { method: 'POST', headers: { Authorization: `Bearer ${privateKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount_in_cents: charge.totalCents, currency: charge.currency, reference: charge.reference, customer_email: charge.email, signature: sha256(`${charge.reference}${charge.totalCents}${charge.currency}${integrity}`), payment_method_type: 'CARD', payment_method: { type: 'CARD', token: input.cardToken, installments: input.installments }, acceptance_token: input.acceptanceToken, accept_personal_auth: input.personalAuthToken }) });
    return this.parse(data);
  }
  async lookup(id: string) {
    return this.parse(await this.request(`/transactions/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${this.settings().privateKey}` } }));
  }
}
