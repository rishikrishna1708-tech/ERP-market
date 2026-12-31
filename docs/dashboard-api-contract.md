# Dashboard API Contract

> The response below is an illustrative shape only. The values shown are not inserted in Neon and must never be treated as live sample data. (proposed)

Base path: `/api/v1/dashboard`

The Dashboard is a read-only aggregation layer. It calculates values from sales, purchases, payments, stock movements, product batches and expenses after those modules are implemented. It must not maintain duplicate business records.

## Endpoint

`GET /api/v1/dashboard?period=today`

Allowed period values: `today`, `7d`, `30d`.

One aggregate read endpoint is preferred for the first release because all dashboard widgets load together and share the same reporting period. The backend can use a dedicated `DashboardQueryService` and optimized repository projections.

## Response contract

```json
{
  "businessDate": "2026-12-16",
  "currency": "INR",
  "summary": {
    "salesAmount": "48250.00",
    "salesChangePercent": "12.80",
    "salesCompletedCount": 186,
    "purchaseAmount": "32680.00",
    "purchaseChangePercent": "4.20",
    "grossProfit": "8460.00",
    "grossProfitChangePercent": "8.60",
    "lowStockProductCount": 12,
    "urgentStockAlertCount": 4
  },
  "trend": [
    { "label": "Wed", "sales": "32600.00", "purchases": "21400.00" },
    { "label": "Thu", "sales": "38200.00", "purchases": "26700.00" }
  ],
  "paymentBreakdown": [
    { "channel": "UPI", "amount": "23160.00", "percentage": 48 },
    { "channel": "Cash", "amount": "20265.00", "percentage": 42 },
    { "channel": "Card", "amount": "4825.00", "percentage": 10 }
  ],
  "topProducts": [
    { "id": "P-1008", "name": "Aavin Toned Milk", "sku": "DAI-MI-008", "unitsSold": 38, "revenue": "2280.00", "stock": 9, "category": "Dairy" }
  ],
  "stockAlerts": [
    { "id": "A-01", "product": "Aavin Toned Milk", "detail": "Only 9 packs remaining", "quantity": 9, "kind": "low" }
  ],
  "recentTransactions": [
    { "id": "T-01", "invoice": "INV-2026-0186", "customer": "Walk-in customer", "time": "19:42:00", "method": "UPI", "amount": "1240.00", "status": "Paid" }
  ]
}
```

## Backend rules

- Every request requires an authenticated session. Check dashboard permissions server-side.
- Use the store's configured timezone for business-day boundaries (initial default: `Asia/Kolkata`).
- Use ISO-8601 dates and timestamps. For transaction times, the final implementation should return a timestamp with timezone or offset; the frontend may format it for display.
- Represent monetary values as decimal strings in JSON to avoid floating-point currency errors. Use `BigDecimal` throughout Java business logic.
- Percentages should be numeric or decimal strings with a documented rounding rule.
- Return only fields needed by the dashboard. Detail pages should use their own paginated endpoints.
- Dashboard queries must be read-only and must not mutate inventory, payments or account balances.
- Return genuine empty states when no transactions exist; never fabricate positive activity in production mode.
- If a data source is unavailable, return a clear API error rather than silently substituting demo data.

## Consistency requirements

- A sale appears in sales KPIs only after the checkout transaction commits successfully.
- Voided, cancelled or failed sales are excluded from completed sales totals.
- A purchase contributes to received stock only after its goods receipt is confirmed.
- Payment mix uses successfully posted payment records, not merely a payment method selected during checkout.
- Supplier payment outflows must never be counted as customer collections.
- Gross profit uses the cost of the actual batch allocation sold (`sale_item_batch_allocations`), falling back to the sale-line cost snapshot only for legacy sale rows without batch allocations; it never reads the current product purchase price.
- Gross profit is sales revenue less cost of goods sold. Operating expenses are not deducted from gross profit; they are considered in net profit / profit-and-loss reporting.
- Customer credit sales are not cash collections. They should appear as receivables, not as Cash, UPI or Card collections.
- Refunds and sales returns must be reflected in net sales and payment totals according to their posted refund/credit transactions.

## Implementation guidance

Create `DashboardController` and a read-only `DashboardQueryService` in Spring Boot. Use optimized projections or aggregate queries rather than loading complete sale-item and stock-movement graphs. Add database indexes based on query patterns and measured performance. Do not cache until invalidation and transaction consistency rules are defined.
