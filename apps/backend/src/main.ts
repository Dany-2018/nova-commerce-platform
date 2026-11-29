import { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { permissionsPolicy, checkoutNoStore } from './shared/infrastructure/security-headers';
import { AppModule } from './app.module';
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(helmet({ contentSecurityPolicy: { directives: { connectSrc: ["'self'", 'https://api-sandbox.co.uat.wompi.dev'] } } }));
  app.use(permissionsPolicy);
  app.use('/api/v1/checkouts', checkoutNoStore);
  // The deployed SPA and REST API share the same HTTPS origin.
  if (process.env.FRONTEND_DIST) {
    const directory = resolve(process.env.FRONTEND_DIST);
    if (!existsSync(resolve(directory, 'index.html'))) throw new Error('Frontend build not found');
    app.useStaticAssets(directory, { index: 'index.html', redirect: false });
  }
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  const config = new DocumentBuilder().setTitle('NOVA Commerce API').setVersion('1.0').build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
}
void bootstrap();
