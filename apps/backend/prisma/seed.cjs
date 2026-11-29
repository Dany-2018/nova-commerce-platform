require('dotenv/config');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('../dist/generated/prisma/client.js');
const products = [
  { sku: 'NOVA-SOUND-PRO', name: 'NOVA Sound Pro', description: 'Wireless over-ear headphones with comfortable cushioning and balanced audio.', priceCents: 34990000, imageUrl: '/products/sound-pro.webp', stock: 12 },
  { sku: 'NOVA-WATCH-X', name: 'NOVA Watch X', description: 'A sleek smartwatch for everyday activity and notifications.', priceCents: 44990000, imageUrl: '/products/watch-x.webp', stock: 8 },
  { sku: 'NOVA-BUDS-AIR', name: 'NOVA Buds Air', description: 'Compact wireless earbuds with a portable charging case.', priceCents: 18990000, imageUrl: '/products/buds-air.webp', stock: 15 },
  { sku: 'NOVA-PULSE', name: 'NOVA Pulse', description: 'Portable wireless speaker with a minimalist design.', priceCents: 25990000, imageUrl: '/products/pulse.webp', stock: 10 },
];
async function run() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    await prisma.$transaction(async (tx) => {
      for (const { stock, ...data } of products) {
        const product = await tx.product.upsert({ where: { sku: data.sku }, create: data, update: {} });
        await tx.inventory.upsert({ where: { productId: product.id }, create: { productId: product.id, stock }, update: {} });
      }
    });
    console.log(`Seed complete: ${products.length} demo products ensured; existing inventory preserved.`);
  } finally { await prisma.$disconnect(); }
}
run().catch((error) => { console.error('Seed failed:', error.code || error.name); process.exitCode = 1; });
