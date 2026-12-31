# Module 02 — Product Management

## Purpose
Maintain the single source of truth for products that will be used by purchasing, inventory and POS billing.

## Implemented workspace features
- Product catalogue with search by product name, SKU, barcode and brand.
- Filters by category and active/archive status; sorting by name, SKU, current stock and selling price.
- Create, edit, duplicate and archive/reactivate product records. Products are archived rather than deleted so references and history remain intact.
- Unique SKU validation and unique non-empty barcode validation.
- Product fields: SKU, barcode, name, description, category, brand, unit, purchase cost, selling price, MRP, configurable tax rate, reorder level, target stock, batch tracking, expiry tracking and preferred supplier.
- Category management with code uniqueness.
- Brand management.
- Unit management, including whether fractional quantities are permitted.
- Configurable tax-rate master records. Sample rates are demo presets only and are not a statement of applicable tax law.
- CSV import and export. Import matches category and unit names/symbols already configured in the workspace; invalid or duplicate rows are skipped and counted.
- Browser-local persistence for the current demonstration build.

## Business rules
1. SKU is required and unique, case-insensitively.
2. A non-empty barcode must be unique.
3. Selling price cannot exceed MRP when MRP is supplied.
4. Purchase cost, selling price and MRP cannot be negative.
5. Target stock must be at least the reorder level.
6. Whole-number units cannot have fractional reorder levels, target levels or stock movement quantities.
7. A category, unit and tax rate must be selected before saving a product.
8. A master record already referenced by products cannot be deactivated until products are reassigned.
9. Archiving a product does not delete stock batches or movement history. Products with existing stock remain visible in inventory until the stock is cleared.
10. GST/tax rate selection is data-driven; no tax percentage is hard-coded into billing calculations in this module.

## Future backend endpoints
- `GET /api/v1/products`
- `GET /api/v1/products/{productId}`
- `POST /api/v1/products`
- `PUT /api/v1/products/{productId}`
- `POST /api/v1/products/{productId}/archive`
- `POST /api/v1/products/import`
- `GET /api/v1/products/export`
- CRUD endpoints under `/api/v1/product-categories`, `/api/v1/brands`, `/api/v1/units` and `/api/v1/tax-rates`.

## Suggested database tables
- `product_categories`
- `brands`
- `units_of_measure`
- `tax_rates`
- `products`

Use foreign keys for master references, unique constraints for SKU and non-empty barcode, `NUMERIC(18,2)` for money, and `NUMERIC(18,3)` for quantities. Prefer archive/status flags over destructive deletion.
