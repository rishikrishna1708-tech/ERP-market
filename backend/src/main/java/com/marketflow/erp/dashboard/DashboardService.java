package com.marketflow.erp.dashboard;

import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.security.Permission;
import com.marketflow.erp.security.RolePermissions;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {
    private static final ZoneId STORE_ZONE = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter LABEL_FORMAT = DateTimeFormatter.ofPattern("dd MMM");
    private final JdbcTemplate jdbc;

    public DashboardService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public DashboardResponse getDashboard(String requestedPeriod, MarketFlowPrincipal principal) {
        boolean canViewSales = principal != null && RolePermissions.has(principal.role(), Permission.DASHBOARD_VIEW_SALES);
        boolean canViewPurchases = principal != null && RolePermissions.has(principal.role(), Permission.DASHBOARD_VIEW_PURCHASES);
        boolean canViewProfit = principal != null && RolePermissions.has(principal.role(), Permission.DASHBOARD_VIEW_PROFIT);
        boolean canViewStock = principal != null && RolePermissions.has(principal.role(), Permission.INVENTORY_VIEW);

        String period = requestedPeriod == null ? "7d" : requestedPeriod.toLowerCase();
        if (!List.of("today", "7d", "30d").contains(period)) period = "7d";
        LocalDate today = LocalDate.now(STORE_ZONE);
        int days = period.equals("today") ? 1 : period.equals("30d") ? 30 : 7;
        LocalDate from = today.minusDays(days - 1L);
        LocalDate previousFrom = from.minusDays(days);
        LocalDate previousTo = from.minusDays(1);

        BigDecimal sales = decimal(jdbc.queryForObject(
                "SELECT COALESCE(SUM(grand_total),0) FROM public.sales WHERE status='COMPLETED' AND sale_at >= ? AND sale_at < ?",
                BigDecimal.class, startOfDay(from), startOfDay(today.plusDays(1))));
        BigDecimal previousSales = decimal(jdbc.queryForObject(
                "SELECT COALESCE(SUM(grand_total),0) FROM public.sales WHERE status='COMPLETED' AND sale_at >= ? AND sale_at < ?",
                BigDecimal.class, startOfDay(previousFrom), startOfDay(previousTo.plusDays(1))));
        int salesCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM public.sales WHERE status='COMPLETED' AND sale_at >= ? AND sale_at < ?",
                Integer.class, startOfDay(from), startOfDay(today.plusDays(1)));

        BigDecimal purchases = decimal(jdbc.queryForObject(
                "SELECT COALESCE(SUM(grand_total),0) FROM public.purchase_bills WHERE status <> 'VOIDED' AND bill_date >= ? AND bill_date <= ?",
                BigDecimal.class, Date.valueOf(from), Date.valueOf(today)));
        BigDecimal previousPurchases = decimal(jdbc.queryForObject(
                "SELECT COALESCE(SUM(grand_total),0) FROM public.purchase_bills WHERE status <> 'VOIDED' AND bill_date >= ? AND bill_date <= ?",
                BigDecimal.class, Date.valueOf(previousFrom), Date.valueOf(previousTo)));
        BigDecimal grossProfit = decimal(jdbc.queryForObject(
                "SELECT COALESCE(SUM(si.taxable_value - COALESCE(batch_cost.cogs, si.quantity * si.purchase_cost_snapshot)),0) " +
                        "FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id " +
                        "LEFT JOIN (SELECT sale_item_id, SUM(quantity * unit_cost_snapshot) AS cogs " +
                        "FROM public.sale_item_batch_allocations GROUP BY sale_item_id) batch_cost ON batch_cost.sale_item_id=si.id " +
                        "WHERE s.status='COMPLETED' AND s.sale_at >= ? AND s.sale_at < ?",
                BigDecimal.class, startOfDay(from), startOfDay(today.plusDays(1))));
        BigDecimal previousGrossProfit = decimal(jdbc.queryForObject(
                "SELECT COALESCE(SUM(si.taxable_value - COALESCE(batch_cost.cogs, si.quantity * si.purchase_cost_snapshot)),0) " +
                        "FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id " +
                        "LEFT JOIN (SELECT sale_item_id, SUM(quantity * unit_cost_snapshot) AS cogs " +
                        "FROM public.sale_item_batch_allocations GROUP BY sale_item_id) batch_cost ON batch_cost.sale_item_id=si.id " +
                        "WHERE s.status='COMPLETED' AND s.sale_at >= ? AND s.sale_at < ?",
                BigDecimal.class, startOfDay(previousFrom), startOfDay(previousTo.plusDays(1))));

        int lowStockCount = canViewStock ? jdbc.queryForObject(
                "SELECT COUNT(*) FROM public.products p JOIN public.product_stock_summary ps ON ps.product_id=p.id " +
                        "WHERE p.is_active=TRUE AND (ps.sellable_quantity <= 0 OR (p.reorder_level > 0 AND ps.sellable_quantity <= p.reorder_level))",
                Integer.class) : 0;
        int urgentCount = canViewStock ? jdbc.queryForObject(
                "SELECT COUNT(*) FROM public.expiry_batch_alerts WHERE expiry_status IN ('EXPIRED','EXPIRES_WITHIN_7_DAYS')",
                Integer.class) : 0;

        List<DashboardResponse.TrendPoint> trend = loadTrend(from, today);
        List<DashboardResponse.PaymentBreakdown> payments = loadPayments(from, today);
        List<DashboardResponse.TopProduct> topProducts = loadTopProducts(today);
        List<DashboardResponse.StockAlert> alerts = canViewStock ? loadStockAlerts() : List.of();
        List<DashboardResponse.RecentTransaction> recent = loadRecentTransactions();

        return new DashboardResponse(today.toString(), "INR",
                new DashboardResponse.Summary(
                        canViewSales ? sales.toPlainString() : null,
                        canViewSales ? percentChange(sales, previousSales) : null,
                        canViewSales ? salesCount : 0,
                        canViewPurchases ? purchases.toPlainString() : null,
                        canViewPurchases ? percentChange(purchases, previousPurchases) : null,
                        canViewProfit ? grossProfit.toPlainString() : null,
                        canViewProfit ? percentChange(grossProfit, previousGrossProfit) : null,
                        canViewStock ? lowStockCount : null, canViewStock ? urgentCount : null),
                canViewSales || canViewPurchases ? trend.stream()
                        .map(point -> new DashboardResponse.TrendPoint(
                                point.label(),
                                canViewSales ? point.sales() : "0",
                                canViewPurchases ? point.purchases() : "0"))
                        .toList() : List.of(),
                canViewSales ? payments : List.of(),
                canViewSales ? topProducts : List.of(),
                alerts,
                canViewSales ? recent : List.of());
    }

    private List<DashboardResponse.TrendPoint> loadTrend(LocalDate from, LocalDate today) {
        Map<LocalDate, BigDecimal> sales = new HashMap<>();
        Map<LocalDate, BigDecimal> purchases = new HashMap<>();
        jdbc.query("SELECT (sale_at AT TIME ZONE 'Asia/Kolkata')::date AS day, COALESCE(SUM(grand_total),0) AS amount FROM public.sales " +
                        "WHERE status='COMPLETED' AND sale_at >= ? AND sale_at < ? GROUP BY (sale_at AT TIME ZONE 'Asia/Kolkata')::date",
                (RowCallbackHandler) rs -> sales.put(rs.getDate("day").toLocalDate(), decimal(rs.getBigDecimal("amount"))),
                startOfDay(from), startOfDay(today.plusDays(1)));
        jdbc.query("SELECT bill_date AS day, COALESCE(SUM(grand_total),0) AS amount FROM public.purchase_bills " +
                        "WHERE status <> 'VOIDED' AND bill_date >= ? AND bill_date <= ? GROUP BY bill_date",
                (RowCallbackHandler) rs -> purchases.put(rs.getDate("day").toLocalDate(), decimal(rs.getBigDecimal("amount"))),
                Date.valueOf(from), Date.valueOf(today));
        List<DashboardResponse.TrendPoint> result = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(today); date = date.plusDays(1)) {
            result.add(new DashboardResponse.TrendPoint(date.format(LABEL_FORMAT),
                    sales.getOrDefault(date, BigDecimal.ZERO).toPlainString(),
                    purchases.getOrDefault(date, BigDecimal.ZERO).toPlainString()));
        }
        return result;
    }

    private List<DashboardResponse.PaymentBreakdown> loadPayments(LocalDate from, LocalDate today) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT pt.payment_method, COALESCE(SUM(sp.amount),0) AS amount " +
                        "FROM public.sale_payments sp JOIN public.payment_transactions pt ON pt.id=sp.payment_transaction_id " +
                        "JOIN public.sales s ON s.id=sp.sale_id " +
                        "WHERE pt.status='POSTED' AND s.status='COMPLETED' AND s.sale_at >= ? AND s.sale_at < ? " +
                        "GROUP BY pt.payment_method ORDER BY amount DESC",
                startOfDay(from), startOfDay(today.plusDays(1)));
        BigDecimal total = rows.stream().map(row -> decimal((BigDecimal) row.get("amount")))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        List<DashboardResponse.PaymentBreakdown> result = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            String method = String.valueOf(row.get("payment_method"));
            String label = switch (method) {
                case "CASH" -> "Cash";
                case "UPI" -> "UPI";
                case "CARD" -> "Card";
                default -> method;
            };
            BigDecimal amount = decimal((BigDecimal) row.get("amount"));
            int percentage = total.signum() == 0 ? 0 : amount.multiply(BigDecimal.valueOf(100))
                    .divide(total, 0, RoundingMode.HALF_UP).intValue();
            result.add(new DashboardResponse.PaymentBreakdown(label, amount.toPlainString(), percentage));
        }
        return result;
    }

    private List<DashboardResponse.TopProduct> loadTopProducts(LocalDate today) {
        return jdbc.query(
                "SELECT p.id::text AS id, si.product_name_snapshot AS name, si.sku_snapshot AS sku, " +
                        "SUM(si.quantity) AS units_sold, SUM(si.line_total) AS revenue, " +
                        "COALESCE(ps.sellable_quantity,0) AS stock, c.name AS category " +
                        "FROM public.sale_items si JOIN public.sales s ON s.id=si.sale_id " +
                        "JOIN public.products p ON p.id=si.product_id JOIN public.categories c ON c.id=p.category_id " +
                        "LEFT JOIN public.product_stock_summary ps ON ps.product_id=p.id " +
                        "WHERE s.status='COMPLETED' AND s.sale_at >= ? AND s.sale_at < ? " +
                        "GROUP BY p.id,si.product_name_snapshot,si.sku_snapshot,ps.sellable_quantity,c.name " +
                        "ORDER BY revenue DESC LIMIT 5",
                (rs, rowNum) -> new DashboardResponse.TopProduct(rs.getString("id"), rs.getString("name"),
                        rs.getString("sku"), decimal(rs.getBigDecimal("units_sold")),
                        decimal(rs.getBigDecimal("revenue")).toPlainString(), decimal(rs.getBigDecimal("stock")), rs.getString("category")),
                startOfDay(today), startOfDay(today.plusDays(1)));
    }

    private List<DashboardResponse.StockAlert> loadStockAlerts() {
        List<DashboardResponse.StockAlert> result = new ArrayList<>();
        result.addAll(jdbc.query(
                "SELECT product_id::text AS id,name, sellable_quantity, reorder_level FROM public.low_stock_products " +
                        "WHERE reorder_level > 0 OR sellable_quantity <= 0 ORDER BY sellable_quantity ASC LIMIT 8",
                (rs, rowNum) -> new DashboardResponse.StockAlert(rs.getString("id"), rs.getString("name"),
                        "Available " + rs.getBigDecimal("sellable_quantity") + " · Reorder at " + rs.getBigDecimal("reorder_level"),
                        rs.getDouble("sellable_quantity"), rs.getBigDecimal("sellable_quantity").signum() == 0 ? "out" : "low")));
        int remaining = Math.max(0, 8 - result.size());
        if (remaining > 0) {
            result.addAll(jdbc.query(
                    "SELECT stock_batch_id::text AS id,name,expiry_date,available_quantity,expiry_status FROM public.expiry_batch_alerts " +
                            "WHERE expiry_status <> 'OK' ORDER BY expiry_date ASC LIMIT ?",
                    (rs, rowNum) -> new DashboardResponse.StockAlert(rs.getString("id"), rs.getString("name"),
                            rs.getString("expiry_status").replace('_', ' ') + " · " + rs.getDate("expiry_date"),
                            rs.getDouble("available_quantity"), "expiry"), remaining));
        }
        return result;
    }

    private List<DashboardResponse.RecentTransaction> loadRecentTransactions() {
        return jdbc.query(
                "SELECT s.id::text AS id,s.invoice_number,COALESCE(c.full_name,'Walk-in customer') AS customer, " +
                        "s.sale_at, COALESCE(STRING_AGG(DISTINCT pt.payment_method, ','), 'CREDIT') AS methods, " +
                        "s.grand_total, CASE WHEN COALESCE(SUM(CASE WHEN pt.status='POSTED' THEN sp.amount ELSE 0 END),0) < s.grand_total THEN 'Credit' ELSE 'Paid' END AS payment_status " +
                        "FROM public.sales s LEFT JOIN public.customers c ON c.id=s.customer_id " +
                        "LEFT JOIN public.sale_payments sp ON sp.sale_id=s.id " +
                        "LEFT JOIN public.payment_transactions pt ON pt.id=sp.payment_transaction_id AND pt.status='POSTED' " +
                        "WHERE s.status='COMPLETED' GROUP BY s.id,c.full_name ORDER BY s.sale_at DESC LIMIT 10",
                (rs, rowNum) -> {
                    Timestamp timestamp = rs.getTimestamp("sale_at");
                    String methods = rs.getString("methods");
                    String method = methods.equals("CREDIT") ? "Credit" : methods.contains(",") ? "Split" : switch (methods) {
                        case "CASH" -> "Cash";
                        case "UPI" -> "UPI";
                        case "CARD" -> "Card";
                        default -> methods;
                    };
                    String status = rs.getString("payment_status");
                    return new DashboardResponse.RecentTransaction(rs.getString("id"), rs.getString("invoice_number"),
                            rs.getString("customer"), timestamp.toInstant().toString(), method,
                            decimal(rs.getBigDecimal("grand_total")).toPlainString(), status);
                });
    }

    private static Timestamp startOfDay(LocalDate date) {
        return Timestamp.from(date.atStartOfDay(STORE_ZONE).toInstant());
    }

    private static BigDecimal decimal(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static String percentChange(BigDecimal current, BigDecimal previous) {
        if (previous == null || previous.signum() == 0) return "0.00";
        return current.subtract(previous).multiply(BigDecimal.valueOf(100))
                .divide(previous.abs(), 2, RoundingMode.HALF_UP).toPlainString();
    }
}
