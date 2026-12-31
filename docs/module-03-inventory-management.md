# Module 03 — Inventory & Stock Management

## Live data model

Inventory is stored in the existing Neon schema. The implementation reuses `stock_batches`, `stock_movements`, `stock_adjustments`, `stock_adjustment_items`, `stock_counts` and `stock_count_items`, plus read models such as `product_stock_summary`, `low_stock_products` and `expiry_batch_alerts`. The live batch quantity column is `available_quantity` (not `remaining_quantity`). No duplicate inventory ledger is introduced.

## Current API workflows

- `GET /api/v1/inventory/workspace` — stock overview, batches, movement history and alerts.
- `POST /api/v1/inventory/adjustments` — validated stock adjustments with actor/reason and appended movement records.
- `GET /api/v1/inventory/stock-counts` — list stock counts.
- `POST /api/v1/inventory/stock-counts` — create a count and capture system/count quantities.
- `POST /api/v1/inventory/stock-counts/{id}/apply` — apply a reviewed count variance; this changes stock only when explicitly posted.
- `POST /api/v1/purchases/goods-receipts` and `POST /api/v1/purchases/goods-receipts/{id}/post` — draft and post verified receiving documents.
- `POST /api/v1/pos/checkout` — allocate batches FEFO and deduct stock in the same transaction as the sale and payment postings.
- `POST /api/v1/sales/returns` plus approval/refund routes — inspect disposition and restock only sellable returned quantities to the appropriate batch; other conditions remain separated from sellable inventory.

## Business controls

1. A purchase order or its approval never increases stock. Only a successfully posted GRN creates received batch quantity and a `PURCHASE_RECEIPT` movement.
2. `stock_movements` is append-only business history. Corrections create new signed movements; existing movement rows are not overwritten.
3. Batch eligibility for sale checks active status, positive `available_quantity` and expiry date. Where batch/expiry tracking applies, allocation is FEFO (earliest expiry, then receipt time).
4. Expired, damaged and quarantined products are not treated as sellable stock.
5. Checkout and stock deduction run inside one database transaction and use idempotency to prevent duplicate sale posting.
6. Stock adjustments require a reason. Physical counts capture variance first and require an explicit apply/post action.
7. Unit fractional rules are respected for stock quantities.

## Current live inventory readiness

At inspection, the live database had no `stock_batches`, no `stock_movements`, no goods receipts and no posted sales. The 100 imported product rows were all inactive and `REVIEW_REQUIRED`; they have no verified HSN/tax mapping, positive selling price or barcode rows. Therefore the app must not create opening stock or permit their sale until the shop confirms its real product master and physical count.

## Verification status

The schemas and key relationships were inspected against the live Neon branch. A full Maven build and authenticated inventory/GRN/POS end-to-end transaction test have not yet passed in this environment. Use a controlled test dataset before real stock posting. Do not seed sample quantities into the production database.
