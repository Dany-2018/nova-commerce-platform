# Commerce data model

The authoritative schema is [`apps/backend/prisma/schema.prisma`](../../apps/backend/prisma/schema.prisma); constraints and the partial unique index are in the committed migrations.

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
  Product {
    uuid id PK
    string sku UK
    int priceCents
    string currency
    boolean active
  }
  Inventory {
    uuid productId PK, FK
    int stock
    int reserved
  }
  Customer {
    uuid id PK
    string name
    string email
    string phone
  }
  Checkout {
    uuid id PK
    string sessionTokenHash UK
    uuid productId FK
    uuid customerId FK
    string status
    datetime expiresAt
  }
  Transaction {
    uuid id PK
    string reference UK
    string providerId UK
    uuid checkoutId FK
    uuid productId FK
    uuid customerId FK
    int totalCents
    string status
    string submissionStatus
    string idempotencyKey
    string requestHash
  }
  InventoryReservation {
    uuid id PK
    uuid transactionId FK, UK
    uuid productId FK
    int quantity
    string status
  }
  Delivery {
    uuid id PK
    uuid transactionId FK, UK
    uuid customerId FK
    string address
    string status
  }
```

Selected fields are displayed for readability. Nullable relations: Checkout.customerId, Transaction.providerId. Each transaction has at most one reservation and one delivery. The transaction records an immutable purchase-price and address snapshot, including subtotal, base fee, delivery fee, total and currency. PAN, CVC and raw payment tokens are not database columns.

### Invariants

- Physical stock and reserved stock are distinct; `0 <= reserved <= stock`.
- Reservation is atomic: update inventory only if `stock - reserved >= quantity`.
- Unique `(checkoutId, idempotencyKey)` plus a request fingerprint provides replay protection. A partial unique index on checkoutId limits PENDING or APPROVED transactions to one.
- Approval settles once, decrements both reserved and physical stock, confirms the reservation and creates one delivery. Terminal non-approval decrements reserved only.
- The seed upserts products and inventory without changing existing rows.

Example: one Buds Air at COP 189,900 + COP 5,000 base fee + COP 12,000 delivery = COP 206,900 (`20690000` minor units). All monetary arithmetic is performed in integers.
