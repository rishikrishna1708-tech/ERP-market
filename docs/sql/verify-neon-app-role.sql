-- Read-only smoke check for the MarketFlow application role.
-- Connect to ERP-gro / br-broad-moon-bira83od / neondb as marketflow_app.

SELECT
    current_user AS connected_role,
    current_database() AS connected_database,
    has_schema_privilege(current_user, 'public', 'USAGE') AS can_use_public_schema,
    has_table_privilege(current_user, 'public.products', 'SELECT') AS can_read_products,
    has_table_privilege(current_user, 'public.products', 'INSERT') AS can_insert_products,
    has_table_privilege(current_user, 'public.products', 'UPDATE') AS can_update_products,
    has_table_privilege(current_user, 'public.products', 'DELETE') AS can_delete_products,
    has_table_privilege(current_user, 'public.sales', 'INSERT') AS can_create_sales,
    has_table_privilege(current_user, 'public.stock_movements', 'INSERT') AS can_append_stock_movements,
    has_table_privilege(current_user, 'public.audit_logs', 'INSERT') AS can_write_audit_logs;

-- Data readiness only; this query does not change production records.
SELECT 'app_users' AS table_name, count(*) AS row_count FROM public.app_users
UNION ALL SELECT 'shop_settings', count(*) FROM public.shop_settings
UNION ALL SELECT 'products', count(*) FROM public.products
UNION ALL SELECT 'suppliers', count(*) FROM public.suppliers
UNION ALL SELECT 'customers', count(*) FROM public.customers
UNION ALL SELECT 'stock_batches', count(*) FROM public.stock_batches
UNION ALL SELECT 'sales', count(*) FROM public.sales
UNION ALL SELECT 'purchase_orders', count(*) FROM public.purchase_orders;
