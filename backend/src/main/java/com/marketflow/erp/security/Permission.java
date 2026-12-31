package com.marketflow.erp.security;

public enum Permission {
    DASHBOARD_VIEW("View workspace dashboard"),
    DASHBOARD_VIEW_SALES("View sales revenue metrics on dashboard"),
    DASHBOARD_VIEW_PURCHASES("View purchase spend metrics on dashboard"),
    DASHBOARD_VIEW_PROFIT("View gross profit and margin metrics"),

    POS_ACCESS("Access POS & Billing checkout"),
    SALES_VIEW("View completed sales and invoices"),
    SALES_REFUND("Process permitted sales returns and refunds"),

    PRODUCT_VIEW("View active product catalogue"),
    PRODUCT_VIEW_INACTIVE("View inactive or archived products"),
    PRODUCT_VIEW_COST("View product purchase cost and margin data"),
    PRODUCT_CREATE("Create new products"),
    PRODUCT_EDIT("Edit product details and pricing"),
    PRODUCT_ARCHIVE("Archive or reactivate products"),
    PRODUCT_PRICE_HISTORY_VIEW("View product price change history"),

    CATALOG_MASTER_CREATE("Create categories, brands and measurement units"),
    TAX_RATE_CREATE("Create and manage GST tax rates"),

    INVENTORY_VIEW("View stock levels, batches and expiry alerts"),
    INVENTORY_MANAGE("Receive stock, post counts and stock adjustments"),

    PURCHASE_VIEW("View purchase orders, goods receipts and purchase bills"),
    PURCHASE_CREATE("Create purchase orders and receiving documents"),
    PURCHASE_RECEIVE("Post verified goods receipts and purchase returns"),
    PURCHASE_APPROVE("Approve purchase orders and bills"),
    SUPPLIER_VIEW("View supplier directory and balances"),
    SUPPLIER_MANAGE("Create and update supplier records"),
    CUSTOMER_VIEW("View customer directory and purchase history"),
    CUSTOMER_MANAGE("Create and update customer records"),

    EXPENSE_VIEW("View operating expenses"),
    EXPENSE_MANAGE("Create and modify operating expenses"),
    EXPENSE_APPROVE("Approve and post operating expenses"),
    ACCOUNTS_VIEW("View financial accounts, ledgers and reconciliation"),
    ACCOUNTS_MANAGE("Record supplier payments, customer collections and reconciliations"),

    REPORTS_VIEW("View operational and inventory reports"),
    REPORTS_FINANCIAL_VIEW("View financial and profitability reports"),

    STAFF_VIEW("View employee directory and profiles"),
    STAFF_MANAGE("Create and edit employee profiles"),
    STAFF_ROLE_ASSIGN("Assign or change employee roles"),
    STAFF_STATUS_CHANGE("Activate or deactivate employee accounts"),
    STAFF_ATTENDANCE_MANAGE("Manage employee attendance and shifts"),
    SALARY_MANAGE("View and update staff base salaries"),
    PAYROLL_MANAGE("Prepare, approve and pay payroll records"),
    STAFF_INVITE("Send password reset or onboarding invite links"),
    AUDIT_LOG_VIEW("View employee activity and system audit logs"),
    SESSION_ACTIVITY_VIEW("View authorized employee login and session activity"),
    SETTINGS_MANAGE("Manage store configuration and security settings"),

    // Loyalty & Rewards Management
    LOYALTY_VIEW("View loyalty program and member status"),
    LOYALTY_MANAGE("Configure loyalty program settings"),
    LOYALTY_MEMBER_ENROLL("Enroll customers in loyalty program"),
    LOYALTY_POINTS_EARN("Earn loyalty points on purchases"),
    LOYALTY_POINTS_REDEEM("Redeem loyalty points for rewards"),
    LOYALTY_CONFIG("Manage loyalty tiers and rewards"),

    // Returns & Refund Management
    RETURNS_VIEW("View sales returns history"),
    RETURNS_CREATE("Create sales return requests"),
    RETURNS_APPROVE("Approve or reject return requests"),
    RETURNS_INSPECT("Inspect returned items for condition"),
    REFUND_PROCESS("Process refunds and credit transactions");

    private final String description;

    Permission(String description) {
        this.description = description;
    }

    public String getDescription() {
        return description;
    }
}
