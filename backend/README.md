# MarketFlow API

Spring Boot 4.2.0 · Java 25 · Neon PostgreSQL · Firebase Admin SDK 9.12.0

The API targets the existing `ERP-gro / br-broad-moon-bira83od / neondb` database. Hibernate is configured with `ddl-auto=validate`; normal startup does not create, update, drop, truncate, or seed business tables.

## Local setup

1. Install JDK 25 and Maven 3.9+.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `DATABASE_PASSWORD` to the password for the dedicated Neon `marketflow_app` role. The role is limited to read/write access to the `neondb` public schema; it is not a Neon owner/admin role.
4. Download a Firebase Admin SDK service-account JSON for project `erp-gro` and store it outside this repository. Set `FIREBASE_SERVICE_ACCOUNT_PATH` to that file. Never put the JSON in the source tree or ZIP.
5. In Firebase Authentication, confirm that the existing administrator's Firebase UID matches the UID already stored in `public.app_users`. Keep `MARKETFLOW_BOOTSTRAP_ADMIN_UID` blank when the existing row is correctly linked.
6. Set `APP_CORS_ALLOWED_ORIGINS` to the frontend origin.
7. Run from `backend`:

   ```powershell
   mvn.cmd clean test
   mvn.cmd spring-boot:run
   ```

8. Verify `GET http://localhost:8080/api/v1/health`, then test authenticated requests with a real Firebase account.

The backend reads the `.env` file via Spring Config Data. Keep it out of Git and all shared archives.

## Identity and security

- Firebase Auth supplies the identity token. The backend verifies token signature, issuer/project and revocation before resolving the Firebase UID against `public.app_users`.
- The Neon `app_users.role` and active flag are authoritative. A frontend-selected role cannot grant access.
- `/api/v1/auth/me` returns the authenticated user and backend permissions. `/api/v1/auth/logout` ends the backend session; the frontend also signs out from Firebase.
- Sessions are tracked in `app_user_sessions` with a 30-minute idle and 12-hour absolute limit.
- Invalid/revoked tokens observed by the backend are recorded in `auth_login_attempts`. The app cannot see password failures rejected entirely inside Firebase before an ID token reaches the backend.
- Employee Login Activity and Risk & Fraud Analysis are separate views. Full employee activity is Admin-only.
- Employee provisioning creates a distinct Firebase identity and Neon user/profile. It generates a password-reset/setup link for the Admin to share; automatic email delivery is not configured.

## Implemented API areas

- Authentication: `/api/v1/auth/me`, `/api/v1/auth/logout`, `/api/v1/auth/activity`.
- Store: `/api/v1/stores`, `/api/v1/settings/shop` (single `shop_settings` record only).
- Catalog and products: `/api/v1/catalog/*`, `/api/v1/products/*`.
- Staff: `/api/v1/staff/*` (employee profiles, roles, status, reset link, attendance, shifts, payroll and audit).
- Inventory: `/api/v1/inventory/workspace`, `/api/v1/inventory/adjustments`, `/api/v1/inventory/stock-counts` and `/apply`.
- Purchasing: `/api/v1/purchases/orders`, `/goods-receipts`, `/bills`, `/returns` and their approval/posting routes.
- Suppliers: `/api/v1/suppliers` and `/api/v1/suppliers/{id}/history`.
- POS: `/api/v1/pos/shift`, `/api/v1/pos/shift/open`, `/api/v1/pos/shift/close`, `/api/v1/pos/checkout`.
- Sales and returns: `/api/v1/sales`, `/api/v1/sales/{id}/items`, `/api/v1/sales/returns` and approval/refund routes.
- Customers: `/api/v1/customers`, `/api/v1/customers/dues`, `/api/v1/customers/{id}/sales`.
- Expenses and accounts: `/api/v1/expenses`, `/api/v1/expense-categories`, `/api/v1/accounts/*`.
- Reporting: `/api/v1/reports/{type}` and `/api/v1/dashboard`.

The active sales-return implementation is under `/api/v1/sales/returns`. The old JPA `/api/v1/returns` and `/api/v1/loyalty` compatibility controllers are disabled by default because their legacy entity mappings are not aligned to the live Neon schema. Do not enable the `legacy-compat` Spring profile against this database.

## Business safeguards

- PO creation/approval does not change stock; only posting a valid GRN creates stock batches and stock movements.
- Checkout is idempotent and processes the sale, tenders, FEFO batch allocations and stock movements in one database transaction.
- Product activation requires a positive selling price, HSN and an active tax rate effective on the current date.
- Store configuration comes only from `shop_settings` singleton ID 1. No multi-store data model is introduced.
- Financial reporting is permission-gated. P&L is a management estimate; GST reconciliation is not a statutory filing calculation.

## Verification status for this archive

The dedicated database role was authenticated and its public-schema read/write grants were checked. A full Maven build, frontend production build and Firebase Admin end-to-end test have **not** been completed in the current environment. See the root `IMPLEMENTATION_STATUS.md` for exact limitations and live data readiness.
