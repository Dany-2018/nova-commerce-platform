# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY apps/frontend/package.json apps/frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim AS backend
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY apps/backend/package.json apps/backend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY apps/backend/ ./
# Prisma config requires a URL at generation time; this placeholder is not a secret and is never contacted.
RUN DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder npm run db:generate && npm run build

FROM node:22-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production PORT=10000 FRONTEND_DIST=/app/public
COPY --from=backend --chown=node:node /build/package.json /build/package-lock.json ./
# Keep the Prisma CLI for versioned migrations at startup. See deployment notes.
COPY --from=backend --chown=node:node /build/node_modules ./node_modules
COPY --from=backend --chown=node:node /build/dist ./dist
COPY --from=backend --chown=node:node /build/prisma ./prisma
COPY --from=backend --chown=node:node /build/prisma.config.ts ./prisma.config.ts
COPY --from=frontend --chown=node:node /build/dist ./public
COPY --chown=node:node infrastructure/start-container.sh ./start-container.sh
USER node
EXPOSE 10000
CMD ["sh", "./start-container.sh"]
