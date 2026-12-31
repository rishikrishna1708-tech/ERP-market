package com.marketflow.erp.security;

import com.marketflow.erp.users.AppRole;

import java.util.Collections;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Server-side permission policy. The Firebase UID is resolved to an AppRole from Neon before this matrix is used. */
public final class RolePermissions {
    private static final Map<AppRole, Set<Permission>> MATRIX = new EnumMap<>(AppRole.class);

    static {
        MATRIX.put(AppRole.ADMIN, Collections.unmodifiableSet(EnumSet.allOf(Permission.class)));

        MATRIX.put(AppRole.MANAGER, Collections.unmodifiableSet(EnumSet.of(
                Permission.DASHBOARD_VIEW,
                Permission.DASHBOARD_VIEW_SALES,
                Permission.DASHBOARD_VIEW_PURCHASES,
                Permission.SALES_VIEW,
                Permission.PRODUCT_VIEW,
                Permission.PRODUCT_VIEW_INACTIVE,
                Permission.INVENTORY_VIEW,
                Permission.INVENTORY_MANAGE,
                Permission.PURCHASE_VIEW,
                Permission.PURCHASE_CREATE,
                Permission.PURCHASE_RECEIVE,
                Permission.PURCHASE_APPROVE,
                Permission.STAFF_VIEW,
                Permission.SALARY_MANAGE,
                Permission.PAYROLL_MANAGE,
                Permission.SESSION_ACTIVITY_VIEW,
                Permission.STAFF_ATTENDANCE_MANAGE,
                Permission.SUPPLIER_VIEW,
                Permission.SUPPLIER_MANAGE,
                Permission.CUSTOMER_VIEW,
                Permission.CUSTOMER_MANAGE,
                Permission.REPORTS_VIEW,
                Permission.LOYALTY_VIEW,
                Permission.RETURNS_VIEW,
                Permission.RETURNS_CREATE,
                Permission.RETURNS_APPROVE,
                Permission.RETURNS_INSPECT,
                Permission.REFUND_PROCESS
        )));

        MATRIX.put(AppRole.CASHIER, Collections.unmodifiableSet(EnumSet.of(
                Permission.DASHBOARD_VIEW,
                Permission.POS_ACCESS,
                Permission.SALES_VIEW,
                Permission.PRODUCT_VIEW,
                Permission.CUSTOMER_VIEW,
                Permission.LOYALTY_VIEW,
                Permission.LOYALTY_MEMBER_ENROLL,
                Permission.LOYALTY_POINTS_EARN,
                Permission.LOYALTY_POINTS_REDEEM,
                Permission.RETURNS_VIEW,
                Permission.RETURNS_CREATE
        )));

        MATRIX.put(AppRole.INVENTORY_STAFF, Collections.unmodifiableSet(EnumSet.of(
                Permission.DASHBOARD_VIEW,
                Permission.PRODUCT_VIEW,
                Permission.INVENTORY_VIEW,
                Permission.INVENTORY_MANAGE,
                Permission.PURCHASE_VIEW,
                Permission.PURCHASE_CREATE,
                Permission.PURCHASE_RECEIVE,
                Permission.SUPPLIER_VIEW,
                Permission.SUPPLIER_MANAGE
        )));

        MATRIX.put(AppRole.ACCOUNTS, Collections.unmodifiableSet(EnumSet.of(
                Permission.DASHBOARD_VIEW,
                Permission.DASHBOARD_VIEW_SALES,
                Permission.DASHBOARD_VIEW_PURCHASES,
                Permission.DASHBOARD_VIEW_PROFIT,
                Permission.SALES_VIEW,
                Permission.PRODUCT_VIEW,
                Permission.PRODUCT_VIEW_COST,
                Permission.PRODUCT_PRICE_HISTORY_VIEW,
                Permission.PURCHASE_VIEW,
                Permission.SUPPLIER_VIEW,
                Permission.CUSTOMER_VIEW,
                Permission.EXPENSE_VIEW,
                Permission.EXPENSE_MANAGE,
                Permission.EXPENSE_APPROVE,
                Permission.PURCHASE_APPROVE,
                Permission.ACCOUNTS_VIEW,
                Permission.ACCOUNTS_MANAGE,
                Permission.REPORTS_VIEW,
                Permission.REPORTS_FINANCIAL_VIEW,
                Permission.STAFF_VIEW,
                Permission.RETURNS_VIEW,
                Permission.REFUND_PROCESS
        )));
    }

    private RolePermissions() { }

    public static Set<Permission> forRole(AppRole role) {
        return role == null ? Set.of() : MATRIX.getOrDefault(role, Set.of());
    }

    public static boolean has(AppRole role, Permission permission) {
        return forRole(role).contains(permission);
    }

    public static List<String> namesForRole(AppRole role) {
        return forRole(role).stream().map(Enum::name).sorted().toList();
    }

    public static Map<String, List<String>> getMatrixView() {
        Map<String, List<String>> view = new LinkedHashMap<>();
        for (AppRole role : AppRole.values()) view.put(role.name(), namesForRole(role));
        return view;
    }
}
