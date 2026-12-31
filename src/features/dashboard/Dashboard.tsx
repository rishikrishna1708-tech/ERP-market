import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ArrowDownRight, ArrowUpRight, ArrowRight, Banknote, CalendarDays,
  CheckCircle2, CircleAlert, Clock3, CreditCard, Download,
  Home, IndianRupee, Package, Search, ShoppingCart, Smartphone, TrendingUp, Wallet,
  Users, BarChart2, AlertTriangle, ShoppingBag, DollarSign,
  ChevronDown, Filter, RefreshCw,
} from 'lucide-react';
import { getDashboardData } from '../../services/dashboardService';
import type { DashboardData, DashboardPeriod, RecentTransaction } from '../../types/dashboard';
import { RevenueChart } from './RevenueChart';
import { SessionActivityOverviewCard } from '../activity/SessionActivityOverviewCard';

// New Design System Components
import {
  StatTile,
  StatTileGrid,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Button,
  Badge,
  Table,
  Pagination,
  Select,
  Input,
  Modal,
  Skeleton,
  SkeletonCard,
  SkeletonTable,
  SkeletonStatGrid,
  ChartContainer,
  Breadcrumb,
  Tooltip,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '../../components/ui';

const currency = (value: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(value);

const formatNumber = (value: number) => new Intl.NumberFormat('en-IN').format(value);

const formatToday = () => new Intl.DateTimeFormat('en-IN', {
  weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
}).format(new Date());

interface DashboardProps {
  onNavigate: (page: 'pos' | 'products' | 'inventory' | 'purchases' | 'expenses' | 'activity') => void;
}

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'custom', label: 'Custom range' },
] as const;

const QUICK_ACTIONS = [
  { key: 'pos', label: 'New Sale', icon: ShoppingCart, description: 'Open point of sale' },
  { key: 'products', label: 'Add Product', icon: Package, description: 'Add new product to catalog' },
  { key: 'purchases', label: 'Receive Stock', icon: Wallet, description: 'Record purchase receipt' },
  { key: 'expenses', label: 'Record Expense', icon: CreditCard, description: 'Log business expense' },
] as const;

