#!/usr/bin/env bash
set -euo pipefail
cd "${1:-$HOME/Projects/nova-commerce-platform}"
[[ -d .git ]] || { echo 'Expected an initialized Git repository'; exit 1; }
[[ ! -e apps/frontend && ! -e apps/backend ]] || { echo 'Apps already exist; refusing to overwrite them.'; exit 1; }
node -e 'if (+process.versions.node.split(".")[0]!==22) process.exit(1)' || { echo 'Activate Node 22 first (nvm use 22)'; exit 1; }
mkdir -p apps/frontend/src apps/backend/src apps/backend/prisma docs/architecture docs/adr docs/testing infrastructure .github/workflows
cat >> .gitignore <<'EOF'
node_modules/
dist/
build/
coverage/
.env
.env.*
!.env.example
.DS_Store
*.log
.idea/
.vscode/
*.tfstate
*.tfstate.*
.terraform/
*.tfvars
*.pem
*.key
secrets/
*.pdf
src/generated/prisma/
playwright-report/
test-results/
EOF
printf '22\n' > .nvmrc
if [[ ! -f README.md ]]; then printf '# NOVA Commerce\n\nA sandbox commerce and payment platform.\n\nDevelopment in progress.\n' > README.md; fi
cat > apps/frontend/package.json <<'EOF'
{"name":"nova-frontend","version":"0.1.0","private":true,"type":"module","scripts":{"dev":"vite","build":"tsc --noEmit && vite build","test":"jest --runInBand","test:cov":"jest --runInBand --coverage"}}
EOF
cat > apps/frontend/tsconfig.json <<'EOF'
{"compilerOptions":{"target":"ES2022","lib":["ES2022","DOM","DOM.Iterable"],"module":"ESNext","moduleResolution":"Bundler","jsx":"react-jsx","strict":true,"esModuleInterop":true,"skipLibCheck":true,"noEmit":true,"types":["vite/client","jest","@testing-library/jest-dom"]},"include":["src","vite.config.ts"]}
EOF
cat > apps/frontend/vite.config.ts <<'EOF'
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://127.0.0.1:3000', '/health': 'http://127.0.0.1:3000' } } });
EOF
cat > apps/frontend/jest.config.cjs <<'EOF'
module.exports = { testEnvironment: 'jsdom', roots: ['<rootDir>/src'], transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'CommonJS', moduleResolution: 'Node', jsx: 'react-jsx', esModuleInterop: true } }] }, setupFilesAfterEnv: ['@testing-library/jest-dom'], collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.tsx', '!src/**/*.test.{ts,tsx}'], coverageThreshold: { global: { branches: 81, functions: 81, lines: 81, statements: 81 } } };
EOF
cat > apps/frontend/index.html <<'EOF'
<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>NOVA Commerce</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>
EOF
cat > apps/frontend/src/store.ts <<'EOF'
import { configureStore, createSlice } from '@reduxjs/toolkit';
const checkout = createSlice({ name: 'checkout', initialState: { step: 'catalog' }, reducers: {} });
export const store = configureStore({ reducer: { checkout: checkout.reducer } });
export type RootState = ReturnType<typeof store.getState>;
EOF
cat > apps/frontend/src/App.tsx <<'EOF'
import { useSelector } from 'react-redux';
import type { RootState } from './store';
export default function App() {
  const step = useSelector((state: RootState) => state.checkout.step);
  return <main><h1>NOVA Commerce</h1><p>Sandbox storefront</p><p>Current step: {step}</p></main>;
}
EOF
cat > apps/frontend/src/main.tsx <<'EOF'
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { store } from './store';
createRoot(document.getElementById('root')!).render(<React.StrictMode><Provider store={store}><App /></Provider></React.StrictMode>);
EOF
cat > apps/frontend/src/App.test.tsx <<'EOF'
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import App from './App';
import { store } from './store';
test('renders the initial catalog step from Redux', () => {
  render(<Provider store={store}><App /></Provider>);
  expect(screen.getByRole('heading', { name: 'NOVA Commerce' })).toBeInTheDocument();
  expect(screen.getByText('Current step: catalog')).toBeInTheDocument();
});
EOF
cat > apps/backend/package.json <<'EOF'
{"name":"nova-backend","version":"0.1.0","private":true,"scripts":{"build":"tsc -p tsconfig.build.json","start":"node dist/main.js","start:dev":"nest start --watch","test":"jest --runInBand","test:cov":"jest --runInBand --coverage"}}
EOF
cat > apps/backend/tsconfig.json <<'EOF'
{"compilerOptions":{"target":"ES2022","module":"CommonJS","moduleResolution":"Node","outDir":"dist","rootDir":"src","strict":true,"experimentalDecorators":true,"emitDecoratorMetadata":true,"esModuleInterop":true,"skipLibCheck":true},"include":["src/**/*.ts"]}
EOF
cat > apps/backend/tsconfig.build.json <<'EOF'
{"extends":"./tsconfig.json","exclude":["node_modules","dist","**/*.spec.ts"]}
EOF
cat > apps/backend/nest-cli.json <<'EOF'
{"collection":"@nestjs/schematics","sourceRoot":"src","compilerOptions":{"deleteOutDir":true,"tsConfigPath":"tsconfig.build.json"}}
EOF
cat > apps/backend/jest.config.cjs <<'EOF'
module.exports = { testEnvironment: 'node', roots: ['<rootDir>/src'], testRegex: '\\.spec\\.ts$', transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] }, collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.spec.ts', '!src/generated/**'], coverageThreshold: { global: { branches: 81, functions: 81, lines: 81, statements: 81 } } };
EOF
cat > apps/backend/src/app.module.ts <<'EOF'
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
@Module({ controllers: [HealthController] })
export class AppModule {}
EOF
cat > apps/backend/src/health.controller.ts <<'EOF'
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  getHealth() { return { status: 'ok' }; }
}
EOF
cat > apps/backend/src/main.ts <<'EOF'
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  const config = new DocumentBuilder().setTitle('NOVA Commerce API').setVersion('1.0').build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000));
}
void bootstrap();
EOF
cat > apps/backend/src/health.controller.spec.ts <<'EOF'
import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { HealthController } from './health.controller';
import request from 'supertest';
test('reports health through HTTP', async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  expect(module.get(HealthController).getHealth()).toEqual({ status: 'ok' });
  const app = module.createNestApplication();
  await app.init();
  try { await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' }); }
  finally { await app.close(); }
});
EOF
cat > apps/backend/prisma/schema.prisma <<'EOF'
generator client {
  provider = "prisma-client"
  output = "../src/generated/prisma"
  moduleFormat = "cjs"
}
datasource db {
  provider = "postgresql"
}
EOF
cat > apps/backend/prisma.config.ts <<'EOF'
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';
export default defineConfig({ schema: 'prisma/schema.prisma', migrations: { path: 'prisma/migrations' }, datasource: { url: env('DATABASE_URL') } });
EOF
cat > apps/backend/.env.example <<'EOF'
DATABASE_URL=postgresql://LOCAL_USER@localhost:5432/nova_commerce?schema=public
TEST_DATABASE_URL=postgresql://LOCAL_USER@localhost:5432/nova_commerce_test?schema=public
PAYMENT_API_BASE_URL=https://api-sandbox.co.uat.wompi.dev/v1
PAYMENT_PUBLIC_KEY=
PAYMENT_PRIVATE_KEY=
PAYMENT_INTEGRITY_SECRET=
PAYMENT_EVENTS_SECRET=
PORT=3000
EOF
sed "s/LOCAL_USER/$(id -un)/g" apps/backend/.env.example > apps/backend/.env
printf '\nInstalling frontend dependencies...\n'
(cd apps/frontend && npm install --save-exact react@19 react-dom@19 @reduxjs/toolkit@2 react-redux@9 react-router-dom@7 react-hook-form@7 @hookform/resolvers@5 zod@4 lucide-react && npm install -D --save-exact vite@7 @vitejs/plugin-react@5 typescript@5.9 @types/react@19 @types/react-dom@19 @types/node@22 jest@29 ts-jest@29 @types/jest@29 jest-environment-jsdom@29 @testing-library/react @testing-library/jest-dom @testing-library/user-event)
printf '\nInstalling backend dependencies...\n'
(cd apps/backend && npm install --save-exact @nestjs/common@11 @nestjs/core@11 @nestjs/platform-express@11 @nestjs/config@4 @nestjs/swagger@11 @nestjs/throttler@6 reflect-metadata rxjs helmet class-validator class-transformer dotenv @prisma/client@7 @prisma/adapter-pg@7 pg@8 && npm install -D --save-exact @nestjs/cli@11 @nestjs/testing@11 typescript@5.9 @types/node@22 @types/pg@8 jest@29 ts-jest@29 @types/jest@29 supertest @types/supertest prisma@7)
(cd apps/frontend && npm run build && npm run test:cov)
(cd apps/backend && npm run build && npm run test:cov && npx --no-install prisma --version)
printf '\nFoundation verification finished. Review git status before committing. Prisma schema is intentionally not migrated yet.\n'
git status --short
