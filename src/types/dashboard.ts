export type DashboardPeriod = 'today' | '7d' | '30d' | '90d' | 'custom';

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  change: string;
  direction: 'up' | 'down' | 'neutral';
  comparison: string;
  helper?: string;
}

export interface TrendPoint {
  label: string;
  sales: number;
  purchases: number;
}

export interface PaymentChannel {
  name: string;
  amount: number;
  percentage: number;
  color: string;
}

export interface TopProduct {
  id: string;
  name: string;
  sku: string;
  unitsSold: number;
  revenue: number;
  stock: number;
  category: string;
}

export interface StockAlert {
  id: string;
  product: string;
  detail: string;
  quantity: number;
  kind: 'low' | 'expiry' | 'out';
}

export interface RecentTransaction {
  id: string;
  invoice: string;
  customer: string;
  time: string;
  method: 'UPI' | 'Cash' | 'Card' | 'Split' | 'Credit' | string;
  amount: number;
  status: 'Paid' | 'Credit';
}

export interface DashboardData {
  kpis: KpiMetric[];
  trend: Record<DashboardPeriod, TrendPoint[]>;
  payments: PaymentChannel[];
  topProducts: TopProduct[];
  stockAlerts: StockAlert[];
  recentTransactions: RecentTransaction[];
}

export interface DashboardApiResponse {
  businessDate: string;
  currency: 'INR';
  summary: {
    salesAmount: string | null;
    salesChangePercent: string | null;
    salesCompletedCount: number;
    purchaseAmount: string | null;
    purchaseChangePercent: string | null;
    grossProfit: string | null;
    grossProfitChangePercent: string | null;
    lowStockProductCount: number | null;
    urgentStockAlertCount: number | null;
  };
  trend: Array<{ label: string; sales: string; purchases: string }>;
  paymentBreakdown: Array<{ channel: string; amount: string; percentage: number }>;
  topProducts: Array<{ id: string; name: string; sku: string; unitsSold: number; revenue: string; stock: number; category: string }>;
  stockAlerts: StockAlert[];
  recentTransactions: Array<Omit<RecentTransaction, 'amount'> & { amount: string }>;
}
