import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CatalogModule } from '../catalog.module';
import { PRODUCT_REPOSITORY } from '../domain/product.repository';
import { PrismaService } from '../../../shared/infrastructure/prisma.service';
const id = '6c6a4b72-73ce-4f27-8a19-f835f7c038cb';
const missing = '6c6a4b72-73ce-4f27-8a19-f835f7c038cc';
const product = { id, sku: 'P1', name: 'Headphones', description: 'Audio', imageUrl: '/products/a.webp', priceCents: 10000, currency: 'COP', availableStock: 2 };
test('catalog endpoints, stock, invalid IDs and missing products', async () => {
  const repository = { list: jest.fn().mockResolvedValue([product]), findById: jest.fn(async (key: string) => key === id ? product : null) };
  const module = await Test.createTestingModule({ imports: [CatalogModule] }).overrideProvider(PrismaService).useValue({}).overrideProvider(PRODUCT_REPOSITORY).useValue(repository).compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  try {
    await request(app.getHttpServer()).get('/api/v1/products').expect(200, [product]);
    await request(app.getHttpServer()).get(`/api/v1/products/${id}`).expect(200, product);
    await request(app.getHttpServer()).get(`/api/v1/products/${id}/stock`).expect(200, { productId: id, availableStock: 2 });
    await request(app.getHttpServer()).get(`/api/v1/products/${missing}`).expect(404);
    await request(app.getHttpServer()).get(`/api/v1/products/${missing}/stock`).expect(404);
    await request(app.getHttpServer()).get('/api/v1/products/invalid').expect(400);
  } finally { await app.close(); }
});
