# MarketFlow finalization report

Updated: 2026-12-30

## Verdict: NOT READY

Some Stage 1 billing correctness changes were implemented and the available
automated checks pass. This does **not** certify the ERP for live supermarket
operations. The authenticated business workflow, database-dependent accounting,
tax treatment, deployment, required performance targets, and all-role UI audit
remain incomplete or unverified.

## Safety and database status

- **CONFIRMED BLOCKED** — Neon CLI confirms project
  `withered-paper-69954728`, endpoint
  `ep-holy-river-bi38pq2s.c-5.ap-southeast-1.aws.neon.tech`, and branch
  `br-broad-moon-bira83od` named `[default] production`. This is **not** the
  required `test` branch. No database write, migration, sample record, schema
  export, backup, or restore was attempted.
- **BLOCKED** — `pg_dump`, `psql`, Docker, and Neon branch tooling are not
  installed/available here. A full live-schema baseline cannot be safely
  generated from the confirmed test branch.
- **BLOCKED** — The existing `V1__Initial_baseline.sql` is not an empty-database
  schema bootstrap; it contains an `ALTER SYSTEM` statement and comments
  describing baselining an already-existing schema. Flyway is disabled in
  `application.yml`. It was not run or modified.
- **DONE** — Existing Neon records, Firebase identities, user accounts,
  employee profiles, products, prices, and store configuration were not
  changed.
- **NOT VERIFIED** — The latest modified source was validated locally, not
  against a database whose test-branch identity could be confirmed.

## Stage 1 — critical billing correctness

- **DONE (code and unit tests)** — Checkout extracts GST from the inclusive
  selling price; local and interstate tax components are calculated without
  adding tax above the gross line price.
- **DONE (code and unit tests)** — Invoice rupee rounding is capped at the
  post-discount MRP limit. An MRP/price of ₹10.50 for quantity one remains
  ₹10.50 rather than rounding up and charging above MRP. Checkout rejects
  products without an MRP.
- **DONE (code and unit tests)** — Partial return allocation uses cumulative
  quantity rounding to allocate original taxable/gross values across repeated
  partial returns; return rounding is capped at the allocated return amount.
- **DONE (code)** — Cash refunds require the refunding user's open shift.
  Returns against unpaid customer balances are applied to the outstanding
  amount before a cash refund; customer store-credit transactions are written
  for the remaining store-credit amount.
- **NOT VERIFIED** — Customer balance views and the customer credit ledger were
  not exercised with posted sale/return/refund records. The requested
  "reduces customer due exactly once" behavior needs an authenticated isolated
  database workflow.
- **DONE (code)** — Date-filter and report timestamp comparisons use explicit
  Asia/Kolkata timestamp boundaries; sales and return business-date projections
  no longer cast timestamptz values using the database session timezone.
- **NOT VERIFIED** — No live PostgreSQL query was run with both UTC and
  Asia/Kolkata session time zones. The focused test asserts the SQL boundaries,
  not actual database behavior under each session.
- **DONE (code)** — POS type-ahead search requests a server-paged set of up to
  30 active products; Enter performs server barcode lookup then exact SKU or
  barcode fallback. Barcode lookup uses the product barcode endpoint rather
  than filtering only the current page.
- **NOT VERIFIED** — Search/scan over 10,000 products and the <300 ms target
  were not benchmarked. No 10,000-product test dataset was available.
- **BLOCKED** — Test-branch sample products (including a kilogram unit), stock,
  supplier, customer, and dummy shop settings were not created because branch
  identity could not be established.
- **BLOCKED** — A complete live schema baseline and empty-database bootstrap
  require a confirmed test branch, database tooling, and a reviewed migration
  strategy.

## Stage 2 — billing counter

- **NOT VERIFIED** — Existing POS supports checkout, GST split, tender
  selection, customer credit checks, invoice preview/print, and sales invoice
  reprint paths. They have not been tested end-to-end with authenticated
  transactions.
- **NOT VERIFIED** — A4 and 80mm layouts, GST registration/composition/
  unregistered invoice modes, FSSAI, HSN, MRP and savings display, automatic
  printing, and payment-mode accuracy are not certified. FSSAI and GST mode
  fields are not confirmed in the current store schema.
- **NOT VERIFIED** — Change due, hold/resume, manager-approved voids, role
  discount limits, scanner-first flows, weighing-scale barcodes, UPI QR/payment
  confirmation, cash in/out, denomination counts, X/Z reports, and invoice
  scan return are not verified as complete.
- **BLOCKED** — Real payment-gateway/card-terminal confirmation requires the
  owner's merchant credentials and hardware/provider account.

## Stage 3 — products, stock, purchase

- **NOT VERIFIED** — Existing product catalog, single-barcode editing,
  purchase/receipt flows, batch stock, FEFO allocation, expiry alerts,
  wastage/adjustments, and stock counts exist in the repository but were not
  run in a complete authenticated business flow.
- **NOT VERIFIED** — CSV/Excel import/export, per-batch MRP, multiple-barcode
  maintenance, case-to-piece conversion, Tamil product names, shelf/barcode
  label printing, reorder-to-draft-PO, supplier price history, free schemes,
  partial receipts, and debit notes are not verified as implemented.
- **BLOCKED** — Seeded stock/purchasing workflow requires confirmed test-branch
  access and safe test fixtures.

## Stage 4 — customers, offers, staff, accounts