export function Dashboard({ onNavigate }: DashboardProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('7d');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [topProductsPage, setTopProductsPage] = useState(1);
  const [transactionsPage, setTransactionsPage] = useState(1);
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const itemsPerPage = 10;

  const fetchData = useCallback(async () => {
    let active = true;
    setLoading(true);
    setError(null);
    try {
      const result = await getDashboardData(period);
      if (active) setData(result);
    } catch (reason: unknown) {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not load dashboard data.');
    } finally {
      if (active) setLoading(false);
    }
    return () => { active = false; };
  }, [period]);

  useEffect(() => {
    fetchData();
    setTopProductsPage(1);
    setTransactionsPage(1);
  }, [fetchData]);

  const filteredProducts = useMemo(() =>
    data?.topProducts.filter((item) =>
      `${item.name} ${item.sku} ${item.category}`.toLowerCase().includes(search.toLowerCase())
    ) ?? [], [data, search]);

  const filteredTransactions = useMemo(() =>
    data?.recentTransactions.filter((item) =>
      `${item.invoice} ${item.customer} ${item.method}`.toLowerCase().includes(search.toLowerCase())
    ) ?? [], [data, search]);

  const paginatedProducts = useMemo(() => {
    const start = (topProductsPage - 1) * itemsPerPage;
    return filteredProducts.slice(start, start + itemsPerPage);
  }, [filteredProducts, topProductsPage]);

  const paginatedTransactions = useMemo(() => {
    const start = (transactionsPage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, transactionsPage]);

  const totalProductsPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const totalTransactionsPages = Math.ceil(filteredTransactions.length / itemsPerPage);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Invoice', 'Customer', 'Time', 'Payment method', 'Amount (INR)', 'Status'],
      ...data.recentTransactions.map((row) => [row.invoice, row.customer, row.time, row.method, row.amount.toFixed(2), row.status]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'marketflow-transactions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCustomPeriodApply = () => {
    if (customStartDate && customEndDate) {
      setPeriod('custom');
      setShowPeriodModal(false);
    }
  };

  const currentDate = formatToday();
  const paymentTotal = data?.payments.reduce((total, item) => total + item.amount, 0) ?? 0;
  let paymentOffset = 0;
  const paymentGradient = data?.payments.map((item) => {
    const start = paymentOffset;
    paymentOffset += item.percentage;
    return `${item.color} ${start}% ${paymentOffset}%`;
  }).join(', ') ?? '#e8eeea 0% 100%';

  // KPI Calculations
  const kpis = useMemo(() => {
    if (!data) return [];
    return [
      {
        id: 'revenue',
        label: 'Total Revenue',
        value: currency(data.kpis[0]?.value ? parseFloat(data.kpis[0].value.replace(/[₹,]/g, '')) : 0),
        change: data.kpis[0]?.change ? parseFloat(data.kpis[0].change.replace('%', '')) : 0,
        trend: data.kpis[0]?.direction === 'up' ? 'up' : data.kpis[0]?.direction === 'down' ? 'down' : 'neutral',
        comparison: data.kpis[0]?.comparison || 'vs last period',
        helper: data.kpis[0]?.helper || 'Net sales for selected period',
        icon: IndianRupee,
        iconBg: 'primary' as const,
      },
      {
        id: 'orders',
        label: 'Total Orders',
        value: formatNumber(data.kpis[1]?.value ? parseInt(data.kpis[1].value.replace(/,/g, ''), 10) : 0),
        change: data.kpis[1]?.change ? parseFloat(data.kpis[1].change.replace('%', '')) : 0,
        trend: data.kpis[1]?.direction === 'up' ? 'up' : data.kpis[1]?.direction === 'down' ? 'down' : 'neutral',
        comparison: data.kpis[1]?.comparison || 'vs last period',
        helper: data.kpis[1]?.helper || 'Completed transactions',
        icon: ShoppingCart,
        iconBg: 'success' as const,
      },
      {
        id: 'profit',
        label: 'Gross Profit',
        value: currency(data.kpis[2]?.value ? parseFloat(data.kpis[2].value.replace(/[₹,]/g, '')) : 0),
        change: data.kpis[2]?.change ? parseFloat(data.kpis[2].change.replace('%', '')) : 0,
        trend: data.kpis[2]?.direction === 'up' ? 'up' : data.kpis[2]?.direction === 'down' ? 'down' : 'neutral',
        comparison: data.kpis[2]?.comparison || 'vs last period',
        helper: data.kpis[2]?.helper || 'Revenue minus COGS',
        icon: TrendingUp,
        iconBg: 'warning' as const,
      },
      {
        id: 'items',
        label: 'Items Sold',
        value: formatNumber(data.kpis[3]?.value ? parseInt(data.kpis[3].value.replace(/,/g, ''), 10) : 0),
        change: data.kpis[3]?.change ? parseFloat(data.kpis[3].change.replace('%', '')) : 0,
        trend: data.kpis[3]?.direction === 'up' ? 'up' : data.kpis[3]?.direction === 'down' ? 'down' : 'neutral',
        comparison: data.kpis[3]?.comparison || 'vs last period',
        helper: data.kpis[3]?.helper || 'Total units across all orders',
        icon: Package,
        iconBg: 'info' as const,
      },
    ];
  }, [data]);

  // Inventory Alerts Summary
  const inventoryAlerts = useMemo(() => {
    if (!data) return { low: 0, out: 0, expiry: 0 };
    const alerts = data.stockAlerts || [];
    return {
      low: alerts.filter(a => a.kind === 'low').length,
      out: alerts.filter(a => a.kind === 'out').length,
      expiry: alerts.filter(a => a.kind === 'expiry').length,
    };
  }, [data]);

  return (
    <div className="mf-dashboard-page">
      {/* Page Header */}
      <div className="mf-page-header">
        <div className="mf-page-header-left">
          <Breadcrumb items={[
            { label: 'Home', href: '/dashboard', icon: Home },
            { label: 'Dashboard', current: true },
          ]} />
          <div className="mf-page-title-group">
            <h1 className="mf-page-title">Dashboard</h1>
            <p className="mf-page-subtitle">Here's what's happening at your store today</p>
          </div>
        </div>
        <div className="mf-page-header-right">
          <div className="mf-date-chip">
            <CalendarDays className="w-4 h-4" />
            <span>{currentDate}</span>
          </div>
          <div className="mf-header-actions">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" leftIcon={<Filter className="w-4 h-4" />}>
                  {PERIOD_OPTIONS.find(o => o.value === period)?.label || '7 days'}
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {PERIOD_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    onSelect={() => {
                      if (option.value === 'custom') {
                        setShowPeriodModal(true);
                      } else {
                        setPeriod(option.value as DashboardPeriod);
                      }
                    }}
                    className={period === option.value ? 'bg-[var(--mf-color-brand-primary-light)] text-[var(--mf-color-brand-primary)]' : ''}
                  >
                    {option.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => setShowPeriodModal(true)}
                  className="text-[var(--mf-color-brand-primary)]"
                >
                  Custom range...
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="secondary" leftIcon={<Download className="w-4 h-4" />} onClick={exportCsv} disabled={!data || loading}>
              Export
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="mf-error-banner" role="alert">
          <CircleAlert className="w-5 h-5" />
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={fetchData} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Retry
          </Button>
        </div>
      )}

      {/* Financial Performance Row - 4 Stat Tiles */}
      <section className="mf-section" aria-label="Financial Performance">
        <StatTileGrid
          tiles={kpis.map(kpi => ({
            label: kpi.label,
            value: kpi.value,
            change: kpi.change,
            changeLabel: '%',
            trend: kpi.trend as 'up' | 'down' | 'neutral',
            icon: <kpi.icon className="w-5 h-5" />,
            iconBg: kpi.iconBg,
            helperText: kpi.helper,
            loading,
            size: 'md',
          }))}
          columns={4}
          gap="md"
        />
      </section>

      {/* Main Analytics Grid */}
      <div className="mf-grid mf-grid-2">
        {/* Sales & Purchase Overview Chart */}
        <section className="mf-section" aria-label="Sales and Purchase Overview">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <CardTitle>Sales & Purchase Overview</CardTitle>
                <CardDescription>Compare incoming sales with stock purchases</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-40">
                  <select
                    aria-label="Sales and purchase chart period"
                    value={period}
                    onChange={(event) => {
                      const value = event.target.value as DashboardPeriod;
                      if (value === 'custom') {
                        setShowPeriodModal(true);
                      } else {
                        setPeriod(value);
                      }
                    }}
                    className="w-full appearance-none rounded-full border border-[var(--mf-border-default)] bg-[var(--mf-bg-surface)] py-2 pl-4 pr-10 text-sm text-[var(--mf-text-primary)] shadow-sm outline-none transition focus:border-[var(--mf-color-brand-primary)] focus:ring-2 focus:ring-[var(--mf-color-brand-primary)]/20"
                  >
                    {PERIOD_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mf-text-tertiary)]" aria-hidden="true" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ChartContainer
                height={320}
                loading={loading}
                error={error ?? undefined}
                noPadding
                responsive={false}
              >
                {data && <RevenueChart data={data.trend[period]} />}
              </ChartContainer>
            </CardContent>
            <CardFooter className="flex items-center justify-between pt-0">
              <div className="flex items-center gap-4 text-sm">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[var(--mf-color-brand-primary)]" />
                  <span className="text-[var(--mf-text-secondary)]">Sales</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[var(--mf-color-brand-accent)]" />
                  <span className="text-[var(--mf-text-secondary)]">Purchases</span>
                </span>
              </div>
            </CardFooter>
          </Card>
        </section>

        {/* Payment Collection */}
        <section className="mf-section" aria-label="Payment Collection">
          <Card>
            <CardHeader>
              <CardTitle>Payment Collection</CardTitle>
              <CardDescription>Payment mix for the selected period</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="p-4">
                <div className="flex items-center justify-between mb-6">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-[var(--mf-text-primary)]">
                      {currency(paymentTotal)}
                    </div>
                    <div className="text-sm text-[var(--mf-text-tertiary)]">Total Collected</div>
                  </div>
                  <div className="relative w-48 h-48 flex-shrink-0">
                    <div
                      className="donut-chart w-full h-full rounded-full"
                      style={{ background: `conic-gradient(${paymentGradient})` }}
                      role="img"
                      aria-label="Payment collection by payment method"
                    >
                      <div className="donut-hole w-full h-full flex items-center justify-center">
                        <div className="w-[70%] h-[70%] rounded-full bg-[var(--mf-bg-surface)] flex flex-col items-center justify-center">
                          <strong className="text-xl font-bold text-[var(--mf-text-primary)]">
                            {paymentTotal > 0 ? '100%' : '0%'}
                          </strong>
                          <span className="text-xs text-[var(--mf-text-tertiary)]">Collected</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  {data?.payments.map((item) => (
                    <div key={item.name} className="flex items-center gap-3">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: item.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-[var(--mf-text-primary)] font-medium truncate">{item.name}</span>
                          <span className="font-semibold text-[var(--mf-text-primary)]">{item.percentage}%</span>
                        </div>
                        <div className="h-1.5 bg-[var(--mf-bg-muted)] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${item.percentage}%`, background: item.color }}
                          />
                        </div>
                      </div>
                      <span className="text-sm font-medium text-[var(--mf-text-primary)] whitespace-nowrap">
                        {currency(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2 text-sm text-[var(--mf-text-tertiary)]">
                  <CheckCircle2 className="w-4 h-4 text-[var(--mf-color-success)]" />
                  <span>Cash and digital collections are separated</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Retail Intelligence Grid */}
      <div className="mf-grid mf-grid-2">
        {/* Top Selling Products */}
        <section className="mf-section" aria-label="Top Selling Products">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>Top Selling Products</CardTitle>
                <CardDescription>Products generating the most sales</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('products')} leftIcon={<ArrowRight className="w-4 h-4" />}>
                View All
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <SkeletonTable rows={5} columns={4} showHeader />
              ) : (
                <>
                  <Table
                    columns={[
                      { key: 'name', header: 'PRODUCT', render: (_, row) => (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[var(--mf-color-brand-primary-light)] flex items-center justify-center text-[var(--mf-color-brand-primary)] font-medium text-sm">
                            {row.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-[var(--mf-text-primary)] truncate max-w-xs">{row.name}</div>
                            <div className="text-xs text-[var(--mf-text-tertiary)]">{row.sku}</div>
                          </div>
                        </div>
                      )},
                      { key: 'unitsSold', header: 'UNITS SOLD', align: 'right', className: 'font-medium tabular-nums' },
                      { key: 'revenue', header: 'REVENUE', align: 'right', render: (value) => currency(value as number), className: 'font-medium tabular-nums' },
                      { key: 'stock', header: 'STOCK', align: 'right', render: (value, row) => (
                        <Badge variant={(value as number) < 10 ? 'warning' : 'success'} size="sm">
                          {(value as number)} units
                        </Badge>
                      )},
                    ]}
                    data={paginatedProducts}
                    keyExtractor={(row) => row.id}
                    striped
                    hoverable
                    emptyMessage="No completed product sales in this period yet."
                    emptyIcon={<Package className="w-10 h-10" />}
                  />
                  {totalProductsPages > 1 && (
                    <Pagination
                      currentPage={topProductsPage}
                      totalPages={totalProductsPages}
                      totalItems={filteredProducts.length}
                      itemsPerPage={itemsPerPage}
                      onPageChange={setTopProductsPage}
                      showItemsPerPage={false}
                    />
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Inventory Watch */}
        <section className="mf-section" aria-label="Inventory Watch">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>Inventory Watch</CardTitle>
                <CardDescription>Items that need your attention</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('inventory')} leftIcon={<ArrowRight className="w-4 h-4" />}>
                View Stock
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <SkeletonCard showHeader={false} showFooter={false} contentLines={5} />
              ) : (
                <>
                  <div className="p-4">
                    {/* Alert Summary */}
                    <div className="grid grid-cols-3 gap-3 mb-4">
                      <div className="p-3 rounded-lg bg-[var(--mf-color-error-light)]/20 border border-[var(--mf-color-error)]/20 text-center">
                        <div className="text-2xl font-bold text-[var(--mf-color-error)]">{inventoryAlerts.out}</div>
                        <div className="text-xs text-[var(--mf-text-tertiary)]">Out of Stock</div>
                      </div>
                      <div className="p-3 rounded-lg bg-[var(--mf-color-warning-light)]/20 border border-[var(--mf-color-warning)]/20 text-center">
                        <div className="text-2xl font-bold text-[var(--mf-color-warning)]">{inventoryAlerts.low}</div>
                        <div className="text-xs text-[var(--mf-text-tertiary)]">Low Stock</div>
                      </div>
                      <div className="p-3 rounded-lg bg-[var(--mf-color-info-light)]/20 border border-[var(--mf-color-info)]/20 text-center">
                        <div className="text-2xl font-bold text-[var(--mf-color-info)]">{inventoryAlerts.expiry}</div>
                        <div className="text-xs text-[var(--mf-text-tertiary)]">Near Expiry</div>
                      </div>
                    </div>

                    {/* Alert List */}
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {data?.stockAlerts.length === 0 ? (
                        <div className="text-center py-8 text-[var(--mf-text-tertiary)]">
                          <Package className="w-10 h-10 mx-auto mb-3 opacity-50" />
                          <p>No low-stock or expiry alerts from current batch records.</p>
                        </div>
                      ) : (
                        data?.stockAlerts.map((alert) => (
                          <div key={alert.id} className="flex items-center gap-3 p-3 rounded-lg bg-[var(--mf-bg-muted)] hover:bg-[var(--mf-bg-hover)] transition-colors">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${alert.kind === 'expiry' ? 'bg-[var(--mf-color-info-light)] text-[var(--mf-color-info)]' : alert.kind === 'out' ? 'bg-[var(--mf-color-error-light)] text-[var(--mf-color-error)]' : 'bg-[var(--mf-color-warning-light)] text-[var(--mf-color-warning)]'}`}>
                              {alert.kind === 'expiry' ? <Clock3 className="w-4 h-4" /> : alert.kind === 'out' ? <CircleAlert className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-[var(--mf-text-primary)] truncate">{alert.product}</div>
                              <div className="text-sm text-[var(--mf-text-tertiary)] truncate">{alert.detail}</div>
                            </div>
                            <Badge
                              variant={alert.kind === 'expiry' ? 'info' : alert.kind === 'out' ? 'error' : 'warning'}
                              size="sm"
                            >
                              {alert.kind === 'expiry' ? 'Expiry' : alert.kind === 'out' ? 'Out of Stock' : 'Low Stock'}
                            </Badge>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <CardFooter>
                    <Button variant="outline" className="w-full" onClick={() => onNavigate('purchases')} leftIcon={<ArrowRight className="w-4 h-4" />}>
                      Create Purchase Order
                    </Button>
                  </CardFooter>
                </>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Live Activity & Recent Transactions */}
      <div className="mf-grid mf-grid-2">
        {/* Recent Transactions */}
        <section className="mf-section" aria-label="Recent Transactions">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>Recent Transactions</CardTitle>
                <CardDescription>Latest completed billing activity</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Search invoice or customer..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setTransactionsPage(1); }}
                  leftIcon={<Search className="w-4 h-4" />}
                  size="sm"
                  className="w-64"
                />
                <Button variant="secondary" size="sm" onClick={() => onNavigate('pos')} leftIcon={<ArrowRight className="w-4 h-4" />}>
                  Open POS
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <SkeletonTable rows={5} columns={6} showHeader />
              ) : (
                <>
                  <Table<RecentTransaction>
                    columns={[
                      { key: 'invoice', header: 'INVOICE', render: (_, row) => <strong className="font-mono text-[var(--mf-text-primary)]">{row.invoice}</strong> },
                      { key: 'customer', header: 'CUSTOMER', render: (_, row) => row.customer },
                      { key: 'time', header: 'TIME', className: 'text-[var(--mf-text-tertiary)]', render: (_, row) => row.time },
                      { key: 'method', header: 'PAYMENT', render: (_, row) => {
                        const method = row.method;
                        const icon = method === 'UPI' ? <Smartphone className="w-4 h-4" /> : method === 'Cash' ? <Banknote className="w-4 h-4" /> : method === 'Card' ? <CreditCard className="w-4 h-4" /> : <Wallet className="w-4 h-4" />;
                        return <span className="inline-flex items-center gap-1.5">{icon}{method}</span>;
                      }},
                      { key: 'amount', header: 'AMOUNT', align: 'right', render: (_, row) => currency(row.amount), className: 'font-medium tabular-nums' },
                      { key: 'status', header: 'STATUS', render: (_, row) => {
                        const status = row.status.toLowerCase();
                        const variants: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = { paid: 'success', credit: 'info' };
                        return <Badge variant={variants[status] || 'default'} size="sm">{row.status}</Badge>;
                      }},
                    ]}
                    data={paginatedTransactions}
                    keyExtractor={(row) => row.id}
                    striped
                    hoverable
                    emptyMessage={data?.recentTransactions.length === 0 ? 'No sales have been recorded yet.' : 'No transactions match your search.'}
                    emptyIcon={<ShoppingCart className="w-10 h-10" />}
                  />
                  {totalTransactionsPages > 1 && (
                    <Pagination
                      currentPage={transactionsPage}
                      totalPages={totalTransactionsPages}
                      totalItems={filteredTransactions.length}
                      itemsPerPage={itemsPerPage}
                      onPageChange={setTransactionsPage}
                      showItemsPerPage={false}
                    />
                  )}
                </>
              )}
            </CardContent>
            <CardFooter className="pt-0">
              <div className="flex items-center justify-between text-xs text-[var(--mf-text-tertiary)]">
                <span>Showing {paginatedTransactions.length} of {filteredTransactions.length} transactions</span>
                <span className="mf-demo-badge">Live data</span>
              </div>
            </CardFooter>
          </Card>
        </section>

        {/* Session Activity */}
        <section className="mf-section" aria-label="Session Activity">
          <SessionActivityOverviewCard role="ADMIN" onOpenActivity={() => onNavigate('activity')} />
        </section>
      </div>

      {/* Quick Actions */}
      <section className="mf-section" aria-label="Quick Actions">
        <Card variant="filled">
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-[var(--mf-text-primary)]">Quick Actions</h3>
                <p className="text-sm text-[var(--mf-text-tertiary)]">Common tasks for your store</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {QUICK_ACTIONS.map((action) => (
                <Button
                  key={action.key}
                  variant="outline"
                  className="h-auto py-4 flex flex-col items-start gap-2 text-left w-full hover:bg-[var(--mf-color-brand-primary-light)] hover:border-[var(--mf-color-brand-primary)]"
                  onClick={() => onNavigate(action.key as any)}
                >
                  <div className="w-10 h-10 rounded-lg bg-[var(--mf-color-brand-primary-light)] flex items-center justify-center text-[var(--mf-color-brand-primary)]">
                    <action.icon className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-[var(--mf-text-primary)]">{action.label}</span>
                  <span className="text-xs text-[var(--mf-text-tertiary)]">{action.description}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Custom Period Modal */}
      <Modal
        isOpen={showPeriodModal}
        onClose={() => setShowPeriodModal(false)}
        title="Custom Date Range"
        description="Select a custom date range for the dashboard"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowPeriodModal(false)}>Cancel</Button>
            <Button onClick={handleCustomPeriodApply} disabled={!customStartDate || !customEndDate}>Apply</Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[var(--mf-text-primary)] mb-1.5">Start Date</label>
            <Input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              max={customEndDate || new Date().toISOString().split('T')[0]}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--mf-text-primary)] mb-1.5">End Date</label>
            <Input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              min={customStartDate}
              max={new Date().toISOString().split('T')[0]}
            />
          </div>
        </div>
        <p className="mt-4 text-sm text-[var(--mf-text-tertiary)]">
          Data will be fetched for the selected date range inclusive.
        </p>
      </Modal>
    </div>
  );
}
