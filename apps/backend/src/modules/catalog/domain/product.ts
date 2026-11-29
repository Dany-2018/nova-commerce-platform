export interface ProductView {
  id: string;
  sku: string;
  name: string;
  description: string;
  imageUrl: string;
  priceCents: number;
  currency: string;
  availableStock: number;
}
export function availableStock(stock: number, reserved: number): number {
  if (!Number.isSafeInteger(stock) || !Number.isSafeInteger(reserved) || stock < 0 || reserved < 0 || reserved > stock) {
    throw new Error('Invalid inventory state');
  }
  return stock - reserved;
}
