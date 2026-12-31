# MarketFlow module implementation guide

The main module list is backed by the existing React UI, Spring Boot API and Neon Postgres structures. This guide describes the current implemented flows and their operational guardrails. See `IMPLEMENTATION_STATUS.md` for the verification matrix and environment limitations.

## 1. Dashboard

The dashboard reads authenticated backend reporting data. It presents sales and purchase totals, gross profit, payment mix, top products, recent transactions and stock/expiry alerts. An empty database returns empty states, not demo transaction figures.

## 2. Product Management

The existing product catalogue is reused for product details, category/brand/unit masters, barcode records, tax-rate selection and price history. A barcode can be entered/scanned into the POS search field. No external scanner hardware or camera-based reader integration has been certified.

## 3. Inventory Management

On-hand and sellable inventory are derived from active stock batches. Stock adjustments, counts, purchase receipts, sales and returns write records to `stock_movements`; no parallel `inventory_movements` table is introduced. The sellable balance excludes expired batches and non-active/quarantined batches. FEFO batch allocation is used for sale deductions.

## 4. Purchase Management

Purchase orders support multiple lines and remain drafts until approval. Creating or approving a PO does not add inventory. Goods receipts support multiple product lines and remain drafts until posted. Posting a receipt validates ordered/received quantities and batch/expiry details, creates the stock batch and appends a purchase-receipt movement. Supplier bills validate tax amounts against the line GST rate and derive header totals from validated bill lines. Purchase returns require a bill linked to a posted goods receipt, validate supplier and bill-line ownership, and let the operator select only batches from that exact receipt; posting appends supplier-return movements and creates a linked supplier credit note.

## 5. Supplier Management

Supplier profiles can be created and updated. The supplier view combines purchase orders, supplier bills and posted allocated payments with current outstanding balances from existing views.

## 6. POS & Billing

POS requires an open cashier shift and configured store state code. The browser provides product/barcode lookup, customer selection, cart quantities and tender entry. The server calculates GST, checks product/unit/price rules, locks inventory and allocates batches FEFO. Checkout is idempotent and writes sale, sale lines, payment transactions, allocations and movements in one transaction. The current checkout screen supports up to two tender methods and partial payment only when a customer is selected and the server-side credit limit allows it. Checkout retries with the same idempotency key return the original invoice rather than creating a second sale.

## 7. Sales Management

Completed sales can be searched and opened to view line details and print an invoice copy. Return requests are separately reviewed/approved and refunded through the server workflow. The current return form creates a single item line per request; the underlying API accepts item arrays.

## 8. Customer Management

Customer profile management remains on the existing live customer page. The account panel adds invoice-level purchase history, outstanding balances and customer collection posting. Customer credit-sale limits are checked by the backend at checkout.

## 9. Staff Management

The employee management area provisions staff with separate Firebase identities and Neon profiles, assigns database roles and manages account status. Staff operations add attendance check-in/out, schedule records, payroll periods, draft payroll edits, approvals and payment posting. Payroll is not marked paid until a linked payment transaction is posted.

## 10. Expense Management

Expense categories are editable. Expenses are recorded against real category/date/vendor/amount inputs; optional payments create linked payment transactions through an existing financial account. Expense tax values are recorded as entered and are not represented as verified GST classifications.

## 11. Payment & Accounts

Financial accounts are managed through the existing `financial_accounts` table. Posted payment transactions support cash, UPI, card, bank transfer, cheque and other methods. Supplier payments, customer collections, account transfers and reconciliations create linked records using the existing payment/allocation structures.

## 12. Reports & Analytics

Sales, purchase and inventory reports are available to approved operational roles. Profit/loss and GST reconciliation require the financial-report permission at the API layer. P&L is labelled a management estimate. GST classified totals include only sale lines whose HSN snapshot matches the product master and whose linked tax rate is effective on the sale date; unmatched lines are reported as unverified. This is not a statutory GST return or filing service.

## 13. Settings & Security

Settings is intentionally single-store and persists the real shop profile, GST registration fields, state code and invoice/purchase/GRN prefixes to the existing singleton `shop_settings` row. Firebase authentication, role permissions, employee login activity and risk analysis are separate controlled areas. Neon backup retention and restore must be configured and verified in Neon Console; MarketFlow does not claim to execute a database backup itself.
