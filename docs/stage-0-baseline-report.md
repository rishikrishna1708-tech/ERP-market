# MarketFlow Stage 0 — baseline and audit

**Date:** 2026-12-30  
**Scope:** Existing project inspection and verification only. No production
business data or schema was changed.

## Verdict

**NOT READY for live supermarket operations.** The requested project and
baseline checks are complete, but live checkout must wait for product/tax
readiness and a correction to GST-inclusive pricing. Real transaction flows
could not be exercised safely because the current database has no active,
sellable inventory or transaction history.

Stage 1 has not started. Approval is required before proceeding. The source
inventory is complete, but an exhaustive authenticated button-by-button
workflow audit is **NOT VERIFIED** because no safe test transactions or
authenticated account session were available.

## Repository and runtime

- The application is in the nested `MarketFlow-Supermarket-ERP` directory.
- No `PROGRESS.md` existed at the start of this audit. This report and the new
  progress file were added as requested.
- Neither the workspace root nor the nested application directory contains a
  `.git` directory. A Git diff, commit history, and commit cannot be verified.
- `package.json` requires Node.js `>=24.12.0`; the available runtime is
  Node.js 24.15.0.
- `backend/pom.xml` targets Java 21; Java 21.0.13.1 and Maven 3.10.3 are
  available.
- The frontend exposes `typecheck`, `build`, and `test:e2e` scripts. No separate
  frontend lint script is defined.

## Test evidence

| Check | Result | Evidence / limitation |
|---|---|---|
| `npm run typecheck` | PASS | TypeScript completed with no diagnostics. |
| `npm run build` | PASS | Vite built successfully. The minified JavaScript bundle is about 744 kB and triggers Vite's existing 500 kB chunk warning. |
| `mvn clean test` | PASS | 54 tests across 9 test classes; 0 failures, 0 errors, 0 skipped. |
| `npm run test:e2e -- --workers=1` | PASS | 4 Playwright tests passed against `http://127.0.0.1:5174` and `http://127.0.0.1:8081`. |
| Frontend availability | PASS | HTTP 200 on port 5174. |
| Backend availability | PASS | `/actuator/health` returned `UP` on port 8081. |
| Real Firebase sign-in | NOT VERIFIED | Frontend/backend project identifiers match and the configured Admin service-account file exists, but it was not read and no existing account was used to authenticate. |
| Authenticated business workflows | NOT VERIFIED | No active products, stock, suppliers, customers, or transaction records are available for safe workflow testing. |
| Performance and hardware | NOT VERIFIED | No load/performance or physical scanner, scale, printer, or payment-gateway tests exist in the baseline suite. |

The E2E API-security test originally hard-coded the default ports 8080 and
5173, so its first pass did not prove the active local endpoints. It was updated
to accept `PLAYWRIGHT_API_BASE_URL` and derive the CORS origin from
`PLAYWRIGHT_BASE_URL`; the full E2E suite was rerun and passed against ports
8081 and 5174.

The active local frontend is at `http://localhost:5174`; the API is at
`http://localhost:8081`. Environment files and credentials were not included
in this report.

## Live Neon inspection

All database queries were `SELECT` or information-schema/metadata queries in a
transaction confirmed with `transaction_read_only=on`, followed by rollback.
The connected role was the configured least-privilege application role. No
business DML, DDL, migration, account creation, or seed operation was run.

### Schema structure

- 66 public base tables and 11 public views.
- 987 table constraints, including 153 foreign-key constraints.
- 167 indexes and 0 user-defined triggers.
- No `flyway_schema_history` table was present.
- `backend/src/main/resources/application.yml` has Flyway disabled and
  Hibernate set to schema validation. Seven SQL migration files exist under
  `backend/src/main/resources/db/migration`; they were not applied.

### Identity and staffing aggregates

- Six active `app_users` records: 1 Admin, 1 Manager, 2 Cashiers,
  1 Inventory Staff, and 1 Accounts user.
- No active account was missing a Firebase UID, and no duplicate Firebase UID
  was found. Individual identities were not read or reported.
- Ten active staff profiles match the requested designation counts exactly:
  Store Manager 1, Cashier 2, Inventory Staff 3, Accounts Staff 1,
  Sales/Floor Staff 2, Packing Assistant 1.
