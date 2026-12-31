import {
  Activity, BarChart3, Boxes, ChevronDown, CircleHelp, ClipboardList, CreditCard,
  LayoutDashboard, Package, ReceiptText, Settings, ShoppingCart, Store, Truck,
  Users, Wallet, X, UserRound, Plus, UserCheck, ShieldAlert,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { canAccessPage, ROLE_LABELS } from '../lib/rbac';
import type { BackendUser, StoreSummary } from '../services/backendApi';

export type PageKey =
  | 'dashboard' | 'pos' | 'sales' | 'products' | 'inventory' | 'purchases'
  | 'suppliers' | 'customers' | 'staff' | 'expenses' | 'accounts' | 'reports' | 'settings'
  | 'risk' | 'activity' | 'help';

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  mobileOpen: boolean;
  onClose: () => void;
  userLabel: string;
  userEmail: string;
  userInitials: string;
  backendUser: BackendUser;
  store: StoreSummary | null;
  storeLoading: boolean;
  storeError: string | null;
}

const sections: Array<{
  label: string;
  items: Array<{ key: PageKey; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    label: 'OVERVIEW', items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'OPERATIONS', items: [
      { key: 'pos', label: 'POS & Billing', icon: ShoppingCart },
      { key: 'sales', label: 'Sales & Returns', icon: ReceiptText },
    ],
  },
  {
    label: 'INVENTORY', items: [
      { key: 'products', label: 'Products', icon: Package },
      { key: 'inventory', label: 'Inventory', icon: Boxes },
      { key: 'purchases', label: 'Purchases', icon: ClipboardList },
      { key: 'suppliers', label: 'Suppliers', icon: Truck },
    ],
  },
  {
    label: 'PEOPLE & ACCESS', items: [
      { key: 'customers', label: 'Customers', icon: Users },
      { key: 'staff', label: 'User Management', icon: UserRound },
    ],
  },
  {
    label: 'FINANCE', items: [
      { key: 'expenses', label: 'Expenses', icon: Wallet },
      { key: 'accounts', label: 'Payments & Accounts', icon: CreditCard },
      { key: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'SECURITY', items: [
      { key: 'activity', label: 'Employee Login Activity', icon: UserCheck },
      { key: 'risk', label: 'Risk & Fraud Analysis', icon: ShieldAlert },
    ],
  },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onClose,
  userLabel,
  userEmail,
  userInitials,
  backendUser,
  store,
  storeLoading,
  storeError,
}: SidebarProps) {
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);

  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => canAccessPage(backendUser, item.key)),
    }))
    .filter((section) => section.items.length > 0);

  const canAccessSettings = canAccessPage(backendUser, 'settings');

  const handleStoreSelect = useCallback(() => {
    if (store) window.localStorage.setItem('marketflow.activeStoreId', String(store.id));
    setStoreMenuOpen(false);
  }, [store]);

  return (
    <>
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><span className="brand-monogram">M</span></div>
          <div className="brand-copy">
            <strong>MarketFlow</strong>
            <span>RETAIL OPERATIONS</span>
          </div>
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close menu"><X size={18} /></button>
        </div>

        <button className="store-switcher" type="button" onClick={() => setStoreMenuOpen(true)} aria-expanded={storeMenuOpen} aria-haspopup="dialog">
          <div className="store-avatar"><Store size={17} /></div>
          <div className="store-switcher-copy">
            <strong>{store?.storeName ?? (storeLoading ? 'Loading store…' : 'Store setup required')}</strong>
            <span>{store ? 'Single-store workspace' : 'No shop_settings record'}</span>
          </div>
          <ChevronDown size={15} className="muted-icon" />
        </button>

        {storeMenuOpen && (
          <div className="store-menu-backdrop" onMouseDown={() => setStoreMenuOpen(false)}>
            <div className="store-menu" role="dialog" aria-label="Current store configuration" onMouseDown={(event) => event.stopPropagation()}>
              <div className="store-menu-header">
                <h3>Current Store</h3>
                <button className="icon-button" onClick={() => setStoreMenuOpen(false)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>
              <div className="store-menu-list">
                {store ? (
                  <button className="store-menu-item active" onClick={handleStoreSelect} role="menuitem">
                    <div className="store-name">{store.storeName}</div>
                    <div className="store-role">{[store.city, store.state].filter(Boolean).join(', ') || 'Configured single store'}</div>
                    <div className="store-role">{store.currencyCode} · {store.timeZone}</div>
                  </button>
                ) : (
                  <div className="store-menu-item">
                    <div className="store-name">{storeLoading ? 'Loading store configuration…' : 'No store configured'}</div>
                    <div className="store-role">{storeError ?? 'Add the store details in shop_settings before using the store context.'}</div>
                  </div>
                )}
              </div>
              <div className="store-menu-footer">
                <small>{store ? 'This ERP is configured for one store. Store switching is disabled.' : `Signed in as: ${userLabel}`}</small>
              </div>
            </div>
          </div>
        )}

        <nav className="side-nav" aria-label="Main navigation">
          {visibleSections.map((section) => (
            <div className="nav-section" key={section.label}>
              <p className="nav-section-label">{section.label}</p>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    className={`nav-item ${active ? 'nav-item--active' : ''}`}
                    onClick={() => { onNavigate(item.key); onClose(); }}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={17} strokeWidth={1.9} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {canAccessSettings && (
            <button
              className={`nav-item ${activePage === 'settings' ? 'nav-item--active' : ''}`}
              onClick={() => { onNavigate('settings'); onClose(); }}
            >
              <Settings size={17} /><span>Settings</span>
            </button>
          )}
          <button className={`nav-item help-item ${activePage === 'help' ? 'nav-item--active' : ''}`} onClick={() => { onNavigate('help'); onClose(); }} aria-current={activePage === 'help' ? 'page' : undefined}>
            <CircleHelp size={17} /><span>Help & Support</span>
          </button>
          <div className="sidebar-user">
            <div className="user-avatar"><Activity size={15} className="user-status" /></div>
            <div className="sidebar-user-copy">
              <strong>{userLabel}</strong>
              <span>{backendUser.employeeCode ? `${backendUser.employeeCode} · ${ROLE_LABELS[backendUser.role]}` : (userEmail || 'Signed-in account')}</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}