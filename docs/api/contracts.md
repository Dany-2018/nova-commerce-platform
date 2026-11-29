# Checkout API contracts

Base URL: `https://nova-commerce-platform.onrender.com`. Use only fictional Sandbox card and customer data. Swagger and OpenAPI JSON are exposed at `/docs` and `/docs-json`. The accompanying Postman collection intentionally performs only read-only smoke requests by default.

## Create checkout

`POST /api/v1/checkouts` (201)

```json
{"productId":"<UUID from GET /api/v1/products>"}
```

Response contains `checkout` and `token`. Keep the token private. All subsequent checkout operations use `x-checkout-token: <token>`.

## Delivery summary

`POST /api/v1/checkouts/:id/summary` (200)

```json
{"name":"Demo Buyer","email":"buyer@example.com","phone":"3000000000","address":"Calle 100 # 15-20","city":"Bogota","department":"Cundinamarca"}
```

Returns checkout details and calculated `amounts` (subtotalCents, baseFeeCents, deliveryFeeCents, totalCents, currency). Never trust prices supplied by the browser. GET payment-config provides consent tokens and public Sandbox configuration.

## Confirm payment

`POST /api/v1/checkouts/:id/pay` (202)

```json
{
  "cardToken": "<token obtained directly from assigned Sandbox>",
  "installments": 1,
  "expectedTotalCents": 20690000,
  "idempotencyKey": "<new UUID v4 for this operation>",
  "acceptanceToken": "<provider terms token>",
  "personalAuthToken": "<provider personal data token>",
  "acceptedTerms": true,
  "acceptedPersonalData": true
}
```

The amount above is an example for Buds Air only. Reuse the same key and identical payload only for replay of the same operation; do not initiate another charge while the outcome is uncertain. HTTP 202 does not itself mean approval; inspect the returned payment status. The response includes reference, status, submissionStatus, providerId, deliveryCreated and amount fields.

## Recover and reconcile

- `GET /api/v1/checkouts/:id` returns the checkout and latest transaction.
- `GET /api/v1/checkouts/:id/transactions/:reference` returns persisted payment state.
- `POST /api/v1/checkouts/:id/transactions/:reference/reconcile` checks pending status with the provider when a provider ID exists.

## Errors

| HTTP | Example meaning |
|---|---|
| 400 | Invalid DTO or identifier |
| 401 | Missing or malformed session token |
| 404 | Product, checkout or transaction not found (including unmatched well-formed session token) |
| 409 | Out of stock, changed price or checkout conflict |
| 410 | Expired draft mutation |
| 422 | Invalid amount or missing consent |
| 503 | Provider configuration or availability error |

Domain faults expose a stable `code`. Validation errors may use the standard NestJS error body. Payment submission uncertainty is represented by persisted pending state, not automatically classified as a declined card.
