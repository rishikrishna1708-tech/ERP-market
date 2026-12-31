# MarketFlow — 13-module implementation status

Updated: 19 December 2026

## Release scope

This increment wires the supermarket's 13 requested modules into the existing React/Spring Boot application and the existing Neon schema. It does not replace the application architecture, create a second inventory ledger, introduce multiple stores, or seed example business data.

The application has 13 module screens and corresponding backend routes in source. **This is not a 100% production-verified release**: the runtime cannot complete dependency installation/build, Maven is unavailable, and Firebase Admin credentials are not present. A dedicated Neon application role was created and verified for a read query; production business data was not changed.

## Module completion

| # | Module | Implementation status | Notes / remaining validation |
|---:|---|---|---|
| 1 | Dashboard | Implemented | Live dashboard API provides sales, purchase spend, gross-profit KPI, payment mix, top products, recent transactions and stock/expiry alerts. Empty states use actual empty results rather than sample business totals. |
| 2 | Product Management | Implemented | Existing catalogue workflows cover products, categories, brands, units, barcode records, price history and tax master mapping. |
| 3 | Inventory Management | Implemented | Stock overview, batches, stock ledger, low-stock and expiry views, stock adjustments and physical stock counts use `stock_batches` and append-only `stock_movements`. Expired/quarantined stock is not sellable. |
| 4 | Purchase Management | Implemented | Multi-line purchase orders, approval, multi-line goods receipt drafts, posted GRN stock receipt, supplier bills and supplier returns. PO creation/approval does not increase stock; only posted GRNs do. |
| 5 | Supplier Management | Implemented | Supplier create/update/list, purchase-order and bill history, posted payment allocations and outstanding balances. |
| 6 | POS & Billing | Implemented | Product/barcode search, cart, cashier shifts, server-side GST calculation, customer association, up to two tender methods in the current UI, partial payment subject to customer credit limits, idempotent checkout that returns the prior invoice on retry, FEFO stock allocation and invoice printing. Print invoice view is included. Physical scanner hardware and live payment gateway integrations were not tested. |
| 7 | Sales Management | Implemented | Sales history, invoice item detail/print, return request, approval and refund. The current return form creates one item line per return request; the API accepts item collections. |
| 8 | Customer Management | Implemented with schema correction | Customer persistence now maps to the live `customers` columns, generates the required customer code, preserves references through soft deactivation, and exposes purchase history/dues/collections. Customer create/update/deactivate uses a dedicated `CUSTOMER_MANAGE` permission granted to Admin and Manager; Cashier remains read-only. Legacy loyalty membership linkage is not enabled until remapped. |
| 9 | Staff Management | Implemented | Employee profiles/accounts and role assignments plus attendance check-in/out, shift scheduling, payroll period creation, draft edits, approval and payment posting. Access remains permission-gated server-side. |
| 10 | Expense Management | Implemented | Expense category management, expense entry and payment linkage to existing financial-account transactions. Categories can represent rent, utilities, salaries, transport and other genuine expenses; none are fabricated. |
| 11 | Payment & Accounts | Implemented | Financial-account management, posted cash/UPI/card/bank transactions, supplier payments, customer collections, transfers and account reconciliation. |
| 12 | Reports & Analytics | Implemented with limitations | Sales, purchase, current inventory, management P&L estimate and GST classification reconciliation. Financial reports require `REPORTS_FINANCIAL_VIEW`; GST is explicitly not a statutory filing calculation. |
| 13 | Settings & Security | Implemented with limitation | Single-store settings, genuine shop profile, state code, invoice/purchase/GRN prefixes, Firebase identity resolution, sessions, server-side roles, staff permissions, audit/risk and login activity. Backup configuration/restore remains managed in Neon Console, not by an in-app backup executor. |

## Security and transaction controls

- Firebase ID tokens are verified server-side; role comes from the matching Neon `app_users.firebase_uid`, never from a frontend role selector.
- The existing Admin user was inspected and preserved.
- Session lifecycle has idle and absolute expiry; logout closes the backend session and clears client auth state.
- Employee Login Activity and Risk & Fraud Analysis remain separate views. Failed-auth telemetry records backend-observed failures; it does **not** claim visibility into every rejected Firebase password attempt before the Firebase token reaches MarketFlow.
- POS checkout uses a transaction-scoped idempotency lock and commits sale, line items, tender transactions, batch allocations and stock movements in one backend transaction.
- Purchase orders do not write stock. Posting a GRN creates the stock batch and `PURCHASE_RECEIPT` movement.
- Purchase returns require a bill linked to a posted GRN, and the selectable stock batches are restricted to that exact receipt and supplier. Sales returns use the original sale lines, sale batch allocations and posted refund transactions.
- P&L is labelled a management estimate. GST rows are classified only when the stored HSN matches the product master and the linked tax rate is effective for the sale date; unverified lines are shown separately.

