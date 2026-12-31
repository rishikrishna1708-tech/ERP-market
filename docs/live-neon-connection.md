# Live Neon connection record — 19 December 2026

## Target

- Project: `ERP-gro` / `withered-paper-69954728`
- Branch: `br-broad-moon-bira83od`
- Database: `neondb`
- Endpoint: `ep-holy-river-bi38pq2s.c-5.ap-southeast-1.aws.neon.tech`
- Region: AWS Singapore (`ap-southeast-1`)
- Pooler: disabled; use the direct endpoint.

## Safety confirmation

- Neon branch ID `br-broad-moon-bira83od` is named `[default] production`.
- The configured endpoint `ep-holy-river-bi38pq2s.c-5.ap-southeast-1.aws.neon.tech`
  is the endpoint for this production branch.
- Therefore `backend/.env` is **not confirmed as a test-branch configuration**
  and must not be used for migrations or business-record writes.
- No DDL, INSERT, UPDATE, DELETE or migration was run after this confirmation.

## Application credential

A dedicated PostgreSQL role named `marketflow_app` was created on the target branch. It is scoped to `neondb` and the `public` schema with `read_write` privileges. It is not an administrator role and is not a member of `neon_superuser`.

Password is issued once and supplied separately to the project owner. It is deliberately not stored in this repository or archive. Set it as `DATABASE_PASSWORD` in the local `backend/.env` file.

JDBC URL:

```text
jdbc:postgresql://ep-holy-river-bi38pq2s.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
```

Username: `marketflow_app`

The role was authenticated for a read query and returned `current_user=marketflow_app`, `current_database=neondb`, product_count=100, user_count=1 and shop_settings_count=0. PostgreSQL privilege checks confirmed schema USAGE and SELECT/INSERT/UPDATE/DELETE on `public.products`.

## Schema and data inspection

- 66 base tables and 11 views were present in `public`.
- Existing Admin user count: 1.
- Products: 100 total; 0 active; all 100 are `REVIEW_REQUIRED`; all have no HSN, no tax-rate mapping, no positive selling price and no product barcode rows.
- Brands: 53.
- Categories: 25.
- Units: 21.
- Tax rates: 4.
- Expense categories: 15.
- Active financial accounts: 3.
- `shop_settings`: no singleton row.
- Suppliers, customers, stock batches, sales, purchase documents and staff profiles: 0 rows at inspection time.

## Production changes

- PostgreSQL role creation only: `marketflow_app`.
- No table/column/index/constraint DDL was applied.
- No business record was inserted, updated or deleted.
- The existing Admin account and reference data were preserved.

## Application-side requirements still pending

- Copy `backend/.env.example` to `backend/.env` and paste the database role password locally.
- Install the Firebase Admin service-account JSON for `erp-gro` outside the repository and set `FIREBASE_SERVICE_ACCOUNT_PATH`.
- Verify the existing Admin's stored Firebase UID against Firebase Authentication; leave bootstrap blank unless a verified first-admin link is truly required.
- Complete actual shop settings, product/pricing/tax review, supplier/customer details and opening stock only from the owner's verified business records.
- Run the Spring Boot app and authenticated workflow smoke tests after local secrets are configured.
