# MarketFlow — Single-Store Supermarket ERP

MarketFlow is a React/TypeScript + Spring Boot supermarket ERP. Firebase Authentication supplies user identity; Spring Boot verifies Firebase ID tokens and resolves each employee's actual role from Neon PostgreSQL. Neon is the system of record for store, catalogue, inventory, sales, purchasing, finance and staff data.

## The 13 application modules

| Module | Current application coverage |
|---|---|
| Dashboard | Live sales/purchase/stock metrics and operational alerts from Neon; empty results remain empty. |
| Product Management | Product CRUD, category/brand/unit/tax masters, SKU/barcode and price-history support. Imported catalogue items remain review-gated until verified. |
| Inventory Management | Stock batches, inventory workspace, Admin-only product detail edits, stock adjustments, stock counts, low-stock/expiry views and append-only `stock_movements`. Quantity changes remain ledger-controlled. |
| Purchase Management | Purchase orders, approval, goods receipt drafts/posting, supplier bills and purchase returns. Only posted GRNs add stock. |
| Supplier Management | Supplier CRUD, purchase history, outstanding balances and supplier payment allocation. |
| POS & Billing | Cashier shifts, barcode/product lookup, multi-tender checkout, tax calculation using configured product tax data, invoice numbering, idempotent checkout and printable invoices with tender breakdowns. |
| Sales Management | Sales history, sale line details, return request, approval and refund workflow. |
| Customer Management | Customer CRUD, purchase history, live dues, invoice copies and customer collections. The sample due/invoice preview is UI-only and is never persisted. |
| Staff Management | Firebase employee account provisioning, roles, employee profile, attendance, shifts and payroll workflows. Salary management is restricted to Admin and Manager. |
| Expense Management | Expense categories, expense records and linked account payments. |
| Payment & Accounts | Financial accounts, cash/UPI/card/bank transactions, supplier payments, customer collections, transfers and reconciliation. |
| Reports & Analytics | Sales, purchase, stock, management P&L estimate and GST classification reconciliation. Statutory filing is not claimed. |
| Settings & Security | One-store `shop_settings`, invoice sequences, Firebase ID-token verification, Neon role resolution, sessions, audit, login activity and role permissions. |

The frontend and endpoint implementations are present in the uploaded project. This ZIP includes production-connection wiring and schema compatibility corrections, but the complete end-to-end suite has **not** been run from this environment. Do not treat source presence as proof of production readiness. See `IMPLEMENTATION_STATUS.md`.

## Live Neon target

- Project: `ERP-gro` (`withered-paper-69954728`)
- Branch: `br-broad-moon-bira83od`
- Database: `neondb`
- Region: AWS Singapore (`ap-southeast-1`)
- Application role: `marketflow_app` (scoped `read_write`, not a database owner/admin)
- JDBC endpoint: `jdbc:postgresql://ep-holy-river-bi38pq2s.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`

Copy `backend/.env.example` to `backend/.env` and set the one-time password shown separately to the project owner as `DATABASE_PASSWORD`. Never add the password to the source archive.

The application uses the existing schema with `spring.jpa.hibernate.ddl-auto=validate`. It does not auto-create/drop tables or seed fake business records. Existing tables such as `sales`, `sale_items`, `sale_payments`, `payment_transactions`, `purchase_orders`, `goods_receipts`, `stock_batches`, `stock_movements`, `expenses`, `financial_accounts`, and `shop_settings` are reused. No multi-store selector is implemented; the single configured store is `shop_settings.id = 1`.

## Live data readiness at inspection

- 66 base tables and 11 views exist in `public`.
- One active Admin row exists in `app_users`; preserve and verify its Firebase UID before sign-in.
- Reference data: 53 brands, 25 categories, 21 units, 4 tax rates, 15 expense categories and 3 active financial accounts.
- 100 imported product rows exist, but all are inactive and `REVIEW_REQUIRED`; they have no HSN, no linked tax-rate ID, no positive selling price and no barcode rows. The catalogue must be validated before activating products or allowing checkout.
- `shop_settings` has no row. Suppliers, customers, staff profiles, stock batches, sales and purchase transactions are empty. Add only genuine records supplied by the store.

## Firebase setup

The existing Firebase Web App configuration for project `erp-gro` is prefilled in `.env.local.example`. Copy it to `.env.local` and verify the values in Firebase Console. Email/Password is the sign-in flow wired in the current UI. Enabling Google in Firebase Console alone does not add Google sign-in to MarketFlow.

For Spring Boot, download a Firebase Admin SDK service-account JSON from Firebase Console → Project settings → Service accounts and store it outside this repository, e.g. `C:/secure/keys/erp-gro-firebase-adminsdk.json`. Set `FIREBASE_SERVICE_ACCOUNT_PATH` in `backend/.env`. This private JSON is not included in the ZIP and must not be shared. Keep `MARKETFLOW_BOOTSTRAP_ADMIN_UID` blank unless the current Admin record is absent and the UID is intentionally verified.

## Local requirements and startup

- Node.js 24.12 or later and npm (the locked Firebase SDK packages declare this engine floor).
- Java 25.
- Maven 3.9 or later.

Frontend (project root):

```bash
cp .env.local.example .env.local
npm ci
npm run typecheck
npm run build
npm run dev
```

Backend (from `backend`):

```bash
cp .env.example .env
# Edit backend/.env with the Neon role password and Firebase Admin JSON path.
mvn clean test
mvn spring-boot:run
```

Open `http://localhost:5173`; the local API defaults to `http://localhost:8080`. The health endpoint is `GET /api/v1/health`. A healthy HTTP endpoint alone is not proof of authenticated Firebase/ERP workflow functionality.

## Known limitations and safeguards

- The current source's JPA entity scan is explicitly restricted to entities aligned with the inspected Neon schema. Legacy loyalty and old `/api/v1/returns` JPA modules are disabled by default under profile `legacy-compat` because they target outdated table names/mappings. The retail operations sales-return endpoints are the active return implementation. Do not enable `legacy-compat` against this production schema.
- Customer persistence was remapped to the actual `customers` table; deactivation is soft and does not delete customer history.
- Failed login telemetry captures requests observed by the backend, not every password rejection that happens inside Firebase before a token is issued.
- Hardware barcode scanner and payment gateway/provider integrations have not been externally tested.
- P&L is a management estimate; GST reporting is a master-data reconciliation, not a statutory filing calculation.
- Neon backup/restore is managed through Neon Console and restore procedures, not an in-app backup executor.
- Do not activate unverified products, post opening stock without a physical count, or seed fictional sales, tax, payroll or account balances.
