-- Flyway Baseline Migration
-- This migration marks the current database schema as version 1.
-- Since the backend uses spring.jpa.hibernate.ddl-auto=validate,
-- the existing schema must already match the JPA entity definitions.
-- All subsequent migrations are additive and must not drop or modify existing tables/columns.
--
-- Baseline entities covered (matching existing database tables):
--   app_users, brands, categories, tax_rates, units,
--   products, product_barcodes, product_price_history,
--   customers, loyalty_memberships, loyalty_program_settings,
--   loyalty_rewards, loyalty_tiers, loyalty_transactions,
--   refund_audit_log, refund_transactions, return_approval,
--   sales_return, sales_return_item, sale, staff_profiles
--
-- To baseline Flyway against an existing schema:
--   mvn flyway:baseline -Dflyway.baseline-on-migrate=true
-- This sets the schema version to 1 without running any migrations.

ALTER SYSTEM SET flyway_schema_version = '1';