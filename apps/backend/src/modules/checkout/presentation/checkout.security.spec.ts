import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../app.module';
import { PrismaService } from '../../../shared/infrastructure/prisma.service';
import { checkoutNoStore, permissionsPolicy } from '../../../shared/infrastructure/security-headers';
import { CheckoutUseCases } from '../application/checkout.use-cases';

const id = '00000000-0000-4000-8000-000000000001';
const create = jest.fn().mockResolvedValue({ id });
let app: INestApplication;
beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useValue({})
    .overrideProvider(CheckoutUseCases).useValue({ create })
    .compile();
  app = module.createNestApplication();
  app.use(permissionsPolicy);
  app.use('/api/v1/checkouts', checkoutNoStore);
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
});
afterAll(async () => { if (app) await app.close(); });

test('protects private responses, limits checkout creation and leaves health accessible', async () => {
  const http = request(app.getHttpServer());
  await http.get('/health').expect(200).expect('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=()');
  await http.get('/api/v1/checkouts/' + id).expect(401).expect('Cache-Control', 'no-store');
  for (let i = 0; i < 30; i++) {
    await http.post('/api/v1/checkouts').send({ productId: id }).expect(201).expect('Cache-Control', 'no-store');
  }
  await http.post('/api/v1/checkouts').send({ productId: id }).expect(429).expect('Cache-Control', 'no-store');
  expect(create).toHaveBeenCalledTimes(30);
  await http.get('/health').expect(200);
});
