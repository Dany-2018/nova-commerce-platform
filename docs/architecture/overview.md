# Architecture and payment lifecycle

## Context and containers

```mermaid
flowchart LR
  U[Demo shopper] -->|HTTPS| N[NOVA Commerce]
  N -->|Tokenization and payments| W[Wompi UAT Sandbox]
```

```mermaid
flowchart TB
  U[Browser] -->|HTTPS| F
  subgraph R[Render web service - single Docker container]
    F[React static SPA]
    A[NestJS REST API]
    F -->|same origin /api/v1| A
  end
  A -->|Prisma / PostgreSQL protocol| D[(Private PostgreSQL)]
  A -->|Signed charge and lookup| W[Sandbox]
  U -->|Direct fictional card tokenization| W
```

These are C4-inspired context and container views, not a claim of formal C4 tooling. GitHub Actions validates the code independently of the Render deployment. Render builds the image from the committed Dockerfile; it is not configured to wait for CI success before deploying.

## Ports and adapters

`CheckoutUseCases` depends on `CheckoutRepository` and `PaymentGateway`. NestJS injection binds these ports to `PrismaCheckoutRepository` and `SandboxGateway`. `calculateAmounts` and `validatePayment` return typed `Result` values; `flatMapAsync` composes the pre-submission steps. Repository transactions contain storage-specific locking and persistence rules. Domain and application tests use fakes, with separate PostgreSQL integration tests for database invariants.

## Payment sequence

```mermaid
sequenceDiagram
  actor U as Shopper
  participant F as React SPA
  participant A as NestJS API
  participant D as PostgreSQL
  participant W as Sandbox
  U->>F: Select product and enter fictional details
  F->>A: POST checkout and summary
  A->>D: Persist checkout and customer
  A-->>F: Authoritative summary
  F->>A: GET payment-config
  A->>W: GET merchant info
  W-->>A: Consent tokens and links
  A-->>F: Public configuration
  U->>F: Accept consents and confirm
  F->>W: POST card tokenization
  W-->>F: Card token
  F->>A: POST pay (token, expected total, idempotency key)
  A->>D: Lock checkout, reserve stock, create PENDING
  D-->>A: Commit local reference
  A->>W: Signed POST transaction
  alt Approved
    W-->>A: APPROVED + provider ID
    A->>D: Persist ID; lock and settle transaction
    Note over D: Confirm reservation, decrement stock and create delivery atomically
    A-->>F: APPROVED + deliveryCreated
  else Terminal non-approved
    W-->>A: DECLINED / VOIDED / ERROR
    A->>D: Release reservation and mark checkout failed
    A-->>F: Final non-approved result
  else Pending or uncertain
    W-->>A: PENDING or response lost
    A->>D: Preserve reservation and pending payment
    A-->>F: Pending / uncertain state
    Note over F,A: Reconcile by provider ID when available; never blindly resubmit
  end
  F->>A: Refresh catalog
```

## Key trade-offs

| Decision | Rationale | Trade-off |
|---|---|---|
| Single-origin deployment | Avoid cross-origin app/API configuration; portable Docker image | Frontend and API deploy together |
| PostgreSQL reservation | Atomic conditional update under contention; DB constraints | A lost payment response can hold reserved stock |
| Local PENDING first | Durable audit reference before external side effect | Requires reconciliation for uncertain responses |
| Idempotency scoped to checkout | Prevent duplicate active payments and reject changed payload reuse | No new charge on the same non-draft checkout |
| sessionStorage token | Recover same-tab refresh without persisting card information | Accessible to same-origin scripts; not durable across tab closure |
| Direct Sandbox tokenization | Raw card data does not enter the backend | Browser still handles fictional PAN/CVC; no PCI certification claim |
| Migration and seed on startup | Repeatable single-instance demo deployment | Production should use separate migration jobs and least-privilege runtime roles |

## Failure handling and limits

A provider ID is persisted before settlement when the provider response is available. Known-ID pending payments can be looked up through reconciliation. If the response is lost before the ID is persisted, manual investigation or a future verified reference lookup is necessary. No webhook listener, automatic reservation expiry worker, refund workflow, shipping carrier integration or real-money charging is included. Draft checkouts have a 30-minute mutation window; read access is not automatically revoked at that timestamp. A production version should introduce token expiry and revocation, stronger session isolation, PII retention, distributed request throttling, verified webhook signatures and a reconciliation worker. No payment secrets or real customer data should be placed in repository examples.

See [HTTP security verification](../testing/security.md) for the targeted HTTP checks, in-memory throttling and remaining limitations.
