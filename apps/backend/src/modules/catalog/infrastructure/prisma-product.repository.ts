import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/infrastructure/prisma.service';
import { ProductRepository } from '../domain/product.repository';
import { availableStock, ProductView } from '../domain/product';
type ProductRow = Omit<ProductView, 'availableStock'> & { inventory: { stock: number; reserved: number } | null };
function toView(row: ProductRow): ProductView {
  return { id: row.id, sku: row.sku, name: row.name, description: row.description, imageUrl: row.imageUrl,
    priceCents: row.priceCents, currency: row.currency, availableStock: row.inventory ? availableStock(row.inventory.stock, row.inventory.reserved) : 0 };
}
@Injectable()
export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaService) {}
  async list(): Promise<ProductView[]> {
    const rows = await this.prisma.client.product.findMany({ where: { active: true }, include: { inventory: true }, orderBy: { name: 'asc' } });
    return rows.map(toView);
  }
  async findById(id: string): Promise<ProductView | null> {
    const row = await this.prisma.client.product.findFirst({ where: { id, active: true }, include: { inventory: true } });
    return row ? toView(row) : null;
  }
}