## Neon schema and migration outcome

Live production schema was inspected read-only on project `withered-paper-69954728`, branch `br-broad-moon-bira83od`, database `neondb`.

The required structures already exist, including:

- Auth/activity: `app_users`, `app_user_sessions`, `auth_login_attempts`, `audit_logs`.
- Single store: `shop_settings`.
- Product and stock: `products`, `product_barcodes`, `categories`, `brands`, `units`, `tax_rates`, `stock_batches`, `stock_movements`, `stock_adjustments`, `stock_counts` and their line tables.
- Sales and tenders: `sales`, `sale_items`, `sale_payments`, `payment_transactions`, `sale_item_batch_allocations`, return tables.
- Purchasing: `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`, `purchase_bills`, `purchase_bill_items`, purchase-return and supplier-credit-note tables.
- Finance and people: `suppliers`, `customers`, `expenses`, `expense_categories`, `expense_payments`, `financial_accounts`, `account_reconciliations`, `staff_profiles`, `attendance_records`, `staff_shifts`, `payroll_periods`, `payroll_records`.

The existing views for product stock, batch expiry, customer dues and supplier balances are reused. No business schema migration was required. The only live Neon change was creation of the least-privilege `marketflow_app` PostgreSQL role; no business records were inserted, updated or deleted, and no table DDL was applied. See `docs/live-neon-connection.md` and `docs/migrations/README.md`.

`shop_settings` currently has no `id = 1` row. No store name, GSTIN, address, cash account or other business data was invented. Configure actual store details before using POS numbering or GST checkout.

## Changed source files in this increment

### Backend

- `backend/src/main/java/com/marketflow/erp/MarketFlowApiApplication.java` — explicit entity and Spring Data repository scan limited to live-schema-compatible packages.
- `backend/src/main/java/com/marketflow/erp/customers/CustomerEntity.java` — remapped to actual `public.customers` fields, including required `customer_code`, balances, active flag and actor UUID.
- `backend/src/main/java/com/marketflow/erp/customers/CustomerRepository.java` — removed invalid `app_user_id` relationship query and added active-customer listing.
- `backend/src/main/java/com/marketflow/erp/customers/CustomerController.java` and `CustomerDtos.java` — explicit authenticated actor injection, DTO size aligned to live schema, dedicated customer-management authorization.
- `backend/src/main/java/com/marketflow/erp/security/Permission.java` and `RolePermissions.java` — added `CUSTOMER_MANAGE` for Admin/Manager only.
- `backend/src/test/java/com/marketflow/erp/security/RolePermissionsTest.java` — asserts Manager can manage customers and Cashier cannot.
- `backend/src/main/java/com/marketflow/erp/customers/CustomerService.java` — safe customer code generation, nullable email/phone handling, blank-name/duplicate validation, actor audit, soft deactivation.
- `backend/src/main/java/com/marketflow/erp/staff/StaffProfileEntity.java` — column lengths and salary precision aligned to live Neon metadata.
- `backend/src/main/java/com/marketflow/erp/loyalty/{LoyaltyController,LoyaltyService}.java` and `backend/src/main/java/com/marketflow/erp/returns/{ReturnsController,ReturnsService}.java` — legacy JPA APIs gated behind the opt-in `legacy-compat` profile until remapped.

- `backend/src/main/java/com/marketflow/erp/operations/RetailOperationsController.java` — authenticated endpoints for inventory, purchasing, suppliers, POS, sales returns, dues, expenses, accounts, reporting, single-store settings, attendance and payroll; financial-report permission enforcement.
- `backend/src/main/java/com/marketflow/erp/operations/RetailOperationsService.java` — transactional operations using existing table/view names verified against Neon metadata; multi-line document workflows, checkout idempotency, FEFO allocations, bill-line derived totals, linked payment flows and verified/unverified GST classification.
- `backend/src/main/java/com/marketflow/erp/products/ProductService.java` — new products default inactive; activating a product validates selling price, HSN and tax-rate effectiveness.
- `src/features/auth/SignInPage.tsx` — role-mismatch handling closes the backend session before Firebase sign-out.
- `backend/src/main/java/com/marketflow/erp/security/Permission.java` — module permissions.
- `backend/src/main/java/com/marketflow/erp/security/RolePermissions.java` — role policy including staff operations and financial report separation.
- `backend/src/main/java/com/marketflow/erp/security/AuthSessionService.java` — session tracking/expiry and backend-observed authentication event handling.
- `backend/src/main/java/com/marketflow/erp/security/FirebaseAuthenticationFilter.java` — verified Firebase token/session enforcement.
- `backend/src/main/java/com/marketflow/erp/security/MarketFlowPrincipal.java` — verified actor/session context.
- `backend/src/main/java/com/marketflow/erp/auth/AuthController.java` — authoritative profile and logout.
- `backend/src/main/java/com/marketflow/erp/activity/EmployeeLoginActivityController.java` — Admin-only activity API.
- `backend/src/main/java/com/marketflow/erp/store/StoreController.java` — single `shop_settings` store context.
- `backend/src/test/java/com/marketflow/erp/staff/StaffServiceTest.java` — principal fixture update.

