# Testing and reproducibility

## Recorded results — 2026-11-29

Backend: 11 unit suites, 94 tests, 100% statements/branches/functions/lines in configured scope. Frontend: 3 suites, 28 tests, 96.72% statements, 95.16% branches, 98.46% functions, 100% lines. The optional PostgreSQL integration suite ran separately: 3 tests passed. GitHub Actions quality workflow succeeded on commit `ce0cd8d`. Both application runtime dependency audits reported zero vulnerabilities locally. These are recorded results, not a claim that every future commit passes.

## Isolated integration tests

Create a local PostgreSQL database named `nova_commerce_test`. Set `TEST_DATABASE_URL` in `apps/backend/.env` to that database, distinct from `DATABASE_URL`. The integration suite checks the database name and local host and refuses to run against a non-isolated configuration.

From `apps/backend` after `npm ci` and `npm run db:generate`:

```bash
node --env-file=.env -e 'const {spawnSync}=require("node:child_process"); const u=new URL(process.env.TEST_DATABASE_URL); if(u.pathname!=="/nova_commerce_test"||!["localhost","127.0.0.1","[::1]"].includes(u.hostname)||u.href===new URL(process.env.DATABASE_URL).href) throw Error("Unsafe test database"); const r=spawnSync("npm",["run","db:migrate"],{env:{...process.env,DATABASE_URL:u.href},stdio:"inherit"}); process.exit(r.status??1)'
NOVA_RUN_DB_TESTS=1 node --env-file=.env node_modules/jest/bin/jest.js --runInBand --testPathPattern=prisma-checkout.integration.spec.ts
```

The three scenarios verify concurrent reservations of the last unit, concurrent replay with duplicate finalization, and terminal decline without delivery. These tests do not contact the external provider.

## Manual verification evidence

Local live Sandbox approval was observed for Buds Air: total COP 206,900, APPROVED, ACKNOWLEDGED, reservation CONFIRMED, delivery CREATED, stock 15 to 14, reserved 0. No customer information or payment reference is included here.

Public deployment: Render Live, commit `ce0cd8d`; `/health` returned status ok, product API returned all four products, and payment-config provided both consent tokens and public key. A full external approval and decline on the public site, same-tab refresh, consent links, mobile viewport, browser compatibility and security header audit should be verified before delivery. Record outcomes only after observing them. Use only fictional data and never capture raw cards, tokens or secrets in screenshots.
