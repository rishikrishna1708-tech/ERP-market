# MarketFlow backend and live integration

## Architecture

MarketFlow uses Firebase Authentication for sign-in, Spring Boot 4.2.0 / Java 25 for the trusted API, and the existing Neon PostgreSQL `neondb` schema for all ERP business records. The browser never chooses its own role. The backend verifies the Firebase ID token and maps the verified UID to `public.app_users` to obtain role, active status and permissions.

The database is not re-created at startup. `spring.jpa.hibernate.ddl-auto=validate` is enabled; SQL-based retail operations use the existing tables and views. The app is deliberately single-store and reads/writes only the singleton row in `shop_settings`.

## Connection configuration

1. Copy `backend/.env.example` to `backend/.env`.
2. Set the dedicated `marketflow_app` role password provided to the project owner separately.
3. Download a service-account JSON from Firebase project `erp-gro`, store it outside the repository and set `FIREBASE_SERVICE_ACCOUNT_PATH`.
4. Confirm the existing Neon Admin row's `firebase_uid` matches the actual Firebase Authentication UID. Leave `MARKETFLOW_BOOTSTRAP_ADMIN_UID` empty if it is already correctly linked.
5. Set `APP_CORS_ALLOWED_ORIGINS` to the frontend origin.

The Web SDK config belongs in frontend `.env.local` (copy `.env.local.example`). The Firebase Admin JSON belongs only on the backend host. Do not share or commit private service-account material, database passwords or `.env` files.

## Main implemented routes

| Area | Routes |
|---|---|
| Authentication | `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/activity` |
| Store | `GET /api/v1/stores`, `GET/PUT /api/v1/settings/shop` |
| Catalog/products | `/api/v1/catalog/*`, `/api/v1/products/*` |
| Inventory | `/api/v1/inventory/workspace`, `/api/v1/inventory/adjustments`, `/api/v1/inventory/stock-counts` |
| Purchasing | `/api/v1/purchases/orders`, `/goods-receipts`, `/bills`, `/returns` |
| Suppliers | `/api/v1/suppliers`, `/api/v1/suppliers/{id}/history` |
| POS/sales | `/api/v1/pos/*`, `/api/v1/sales/*` |
| Customers | `/api/v1/customers`, `/api/v1/customers/dues`, `/api/v1/customers/{id}/sales` |
| Staff | `/api/v1/staff/*` |
| Expenses/accounts | `/api/v1/expenses`, `/api/v1/expense-categories`, `/api/v1/accounts/*` |
| Reports | `/api/v1/reports/{type}`, `/api/v1/dashboard` |

`RetailOperationsController` and `RetailOperationsService` implement the retail transaction workflows using `JdbcTemplate`. JPA scanning is explicitly limited to entities whose columns match the current Neon schema. Old compatibility implementations for loyalty and the separate `/api/v1/returns` path are opt-in only (`legacy-compat`) and must not be enabled against the live database. The active returns workflow is `/api/v1/sales/returns`.

## Inventory and transaction rules

- `stock_batches.available_quantity` is the batch quantity field in the live schema; there is no `remaining_quantity` column.
- Stock ledger entries are appended to `stock_movements`; no `inventory_movements` table is created.
- PO creation and approval do not post inventory. A successfully posted GRN creates stock batches and `PURCHASE_RECEIPT` movements.
- POS checkout locks and allocates eligible batches FEFO, then commits sales, payments, allocations and stock movements in one transaction. An idempotency key prevents duplicate checkout on retry.
- Expired, inactive, damaged and quarantined stock is not included in sellable batch allocation.
- Customer deactivation is soft so referenced sales/history remain intact.

## Current production readiness

The live database currently has the existing Admin, 100 imported products, catalog references, tax-rate rows, expense categories and financial accounts. All 100 products remain inactive and `REVIEW_REQUIRED`; they lack HSN, a tax-rate association, a positive sale price and barcode records. There are no configured `shop_settings` row, suppliers, customers, staff profiles, stock batches, purchase documents, sales or payment transactions. No business records should be fabricated to make dashboards look populated.

The source has module UI and API workflows, but the end-to-end tests have not been executed from this environment. A real store profile, validated product master data, suppliers, opening stock, opening account balances and Firebase Admin credentials are prerequisites for operational tests.

## Firebase and session model

The current sign-in screen implements Email/Password. Google being enabled in Firebase Console is not enough to add Google sign-in to the React app. Spring verifies Firebase ID tokens and checks revocation. Session tracking uses `app_user_sessions` with 30-minute idle and 12-hour absolute expiry. Backend-observed invalid token events are logged in `auth_login_attempts`; Firebase password failures rejected before token issuance are outside MarketFlow's visibility. Employee Login Activity is Admin-only and remains distinct from Risk & Fraud Analysis.

## Test commands

```powershell
# project root
npm.cmd ci
npm.cmd run typecheck
npm.cmd run build

# backend directory
mvn.cmd clean test
mvn.cmd spring-boot:run
```

Do not call the application production-ready until the above builds pass and actual Firebase, store configuration, product readiness, inventory, checkout, GRN, refund, payroll and backup/restore workflows are verified against a controlled test dataset.
