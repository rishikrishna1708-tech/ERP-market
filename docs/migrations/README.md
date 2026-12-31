# Database migration record

## 2026-12-19 — no schema migration required

The live MarketFlow Neon schema was inspected read-only before implementation. The requested workflows map to existing tables and views. No new table, column, constraint, trigger or index was required for this increment.

The implementation reuses (among others):

- `shop_settings` for the single configured store.
- `stock_batches` and append-only `stock_movements` for on-hand inventory, FEFO and adjustments.
- `sales`, `sale_items`, `sale_payments`, `payment_transactions` and `sale_item_batch_allocations` for checkout and collections.
- `purchase_orders`, `goods_receipts`, `goods_receipt_items`, `purchase_bills` and their line tables for purchasing.
- `expenses`, `financial_accounts`, supplier/customer allocation records and existing balance views for finance.
- `app_users`, `app_user_sessions`, `auth_login_attempts` and `audit_logs` for identity/activity.
- `staff_profiles`, `attendance_records`, `staff_shifts`, `payroll_periods` and `payroll_records` for staff operations.

**No table/schema migration was applied and no business-data DML or destructive SQL was run.** One least-privilege PostgreSQL application role, `marketflow_app`, was created for the application connection; see `docs/live-neon-connection.md`. An empty or dummy SQL migration is intentionally not supplied. If a later validated requirement needs DDL, create a versioned migration and test it on a Neon child branch before requesting production application.

## Environment-specific setup still required

- `shop_settings` has no singleton row (`id = 1`) yet. Enter the real store profile using the Settings screen; do not insert placeholder store data.
- Create/verify a real financial account before posting payment transactions.
- Ensure products are linked to the intended active `tax_rates` rows and have correct HSN values before relying on classified GST output.
