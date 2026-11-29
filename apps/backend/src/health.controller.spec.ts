import { PrismaService } from './shared/infrastructure/prisma.service';
import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { HealthController } from './health.controller';
import request from 'supertest';
test('reports health through HTTP', async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(PrismaService).useValue({}).compile();
  expect(module.get(HealthController).getHealth()).toEqual({ status: 'ok' });
  const app = module.createNestApplication();
  await app.init();
  try { await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' }); }
  finally { await app.close(); }
});
