import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/infrastructure/prisma.service';
import { calculateAmounts, Charge, CheckoutFault, CustomerInput, fingerprint, PayInput, PaymentView, ProviderResult, sha256 } from '../domain/checkout';
import { CheckoutRepository } from '../domain/ports';
type Tx = Prisma.TransactionClient;
type PaymentRow = Prisma.TransactionGetPayload<{include:{customer:true;delivery:true}}>;
const paymentInclude = { customer: true, delivery: true } as const;
const checkoutInclude = { product: { include: { inventory: true } }, customer: true } as const;
function view(row: PaymentRow): PaymentView { return { reference: row.reference, status: row.status, submissionStatus: row.submissionStatus, providerId: row.providerId, subtotalCents: row.subtotalCents, baseFeeCents: row.baseFeeCents, deliveryFeeCents: row.deliveryFeeCents, totalCents: row.totalCents, currency: row.currency, deliveryCreated: !!row.delivery }; }
function charge(row: PaymentRow): Charge { return { id: row.id, reference: row.reference, totalCents: row.totalCents, currency: row.currency, email: row.customer.email }; }
@Injectable()
export class PrismaCheckoutRepository implements CheckoutRepository {
  constructor(private readonly prisma: PrismaService) {}
  private get db() { return this.prisma.client; }
  private async authorized(db: Tx, id: string, token: string, lock = false) {
    if (lock) await db.$queryRaw`SELECT id FROM "Checkout" WHERE id = ${id}::uuid AND "sessionTokenHash" = ${sha256(token)} FOR UPDATE`;
    const checkout = await db.checkout.findFirst({ where: { id, sessionTokenHash: sha256(token) }, include: checkoutInclude });
    if (!checkout) throw new CheckoutFault('NOT_FOUND');
    return checkout;
  }
  private draft(c: { status: string; expiresAt: Date }) {
    if (c.status !== 'DRAFT') throw new CheckoutFault('CONFLICT');
    if (c.expiresAt.getTime() <= Date.now()) throw new CheckoutFault('EXPIRED');
  }
  private amounts(c: { product: { priceCents: number; currency: string }; quantity: number }) {
    const result = calculateAmounts(c.product.priceCents, c.quantity, c.product.currency);
    if (!result.ok) throw new CheckoutFault(result.error);
    return result.value;
  }
  private snapshot(c: Awaited<ReturnType<PrismaCheckoutRepository['authorized']>>) {
    return { id: c.id, status: c.status, productId: c.productId, quantity: c.quantity, expiresAt: c.expiresAt, customer: c.customer ? { name: c.customer.name, email: c.customer.email, phone: c.customer.phone } : null, address: c.address, city: c.city, department: c.department, amounts: this.amounts(c) };
  }
  async create(productId: string, token: string) {
    const product = await this.db.product.findFirst({ where: { id: productId, active: true }, include: { inventory: true } });
    if (!product) throw new CheckoutFault('NOT_FOUND');
    if (!product.inventory || product.inventory.stock <= product.inventory.reserved) throw new CheckoutFault('OUT_OF_STOCK');
    const c = await this.db.checkout.create({ data: { productId, sessionTokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) }, include: checkoutInclude });
    return this.snapshot(c);
  }
  async get(id: string, token: string) {
    const c = await this.authorized(this.db, id, token);
    const latest = await this.db.transaction.findFirst({ where: { checkoutId: id }, orderBy: { createdAt: 'desc' }, include: paymentInclude });
    return { ...this.snapshot(c), transaction: latest ? view(latest) : null };
  }
  async summary(id: string, token: string, input: CustomerInput) {
    return this.db.$transaction(async (tx) => {
      const c = await this.authorized(tx, id, token, true);
      this.draft(c);
      if (!c.product.active || !c.product.inventory || c.product.inventory.stock <= c.product.inventory.reserved) throw new CheckoutFault('OUT_OF_STOCK');
      const customerData = { name: input.name, email: input.email, phone: input.phone };
      const customer = c.customerId ? await tx.customer.update({ where: { id: c.customerId }, data: customerData }) : await tx.customer.create({ data: customerData });
      const updated = await tx.checkout.update({ where: { id }, data: { customerId: customer.id, address: input.address, city: input.city, department: input.department }, include: checkoutInclude });
      return this.snapshot(updated);
    });
  }
  async prepare(id: string, token: string, input: PayInput) {
    return this.db.$transaction(async (tx) => {
      const c = await this.authorized(tx, id, token, true);
      const existing = await tx.transaction.findUnique({ where: { checkoutId_idempotencyKey: { checkoutId: id, idempotencyKey: input.idempotencyKey } }, include: paymentInclude });
      if (existing) {
        if (existing.requestHash !== fingerprint(input)) throw new CheckoutFault('CONFLICT');
        return { charge: charge(existing), submit: false, view: view(existing) };
      }
      this.draft(c);
      if (!c.customer || !c.address || !c.city || !c.department) throw new CheckoutFault('CONFLICT');
      const amounts = this.amounts(c);
      if (amounts.totalCents !== input.expectedTotalCents) throw new CheckoutFault('PRICE_CHANGED');
      if (!c.product.active) throw new CheckoutFault('OUT_OF_STOCK');
      const reserved = await tx.$executeRaw`UPDATE "Inventory" SET reserved = reserved + ${c.quantity}, "updatedAt" = NOW() WHERE "productId" = ${c.productId}::uuid AND stock - reserved >= ${c.quantity}`;
      if (reserved !== 1) throw new CheckoutFault('OUT_OF_STOCK');
      const row = await tx.transaction.create({ data: { reference: `NOVA-${randomUUID()}`, checkoutId: id, customerId: c.customer.id, productId: c.productId, productSku: c.product.sku, productName: c.product.name, quantity: c.quantity, unitPriceCents: c.product.priceCents, ...amounts, deliveryAddress: c.address, deliveryCity: c.city, deliveryDepartment: c.department, idempotencyKey: input.idempotencyKey, requestHash: fingerprint(input), submissionStatus: 'SUBMITTING', reservation: { create: { productId: c.productId, quantity: c.quantity } } }, include: paymentInclude });
      await tx.checkout.update({ where: { id }, data: { status: 'PAYMENT_PENDING' } });
      return { charge: charge(row), submit: true, view: view(row) };
    });
  }
  async transaction(id: string, token: string, reference: string) {
    await this.authorized(this.db, id, token);
    const row = await this.db.transaction.findFirst({ where: { checkoutId: id, reference }, include: paymentInclude });
    if (!row) throw new CheckoutFault('NOT_FOUND');
    return { charge: charge(row), view: view(row) };
  }
  async uncertain(c: Charge) {
    await this.db.transaction.updateMany({ where: { id: c.id, status: 'PENDING', submissionStatus: 'SUBMITTING' }, data: { submissionStatus: 'UNKNOWN' } });
    return view(await this.db.transaction.findUniqueOrThrow({ where: { id: c.id }, include: paymentInclude }));
  }
  async finalize(c: Charge, result: ProviderResult) {
    if (result.reference !== c.reference || result.amountInCents !== c.totalCents || result.currency !== c.currency) throw new CheckoutFault('PROVIDER_UNAVAILABLE');
    // Persist the provider identifier independently before local settlement.
    await this.db.transaction.updateMany({ where: { id: c.id, status: 'PENDING', OR: [{ providerId: null }, { providerId: result.id }] }, data: { providerId: result.id, submissionStatus: 'ACKNOWLEDGED' } });
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Transaction" WHERE id = ${c.id}::uuid FOR UPDATE`;
      const row = await tx.transaction.findUniqueOrThrow({ where: { id: c.id }, include: paymentInclude });
      if (row.providerId && row.providerId !== result.id) throw new CheckoutFault('PROVIDER_UNAVAILABLE');
      if (row.status !== 'PENDING') return view(row);
      const data = { status: result.status, submissionStatus: 'ACKNOWLEDGED' as const, providerId: result.id };
      if (result.status === 'PENDING') return view(await tx.transaction.update({ where: { id: row.id }, data, include: paymentInclude }));
      const approved = result.status === 'APPROVED';
      const reservation = await tx.inventoryReservation.updateMany({ where: { transactionId: row.id, status: 'RESERVED' }, data: { status: approved ? 'CONFIRMED' : 'RELEASED' } });
      if (reservation.count !== 1) throw new CheckoutFault('CONFLICT');
      await tx.inventory.update({ where: { productId: row.productId }, data: { reserved: { decrement: row.quantity }, ...(approved ? { stock: { decrement: row.quantity } } : {}) } });
      if (approved) await tx.delivery.create({ data: { transactionId: row.id, customerId: row.customerId, address: row.deliveryAddress, city: row.deliveryCity, department: row.deliveryDepartment } });
      await tx.checkout.update({ where: { id: row.checkoutId }, data: { status: approved ? 'COMPLETED' : 'FAILED' } });
      return view(await tx.transaction.update({ where: { id: row.id }, data, include: paymentInclude }));
    });
  }
}
