import { BackendApiError, backendRequest } from './backendApi';
import type { DashboardApiResponse, DashboardData, DashboardPeriod } from '../types/dashboard';

const amount = (value: string) => Number(value);
const money = (value: string) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(amount(value));

function mapApiResponse(payload: DashboardApiResponse): DashboardData {
  const { summary } = payload;
  const kpis: DashboardData['kpis'] = [];

  if (summary.salesAmount !== null) {
    const ch = summary.salesChangePercent ?? '0';
    kpis.push({
      id: 'sales', label: 'Sales total', value: money(summary.salesAmount),
      change: `${Number(ch) >= 0 ? '+' : ''}${ch}%`,
      direction: Number(ch) >= 0 ? 'up' : 'down',
      comparison: 'vs previous period', helper: `Across ${summary.salesCompletedCount} completed bills`,
    });
  }
  if (summary.purchaseAmount !== null) {
    const ch = summary.purchaseChangePercent ?? '0';
    kpis.push({
      id: 'purchases', label: 'Purchases total', value: money(summary.purchaseAmount),
      change: `${Number(ch) >= 0 ? '+' : ''}${ch}%`,
      direction: Number(ch) >= 0 ? 'up' : 'down',
      comparison: 'vs previous period', helper: 'Recorded supplier bills',
    });
  }
  if (summary.grossProfit !== null) {
    const ch = summary.grossProfitChangePercent ?? '0';
    kpis.push({
      id: 'profit', label: 'Gross profit', value: money(summary.grossProfit),
      change: `${Number(ch) >= 0 ? '+' : ''}${ch}%`,
      direction: Number(ch) >= 0 ? 'up' : 'down',
      comparison: 'vs previous period', helper: 'Before operating expenses',
    });
  }
  if (summary.lowStockProductCount !== null && summary.urgentStockAlertCount !== null) {
    kpis.push({
      id: 'stock', label: 'Stock alerts', value: `${summary.lowStockProductCount} products`,
      change: `${summary.urgentStockAlertCount} urgent`,
      direction: summary.urgentStockAlertCount > 0 ? 'down' : 'neutral',
      comparison: 'need attention', helper: 'Low stock and expiry watch',
    });
  }

  return {
    kpis,
    trend: {
      today: payload.trend.map((point) => ({ label: point.label, sales: amount(point.sales), purchases: amount(point.purchases) })),
      '7d': payload.trend.map((point) => ({ label: point.label, sales: amount(point.sales), purchases: amount(point.purchases) })),
      '30d': payload.trend.map((point) => ({ label: point.label, sales: amount(point.sales), purchases: amount(point.purchases) })),
      '90d': payload.trend.map((point) => ({ label: point.label, sales: amount(point.sales), purchases: amount(point.purchases) })),
      custom: payload.trend.map((point) => ({ label: point.label, sales: amount(point.sales), purchases: amount(point.purchases) })),
    },
    payments: payload.paymentBreakdown.map((item) => ({
      name: item.channel, amount: amount(item.amount), percentage: item.percentage,
      color: item.channel === 'UPI' ? '#19765d' : item.channel === 'Cash' ? '#8eb7a7' : '#d8a45b',
    })),
    topProducts: payload.topProducts.map((item) => ({ ...item, revenue: amount(item.revenue) })),
    stockAlerts: payload.stockAlerts,
    recentTransactions: payload.recentTransactions.map((item) => ({ ...item, amount: amount(item.amount) })),
  };
}

/** Dashboard read-model adapter. All values come from the authenticated backend. */
export async function getDashboardData(period: DashboardPeriod): Promise<DashboardData> {
  try {
    const payload = await backendRequest<DashboardApiResponse>(`/api/v1/dashboard?period=${period}`);
    return mapApiResponse(payload);
  } catch (error) {
    if (error instanceof BackendApiError && error.status === 404) {
      throw new Error('Live dashboard reporting is not implemented yet. No sample figures are shown.');
    }
    throw error;
  }
}

