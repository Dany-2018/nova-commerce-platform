# Commerce data model

Amounts are integer minor units (COP cents). Physical stock and reserved stock are distinct. Available stock is their difference. Reservations and deliveries are unique per transaction. The partial unique index prevents simultaneous pending or approved payments for the same checkout. Database constraints reject invalid amounts and inventory values; atomic reservation and payment reconciliation will be implemented in the next phase.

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

The checkout token hash is not a card token. No PAN, CVC or private gateway credential is part of the schema. Product image paths are placeholders until the frontend assets are added.