- One profile has a missing or non-positive base salary. No salary was read,
  filled, or modified. There are no payroll records.

### Store and operational data aggregates

- One `shop_settings` record exists. Store name, address, state code, and
  invoice prefix are populated; GSTIN is missing.
- 100 products exist. All have a positive selling price and MRP, and none has
  a selling price above MRP. All 100 are inactive; all 100 lack HSN and a tax
  rate link. There are 0 product barcode rows.
- There are 0 stock batches, suppliers, customers, purchase orders, goods
  receipts, sales, sale payments, and payroll records.

These are aggregate results only; customer details, employee identities,
salary values, store contact/tax values, product names/prices, credentials, and
other personal or sensitive values were not included.

## Application inventory and security observations

- The frontend declares 16 page keys in
  `src/components/Sidebar.tsx`; `src/App.tsx` routes the dashboard, products,
  customers, staff, risk, activity, help, and nine operational workspaces.
- The active POS and operations UI is in
  `src/features/operations/OperationsWorkspacePage.tsx`.
  `src/features/pos/POSPage.tsx` has no imports or call sites in `src`; treat it
  as legacy until a later review confirms safe removal.
- Spring method security is enabled in
  `backend/src/main/java/com/marketflow/erp/config/SecurityConfig.java`.
  The controllers use permission annotations, and the existing role-policy
  tests pass. The API E2E checks confirm unauthenticated access is denied for
  selected endpoints; they do not prove every permission combination.
- The UI and several operations rely on client-side prompts and action gating.
  Their authenticated behavior and error handling have not been exhaustively
  exercised against live business records.
- `IMPLEMENTATION_STATUS.md` is dated 2026-12-19 and contains older runtime
  and database snapshots. In particular, its statements that no shop settings
  row existed and that product prices were absent do not match this audit's
  current read-only query.

## Stage 1 findings to address after approval

These are source-level findings, not claims of successful production workflow
tests:

1. **GST-inclusive price behavior:** In
   `backend/src/main/java/com/marketflow/erp/operations/RetailOperationsService.java`,
   checkout treats `selling_price` as the taxable base and adds CGST/SGST or
   IGST to calculate the line total. That conflicts with the stated requirement
   that the entered selling price already includes GST.
2. **MRP ceiling:** The checkout product query does not load MRP, and the
   checkout calculation does not enforce that the charged unit price is at or
   below MRP.
3. **POS search scale:** The active POS requests at most 100 active products
   and filters that loaded page locally. Server-side product search and
   10,000-product barcode/search performance are not verified.
4. **POS feature gaps:** The active UI supports at most two tender methods.
   The source audit found no offline provisional queue, weighing-scale or
   scale-barcode flow, UPI QR/payment verification, denomination count, X/Z
   reports, or separate cash-in/cash-out workflow.
5. **Invoice totals:** The inspected checkout path has no explicit rupee
   round-off line/calculation. Receipt printing is present, but automatic
   printing and hardware behavior are not verified.
6. **Business dates:** The operations service uses `LocalDate.now()` in
   document/date generation. The source does not establish that these calls
   always use `Asia/Kolkata`, regardless of the host JVM timezone.
7. **Workflow coverage:** Existing unit tests do not exercise checkout tax,
   batch allocation, payment idempotency, refunds, returns, cash closing,
   purchase receipt posting, or report totals end to end. Live data conditions
   currently block safe smoke tests.

## Files changed during Stage 0

- `e2e/api-security.spec.ts` — API URL and frontend CORS origin now follow the
  Playwright environment settings, allowing tests to target the active local
  ports.
- `PROGRESS.md` — added the stage gate and verified progress.
- `docs/stage-0-baseline-report.md` — this evidence-based baseline report.

No application business logic, Firebase identity, employee profile, salary,
product, store record, or production schema object was changed.

## Stage gate

**Stage 0 baseline checks: COMPLETE WITH BLOCKERS.** The authenticated
control-by-control audit remains **NOT VERIFIED**. Review this baseline and
approve before Stage 1. No deployment, paid service, production migration, or
production transaction was started.
