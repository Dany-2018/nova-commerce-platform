import { flatMapAsync, success } from '../../../shared/domain/result';
import { CheckoutFault, CustomerInput, newToken, PayInput, validatePayment } from '../domain/checkout';
import { CheckoutRepository, PaymentGateway } from '../domain/ports';
export class CheckoutUseCases {
  constructor(private readonly repository: CheckoutRepository, private readonly gateway: PaymentGateway) {}
  async create(productId: string) {
    const token = newToken();
    return { checkout: await this.repository.create(productId, token), token };
  }
  get(id: string, token: string) { return this.repository.get(id, token); }
  summary(id: string, token: string, input: CustomerInput) { return this.repository.summary(id, token, input); }
  config() { return this.gateway.config(); }
  async pay(id: string, token: string, input: PayInput) {
    const validated = await flatMapAsync(validatePayment(input), async (value) => {
      this.gateway.assertConfigured();
      return success(await this.repository.prepare(id, token, value));
    });
    if (!validated.ok) throw new CheckoutFault(validated.error);
    const { charge, submit, view } = validated.value;
    if (!submit) return view;
    try {
      const result = await this.gateway.submit(charge, input);
      return await this.repository.finalize(charge, result);
    } catch {
      // A timeout or local persistence failure does not prove the charge failed.
      return this.repository.uncertain(charge);
    }
  }
  async reconcile(id: string, token: string, reference: string) {
    const { charge, view } = await this.repository.transaction(id, token, reference);
    if (view.status !== 'PENDING' || !view.providerId) return view;
    try { return await this.repository.finalize(charge, await this.gateway.lookup(view.providerId)); }
    catch { return view; }
  }
  async status(id: string, token: string, reference: string) { return (await this.repository.transaction(id, token, reference)).view; }
}