- **NOT VERIFIED** — Existing customer, loyalty, staff, attendance, payroll,
  expense, accounts, and reconciliation modules have not been clicked through
  for each role or reconciled against isolated persisted transactions.
- **NOT VERIFIED** — Percentage/flat/buy-X-get-Y/combo/slab offer rules and
  offer date boundaries, customer statements, role changes, and cash/bank
  ledger reconciliation are not certified.
- **BLOCKED** — Real Firebase sign-in and existing Admin/Cashier credentials
  were not available for authenticated role testing. No users or employee
  profiles were created or changed.

## Stage 5 — reports

- **DONE (code only)** — Existing sales, inventory, profit/loss, and GST
  classification report paths are present; GST report code subtracts posted
  returns using original line tax classification.
- **NOT VERIFIED** — Report results have not been compared against persisted
  sales, returns, payments, stock movements, and dashboard totals in the test
  database.
- **NOT VERIFIED** — Product/category/hour/cashier/payment-mode sales
  breakdowns, margin, best/slow sellers, dead stock, expiry loss, dues, date
  comparison, paging, chart coverage, and export completeness are not certified.

## Stage 6 — security and speed

- **DONE (existing test coverage)** — Existing API security/CORS smoke tests
  passed. The new search remains server-side and paginated.
- **NOT VERIFIED** — Authorization and input checks across every endpoint,
  rate limiting, complete audit coverage, dependency scan results, mobile/
  tablet workflows, all-role control testing, and bundle splitting are not
  complete or certified.
- **NOT VERIFIED** — Targets for 10,000 products, 100,000 bills, <300 ms scans,
  <2 s checkout, and five concurrent counters were not measured.
- **DONE (safe choice)** — Offline billing remains off. It must not be enabled
  until locally queued invoice identity, payment reconciliation, and
  exactly-once stock/payment synchronization can be proven correct.

## Stage 7 — deployment preparation

- **DONE (templates only)** — Added frontend and backend Dockerfiles,
  `docker-compose.yml`, nginx reverse-proxy configuration, staging/production
  environment templates, CI workflow, backup/restore PowerShell templates,
  deployment guidance, rollback notes, and health-check configuration.
- **DONE (documentation)** — Added English and Tamil cashier guides and an
  English admin guide.
- **NOT VERIFIED** — HTTPS, exact production CORS against live origins,
  monitoring/error reporting providers, real backup execution, restore testing,
  container deployment and rollback were not executed.
- **DONE (configuration only)** — Connected Render to GitHub branch
  `marketflow-upload` and published an explicit free API plan in commit
  `29a0c6e`. No paid plan or card details were supplied.
- **BLOCKED** — No deployment was performed. The Render Blueprint requires
  the owner to enter the Neon `test` branch credentials and Firebase settings
  in Render, upload the Firebase Admin secret file, and provide the verified
  bootstrap administrator UID. No application secrets were entered or shared.
  Production deployment was not attempted.

## Stage 8 — extras

- **BLOCKED** — WhatsApp/SMS bill delivery requires a provider account,
  credentials, and explicit customer consent workflow.
- **BLOCKED** — Automatic UPI/card payment confirmation requires provider
  credentials, merchant onboarding, and/or payment hardware.
- **NOT VERIFIED** — Tally-compatible export, online order/delivery stock
  reservation, multi-branch stock transfer, and GST e-invoicing are not
  complete or certified. GST e-invoicing additionally requires eligibility,
  GST credentials, and authorized integration.

## Validation evidence

| Check | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run build` | PASS; route workspaces split into lazy chunks; main chunk 422.54 kB |
| `npm test` / `npm run test:e2e` | PASS; 5 Playwright tests including module suggestions |
| `mvn clean test` | PASS; 64 tests, 0 failures, 0 errors, 0 skipped |
| `npm run test:e2e` | PASS; 4 tests against local frontend `localhost:5174` and API `localhost:8081` |
| Authenticated purchase-to-day-end workflow | NOT RUN; no confirmed test branch and no authenticated test account session |
| UTC vs Asia/Kolkata PostgreSQL session integration test | NOT RUN |
| Database schema baseline export / restore | NOT RUN; branch and required tools unavailable |
| 10,000-product and 100,000-bill benchmarks | NOT RUN |
| Every-screen/every-button/every-role click audit | NOT RUN |

The main JavaScript chunk is 422.54 kB after route-level lazy loading. Tests
emitted the existing Mockito dynamic-agent warning and one
expected logged database-unavailable exception in its dedicated failure-path
test; the suite passed.

## Required before any live use

1. Provide/confirm a Neon endpoint whose branch identity is independently
   verified as `test`; do not use production for test data.
2. Export and review the test-branch schema, replace the non-bootstrap baseline
   with a proper versioned schema strategy, and validate empty-database
   creation/restore before any production migration discussion.
3. Configure safe test-only store, tax, products, inventory, customer,
   supplier, staff, and financial account records.
4. Run authenticated purchase, receipt, cash/credit sale, return, refund,
   day-end, GST, stock, cash, and customer-dues reconciliation tests.
5. Complete printer/device and merchant integration tests, security/role
   coverage, load/concurrency tests, deployment/backup/restore readiness, and
   both operator guides.
6. Resolve real store compliance data (GST mode, GSTIN/FSSAI when applicable),
   product HSN/tax classification, active catalog, stock, and financial
   account configuration.

**Final verdict: NOT READY for production.** Only the listed local checks and
code-level Stage 1 changes are proven. No production data was written and no
deployment occurred.
