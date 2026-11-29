# NOVA Commerce

[![Quality gates](https://github.com/Dany-2018/nova-commerce-platform/actions/workflows/quality.yml/badge.svg)](https://github.com/Dany-2018/nova-commerce-platform/actions/workflows/quality.yml)

A mobile-oriented commerce demo featuring credit-card checkout, transactional inventory and delivery creation. Built with React, Redux Toolkit, NestJS, TypeScript, Prisma and PostgreSQL. Payments use the assigned Wompi UAT Sandbox only; no real money or real card details should be used.

## Live demo

| Resource | URL |
|---|---|
| Store | https://nova-commerce-platform.onrender.com |
| Health | https://nova-commerce-platform.onrender.com/health |
| Product API | https://nova-commerce-platform.onrender.com/api/v1/products |
| Swagger UI | https://nova-commerce-platform.onrender.com/docs |
| OpenAPI JSON | https://nova-commerce-platform.onrender.com/docs-json |
| Postman | [Read-only smoke test collection](docs/api/nova-commerce.postman_collection.json) |
| CI | [GitHub Actions](https://github.com/Dany-2018/nova-commerce-platform/actions) |

The free cloud instance may take 50 seconds or more to respond after inactivity. The free database has a limited retention period; see [deployment notes](docs/deployment.md). The current deployment is on Render, not AWS.

## Features and business flow

1. Browse four fictional products and their available stock.
2. Open a modal and enter fictional card and delivery data. The form validates Luhn checksum, expiration, CVC, installments and delivery fields; the UI displays the detected card brand as text.
3. Review server-calculated amounts and accept the provider's terms and personal data authorization.
4. Tokenize the fictional card directly with the Sandbox. The API reserves inventory and creates a local PENDING payment before submitting the charge to the provider.
5. Display the payment result and return to the refreshed catalog. Approval confirms the reservation, decrements physical stock and creates a delivery. A terminal non-approved status releases the reservation and creates no delivery.

The checkout is restored after a same-tab reload using an opaque session token and the server's persisted state. Card fields must be re-entered if required; PAN and CVC are not persisted in Redux, browser storage or PostgreSQL.

## Architecture

```mermaid
flowchart LR
    Browser[React SPA + Redux Toolkit] -->|Same-origin REST| HTTP[NestJS controllers / DTOs]
    HTTP --> UC[Catalog and checkout use cases]
    UC --> Domain[Domain rules / Result and ROP]
    UC --> Ports[Repository and payment ports]
    Repo[Prisma repositories] -. implements .-> Ports
    Gateway[Sandbox gateway] -. implements .-> Ports
    Repo --> PG[(PostgreSQL 16)]
    Gateway --> Sandbox[Wompi UAT Sandbox]
    Browser -->|Fictional card tokenization| Sandbox
```

Controllers translate HTTP input and domain faults; application use cases orchestrate ports; infrastructure adapters implement persistence and provider calls. The `Result` abstraction and `flatMapAsync` compose validation steps; infrastructure exceptions are handled at use-case and HTTP boundaries. See [architecture and payment sequence](docs/architecture/overview.md) for design decisions and limitations.

### Data model

```mermaid
erDiagram
    Product ||--o| Inventory : has
    Product ||--o{ Checkout : selected
    Customer o|--o{ Checkout : identifies
    Checkout ||--o{ Transaction : attempts
    Customer ||--o{ Transaction : pays
    Product ||--o{ Transaction : purchased
    Transaction ||--o| InventoryReservation : reserves
    Product ||--o{ InventoryReservation : allocated
    Transaction ||--o| Delivery : fulfills
    Customer ||--o{ Delivery : receives
```

Amounts use integer COP minor units. `availableStock = stock - reserved`. The database enforces nonnegative stock, valid amounts and uniqueness of active payments, reservations and deliveries. See [data model](docs/architecture/data-model.md).

## Local development

Prerequisites: Git, Node.js 22, npm and PostgreSQL 16. Use separate development and test databases. Docker is optional for local development.

```bash
git clone https://github.com/Dany-2018/nova-commerce-platform.git
cd nova-commerce-platform
# If using nvm:
nvm use 22
createdb nova_commerce
createdb nova_commerce_test
```

If the databases already exist, skip their creation. Set connection strings for your local PostgreSQL role and authentication configuration. For example, on a local instance using the current OS user:

```bash
cd apps/backend
cp .env.example .env
```

Edit `.env` locally. Never commit it or the payment credentials.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Development PostgreSQL connection string |
| `TEST_DATABASE_URL` | Isolated local `nova_commerce_test` connection string |
| `PAYMENT_API_BASE_URL` | `https://api-sandbox.co.uat.wompi.dev/v1` |
| `PAYMENT_PUBLIC_KEY` | Assigned Sandbox public key |
| `PAYMENT_PRIVATE_KEY` | Assigned Sandbox private key; server only |
| `PAYMENT_INTEGRITY_SECRET` | Assigned Sandbox integrity secret; server only |
| `PAYMENT_EVENTS_SECRET` | Assigned events secret; reserved for future webhook support |
| `PORT` | Local backend port, `3000` |

Use the credentials provided through the hiring process; they are intentionally omitted from the repository.

```bash
# apps/backend, after configuring .env
npm ci
npm run db:generate
npm run build
npm run db:migrate
npm run db:seed
npm run start:dev
```

In a second terminal, from the repository root:

```bash
cd apps/frontend
npm ci
npm run dev
```

Open http://localhost:5173. The Vite development proxy forwards `/api` and `/health` to port 3000. The backend exposes Swagger at http://localhost:3000/docs and the OpenAPI document at http://localhost:3000/docs-json. The seed is idempotent and does not reset existing stock.

## REST API

All commerce endpoints use `/api/v1`; health is intentionally unprefixed. The session token returned by checkout creation is required as `x-checkout-token` for private checkout operations.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Process health |
| GET | `/api/v1/products` | Active products and available stock |
| GET | `/api/v1/products/:id` | Product details |
| GET | `/api/v1/products/:id/stock` | Available units |
| GET | `/api/v1/checkouts/payment-config` | Public Sandbox configuration and consent links |
| POST | `/api/v1/checkouts` | Create checkout and session token |
| GET | `/api/v1/checkouts/:id` | Recover checkout and latest transaction |
| POST | `/api/v1/checkouts/:id/summary` | Persist customer and delivery information, return authoritative total |
| POST | `/api/v1/checkouts/:id/pay` | Prepare, submit and settle payment; HTTP 202 |
| GET | `/api/v1/checkouts/:id/transactions/:reference` | Read persisted payment state |
| POST | `/api/v1/checkouts/:id/transactions/:reference/reconcile` | Reconcile a pending payment with known provider ID |

Customer and delivery information is scoped to a checkout, not exposed as public lists. See [API contracts](docs/api/contracts.md) for sample payloads and errors.

## Quality gates

Recorded local test results (November 29, 2026):

| Suite | Statements | Branches | Functions | Lines | Tests passed |
|---|---:|---:|---:|---:|---:|
| Backend unit | 100% | 100% | 100% | 100% | 94 |
| Frontend unit | 96.72% | 95.16% | 98.46% | 100% | 28 |
| PostgreSQL integration | — | — | — | — | 3 |

Total: **125 successful tests** across separate runs. Jest enforces an 81% global threshold for each metric in both applications. Coverage excludes test files, generated Prisma client and application entry points; percentages refer to the configured instrumentation scope. Both runtime dependency audits reported zero vulnerabilities at the time of testing, not a guarantee of absence of security defects.

```bash
# Run in each application directory
npm run build
npm run test:cov
npm audit --omit=dev
```

For real database integration tests, see [testing and reproducibility](docs/testing/quality.md). GitHub Actions runs both quality gates and the isolated PostgreSQL suite. The first cloud deployment and quality workflow succeeded for commit `ce0cd8d`.

## Payment consistency and security

- Amounts are recalculated on the server; client totals must match. Provider responses must match the local reference, currency and amount.
- Local payment creation and stock reservation occur in a single database transaction before the external charge.
- A unique idempotency key scoped to each checkout, payload fingerprint, checkout lock and partial unique index prevent duplicate active payments. Finalization locks the transaction and creates at most one delivery.
- The browser sends fictional card data directly to the assigned HTTPS Sandbox; the backend receives the resulting card token, not the raw PAN or CVC. The provider integrity signature is generated server-side.
- Session tokens are random 32-byte values, stored as SHA-256 hashes in the database; the browser stores the opaque token in sessionStorage. DTO allowlisting, parameterized queries, Helmet and a restricted connection CSP provide additional controls.
- No provider secrets are built into frontend assets. Only the public key and consent data are exposed by the payment-config endpoint.

## Deployment

The multi-stage Docker build packages the React static assets and compiled NestJS service behind a single HTTPS origin. Render Blueprint provisions a web service and an independent PostgreSQL instance. The container applies migrations and an idempotent seed at startup. See [deployment instructions](docs/deployment.md).

## Known limitations and production evolution

This is a Sandbox hiring exercise, not a production payment system. It intentionally supports one product unit per checkout. When a provider response is lost before its ID is persisted, the transaction stays pending/unknown; no blind payment retry is made. Automatic lookup by merchant reference, authenticated webhooks, reservation recovery, distributed rate limiting, abuse prevention, PII retention/deletion, robust monitoring and a hardened session model are future work. Direct browser tokenization is used; PCI DSS compliance is not claimed. The free deployment may cold-start; AWS has not been deployed. See [architecture notes](docs/architecture/overview.md) for trade-offs.

## Repository layout

```text
apps/
  frontend/                  React, Redux Toolkit, Vite, Jest
  backend/
    prisma/                  Schema, migrations and seed
    src/modules/catalog/      Catalog domain, use cases, adapters and controllers
    src/modules/checkout/     Payment and inventory orchestration
    src/shared/               Shared Result and Prisma infrastructure
.github/workflows/            CI quality gates
infrastructure/              Container startup
docs/                        Architecture, API and testing notes
Dockerfile                    Multi-stage build
render.yaml                   Cloud Blueprint
```

See [HTTP security verification](docs/testing/security.md) for the targeted HTTP checks, in-memory throttling and remaining limitations.
