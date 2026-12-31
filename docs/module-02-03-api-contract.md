# Module 02 and 03 API status

This document is the implementation boundary for the current Product Management UI and the upcoming Inventory API. It supersedes earlier planning notes that described all product screens as localStorage-only.

## Implemented now — Module 02 Product Management

Base path: `/api/v1`.

| Method | Endpoint | Function |
|---|---|---|
| GET | `/products?search=&categoryId=&active=&page=&size=` | Search and paginate products from Neon |
| GET | `/products/{id}` | Read product details |
| GET | `/products/barcode/{barcode}` | Find active product by barcode |
| POST | `/products` | Create a product (Admin only) |
| PUT | `/products/{id}` | Update details/prices (Admin only) |
| PATCH | `/products/{id}/status?active=true|false` | Archive/reactivate (Admin only) |
| GET | `/products/{id}/price-history` | View last 50 price changes (Admin/Manager) |
| GET/POST | `/catalog/categories` | List/create categories |
| GET/POST | `/catalog/brands` | List/create brands |
| GET/POST | `/catalog/units` | List/create units |
| GET/POST | `/catalog/tax-rates` | List/create configurable tax rates |

### Product rules

- SKU and barcode are unique.
- Money values are represented as decimal values in PostgreSQL and `BigDecimal` in Java.
- MRP cannot be lower than the product selling price.
- Target stock cannot be below the reorder level.
- Fractional reorder/target quantities are rejected for units configured as whole-number-only.
- Products cannot be activated without an assigned tax rate; configure a zero-rate record only where verified as applicable.
- Admin-only product writes are enforced by Spring Security on the server.
- Product price changes create a `product_price_history` row with previous/new price fields, time and actor.
- Archive is soft; product history and references are preserved.
- Clearing the primary barcode removes the current primary barcode assignment.
- CSV import is create-only by default. SKU-based updates require an explicit checkbox. Each row is validated by the backend; invalid rows are skipped and summarized.

## Not implemented yet — Module 03 Inventory

The following are planned API endpoints, not currently available to the React UI. Do not call these until the services and transaction tests are implemented.

### `GET /inventory/summary`

Returns active SKU count, available/on-hand quantity, stock cost, low-stock count, out-of-stock count, expired batch count and near-expiry count.

### `GET /inventory/stock`

Returns product-wise quantities derived from active batch balances, reorder levels, stock value and status.

### `GET /inventory/batches`

Filters: `productId`, `expiryState`, `supplierId`, `batchNumber`, `includeDepleted`.

### `POST /inventory/adjustments`

Creates and posts an adjustment (`INCREASE`, `DECREASE`, `DAMAGE`, `WASTAGE`, `EXPIRY`, `CORRECTION`) with reason, quantity and optional batch details. The transaction must update the batch balance and insert the stock movement atomically. A request/idempotency key is required to prevent duplicate postings.

### `POST /inventory/stock-counts`

Creates a physical stock-count document with system quantities and counted quantities. Creation does not adjust stock.

### `POST /inventory/stock-counts/{countId}/apply`

Locks the count and affected batches, validates that the count is still pending, applies each variance and inserts ledger movements in one transaction. Repeated apply requests must not post twice.

## Transaction invariants for Module 03

- Do not allow stock to become negative.
- A purchase order must not change stock; only a confirmed goods receipt can add stock.
- A posted sale must allocate from available non-expired batches using FEFO, reduce those batches and write stock movements in one database transaction.
- Batch quantity must equal the result of the stock movement ledger; implement reconciliation checks before release.
- Expired or quarantined batches are not sellable.
- Stock adjustments require a reason and actor identity.
- Stock-count application must be idempotent and auditable.
- A failed operation must roll back all batch and ledger writes.

## Authentication and data formats

Every non-public endpoint requires a Firebase ID token in the `Authorization: Bearer` header. Spring Boot verifies it and resolves the application role from `public.app_users`. The server never trusts a role supplied by the browser. Business dates use ISO `YYYY-MM-DD`; timestamps are timezone-aware ISO-8601. Product quantity precision is limited by the configured unit. Use `BigDecimal` for currency and quantities in backend calculations.
