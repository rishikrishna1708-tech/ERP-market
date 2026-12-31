# MarketFlow project progress

Updated: 2026-12-31

## Current gate

**Stage 0 — baseline checks: COMPLETE WITH BLOCKERS.** The source inventory is
recorded in [docs/stage-0-baseline-report.md](./docs/stage-0-baseline-report.md);
the exhaustive authenticated, control-by-control workflow audit remains NOT
VERIFIED because no safe test data or account session was available.

**Stage 1 — critical billing correctness: PARTIALLY IMPLEMENTED; verification
and data-safety blockers remain. Stages 2–8: NOT STARTED as full stages.**

**Overall production verdict: NOT READY.** The Stage 1 changes below pass unit,
typecheck, build and existing smoke tests, but authenticated workflows have not
been exercised against safe test data. Existing product/tax/shop setup blockers
remain.

## Finalization update

- **DONE** — Added live global module suggestions under the top search box.
  Typing `su` now prioritizes matching modules such as `Supplier Management`
  and `Help & Support`; suggestions support mouse selection, Arrow Up/Down,
  Enter and Escape. Verified by a focused Playwright test.
- **DONE** — Fixed the blank-page crash caused by adding `useMemo` after
  conditional application returns. The memoized module suggestions are now
  declared before all early returns, preserving React hook order across loading,
  sign-in and authenticated states. Verified with typecheck, build, npm tests,
  and a live browser reload showing the Dashboard.
- **DONE** — Published the Render Blueprint with the API explicitly configured
  for Render's free compute plan (commit `29a0c6e` on
  `marketflow-upload`) to avoid opting into paid compute.
- **BLOCKED** — Render is ready for its Blueprint environment setup, but no
  deployment has been started. It requires the Neon `test` branch URL and
  credentials, Firebase browser/Admin configuration, and the bootstrap admin
  UID to be entered through Render's secure settings. No card details or
  application secrets were entered or shared.
- **DONE** — After explicit confirmation, deleted Neon branches
  `marketflow-6mo-demo` and `mcp-migration-2026-12-17T06-43-06`. Verified that
  `test` remains ready and `production` remains the primary/default branch.
  No application credentials, schema, or business data were changed.

- **DONE** — Added [FINAL_REPORT.md](./FINAL_REPORT.md) with itemized Stage 1–8
  status, validation evidence, safety blockers, owner prerequisites, and the
  NOT READY verdict.
- **BLOCKED** — No authenticated purchase-to-day-end flow, branch writes,
  schema export/restore, or live database session-timezone tests were performed:
  the configured Neon endpoint does not independently confirm the `test`
  branch.
- **NOT VERIFIED** — Stages 2–8 remain incomplete or unverified as described in
  the final report. Existing modules are not treated as production-certified
  solely because they are present in source.
- **DONE** — Latest local checks: `npm run typecheck` passed,
  `npm run build` passed with the existing Vite chunk-size warning,
  `mvn clean test` passed (64 tests, 0 failures/errors/skips), and
  `npm run test:e2e` passed (4 tests).
- **NOT VERIFIED** — Java 25 support; the project and available local JDK remain
  on Java 21.
- **BLOCKED** — The live-schema baseline, seeded test fixtures, authenticated
  reconciliation, and test-branch backup/restore still require a confirmed
  test-branch endpoint and safe credentials/tooling.
- **DONE** — Created and inspected
  `../MarketFlow-FINAL-source-2026-12-30.zip` (205 files). Verification
  confirmed the final reports are included and environment secrets,
  key/credential files, generated output, and dependency/build directories are
  excluded.
- **DONE** — Added `npm test`, lazy-loaded major frontend route workspaces,
  Dockerfiles, Compose/nginx staging setup, CI workflow, Neon backup/restore
  templates, deployment notes, and English/Tamil operator guides.
- **DONE** — Final local validation: `npm run typecheck`, `npm run build`,
  `npm test`, `npm run test:e2e`, and `mvn -f backend/pom.xml clean test` pass.

## Stage 0 results

- **DONE** — Frontend TypeScript check passed.
- **DONE** — Production build passed; Vite reported the existing large-chunk
  warning.
- **DONE** — `mvn clean test` passed: 54 tests, 0 failures, 0 errors.
- **DONE** — Playwright passed: 4 tests against the active frontend on port
  5174 and backend on port 8081.
