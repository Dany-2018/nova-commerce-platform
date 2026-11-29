import { PrismaProductRepository } from './prisma-product.repository';
import type { PrismaService } from '../../../shared/infrastructure/prisma.service';
const product = { id: '1', sku: 'P1', name: 'Headphones', description: 'Audio', imageUrl: '/products/a.webp', priceCents: 10000, currency: 'COP' };
test('filters active products and maps available stock', async () => {
  const findMany = jest.fn().mockResolvedValue([{ ...product, inventory: { stock: 4, reserved: 1 } }, { ...product, inventory: null }]);
  const findFirst = jest.fn().mockResolvedValueOnce({ ...product, inventory: { stock: 1, reserved: 0 } }).mockResolvedValueOnce(null);
  const service = { client: { product: { findMany, findFirst } } } as unknown as PrismaService;
  const repository = new PrismaProductRepository(service);
  expect(await repository.list()).toEqual([{ ...product, availableStock: 3 }, { ...product, availableStock: 0 }]);
  expect(findMany).toHaveBeenCalledWith({ where: { active: true }, include: { inventory: true }, orderBy: { name: 'asc' } });
  expect(await repository.findById('1')).toEqual({ ...product, availableStock: 1 });
  expect(findFirst).toHaveBeenCalledWith({ where: { id: '1', active: true }, include: { inventory: true } });
  expect(await repository.findById('2')).toBeNull();
});
