import { PrismaService } from './prisma.service';
jest.mock('../../generated/prisma/client', () => ({ PrismaClient: jest.fn().mockImplementation(() => ({ $disconnect: jest.fn().mockResolvedValue(undefined) })) }));
jest.mock('@prisma/adapter-pg', () => ({ PrismaPg: jest.fn() }));
const previous = process.env.DATABASE_URL;
afterEach(() => { if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous; });
test('requires a database URL', () => { delete process.env.DATABASE_URL; expect(() => new PrismaService()).toThrow('DATABASE_URL is required'); });
test('constructs and disconnects a client', async () => {
  process.env.DATABASE_URL = 'postgresql://localhost:5432/test';
  const service = new PrismaService();
  await service.onModuleDestroy();
  expect(service.client.$disconnect).toHaveBeenCalledTimes(1);
});
