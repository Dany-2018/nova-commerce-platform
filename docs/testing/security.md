# HTTP security verification

Initial deployed smoke test (2026-11-29): HTTPS 200, HSTS, restricted CSP, frame protection, MIME protection, no-referrer, COOP and CORP were present; X-Powered-By was absent. Health and OpenAPI returned 200. Missing/malformed checkout credentials returned 401; malformed UUID and invalid creation payload returned 400. Swagger UI was manually confirmed. This is a targeted verification, not an OWASP certification or penetration test.

The subsequent hardening adds a Permissions-Policy disabling unused browser features, `Cache-Control: no-store` on checkout responses (including errors), and NestJS in-memory throttling on checkout routes: default 120 requests/minute per route and tracker, creation 30/minute, payment submission 15/minute. Health and catalog are unaffected. The tracker uses the default request IP without trusting arbitrary forwarded headers. Behind a reverse proxy, clients can share a bucket; limits reset on process restart and are not distributed. Production requires a verified trusted proxy chain, gateway or distributed rate limiting, authenticated abuse controls and monitoring.

The local HTTP regression suite uses a mocked checkout use case and does not call the payment provider or mutate the database. Run `npm run test:cov` from `apps/backend` to verify. After cloud deployment, confirm Permissions-Policy and no-store using normal requests; do not flood the shared Sandbox or production service.

Remaining work includes independent security assessment, token revocation/expiry for reads, PII retention, encrypted tokenization if required, authenticated webhook reconciliation and recovery of unknown submissions. No PCI DSS or full OWASP compliance is claimed.
