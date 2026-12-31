# Verification — Product Management, Inventory and Dashboard

## Product master checks

- Confirm `GET /api/v1/products` loads products from Neon using an authenticated Firebase token.
- Confirm imported products remain inactive and `REVIEW_REQUIRED` until a human verifies the product details.
- Create/update a product using real category, brand, unit, purchase cost, selling price, verified HSN and applicable tax-rate mapping.
- Verify duplicate SKU and barcode attempts are rejected.
- Verify price changes append `product_price_history` with before/after values and actor.
- Verify product activation is rejected without positive selling price, HSN and active/effective tax rate.
- Verify product edit and archive/reactivate are restricted by backend permissions.

## Inventory and purchasing checks

- Confirm no opening stock is created by adding a product or creating/approving a purchase order.
- Create a purchase order and verify stock remains unchanged.
- Create a GRN with actual supplier delivery and required batch/expiry details; verify stock changes only after posting the GRN.
- Verify posted GRN increases `stock_batches.available_quantity` and appends a `PURCHASE_RECEIPT` row in `stock_movements`.
- Verify stock adjustment requires a reason and adds a new signed stock movement.
- Verify stock counts do not affect stock until the explicit apply operation.
- Verify FEFO allocation, no overselling, and exclusion of expired/inactive/quarantined batches.
- Verify a returned item is restocked only when its recorded disposition is sellable.

## Dashboard checks

- Confirm `/api/v1/dashboard` reads only database results; no sample revenue/profit is shown when the transaction tables are empty.
- Verify access to sales, purchasing, profit and stock metrics follows the backend permission matrix.
- Validate totals by comparing the dashboard response with SQL aggregates on the controlled test dataset.

## Known live data state

At the latest inspection, the database had 100 imported products, all inactive and `REVIEW_REQUIRED`; every one lacked a HSN value, tax-rate association, positive selling price and barcode record. The stock ledger and batch tables were empty. Do not change these records to make the test pass; prepare verified master data and physical opening stock first.

## Execution status

The schema metadata and read-only stock/report views were inspected. The API build, UI build and real authenticated end-to-end workflows remain unverified in this environment because Node dependencies are incomplete, Maven is unavailable, and Firebase Admin credentials are not configured here.
