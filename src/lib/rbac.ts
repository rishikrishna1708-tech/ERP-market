import type { PageKey } from '../components/Sidebar';
import type { AppRole, BackendUser } from '../services/backendApi';

export const ROLE_LABELS: Record<AppRole, string> = {
  ADMIN: 'Administrator',
  MANAGER: 'Store Manager',
  CASHIER: 'Cashier',
  INVENTORY_STAFF: 'Inventory Staff',
  ACCOUNTS: 'Accounts Staff',
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  ADMIN: 'Complete access to all MarketFlow modules, employee accounts, configuration and store operations.',
  MANAGER: 'Oversee sales, products, inventory, purchasing, suppliers, customers and operational reports.',
  CASHIER: 'Process customer checkout, view permitted sales, look up products and assist customers at POS.',
  INVENTORY_STAFF: 'Manage stock visibility, receiving workflows, stock counts, adjustments and suppliers.',
  ACCOUNTS: 'Manage expenses, payment records, financial accounts, reconciliation and financial reports.',
};

export const PAGE_PERMISSIONS: Record<PageKey, string[]> = {
  dashboard: ['DASHBOARD_VIEW'],
  pos: ['POS_ACCESS'],
  sales: ['SALES_VIEW'],
  products: ['PRODUCT_VIEW'],
  inventory: ['INVENTORY_VIEW'],
  purchases: ['PURCHASE_VIEW'],
  suppliers: ['SUPPLIER_VIEW'],
  customers: ['CUSTOMER_VIEW'],
  staff: ['STAFF_VIEW'],
  expenses: ['EXPENSE_VIEW'],
  accounts: ['ACCOUNTS_VIEW'],
  reports: ['REPORTS_VIEW'],
  settings: ['SETTINGS_MANAGE'],
  risk: ['AUDIT_LOG_VIEW'],
  activity: ['SESSION_ACTIVITY_VIEW'],
  help: ['DASHBOARD_VIEW'],
};

/**
 * The UI is the intersection of the role's approved workspace and the
 * permissions returned by the authenticated backend. Neither a role picker
 * nor a client-supplied role can grant access.
 */
export const ROLE_PAGE_ACCESS: Record<AppRole, PageKey[]> = {
  ADMIN: [
    'dashboard', 'pos', 'sales', 'products', 'inventory', 'purchases', 'suppliers',
    'customers', 'staff', 'expenses', 'accounts', 'reports', 'settings', 'risk', 'activity', 'help',
  ],
  MANAGER: [
    'dashboard', 'sales', 'products', 'inventory', 'purchases', 'suppliers',
    'customers', 'staff', 'reports', 'activity', 'help',
  ],
  CASHIER: ['dashboard', 'pos', 'sales', 'products', 'customers', 'help'],
  INVENTORY_STAFF: ['dashboard', 'products', 'inventory', 'purchases', 'suppliers', 'help'],
  ACCOUNTS: ['dashboard', 'sales', 'purchases', 'suppliers', 'customers', 'expenses', 'accounts', 'reports', 'staff', 'help'],
};

export function hasPermission(user: BackendUser | null | undefined, permission: string): boolean {
  return Boolean(user && Array.isArray(user.permissions) && user.permissions.includes(permission));
}

export function hasAnyPermission(user: BackendUser | null | undefined, permissions: string[]): boolean {
  return Boolean(user && Array.isArray(user.permissions) && permissions.some((permission) => user.permissions.includes(permission)));
}

export function canAccessPage(user: BackendUser | null | undefined, page: PageKey): boolean {
  if (!user || !user.active || !user.role) return false;
  const rolePages = ROLE_PAGE_ACCESS[user.role];
  const requiredPermissions = PAGE_PERMISSIONS[page];
  return rolePages.includes(page) && hasAnyPermission(user, requiredPermissions);
}

export function getRolePageAccess(role: AppRole): PageKey[] {
  return ROLE_PAGE_ACCESS[role] ?? [];
}