- **DONE** — Neon schema and aggregate business-data checks ran in a confirmed
  read-only transaction. No production writes or migrations were performed.
- **DONE** — Corrected the API-security E2E test so it can target the actual
  configured frontend origin and API base URL.
- **DONE** — Verified the frontend responds on port 5174 and Spring Boot health
  reports UP on port 8081.

## Stage 1 implementation

- **DONE** — Checkout treats selling prices as GST-inclusive, splits the tax
  into taxable/CGST/SGST or IGST amounts, rounds the final invoice to rupees,
  and returns a separate round-off value. The POS estimate uses the same
  inclusive-price and per-line cent rounding behavior.
- **DONE** — Checkout rejects prices above configured MRP and validates
  quantities against each unit's fractional/decimal precision. The POS cart
  now supports decimal quantities for fractional units.
- **DONE** — Return values are allocated from the original taxable/gross line
  totals across repeated partial returns. Return processing applies approved
  returns against outstanding credit before allowing a payment refund, supports
  customer store credit for credit-sale excess, and requires an open cashier
  shift for cash refunds.
- **DONE** — Posted returns are deducted from GST reconciliation by original
  line tax classification. Date generation and report boundaries use
  Asia/Kolkata.
- **DONE** — Frontend permission checks accept the backend's canonical bare
  permission names and legacy `PERM_`-prefixed checks.
- **DONE** — Added focused unit tests for inclusive local/interstate GST,
  cent-level tax allocation, rupee rounding, MRP limits, repeated return
  rounding, and Asia/Kolkata date boundaries.
- **DONE** — Sales, returns, sales summaries, profit/loss and GST report date
  ranges now compare UTC instants to explicit Asia/Kolkata day boundaries;
  timestamp-to-business-date projections no longer rely on the PostgreSQL
  session time zone.
- **DONE** — Invoice round-off is capped by the total post-discount MRP limit;
  products without MRP are blocked from checkout. Partial return round-off
  cannot exceed the original amount allocated to returned lines.
- **DONE** — POS product search now queries the paginated server-side catalog;
  Enter uses exact barcode lookup (including registered non-primary barcodes)
  with an exact SKU/barcode search fallback.
- **DONE** — Latest complete validation: `mvn clean test` passed: 64 tests,
  0 failures, 0 errors, 0 skipped; `npm run typecheck` passed;
  `npm run build` passed; Playwright passed 4 of 4 tests against local
  services. Vite still reports the existing large-chunk warning.
- **NOT VERIFIED** — Authenticated checkout/return workflows, actual SQL
  behavior with UTC vs Asia/Kolkata PostgreSQL sessions, 10,000-product search
  timing, concurrency under live traffic, and the latest changes against a safe
  isolated database.
- **BLOCKED** — Database writes/sample records and live-schema baseline export.
  Neon CLI confirmation found project `withered-paper-69954728`,
  endpoint `ep-holy-river-bi38pq2s.c-5.ap-southeast-1.aws.neon.tech`, and branch
  `br-broad-moon-bira83od` named `[default] production`. It is not the required
  `test` branch. No DB writes or migrations were attempted.
- **NOT VERIFIED** — Java 25 target: the repository remains configured for Java
  21 and the available local runtime is Java 21. No runtime upgrade was made
  without a matching installed JDK and validation.

## Verified blockers and unverified areas

- **BLOCKED** — All 100 products are inactive; each lacks HSN and an active tax
  mapping, and the product-barcode table is empty. No stock batches exist.
- **BLOCKED** — No suppliers, customers, purchase orders, goods receipts,
  sales, sale payments, or payroll records exist for genuine end-to-end
  workflow validation.
- **BLOCKED** — One of the 10 existing staff profiles has a missing or
  non-positive base salary. No salary value was created or changed.
- **BLOCKED** — The configured shop record has no GSTIN. No store details were
  changed.
- **NOT VERIFIED** — Real Firebase sign-in, existing-account role flows,
  authenticated POS/purchasing/refund/payroll flows, and payment integrations.
- **NOT VERIFIED** — Performance targets, 10,000-product search, hardware,
  offline queue, deployment, backup restore, and tablet/mobile workflows beyond
  the sign-in layout test.

## Next gate

Stage 1 remains partially implemented pending database/session and authenticated
workflow verification. Stages 2–8 remain incomplete. No accounts, employee
profiles, business records, or production schema objects have been created or
modified.
