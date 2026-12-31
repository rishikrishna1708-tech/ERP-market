import { useEffect, useState } from 'react';
import {
  AlertTriangle, ArrowRight, Boxes, CalendarDays, ClipboardList, CreditCard,
  IndianRupee, Package, ReceiptText, ShoppingCart, Truck, Users, Wallet, BarChart3,
} from 'lucide-react';
import type { PageKey } from '../../components/Sidebar';
import { canAccessPage, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../lib/rbac';
import type { BackendUser } from '../../services/backendApi';
import { getDashboardData } from '../../services/dashboardService';
import type { DashboardData } from '../../types/dashboard';
import { Dashboard } from './Dashboard';
import { SessionActivityOverviewCard } from '../activity/SessionActivityOverviewCard';

interface RoleDashboardProps {
  user: BackendUser;
  onNavigate: (page: PageKey) => void;
}

const currency = (value: string | number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(Number(value));

export function RoleDashboard({ user, onNavigate }: RoleDashboardProps) {
  if (user.role === 'ADMIN') {
    return <Dashboard onNavigate={onNavigate} />;
  }

  return <SpecializedDashboard user={user} onNavigate={onNavigate} />;
}

function SpecializedDashboard({ user, onNavigate }: RoleDashboardProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getDashboardData(user.role === 'CASHIER' ? 'today' : '7d')
      .then((res) => { if (active) setData(res); })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load workspace metrics.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.role]);

  const quickActions: Record<string, Array<{ page: PageKey; title: string; subtitle: string; icon: typeof ShoppingCart }>> = {
    MANAGER: [
      { page: 'sales', title: 'Sales & Returns', subtitle: 'Review store sales and approved return workflows', icon: ReceiptText },
      { page: 'products', title: 'Product Catalogue', subtitle: 'Review active and inactive product records', icon: Package },
      { page: 'inventory', title: 'Inventory Overview', subtitle: 'Monitor available stock and expiry exposure', icon: Boxes },
      { page: 'purchases', title: 'Purchase Management', subtitle: 'Review purchase orders and supplier bills', icon: ClipboardList },
      { page: 'suppliers', title: 'Supplier Management', subtitle: 'Review supplier records and delivery performance', icon: Truck },
      { page: 'customers', title: 'Customer Management', subtitle: 'Review customer records and loyalty activity', icon: Users },
      { page: 'reports', title: 'Operational Reports', subtitle: 'Review store performance and operational trends', icon: BarChart3 },
    ],
    CASHIER: [
      { page: 'pos', title: 'Open POS & Billing', subtitle: 'Scan barcodes, select customers & complete checkout', icon: ShoppingCart },
      { page: 'sales', title: 'Sales & Returns', subtitle: 'Review invoices, payment methods & permitted refunds', icon: ReceiptText },
      { page: 'products', title: 'Product Lookup', subtitle: 'Check selling prices, MRP & barcode availability', icon: Package },
      { page: 'customers', title: 'Customer Directory', subtitle: 'Look up loyalty accounts & credit balances', icon: Users },
    ],
    INVENTORY_STAFF: [
      { page: 'inventory', title: 'Inventory & Batches', subtitle: 'Monitor stock levels, expiry alerts & counts', icon: Boxes },
      { page: 'products', title: 'Product Catalogue', subtitle: 'Review SKUs, reorder levels & batch tracking flags', icon: Package },
      { page: 'purchases', title: 'Purchases & Receiving', subtitle: 'Inspect incoming orders & goods receipts', icon: ClipboardList },
      { page: 'suppliers', title: 'Suppliers', subtitle: 'View supplier records & delivery schedules', icon: Truck },
    ],
    ACCOUNTS: [
      { page: 'expenses', title: 'Expense Management', subtitle: 'Record and review store operating expenses', icon: Wallet },
      { page: 'accounts', title: 'Payments & Accounts', subtitle: 'Reconcile cash, UPI, card, supplier & customer balances', icon: CreditCard },
      { page: 'reports', title: 'Financial Reports', subtitle: 'Review GST, sales, purchases & profitability', icon: BarChart3 },
      { page: 'sales', title: 'Sales Ledger', subtitle: 'Audit completed bills and customer payments', icon: ReceiptText },
    ],
  };

  const actions = (quickActions[user.role] ?? []).filter((item) => canAccessPage(user, item.page));

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{ROLE_LABELS[user.role].toUpperCase()} WORKSPACE</div>
          <h1>Welcome, {user.displayName}</h1>
          <p className="page-subtitle">{ROLE_DESCRIPTIONS[user.role]}</p>
        </div>
        <div className="heading-actions">
          <div className="date-chip">
            <CalendarDays size={15} />
            <span>{user.employeeCode ? `ID: ${user.employeeCode}` : ROLE_LABELS[user.role]}</span>
          </div>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {(data?.kpis.length ?? 0) > 0 && <section className="kpi-grid" aria-label="Role metrics">
        {(data?.kpis ?? []).map((metric) => (
          <article className={`kpi-card ${loading ? 'is-loading' : ''}`} key={metric.id}>
            <div className="kpi-topline">
              <span className="kpi-label">{metric.label}</span>
              <span className="kpi-icon">
                {metric.id === 'stock' ? <AlertTriangle size={16} /> : <IndianRupee size={16} />}
              </span>
            </div>
            <strong className="kpi-value">{metric.value}</strong>
            <div className="kpi-meta">
              <span className={`kpi-change kpi-change--${metric.direction}`}>{metric.change}</span>
              <span>{metric.comparison}</span>
            </div>
            {metric.helper && <p className="kpi-helper">{metric.helper}</p>}
          </article>
        ))}
      </section>}

      <section className="panel" style={{ marginTop: 22, padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1b2d24' }}>Role Quick Actions</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#7b8982' }}>
              Modules available for your assigned permissions ({user.permissions.length} granted)
            </p>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.page}
                onClick={() => onNavigate(item.page)}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  padding: 16,
                  borderRadius: 12,
                  border: '1px solid #e8eeea',
                  background: '#fafcfb',
                  textAlign: 'left',
                  transition: 'all .15s ease',
                }}
              >
                <span style={{
                  width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center',
                  background: '#e6f1eb', color: '#19765d', flexShrink: 0,
                }}>
                  <Icon size={18} />
                </span>
                <span style={{ flex: 1 }}>
                  <strong style={{ display: 'block', fontSize: 13, color: '#17251f' }}>{item.title}</strong>
                  <small style={{ display: 'block', fontSize: 11.5, color: '#7b8982', marginTop: 3 }}>{item.subtitle}</small>
                </span>
                <ArrowRight size={15} style={{ color: '#7b8982', marginTop: 4 }} />
              </button>
            );
          })}
        </div>
      </section>

      {user.role === 'MANAGER' && (
        <SessionActivityOverviewCard role="MANAGER" onOpenActivity={() => onNavigate('activity')} />
      )}

      {(user.role === 'INVENTORY_STAFF' || user.role === 'MANAGER') && data && (
        <section className="panel" style={{ marginTop: 20, padding: 22 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: '#1b2d24' }}>
            {user.role === 'MANAGER' ? 'Store Stock & Expiry Alerts' : 'Current Stock & Expiry Alerts'} ({data.stockAlerts.length})
          </h2>
          {data.stockAlerts.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#7b8982' }}>No urgent stock or expiry alerts at this time.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {data.stockAlerts.slice(0, 6).map((alert) => (
                <div key={alert.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: '#f7f9f7', border: '1px solid #e8eeea' }}>
                  <div>
                    <strong style={{ fontSize: 13, color: '#17251f' }}>{alert.product}</strong>
                    <div style={{ fontSize: 11.5, color: '#7b8982' }}>{alert.detail}</div>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: alert.kind === 'expiry' ? '#b45309' : '#b91c1c' }}>
                    Qty: {alert.quantity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {user.role === 'ACCOUNTS' && data && (
        <section className="panel" style={{ marginTop: 20, padding: 22 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: '#1b2d24' }}>
            Payment Channel Mix (7 Days)
          </h2>
          {data.payments.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#7b8982' }}>No payment transactions recorded in the last 7 days.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              {data.payments.map((ch) => (
                <div key={ch.name} style={{ padding: 14, borderRadius: 10, border: '1px solid #e8eeea', background: '#fafcfb' }}>
                  <span style={{ fontSize: 11.5, color: '#7b8982', fontWeight: 600 }}>{ch.name}</span>
                  <strong style={{ display: 'block', fontSize: 18, color: '#17251f', marginTop: 4 }}>{currency(ch.amount)}</strong>
                  <small style={{ fontSize: 11, color: '#19765d', fontWeight: 600 }}>{ch.percentage}% of collections</small>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
