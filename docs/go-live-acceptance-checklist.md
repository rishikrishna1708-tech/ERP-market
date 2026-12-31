# MarketFlow go-live acceptance checklist

This checklist separates source implementation from evidence required before handling real supermarket transactions.

## 1. Local application environment

- [ ] Install Node.js 24.12+, JDK 25 and Maven 3.9+.
- [ ] Copy `.env.local.example` to `.env.local` at the project root.
- [ ] Copy `backend/.env.example` to `backend/.env`.
- [ ] Set the database password for the dedicated `marketflow_app` role in `backend/.env`.
- [ ] Keep both `.env` files and the Firebase Admin JSON outside Git and all shared ZIPs.
- [ ] Run `npm ci`, `npm run typecheck`, `npm run build`.
- [ ] Run `mvn clean test` and then start the backend.

## 2. Neon connection and schema

- [ ] Confirm the backend reports `current_user=marketflow_app` when connected to `neondb`.
- [ ] Run `docs/sql/verify-neon-app-role.sql` using the app role; expect schema usage and required table privileges.
- [ ] Confirm Hibernate starts with `ddl-auto=validate` and does not attempt schema mutation.
- [ ] Confirm the existing ADMIN user remains unchanged.
- [ ] Compare the current Admin Firebase UID with `app_users.firebase_uid`; do not bootstrap a duplicate Admin.

## 3. Firebase

- [ ] Confirm Firebase project ID `erp-gro` and the existing Web SDK values in Firebase Console.
- [ ] Confirm Email/Password sign-in is enabled; the current app implements this provider.
- [ ] Store a valid Firebase Admin service-account JSON outside the project and set `FIREBASE_SERVICE_ACCOUNT_PATH`.
- [ ] Sign in with the existing Admin and verify `/api/v1/auth/me` returns the matching Neon profile/role.
- [ ] Provision one non-production employee identity; verify Firebase UID, Neon app-user and staff profile agree.
- [ ] Test deactivate/reactivate, refresh-token revocation, reset-link generation and logout/session expiry.
- [ ] Do not mark Google sign-in complete until an actual Google sign-in UI flow and backend test exist.

## 4. Real store and master data

- [ ] Enter legal store name, address, phone, state, two-digit GST state code, GSTIN (only if registered), currency and invoice/PO/GRN prefixes in the single `shop_settings` record.
- [ ] Verify existing financial account names/types and enter opening balances/dates from the actual books.
- [ ] Review the 100 imported products one by one: name, pack size, SKU, unit, purchase cost, sale price, MRP, HSN, tax-rate row and barcode.
- [ ] Keep each product inactive until required fields and tax classification are verified.
- [ ] Add real suppliers, customer profiles and employee records only from the store's source data.
- [ ] Record opening stock from a physical count or an actual posted GRN. Do not insert arbitrary batch quantities.

## 5. Controlled end-to-end tests

- [ ] Create a test purchase order; verify stock does not change.
- [ ] Receive a real test delivery into a draft GRN; verify stock changes only after posting.
- [ ] Verify stock batch quantity and `stock_movements` append-only history.
- [ ] Open a cashier shift and test cash/UPI/card tender with a controlled sale.
- [ ] Retry checkout with the same idempotency key and verify no duplicate invoice or stock deduction.
- [ ] Verify FEFO, oversell prevention, expiry exclusion and transaction rollback on failed posting.
- [ ] Test a return with sellable and damaged/quarantined dispositions; verify only sellable quantity is returned to sellable stock.
- [ ] Test customer collection, supplier payment, expense payment, account transfer and reconciliation.
- [ ] Test attendance, payroll approval and payroll payment using authorized employee data.
- [ ] Compare reports with SQL totals from the same controlled test dataset.

## 6. Operational safeguards

- [ ] Configure Neon backup retention and perform a restore drill on a disposable branch.
- [ ] Have the store's accountant validate GST and accounting treatment; MarketFlow GST output is not a statutory filing service.
- [ ] Confirm audit logs, employee login activity, risk events and role restrictions per role.
- [ ] Complete acceptance tests before enabling real POS operation.
