package com.marketflow.erp.dashboard;

import java.util.List;
import java.math.BigDecimal;

public record DashboardResponse(
        String businessDate,
        String currency,
        Summary summary,
        List<TrendPoint> trend,
        List<PaymentBreakdown> paymentBreakdown,
        List<TopProduct> topProducts,
        List<StockAlert> stockAlerts,
        List<RecentTransaction> recentTransactions
) {
    public record Summary(
            String salesAmount,
            String salesChangePercent,
            int salesCompletedCount,
            String purchaseAmount,
            String purchaseChangePercent,
            String grossProfit,
            String grossProfitChangePercent,
            Integer lowStockProductCount,
            Integer urgentStockAlertCount
    ) { }
    public record TrendPoint(String label, String sales, String purchases) { }
    public record PaymentBreakdown(String channel, String amount, int percentage) { }
    public record TopProduct(String id, String name, String sku, BigDecimal unitsSold, String revenue, BigDecimal stock, String category) { }
    public record StockAlert(String id, String product, String detail, double quantity, String kind) { }
    public record RecentTransaction(String id, String invoice, String customer, String time, String method, String amount, String status) { }
}
