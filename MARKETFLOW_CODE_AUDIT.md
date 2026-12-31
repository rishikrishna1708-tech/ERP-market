# MarketFlow — source and live-schema audit

Audit date: 19 December 2026. This document distinguishes source implementation, Neon connectivity checks and end-to-end verification. A controller or screen existing in source is not proof that the complete workflow has been executed successfully.

## 1. Architecture and authentication

- React/TypeScript/Vite frontend uses Firebase Web SDK email/password authentication.
- Spring Boot 4.2.0 / Java 25 uses Firebase Admin SDK to verify ID tokens and revocation.
- Verified Firebase UID is resolved against Neon `public.app_users`; role and active status come from Neon, not a browser-selected role.
- `GET /api/v1/auth/me` returns the authenticated backend user and permissions.
- Backend sessions use `app_user_sessions`, 30-minute idle expiry and 12-hour absolute expiry.
- Employee Login Activity and Risk & Fraud Analysis are separate. Backend-observed invalid token events are stored in `auth_login_attempts`; MarketFlow cannot observe Firebase password failures rejected before an ID token is issued.
- Employee provisioning creates a separate Firebase user and Neon app-user/staff-profile record. It generates a password setup/reset link for an Admin to share; automatic email delivery is not configured.
- The existing Admin row was preserved. Its Firebase UID must still be compared with the actual Firebase Authentication UID by the project owner.

## 2. Module source coverage

| Module | Source implementation | Important dependency / limitation |
|---|---|---|
| Dashboard | Live summary API and role-filtered dashboard | Financial totals depend on actual posted records; no demo fallback. |
| Product Management | Product CRUD, catalog masters, barcodes, tax master selection, price history | Imported products remain inactive until verified. Activation requires selling price, HSN and effective tax-rate mapping. |
| Inventory | Workspace, adjustments, stock counts, batches, movement ledger, low-stock and expiry views | No stock exists yet. Actual physical receipts/counts must be entered. |
| Purchasing | PO create/approve, GRN create/post, bills, supplier returns | PO does not add stock; only posted GRN does. Supplier records and transaction tests are pending. |
| Suppliers | Supplier CRUD/history/outstanding | No supplier records currently exist. |
| POS & Billing | Cashier shifts, lookup/cart, idempotent checkout, GST calculation, FEFO allocation, invoice print | Requires configured shop settings, active verified products, batch stock, customer/credit and cashier shift as applicable. No payment gateway tested. |
| Sales | Sales history/details, return request, approval and refund | No sales exist. Current UI return form creates one line per request; API supports item arrays. |
| Customers | Customer directory, profile CRUD, sales history, dues and collection | Customer entity was corrected to the live Neon table. Loyalty member relationship is not enabled; customer CRUD is permission-gated. |
| Staff | Employee Firebase provisioning, Neon profile/role/status, attendance, shifts and payroll workflow | Requires Firebase Admin credentials; invite emails are not automatically sent. Payroll needs approved real salary data and linked payment. |
| Expenses | Expense categories, records and payment linkage | No expense transactions exist; entered tax data is not treated as verified GST classification. |
| Payment & Accounts | Financial accounts, payment transactions, supplier/customer postings, transfers and reconciliation | Three active accounts exist, but opening balances must be verified by the business owner. |
| Reports | Sales, purchase, inventory, P&L estimate and GST reconciliation | P&L is a management estimate, GST reconciliation is not statutory filing. |
| Settings & Security | Single-store `shop_settings`, invoice sequences, auth, audit, permissions and activity | `shop_settings` is empty; no store record is fabricated. Backup/restore is managed separately in Neon Console. |

## 3. Neon schema findings

Live Neon project `ERP-gro` (`withered-paper-69954728`), branch `br-broad-moon-bira83od`, database `neondb` was inspected. It contains 66 public base tables and 11 views. Existing business structures are reused; the code does not add duplicate `inventory_movements`, `payments`, `ledger_entries` or store tables.

Data counts observed at inspection:

- `app_users`: 1 active Admin; `audit_logs`: 12.
- `products`: 100; `brands`: 53; `categories`: 25; `units`: 21; `tax_rates`: 4.
- `expense_categories`: 15; active `financial_accounts`: 3.
- `shop_settings`: 0; `suppliers`: 0; `customers`: 0; `staff_profiles`: 0.
- `stock_batches`, `stock_movements`, sales, purchase orders, GRNs, bills, expenses and payment transactions: 0.
- All 100 products are inactive and `REVIEW_REQUIRED`. All lack HSN, tax-rate mapping, positive selling price and barcode records.

A dedicated Neon `marketflow_app` role was created with read/write privileges scoped to database `neondb` and schema `public`. Its active connection was tested as `current_user=marketflow_app`; SELECT/INSERT/UPDATE/DELETE table privileges were checked. No production business rows or table schema were changed.

## 4. Source changes in this increment

- Entity and repository scanning in `MarketFlowApiApplication` is explicitly restricted to packages whose mappings match the live schema.
- `CustomerEntity` now maps to `public.customers` and its actual required columns. Customer soft deactivation preserves sales references.
- Staff profile field lengths and salary precision align to Neon metadata.
- Legacy `/api/v1/loyalty` and separate `/api/v1/returns` JPA compatibility controllers are disabled by default under `legacy-compat`; do not enable that profile on the live database. Active returns use `/api/v1/sales/returns`.
- Product create defaults to inactive and activation validates product price, HSN and tax-rate effectiveness.
- Role mismatch sign-in handling closes a backend session before clearing Firebase state.
- Customer create/update/deactivate now require `CUSTOMER_MANAGE`; Admin and Manager receive this permission, Cashier remains view-only.
- Setup and migration documentation reflects actual Neon state and credential handling.

## 5. Verification matrix

| Check | Outcome |
|---|---|
| Live Neon schema/table inspection | Completed read-only. |
| Live counts/readiness inspection | Completed read-only. |
| Dedicated Neon role creation | Completed; least-privilege read/write role, not owner/admin. |
| Dedicated Neon connection test | Passed read query as `marketflow_app`. |
| Basic role/table privileges | Passed schema usage and table read/write privilege checks. |
| Admin preservation | Existing row preserved; Firebase UID matching not tested. |
| Production business-data changes | None. |
| Production DDL/schema migration | None. |
| Frontend production build | Not verified: Node 22.16 runtime is below locked dependencies' declared Node >=24.12 requirement and npm install timed out/incomplete. |
| Maven backend build/tests | Not run: Maven is not installed in this environment. |
| Firebase Admin end-to-end | Not verified: service-account JSON is intentionally not included or uploaded. |
| POS/GRN/refund/payroll smoke tests | Not run: genuine store/profile/pricing/tax/supplier/stock data is not ready. |

## 6. Blocking acceptance inputs

1. The owner must set genuine store data in `shop_settings` through the Settings workflow.
2. The owner must validate every imported product's SKU/name/pack, price, HSN, tax rate and barcode before activation, and record actual opening stock from a physical count or posted GRN.
3. Suppliers, customer profiles, employee records, financial account opening balances and expense data must come from the real store.
4. Firebase Admin service-account JSON for `erp-gro` must be installed on the backend host outside the repository; the existing Admin's Firebase UID must match Neon.
5. Run `npm ci`, `npm run typecheck`, `npm run build`, `mvn clean test`, then controlled Firebase-to-Neon workflow tests on a non-production/test dataset before live transactions.
6. Configure and test Neon backup/restore and have the store's accountant verify accounting/GST treatment before statutory reliance.
