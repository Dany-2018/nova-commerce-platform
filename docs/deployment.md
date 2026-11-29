# Deployment

The Docker image serves the built React SPA and NestJS API from one origin. PostgreSQL remains a separate persistent service. No payment secrets are passed during image builds; set them in the runtime environment only. The deployment is limited to the assigned Sandbox.

- Application: `/`
- API catalog: `/api/v1/products`
- Health: `/health`
- OpenAPI: `/docs` and `/docs-json`

The startup script applies versioned migrations and an idempotent product seed before listening. This demo uses one application instance. It retains build-time dependencies in the runtime image to run the pinned Prisma CLI; a production deployment should use a separate migration job and a smaller runtime image. Never run a database reset on the deployed database.

## Render contingency

Use the repository's `render.yaml` as a Blueprint, enter the requested Sandbox values only in Render's secret settings, review the plans and costs, and create the services. The database is restricted to private network connections. The free service may cold-start; the free database expires after 30 days. Confirm the reviewer will have access throughout evaluation. If AWS is mandatory, deploy this same container to AWS with a separate PostgreSQL service and HTTPS ingress instead.

## Verification

Run the local frontend/backend test suites; verify the deployed health, catalog, Swagger, browser checkout, consent links, approval, decline, refresh recovery and database persistence. Confirm no secrets are tracked or embedded in assets. CI uses mocked provider calls and an isolated PostgreSQL database; it does not contact the shared payment Sandbox. Never enter real payment card details.