### Documentation

- `README.md`, `backend/README.md`, `README-FIREBASE-AUTH.md`, `SECURITY_SETUP.md`, `MARKETFLOW_CODE_AUDIT.md`, `docs/backend-foundation.md`, `docs/module-03-inventory-management.md`, `docs/verification-module-02-03.md`, and migration/connection notes — updated to describe the current live schema, true integration boundaries and verification gaps.
- `docs/go-live-acceptance-checklist.md` and `docs/sql/verify-neon-app-role.sql` — owner-side acceptance and read-only Neon connection verification.

### Frontend

- `src/App.tsx` — routes module workspaces and staff/customer panels.
- `src/features/operations/OperationsWorkspacePage.tsx` — POS, sales, inventory, purchasing, suppliers, expenses, accounts, reports and settings.
- `src/features/customers/CustomerAccountsPanel.tsx` — customer sales history, dues and collections.
- `src/features/staff/StaffOperationsPage.tsx` — attendance, shifts and payroll operations.
- `src/features/activity/EmployeeLoginActivityPage.tsx` — separate employee login activity.
- `src/components/Sidebar.tsx` — actual single-store context and module navigation.
- `src/lib/rbac.ts` — centralized `canAccessPage()` policy.
- `src/services/backendApi.ts` — authenticated API methods and models.
- `src/features/dashboard/RoleDashboard.tsx` — role-specific live dashboards and actions.
- `src/index.css` — operations and print styles.

## Verification results

| Check | Result |
|---|---|
| Live Neon schema inspection | PASS — 66 base tables and 11 views inspected. |
| Dedicated `marketflow_app` role | PASS — role created with database/schema-scoped read/write access; tested as the active SQL role. |
| Role privileges | PASS — schema USAGE and SELECT/INSERT/UPDATE/DELETE checked on `public.products`; read/write workflow grants for sales, stock movements and audit tables checked. |
| Role/permission source compile | PASS — `Permission`, `AppRole` and `RolePermissions` compiled with the installed Java 21 compiler. JUnit suite itself was not run. |
| Existing Admin preservation | PASS — one active ADMIN row found; no user record changed. Firebase UID matching still needs owner-side confirmation. |
| Business-data writes / schema DDL | NONE — no business DML or production table DDL executed. |
| Customer JPA mapping | Source corrected against the inspected customer table metadata; Spring/Hibernate startup not yet executed. |
| Frontend `npm ci` | BLOCKED — install timed out in this runtime; runtime is Node 22.16.0 while current locked Firebase packages declare Node >=24.12.0. |
| Frontend typecheck/build | NOT VERIFIED — dependency install was incomplete, so TypeScript reported missing React/Firebase/Vite modules. |
| Maven tests/backend build | NOT RUN — Maven is unavailable in this runtime. |
| Firebase end-to-end | NOT VERIFIED — Firebase Admin service-account file was not supplied and remains a local setup requirement. |
| POS / GRN / refund production smoke test | NOT RUN — genuine store, product pricing/tax and stock records are not ready for transactions. |

## Current production data readiness

- 100 product records exist but all are inactive and marked `REVIEW_REQUIRED`. Every one lacks HSN, linked tax-rate mapping, positive selling price and product barcode.
- `shop_settings` has no store row. Suppliers, customers, staff, stock batches, purchase orders, goods receipts, sales and payment transactions are empty.
- Reference records and financial accounts exist, but no opening cash/bank balances were assumed.

## Remaining production acceptance work

1. On the Windows development machine, use Node.js 24.12+ and reinstall dependencies cleanly so TypeScript and the production Vite build can run with the Windows native Rolldown package.
2. Run `mvn.cmd clean test` from `backend` with Maven 3.9+ installed.
3. Configure genuine `shop_settings` values and validate real product prices, HSN/GST classification, supplier/customer data, financial account opening balances and physical opening stock. The current 100 products must remain inactive until those fields are verified.
4. Configure the Firebase Admin service account securely outside the repository, verify the existing Admin Firebase UID, then run real sign-in, session, POS, GRN and refund smoke tests using controlled test data.
5. Review business-specific accounting and GST treatments with the store's accountant before statutory use.
6. Configure and verify backup/restore policy in the Neon Console.
