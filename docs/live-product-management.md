# Live Product Management

## What is connected

The Product Management workspace uses Spring Boot REST APIs and Neon PostgreSQL. It does not use the legacy `erpStore` localStorage collection.

- Read/search/paginate products from `GET /api/v1/products`.
- Load categories, brands, units and configured tax rates from `/api/v1/catalog/*`.
- Create products with `POST /api/v1/products`.
- Edit product details and prices with `PUT /api/v1/products/{id}`.
- Archive/reactivate products with `PATCH /api/v1/products/{id}/status?active=true|false`.
- View the last 50 price history entries at `GET /api/v1/products/{id}/price-history`.
- Barcode search is available at `GET /api/v1/products/barcode/{barcode}`.
- CSV import supports create-only by default and optional SKU-based updates. Export always reads from the API.

## Admin setup

1. Sign in with the Firebase administrator account.
2. Configure `MARKETFLOW_BOOTSTRAP_ADMIN_UID` in the backend environment using the exact Firebase UID from Firebase Authentication.
3. Start the backend and call an authenticated endpoint once. The backend provisions the first admin row in `public.app_users`.
4. Remove the bootstrap UID from the backend environment after the admin row is created. Existing provisioned users continue to work.
5. Open Product Management. The `ADMIN` role can add/edit products, set prices, configure tax, import/export and archive/reactivate products. `MANAGER` can view inactive products and price history, but cannot change product price/status. Other roles see active products only.

## Imported catalogue products

The 100 BigBasket-referenced catalogue entries remain inactive with `catalog_status = 'REVIEW_REQUIRED'`. They have no barcode, MRP, tax-rate mapping, store purchase cost, store selling price or opening stock. These are intentionally not guessed.

Before activating a catalogue item, the admin should:

- Verify the exact physical brand, variant and pack size on the package.
- Enter the actual barcode and printed MRP, where applicable.
- Enter the store's supplier purchase cost and customer selling price.
- Select the tax rate and enter HSN after checking the applicable tax classification.
- Review batch/expiry settings and the reorder/target levels.
- Tick “Make available for billing” and save.

## CSV format

Use the in-app `Template` action to download a header-only CSV. Supported columns:

`sku,name,description,category,brand,unit,packSizeText,barcode,barcodeType,purchaseCost,sellingPrice,mrp,gstRate,hsnCode,reorderLevel,targetStock,trackBatch,trackExpiry,weighable,active`

- `category` must match an existing category name or slug.
- `brand` must match an existing brand name (optional).
- `unit` can match a unit code, symbol or name.
- `gstRate` must match an existing configured tax rate. Leave it blank to leave tax unassigned; the product cannot be activated until a valid rate is selected.
- `active` defaults to false when blank. Use `true` only when all product details and tax treatment are verified.
- By default, import adds new SKUs and skips existing ones. Enable `Update existing products when the CSV SKU matches` to update matching records. Price changes made by this update are written to product price history.

## Price history and audit behavior

The backend writes an initial price-history record on product creation and a `BULK_UPDATE` price-history record when purchase cost, selling price or MRP changes. The history includes actor display name, change time and before/after values. This is an append-only history list in the application; it is not a substitute for a full accounting audit ledger.

## Limitations in this milestone

- Image support is currently an optional image URL, not direct file upload.
- CSV imports post records one at a time to the secured API. A large import may take time; rows rejected by validation are counted as skipped and the UI reports a summary.
- Permanent product deletion is deliberately not available. Archive/reactivate preserves links to purchase and sales history.
- Inventory adjustments, goods receipt posting, sale stock allocation and FEFO consumption require the next inventory/purchase/sales API work.
- GST setup is configurable data entry. Verify tax/HSN classification with an appropriate professional before issuing tax invoices.
