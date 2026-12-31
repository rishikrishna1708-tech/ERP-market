package com.marketflow.erp.security;

import com.marketflow.erp.users.AppRole;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RolePermissionsTest {

    @Test
    void adminHasCompleteSystemAccess() {
        assertTrue(RolePermissions.has(AppRole.ADMIN, Permission.STAFF_VIEW));
        assertTrue(RolePermissions.has(AppRole.ADMIN, Permission.SETTINGS_MANAGE));
        assertTrue(RolePermissions.has(AppRole.ADMIN, Permission.POS_ACCESS));
        assertTrue(RolePermissions.has(AppRole.ADMIN, Permission.ACCOUNTS_MANAGE));
        assertTrue(RolePermissions.has(AppRole.ADMIN, Permission.AUDIT_LOG_VIEW));
    }

    @Test
    void managerHasOperationalAccessButNotAdministrationOrFinanceConfiguration() {
        assertTrue(RolePermissions.has(AppRole.MANAGER, Permission.SALES_VIEW));
        assertTrue(RolePermissions.has(AppRole.MANAGER, Permission.INVENTORY_VIEW));
        assertTrue(RolePermissions.has(AppRole.MANAGER, Permission.PURCHASE_APPROVE));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.PRODUCT_EDIT));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.PRODUCT_PRICE_HISTORY_VIEW));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.POS_ACCESS));
        assertTrue(RolePermissions.has(AppRole.MANAGER, Permission.STAFF_VIEW));
        assertTrue(RolePermissions.has(AppRole.MANAGER, Permission.SESSION_ACTIVITY_VIEW));
        assertTrue(RolePermissions.has(AppRole.MANAGER, Permission.CUSTOMER_MANAGE));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.SETTINGS_MANAGE));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.ACCOUNTS_VIEW));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.EXPENSE_VIEW));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.AUDIT_LOG_VIEW));
        assertFalse(RolePermissions.has(AppRole.MANAGER, Permission.REPORTS_FINANCIAL_VIEW));
    }

    @Test
    void cashierHasCheckoutAccessWithoutAdministrativeOrStoreWideDashboardMetrics() {
        assertTrue(RolePermissions.has(AppRole.CASHIER, Permission.POS_ACCESS));
        assertTrue(RolePermissions.has(AppRole.CASHIER, Permission.PRODUCT_VIEW));
        assertTrue(RolePermissions.has(AppRole.CASHIER, Permission.CUSTOMER_VIEW));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.CUSTOMER_MANAGE));
        assertTrue(RolePermissions.has(AppRole.CASHIER, Permission.RETURNS_CREATE));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.DASHBOARD_VIEW_SALES));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.INVENTORY_VIEW));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.REFUND_PROCESS));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.STAFF_VIEW));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.SESSION_ACTIVITY_VIEW));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.ACCOUNTS_VIEW));
        assertFalse(RolePermissions.has(AppRole.CASHIER, Permission.SETTINGS_MANAGE));
    }

    @Test
    void inventoryStaffCanManageStockButNotFinanceOrStaffAdministration() {
        assertTrue(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.INVENTORY_VIEW));
        assertTrue(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.INVENTORY_MANAGE));
        assertTrue(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.PURCHASE_VIEW));
        assertFalse(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.DASHBOARD_VIEW_PURCHASES));
        assertFalse(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.ACCOUNTS_VIEW));
        assertFalse(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.STAFF_VIEW));
        assertFalse(RolePermissions.has(AppRole.INVENTORY_STAFF, Permission.POS_ACCESS));
    }

    @Test
    void accountsCanManageFinanceWithoutOperationalOrStaffAdministration() {
        assertTrue(RolePermissions.has(AppRole.ACCOUNTS, Permission.ACCOUNTS_VIEW));
        assertTrue(RolePermissions.has(AppRole.ACCOUNTS, Permission.ACCOUNTS_MANAGE));
        assertTrue(RolePermissions.has(AppRole.ACCOUNTS, Permission.EXPENSE_MANAGE));
        assertTrue(RolePermissions.has(AppRole.ACCOUNTS, Permission.REPORTS_FINANCIAL_VIEW));
        assertFalse(RolePermissions.has(AppRole.ACCOUNTS, Permission.POS_ACCESS));
        assertFalse(RolePermissions.has(AppRole.ACCOUNTS, Permission.INVENTORY_MANAGE));
        assertTrue(RolePermissions.has(AppRole.ACCOUNTS, Permission.STAFF_VIEW));
        assertFalse(RolePermissions.has(AppRole.ACCOUNTS, Permission.SETTINGS_MANAGE));
        assertFalse(RolePermissions.has(AppRole.ACCOUNTS, Permission.AUDIT_LOG_VIEW));
    }
}
