package com.marketflow.erp.operations;

import com.marketflow.erp.security.MarketFlowPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class RetailOperationsService {
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Kolkata");
    private final JdbcTemplate jdbc;
    private final JsonMapper mapper;

    public RetailOperationsService(JdbcTemplate jdbc, JsonMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    // ---------------------------------------------------------------------
    // Read models: all values are derived from the existing business tables.
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public Map<String, Object> inventoryWorkspace() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("summary", jdbc.queryForMap("""
                SELECT COUNT(*) AS active_skus,
                       COALESCE(SUM(on_hand_quantity),0) AS on_hand_units,
                       COALESCE(SUM(stock_cost_value),0) AS stock_cost_value,
                       COUNT(*) FILTER (WHERE sellable_quantity <= 0) AS out_of_stock_count,
                       COUNT(*) FILTER (WHERE sellable_quantity <= reorder_level AND sellable_quantity > 0) AS low_stock_count
                FROM public.product_stock_summary
                """));
        result.put("stock", jdbc.queryForList("""
                SELECT product_id AS \"productId\", sku, name, reorder_level AS \"reorderLevel\",
                       on_hand_quantity AS \"onHandQuantity\", sellable_quantity AS \"sellableQuantity\",
                       stock_cost_value AS \"stockCostValue\", next_expiry_date AS \"nextExpiryDate\"
                FROM public.product_stock_summary
                ORDER BY (product_id IN (SELECT product_id FROM public.low_stock_products)) DESC,
                         (next_expiry_date IS NOT NULL) DESC,
                         (on_hand_quantity > 0) DESC,
                         name
                LIMIT 500
                """));
        result.put("batches", jdbc.queryForList("""
                SELECT b.id, b.product_id AS \"productId\", p.sku, p.name AS \"productName\",
                       b.batch_number AS \"batchNumber\", b.manufacturer_batch_number AS \"manufacturerBatchNumber\",
                       b.received_at AS \"receivedAt\", b.expiry_date AS \"expiryDate\",
                       b.available_quantity AS \"availableQuantity\", b.received_quantity AS \"receivedQuantity\",
                       b.purchase_cost AS \"purchaseCost\", b.status, b.source_type AS \"sourceType\"
                FROM public.stock_batches b JOIN public.products p ON p.id=b.product_id
                ORDER BY b.expiry_date NULLS LAST, b.received_at LIMIT 500
                """));
        result.put("movements", jdbc.queryForList("""
                SELECT m.id, m.created_at AS \"createdAt\", p.sku, p.name AS \"productName\",
                       b.batch_number AS \"batchNumber\", m.movement_type AS \"movementType\",
                       m.quantity_delta AS \"quantityDelta\", m.unit_cost AS \"unitCost\",
                       m.reference_type AS \"referenceType\", m.reference_id AS \"referenceId\",
                       m.reason, u.display_name AS \"createdBy\"
                FROM public.stock_movements m JOIN public.products p ON p.id=m.product_id
                LEFT JOIN public.stock_batches b ON b.id=m.stock_batch_id
                LEFT JOIN public.app_users u ON u.id=m.created_by
                ORDER BY m.created_at DESC LIMIT 200
                """));
        result.put("lowStock", jdbc.queryForList("SELECT * FROM public.low_stock_products ORDER BY sellable_quantity LIMIT 100"));
        result.put("expiryAlerts", jdbc.queryForList("SELECT * FROM public.expiry_batch_alerts ORDER BY expiry_date LIMIT 100"));
        return result;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> suppliers(String search) {
        String term = blankToNull(search);
        String searchTerm = term == null ? "" : term;
        return jdbc.queryForList("""
                SELECT s.id, s.supplier_code AS \"supplierCode\", s.name,
                       s.contact_person AS \"contactPerson\", s.phone, s.alternate_phone AS \"alternatePhone\",
                       s.email, s.gstin, s.pan, s.city, s.state, s.payment_terms_days AS \"paymentTermsDays\",
                       s.opening_balance AS \"openingBalance\", s.opening_balance_type AS \"openingBalanceType\",
                       s.is_active AS active, COALESCE(b.total_billed,0) AS \"totalBilled\",
                       COALESCE(b.total_paid,0) AS \"totalPaid\", COALESCE(b.net_payable,0) AS \"netPayable\"
                FROM public.suppliers s LEFT JOIN public.supplier_account_balances b ON b.supplier_id=s.id
                WHERE (? = '' OR s.name ILIKE '%'||?||'%' OR s.supplier_code ILIKE '%'||?||'%' OR COALESCE(s.phone,'') ILIKE '%'||?||'%')
                ORDER BY s.name LIMIT 500
                """, searchTerm, searchTerm, searchTerm, searchTerm);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> supplierHistory(UUID id) {
        return jdbc.queryForList("""
                SELECT 'PURCHASE_ORDER' AS "documentType",po.po_number AS "documentNumber",po.order_date AS "documentDate",
                       po.status,po.grand_total AS "totalAmount",NULL::numeric AS "paidAmount",NULL::numeric AS "outstandingAmount"
                FROM public.purchase_orders po WHERE po.supplier_id=?
                UNION ALL
                SELECT 'PURCHASE_BILL',b.bill_number,b.bill_date,b.status,b.grand_total,
                       COALESCE(v.paid_amount,0),COALESCE(v.outstanding_amount,b.grand_total)
                FROM public.purchase_bills b LEFT JOIN public.supplier_bill_balances v ON v.purchase_bill_id=b.id
                WHERE b.supplier_id=? AND b.status<>'VOIDED'
                UNION ALL
                SELECT 'SUPPLIER_PAYMENT',pt.transaction_number,pt.transaction_at::date,pt.status,
                       -spa.allocated_amount,spa.allocated_amount,0::numeric
                FROM public.supplier_payment_allocations spa
                JOIN public.purchase_bills b ON b.id=spa.purchase_bill_id
                JOIN public.payment_transactions pt ON pt.id=spa.payment_transaction_id
                WHERE b.supplier_id=? AND pt.status='POSTED'
                ORDER BY "documentDate" DESC,"documentNumber" DESC LIMIT 500
                """,id,id,id);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> purchaseOrders(String status) {
        String filter = blankToNull(status);
        String statusFilter = filter == null ? "" : filter;
        return jdbc.queryForList("""
                SELECT po.id, po.po_number AS \"poNumber\", po.order_date AS \"orderDate\",
                       po.expected_date AS \"expectedDate\", po.status, po.subtotal, po.discount_total AS \"discountTotal\",
                       po.tax_total AS \"taxTotal\", po.grand_total AS \"grandTotal\", s.name AS \"supplierName\",
                       s.supplier_code AS \"supplierCode\",
                       COALESCE((SELECT SUM(ordered_quantity) FROM public.purchase_order_items i WHERE i.purchase_order_id=po.id),0) AS \"orderedUnits\",
                       COALESCE((SELECT SUM(received_quantity) FROM public.purchase_order_items i WHERE i.purchase_order_id=po.id),0) AS \"receivedUnits\"
                FROM public.purchase_orders po JOIN public.suppliers s ON s.id=po.supplier_id
                WHERE (? = '' OR po.status=?) ORDER BY po.created_at DESC LIMIT 300
                """, statusFilter, statusFilter);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> goodsReceipts() {
        return jdbc.queryForList("""
                SELECT gr.id, gr.grn_number AS \"grnNumber\", gr.received_at AS \"receivedAt\", gr.status,
                       s.name AS \"supplierName\", po.po_number AS \"poNumber\", gr.supplier_delivery_note AS \"deliveryNote\",
                       gr.posted_at AS \"postedAt\"
                FROM public.goods_receipts gr JOIN public.suppliers s ON s.id=gr.supplier_id
                LEFT JOIN public.purchase_orders po ON po.id=gr.purchase_order_id
                ORDER BY gr.created_at DESC LIMIT 200
                """);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> purchaseReturns() {
        return jdbc.queryForList("""
                SELECT r.id,r.return_number AS "returnNumber",r.returned_at AS "returnedAt",r.reason,r.status,
                       r.subtotal,r.tax_total AS "taxTotal",r.total_amount AS "totalAmount",
                       s.name AS "supplierName",b.bill_number AS "billNumber",cn.credit_note_number AS "creditNoteNumber",
                       cn.status AS "creditNoteStatus"
                FROM public.purchase_returns r
                JOIN public.suppliers s ON s.id=r.supplier_id
                LEFT JOIN public.purchase_bills b ON b.id=r.purchase_bill_id
                LEFT JOIN public.supplier_credit_notes cn ON cn.purchase_return_id=r.id
                ORDER BY r.returned_at DESC LIMIT 300
                """);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> purchaseReturnBatches(UUID supplierId, UUID goodsReceiptId, UUID productId) {
        return jdbc.queryForList("""
                SELECT b.id,b.product_id AS "productId",b.batch_number AS "batchNumber",b.expiry_date AS "expiryDate",
                       b.available_quantity AS "availableQuantity",b.status,b.source_type AS "sourceType",gr.grn_number AS "grnNumber"
                FROM public.stock_batches b JOIN public.goods_receipts gr ON gr.id=b.source_reference_id
                WHERE b.product_id=? AND b.source_type='PURCHASE_RECEIPT' AND gr.supplier_id=? AND gr.id=? AND gr.status='POSTED'
                  AND b.status IN ('ACTIVE','QUARANTINED') AND b.available_quantity>0
                ORDER BY b.expiry_date NULLS LAST,b.received_at
                """,productId,supplierId,goodsReceiptId);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> purchaseOrderItems(UUID id) {
        return jdbc.queryForList("""
                SELECT i.id,i.product_id AS \"productId\",p.sku,p.name AS \"productName\",
                       i.ordered_quantity AS \"orderedQuantity\",i.received_quantity AS \"receivedQuantity\",
                       (i.ordered_quantity-i.received_quantity) AS \"remainingQuantity\",i.unit_cost AS \"unitCost\"
                FROM public.purchase_order_items i JOIN public.products p ON p.id=i.product_id
                WHERE i.purchase_order_id=? ORDER BY i.line_number
                """,id);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> saleItems(UUID id) {
        return jdbc.queryForList("""
                SELECT si.id,si.product_id AS \"productId\",si.product_name_snapshot AS \"productName\",
                       si.sku_snapshot AS sku,si.quantity,si.unit_price AS \"unitPrice\",
                       si.discount_amount AS \"discountAmount\",si.taxable_value AS \"taxableValue\",
                       si.gst_rate AS \"gstRate\",si.cgst_amount AS \"cgstAmount\",si.sgst_amount AS \"sgstAmount\",
                       si.igst_amount AS \"igstAmount\",si.line_total AS \"lineTotal\",
                       COALESCE((SELECT SUM(ri.quantity) FROM public.sales_return_items ri JOIN public.sales_returns sr ON sr.id=ri.sales_return_id
                                 WHERE ri.sale_item_id=si.id AND sr.status NOT IN ('REJECTED','CANCELLED')),0) AS \"alreadyReturned\"
                FROM public.sale_items si WHERE si.sale_id=? ORDER BY si.line_number
                """,id);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> purchaseBills() {
        return jdbc.queryForList("""
                SELECT b.id, b.supplier_id AS \"supplierId\", b.goods_receipt_id AS \"goodsReceiptId\", gr.status AS \"goodsReceiptStatus\",
                       b.bill_number AS \"billNumber\", b.supplier_invoice_number AS \"supplierInvoiceNumber\",
                       b.bill_date AS \"billDate\", b.due_date AS \"dueDate\", b.grand_total AS \"grandTotal\",
                       b.status, s.name AS \"supplierName\", COALESCE(v.paid_amount,0) AS \"paidAmount\",
                       COALESCE(v.outstanding_amount,b.grand_total) AS \"outstandingAmount\"
                FROM public.purchase_bills b JOIN public.suppliers s ON s.id=b.supplier_id
                LEFT JOIN public.goods_receipts gr ON gr.id=b.goods_receipt_id
                LEFT JOIN public.supplier_bill_balances v ON v.purchase_bill_id=b.id
                ORDER BY b.bill_date DESC LIMIT 300
                """);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> purchaseBillItems(UUID id) {
        return jdbc.queryForList("""
                SELECT i.id,i.product_id AS \"productId\",i.product_name_snapshot AS \"productName\",
                       i.sku_snapshot AS sku,i.quantity,i.unit_cost AS \"unitCost\",i.discount_amount AS \"discountAmount\",
                       i.gst_rate AS \"gstRate\",i.cgst_amount AS \"cgstAmount\",i.sgst_amount AS \"sgstAmount\",
                       i.igst_amount AS \"igstAmount\",i.line_total AS \"lineTotal\",
                       GREATEST(i.quantity-COALESCE(r.returned_quantity,0),0) AS \"returnableQuantity\"
                FROM public.purchase_bill_items i
                LEFT JOIN (SELECT purchase_bill_item_id,SUM(quantity) AS returned_quantity
                           FROM public.purchase_return_items ri JOIN public.purchase_returns pr ON pr.id=ri.purchase_return_id
                           WHERE pr.status NOT IN ('CANCELLED') GROUP BY purchase_bill_item_id) r ON r.purchase_bill_item_id=i.id
                WHERE i.purchase_bill_id=? ORDER BY i.line_number
                """,id);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> sales(String search, LocalDate from, LocalDate to) {
        validateDateRange(from,to);
        String term = blankToNull(search);
        String searchTerm = term == null ? "" : term;
        return jdbc.queryForList("""
                SELECT s.id, s.invoice_number AS \"invoiceNumber\", s.sale_at AS \"saleAt\", s.status,
                       s.subtotal, s.discount_total AS \"discountTotal\", s.cgst_total AS \"cgstTotal\",
                       s.sgst_total AS \"sgstTotal\", s.igst_total AS \"igstTotal\", s.grand_total AS \"grandTotal\",
                       s.grand_total-(s.taxable_total+s.cgst_total+s.sgst_total+s.igst_total) AS \"roundOff\",
                       c.full_name AS \"customerName\", u.display_name AS cashier,
                       COALESCE((SELECT SUM(sp.amount) FROM public.sale_payments sp JOIN public.payment_transactions pt ON pt.id=sp.payment_transaction_id
                                 WHERE sp.sale_id=s.id AND pt.status='POSTED'),0) AS \"paidAmount\",
                       COALESCE((SELECT string_agg(pt.payment_method||' '||to_char(sp.amount,'FM999999990.00'),', ' ORDER BY pt.created_at,pt.id)
                                 FROM public.sale_payments sp JOIN public.payment_transactions pt ON pt.id=sp.payment_transaction_id
                                 WHERE sp.sale_id=s.id AND pt.status='POSTED'),'—') AS \"paymentDetails\"
                FROM public.sales s LEFT JOIN public.customers c ON c.id=s.customer_id
                JOIN public.app_users u ON u.id=s.cashier_app_user_id
                WHERE s.status='COMPLETED'
                  AND (? = '' OR s.invoice_number ILIKE '%'||?||'%' OR COALESCE(c.full_name,'') ILIKE '%'||?||'%')
                  AND (?::date IS NULL OR s.sale_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata')
                  AND (?::date IS NULL OR s.sale_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata'))
                ORDER BY s.sale_at DESC, s.id DESC LIMIT 500
                """, searchTerm, searchTerm, searchTerm, from, from, to, to);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> salesReturns(String search, LocalDate from, LocalDate to) {
        validateDateRange(from,to);
        String term=blankToNull(search);
        String searchTerm=term==null?"":term;
        return jdbc.queryForList("""
                SELECT r.id, r.return_number AS \"returnNumber\", r.returned_at AS \"returnedAt\",
                       r.reason, r.reason_code AS \"reasonCode\", r.status, r.refund_status AS \"refundStatus\",
                       r.total_amount AS \"totalAmount\",
                       r.total_amount-(r.subtotal+r.tax_total) AS \"roundOff\",r.refund_method AS \"refundMethod\",
                       s.invoice_number AS \"invoiceNumber\", u.display_name AS \"createdBy\"
                FROM public.sales_returns r JOIN public.sales s ON s.id=r.sale_id
                LEFT JOIN public.app_users u ON u.id=r.created_by
                WHERE (? = '' OR r.return_number ILIKE '%'||?||'%' OR s.invoice_number ILIKE '%'||?||'%' OR r.reason ILIKE '%'||?||'%')
                  AND (?::date IS NULL OR r.returned_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata')
                  AND (?::date IS NULL OR r.returned_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata'))
                ORDER BY r.returned_at DESC, r.id DESC LIMIT 300
                """,searchTerm,searchTerm,searchTerm,searchTerm,from,from,to,to);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> expenseCategories() {
        return jdbc.queryForList("SELECT id, name, description FROM public.expense_categories WHERE is_active=true ORDER BY name");
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> expenses(LocalDate from, LocalDate to) {
        return jdbc.queryForList("""
                SELECT e.id, e.expense_number AS \"expenseNumber\", e.expense_date AS \"expenseDate\",
                       e.description, e.vendor_name AS \"vendorName\", e.invoice_reference AS \"invoiceReference\",
                       e.amount_before_tax AS \"amountBeforeTax\", e.tax_amount AS \"taxAmount\",
                       e.total_amount AS \"totalAmount\", e.status, c.name AS category,
                       COALESCE((SELECT SUM(ep.amount) FROM public.expense_payments ep WHERE ep.expense_id=e.id),0) AS \"paidAmount\"
                FROM public.expenses e JOIN public.expense_categories c ON c.id=e.category_id
                WHERE e.expense_date BETWEEN ? AND ? ORDER BY e.expense_date DESC LIMIT 500
                """, from, to);
    }

    @Transactional
    public Map<String,Object> createExpenseCategory(Map<String,Object> body,MarketFlowPrincipal actor){
        String name=required(body,"name");
        UUID id=jdbc.queryForObject("INSERT INTO public.expense_categories(name,description,is_active) VALUES (?,?,true) RETURNING id",UUID.class,name,value(body,"description"));
        audit(actor,"EXPENSE_CATEGORY_CREATED","EXPENSE_CATEGORY",id,Map.of("name",name));
        return jdbc.queryForMap("SELECT id,name,description,is_active AS active FROM public.expense_categories WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> updateExpenseCategory(UUID id,Map<String,Object> body,MarketFlowPrincipal actor){
        requireExists("SELECT id FROM public.expense_categories WHERE id=?",id,"Expense category was not found.");
        String name=required(body,"name");
        jdbc.update("UPDATE public.expense_categories SET name=?,description=?,is_active=? WHERE id=?",name,value(body,"description"),bool(body,"active",true),id);
        audit(actor,"EXPENSE_CATEGORY_UPDATED","EXPENSE_CATEGORY",id,Map.of("name",name,"active",bool(body,"active",true)));
        return jdbc.queryForMap("SELECT id,name,description,is_active AS active FROM public.expense_categories WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> createFinancialAccount(Map<String,Object> body,MarketFlowPrincipal actor){
        String code=required(body,"accountCode"),name=required(body,"accountName"),type=required(body,"accountType").toUpperCase(Locale.ROOT);
        if(!List.of("CASH","BANK","UPI","CARD_CLEARING","OTHER").contains(type)) throw bad("Unsupported financial account type.");
        BigDecimal opening=amount(body,"openingBalance",ZERO);
        if(opening.signum()<0) throw bad("Opening balance cannot be negative.");
        LocalDate openingDate=dateOrNull(body,"openingBalanceDate");
        if(opening.signum()!=0 && openingDate==null) throw bad("Set the opening balance date when an opening balance is entered.");
        UUID id=jdbc.queryForObject("""
                INSERT INTO public.financial_accounts(account_code,account_name,account_type,provider_name,account_reference,opening_balance,opening_balance_date,is_active,created_by)
                VALUES (?,?,?,?,?,?,?,true,?) RETURNING id
                """,UUID.class,code,name,type,value(body,"providerName"),value(body,"accountReference"),opening,openingDate,actor.userId());
        audit(actor,"FINANCIAL_ACCOUNT_CREATED","FINANCIAL_ACCOUNT",id,Map.of("accountCode",code,"accountType",type));
        return jdbc.queryForMap("SELECT id,account_code AS \"accountCode\",account_name AS \"accountName\",account_type AS \"accountType\",provider_name AS \"providerName\",account_reference AS \"accountReference\",opening_balance AS \"openingBalance\",opening_balance_date AS \"openingBalanceDate\",is_active AS active FROM public.financial_accounts WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> updateFinancialAccount(UUID id,Map<String,Object> body,MarketFlowPrincipal actor){
        requireExists("SELECT id FROM public.financial_accounts WHERE id=?",id,"Financial account was not found.");
        String name=required(body,"accountName");
        jdbc.update("UPDATE public.financial_accounts SET account_name=?,provider_name=?,account_reference=?,is_active=?,updated_at=now() WHERE id=?",name,value(body,"providerName"),value(body,"accountReference"),bool(body,"active",true),id);
        audit(actor,"FINANCIAL_ACCOUNT_UPDATED","FINANCIAL_ACCOUNT",id,Map.of("accountName",name,"active",bool(body,"active",true)));
        return jdbc.queryForMap("SELECT id,account_code AS \"accountCode\",account_name AS \"accountName\",account_type AS \"accountType\",provider_name AS \"providerName\",account_reference AS \"accountReference\",opening_balance AS \"openingBalance\",is_active AS active FROM public.financial_accounts WHERE id=?",id);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> accounts() {
        return jdbc.queryForList("""
                SELECT a.id, a.account_code AS \"accountCode\", a.account_name AS \"accountName\", a.account_type AS \"accountType\",
                       a.provider_name AS \"providerName\", a.account_reference AS \"accountReference\",
                       a.opening_balance AS \"openingBalance\", a.is_active AS active,
                       a.opening_balance + COALESCE(SUM(CASE
                         WHEN t.direction='IN' AND t.status='POSTED' THEN t.amount
                         WHEN t.direction='OUT' AND t.status='POSTED' THEN -t.amount
                         WHEN t.direction='TRANSFER' AND t.status='POSTED' AND t.financial_account_id=a.id THEN -t.amount
                         WHEN t.direction='TRANSFER' AND t.status='POSTED' AND t.destination_account_id=a.id THEN t.amount
                         ELSE 0 END),0) AS balance
                FROM public.financial_accounts a LEFT JOIN public.payment_transactions t
                  ON (t.financial_account_id=a.id OR t.destination_account_id=a.id)
                 AND (a.opening_balance_date IS NULL OR t.transaction_at::date>=a.opening_balance_date)
                GROUP BY a.id ORDER BY a.account_name
                """);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> accountTransactions(LocalDate from, LocalDate to) {
        return jdbc.queryForList("""
                SELECT t.id, t.transaction_number AS \"transactionNumber\", t.transaction_at AS \"transactionAt\",
                       t.transaction_type AS \"transactionType\", t.direction, t.payment_method AS \"paymentMethod\",
                       t.amount, t.external_reference AS \"externalReference\", t.status, t.notes,
                       a.account_name AS \"accountName\", da.account_name AS \"destinationAccountName\",
                       t.counterparty_type AS \"counterpartyType\", t.counterparty_id AS \"counterpartyId\"
                FROM public.payment_transactions t JOIN public.financial_accounts a ON a.id=t.financial_account_id
                LEFT JOIN public.financial_accounts da ON da.id=t.destination_account_id
                WHERE t.transaction_at >= ? AND t.transaction_at < (?::date + INTERVAL '1 day')
                ORDER BY t.transaction_at DESC LIMIT 500
                """, from, to);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> customerDues() {
        return jdbc.queryForList("""
                SELECT customer_id AS id, customer_code AS \"customerCode\", full_name AS \"customerName\",
                       opening_due AS \"openingDue\", sale_outstanding AS \"saleOutstanding\", total_outstanding AS \"totalOutstanding\"
                FROM public.customer_account_balances WHERE total_outstanding > 0 ORDER BY total_outstanding DESC LIMIT 300
                """);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> customerSales(UUID customerId) {
        return jdbc.queryForList("""
                SELECT sale_id AS id, invoice_number AS \"invoiceNumber\", sale_at AS \"saleAt\",
                       grand_total AS \"grandTotal\", paid_amount AS \"paidAmount\",
                       approved_return_amount AS \"returnedAmount\", outstanding_amount AS \"outstandingAmount\"
                FROM public.customer_sale_balances WHERE customer_id=? ORDER BY sale_at DESC LIMIT 300
                """, customerId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> shopSettings() {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, store_name AS \"storeName\", legal_name AS \"legalName\", gstin, pan, phone, email,
                       address_line1 AS \"addressLine1\", address_line2 AS \"addressLine2\", city, district,
                       state, state_code AS \"stateCode\", postal_code AS \"postalCode\", country,
                       currency_code AS \"currencyCode\", time_zone AS \"timeZone\", invoice_prefix AS \"invoicePrefix\",
                       next_invoice_number AS \"nextInvoiceNumber\", purchase_prefix AS \"purchasePrefix\",
                       next_purchase_number AS \"nextPurchaseNumber\", grn_prefix AS \"grnPrefix\",
                       next_grn_number AS \"nextGrnNumber\", footer_message AS \"footerMessage\", logo_url AS \"logoUrl\"
                FROM public.shop_settings WHERE id=1
                """);
        if (rows.isEmpty()) return Map.of("configured", false, "message", "Shop details have not been configured.");
        Map<String, Object> result = new LinkedHashMap<>(rows.getFirst());
        result.put("configured", true);
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> report(String type, LocalDate from, LocalDate to) {
        if (from.isAfter(to)) throw bad("Start date must be on or before end date.");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("from", from.toString());
        result.put("to", to.toString());
        result.put("reportType", type);
        switch (type.toLowerCase(Locale.ROOT)) {
            case "sales" -> {
                result.put("summary", jdbc.queryForMap("""
                        SELECT COUNT(*) AS completed_invoices, COALESCE(SUM(grand_total),0) AS gross_sales,
                               COALESCE(SUM(discount_total),0) AS discounts,
                               COALESCE(SUM(cgst_total+sgst_total+igst_total),0) AS tax_booked
                        FROM public.sales WHERE status='COMPLETED' AND sale_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                          AND sale_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                        """, from, to));
                result.put("rows", jdbc.queryForList("""
                        SELECT date_trunc('day',sale_at AT TIME ZONE 'Asia/Kolkata')::date AS sale_date, COUNT(*) AS invoice_count,
                               COALESCE(SUM(grand_total),0) AS sales_total
                        FROM public.sales WHERE status='COMPLETED' AND sale_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                          AND sale_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                        GROUP BY date_trunc('day',sale_at AT TIME ZONE 'Asia/Kolkata')::date ORDER BY sale_date
                        """, from, to));
            }
            case "purchases" -> {
                result.put("summary", jdbc.queryForMap("""
                        SELECT COUNT(*) AS bill_count, COALESCE(SUM(grand_total),0) AS billed_total,
                               COALESCE(SUM(CASE WHEN status IN ('UNPAID','PARTIALLY_PAID') THEN grand_total ELSE 0 END),0) AS unpaid_total
                        FROM public.purchase_bills WHERE bill_date BETWEEN ? AND ? AND status<>'VOIDED'
                        """, from, to));
                result.put("rows", jdbc.queryForList("""
                        SELECT b.bill_number AS document_number, b.bill_date AS document_date, s.name AS counterparty,
                               b.status, b.grand_total AS total_amount
                        FROM public.purchase_bills b JOIN public.suppliers s ON s.id=b.supplier_id
                        WHERE b.bill_date BETWEEN ? AND ? ORDER BY b.bill_date DESC
                        """, from, to));
            }
            case "inventory" -> {
                result.put("summary", jdbc.queryForMap("""
                        SELECT COUNT(*) AS product_count, COALESCE(SUM(on_hand_quantity),0) AS on_hand_units,
                               COALESCE(SUM(stock_cost_value),0) AS stock_cost_value,
                               COUNT(*) FILTER (WHERE sellable_quantity<=reorder_level) AS low_stock_count
                        FROM public.product_stock_summary
                        """));
                result.put("rows", jdbc.queryForList("SELECT sku,name,on_hand_quantity,sellable_quantity,reorder_level,stock_cost_value,next_expiry_date FROM public.product_stock_summary ORDER BY name"));
            }
            case "profit-loss", "profit_loss" -> {
                Map<String, Object> sales = jdbc.queryForMap("""
                        SELECT COALESCE(SUM(taxable_total),0) AS sales_total FROM public.sales
                        WHERE status='COMPLETED' AND sale_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                          AND sale_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                        """, from, to);
                Map<String, Object> returns = jdbc.queryForMap("""
                        SELECT COALESCE(SUM(subtotal),0) AS returned_total FROM public.sales_returns
                        WHERE status='POSTED' AND returned_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                          AND returned_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                        """, from, to);
                Map<String, Object> cogs = jdbc.queryForMap("""
                        WITH sale_item_cost AS (
                          SELECT si.id AS sale_item_id, si.quantity,
                                 CASE WHEN COUNT(a.id)>0 THEN SUM(a.quantity*a.unit_cost_snapshot)
                                      ELSE si.quantity*si.purchase_cost_snapshot END AS cost
                          FROM public.sale_items si
                          LEFT JOIN public.sale_item_batch_allocations a ON a.sale_item_id=si.id
                          GROUP BY si.id,si.quantity,si.purchase_cost_snapshot
                        ), sold_cost AS (
                          SELECT sc.cost FROM sale_item_cost sc JOIN public.sale_items si ON si.id=sc.sale_item_id
                          JOIN public.sales s ON s.id=si.sale_id
                          WHERE s.status='COMPLETED' AND s.sale_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                            AND s.sale_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                        ), returned_cost AS (
                          SELECT SUM(ri.quantity*sc.cost/NULLIF(sc.quantity,0)) AS cost
                          FROM public.sales_return_items ri JOIN public.sales_returns sr ON sr.id=ri.sales_return_id
                          JOIN sale_item_cost sc ON sc.sale_item_id=ri.sale_item_id
                          WHERE sr.status='POSTED' AND ri.condition_status='SELLABLE'
                            AND sr.returned_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                            AND sr.returned_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                        )
                        SELECT COALESCE((SELECT SUM(cost) FROM sold_cost),0)-COALESCE((SELECT cost FROM returned_cost),0) AS cogs
                        """, from, to, from, to);
                Map<String, Object> expenses = jdbc.queryForMap("""
                        SELECT COALESCE(SUM(total_amount),0) AS expense_total FROM public.expenses
                        WHERE status='POSTED' AND expense_date BETWEEN ? AND ?
                        """, from, to);
                BigDecimal salesValue = decimal(sales.get("sales_total"));
                BigDecimal returnsValue = decimal(returns.get("returned_total"));
                BigDecimal costValue = decimal(cogs.get("cogs"));
                BigDecimal expenseValue = decimal(expenses.get("expense_total"));
                BigDecimal netSales = salesValue.subtract(returnsValue);
                BigDecimal grossProfit = netSales.subtract(costValue);
                Map<String, Object> summary = new LinkedHashMap<>();
                summary.put("salesTotal", salesValue); summary.put("returnsTotal", returnsValue);
                summary.put("netSales", netSales); summary.put("costOfGoodsSold", costValue);
                summary.put("grossProfit", grossProfit); summary.put("operatingExpenses", expenseValue);
                summary.put("netOperatingResult", grossProfit.subtract(expenseValue));
                summary.put("note", "Management estimate: taxable sales less posted return subtotals, batch-cost COGS (net of sellable returns) and posted expenses. It is not a statutory financial statement and excludes non-operating adjustments.");
                result.put("summary", summary);
                result.put("rows", expenses(from, to));
            }
            case "gst", "tax" -> {
                String classification="""
                WITH posted_returns AS (
                  SELECT ri.id,ri.sale_item_id,ri.quantity,sr.returned_at,
                         COALESCE(SUM(ri.quantity) OVER (PARTITION BY ri.sale_item_id ORDER BY sr.returned_at,sr.id,ri.id
                           ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS qty_before
                  FROM public.sales_return_items ri
                  JOIN public.sales_returns sr ON sr.id=ri.sales_return_id AND sr.status='POSTED'
                ), lines AS (
                  SELECT si.hsn_snapshot,si.gst_rate,si.taxable_value,si.cgst_amount,si.sgst_amount,si.igst_amount,
                         (s.sale_at AT TIME ZONE 'Asia/Kolkata')::date AS sale_date,
                         CASE WHEN p.hsn_code IS NOT NULL AND si.hsn_snapshot=p.hsn_code
                                   AND t.id IS NOT NULL AND t.gst_rate=si.gst_rate
                              THEN 'VERIFIED_MASTER_MATCH' ELSE 'UNVERIFIED' END AS verification_status
                  FROM public.sale_items si
                  JOIN public.sales s ON s.id=si.sale_id AND s.status='COMPLETED'
                  JOIN public.products p ON p.id=si.product_id
                  LEFT JOIN public.tax_rates t ON t.id=p.tax_rate_id
                       AND t.effective_from<=(s.sale_at AT TIME ZONE 'Asia/Kolkata')::date
                       AND (t.effective_to IS NULL OR t.effective_to>=(s.sale_at AT TIME ZONE 'Asia/Kolkata')::date)
                  WHERE s.sale_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                    AND s.sale_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                  UNION ALL
                  SELECT si.hsn_snapshot,si.gst_rate,
                         -(round(si.taxable_value*(pr.qty_before+pr.quantity)/si.quantity,2)
                           -round(si.taxable_value*pr.qty_before/si.quantity,2)),
                         -(round(si.cgst_amount*(pr.qty_before+pr.quantity)/si.quantity,2)
                           -round(si.cgst_amount*pr.qty_before/si.quantity,2)),
                         -(round(si.sgst_amount*(pr.qty_before+pr.quantity)/si.quantity,2)
                           -round(si.sgst_amount*pr.qty_before/si.quantity,2)),
                         -(round(si.igst_amount*(pr.qty_before+pr.quantity)/si.quantity,2)
                           -round(si.igst_amount*pr.qty_before/si.quantity,2)),
                         (pr.returned_at AT TIME ZONE 'Asia/Kolkata')::date,
                         CASE WHEN p.hsn_code IS NOT NULL AND si.hsn_snapshot=p.hsn_code
                                   AND t.id IS NOT NULL AND t.gst_rate=si.gst_rate
                              THEN 'VERIFIED_MASTER_MATCH' ELSE 'UNVERIFIED' END
                  FROM posted_returns pr
                  JOIN public.sale_items si ON si.id=pr.sale_item_id
                  JOIN public.sales s ON s.id=si.sale_id AND s.status='COMPLETED'
                  JOIN public.products p ON p.id=si.product_id
                  LEFT JOIN public.tax_rates t ON t.id=p.tax_rate_id
                       AND t.effective_from<=(s.sale_at AT TIME ZONE 'Asia/Kolkata')::date
                       AND (t.effective_to IS NULL OR t.effective_to>=(s.sale_at AT TIME ZONE 'Asia/Kolkata')::date)
                  WHERE pr.returned_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'
                    AND pr.returned_at < ((?::date + INTERVAL '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata')
                )
                """;
                Map<String,Object> summary=jdbc.queryForMap(classification+"""
                        SELECT COALESCE(SUM(taxable_value) FILTER (WHERE verification_status='VERIFIED_MASTER_MATCH'),0) AS taxable_value,
                               COALESCE(SUM(cgst_amount) FILTER (WHERE verification_status='VERIFIED_MASTER_MATCH'),0) AS cgst_booked,
                               COALESCE(SUM(sgst_amount) FILTER (WHERE verification_status='VERIFIED_MASTER_MATCH'),0) AS sgst_booked,
                               COALESCE(SUM(igst_amount) FILTER (WHERE verification_status='VERIFIED_MASTER_MATCH'),0) AS igst_booked,
                               COUNT(*) FILTER (WHERE verification_status='UNVERIFIED') AS unverified_line_count,
                               COALESCE(SUM(taxable_value) FILTER (WHERE verification_status='UNVERIFIED'),0) AS unverified_taxable_value,
                               COALESCE(SUM(cgst_amount+sgst_amount+igst_amount) FILTER (WHERE verification_status='UNVERIFIED'),0) AS unverified_booked_tax
                        FROM lines
                        """,from,to,from,to);
                result.put("summary",summary);
                result.put("rows",jdbc.queryForList(classification+"""
                        SELECT hsn_snapshot AS hsn,gst_rate,SUM(taxable_value) AS taxable_value,
                               SUM(cgst_amount) AS cgst,SUM(sgst_amount) AS sgst,SUM(igst_amount) AS igst,
                               COUNT(*) AS line_count,'VERIFIED_MASTER_MATCH' AS verification_status
                        FROM lines WHERE verification_status='VERIFIED_MASTER_MATCH'
                        GROUP BY hsn_snapshot,gst_rate ORDER BY hsn_snapshot,gst_rate
                        """,from,to,from,to));
                result.put("disclaimer","Posted sales returns are deducted from the original HSN/GST classification using cumulative quantity rounding. Only lines whose stored HSN and GST rate match the product master and a tax rate effective on the sale date are classified. Unmatched or missing classifications remain unverified. This is a management reconciliation only, not a GST return or statutory filing calculation.");
            }
            default -> throw bad("Unsupported report type. Use sales, purchases, inventory, profit-loss or gst.");
        }
        return result;
    }

    // ---------------------------------------------------------------------
    // Supplier and purchasing documents.
    // ---------------------------------------------------------------------

    @Transactional
    public Map<String, Object> createSupplier(Map<String, Object> body, MarketFlowPrincipal actor) {
        String code = required(body, "supplierCode");
        String name = required(body, "name");
        UUID id = jdbc.queryForObject("""
                INSERT INTO public.suppliers(supplier_code,name,contact_person,phone,alternate_phone,email,gstin,pan,
                  address_line1,address_line2,city,district,state,state_code,postal_code,payment_terms_days,
                  opening_balance,opening_balance_type,notes,created_by)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id
                """, UUID.class, code, name, value(body,"contactPerson"), value(body,"phone"), value(body,"alternatePhone"),
                value(body,"email"), value(body,"gstin"), value(body,"pan"), value(body,"addressLine1"), value(body,"addressLine2"),
                value(body,"city"), value(body,"district"), value(body,"state"), value(body,"stateCode"), value(body,"postalCode"),
                integer(body,"paymentTermsDays",0), amount(body,"openingBalance",ZERO), valueOr(body,"openingBalanceType","PAYABLE"),
                value(body,"notes"), actor.userId());
        audit(actor,"SUPPLIER_CREATED","SUPPLIER",id,Map.of("supplierCode",code,"name",name));
        return supplierById(id);
    }

    @Transactional
    public Map<String, Object> updateSupplier(UUID id, Map<String, Object> body, MarketFlowPrincipal actor) {
        requireExists("SELECT id FROM public.suppliers WHERE id=?", id, "Supplier was not found.");
        jdbc.update("""
                UPDATE public.suppliers SET name=?,contact_person=?,phone=?,alternate_phone=?,email=?,gstin=?,pan=?,
                  address_line1=?,address_line2=?,city=?,district=?,state=?,state_code=?,postal_code=?,
                  payment_terms_days=?,notes=?,is_active=?,updated_at=now() WHERE id=?
                """, required(body,"name"), value(body,"contactPerson"), value(body,"phone"), value(body,"alternatePhone"),
                value(body,"email"), value(body,"gstin"), value(body,"pan"), value(body,"addressLine1"), value(body,"addressLine2"),
                value(body,"city"), value(body,"district"), value(body,"state"), value(body,"stateCode"), value(body,"postalCode"),
                integer(body,"paymentTermsDays",0), value(body,"notes"), bool(body,"active",true), id);
        audit(actor,"SUPPLIER_UPDATED","SUPPLIER",id,Map.of("name",required(body,"name")));
        return supplierById(id);
    }

    @Transactional
    public Map<String, Object> createPurchaseOrder(Map<String, Object> body, MarketFlowPrincipal actor) {
        UUID supplierId = uuid(body,"supplierId");
        requireExists("SELECT id FROM public.suppliers WHERE id=? AND is_active=true", supplierId, "Active supplier was not found.");
        List<Map<String, Object>> items = objectList(body,"items");
        if (items.isEmpty()) throw bad("Add at least one purchase order line.");
        String poNumber = nextDocumentNumber("purchase_prefix","next_purchase_number","PO");
        BigDecimal subtotal = ZERO, discounts = ZERO, taxes = ZERO, total = ZERO;
        List<PoLine> lines = new ArrayList<>();
        for (Map<String,Object> line : items) {
            UUID productId = uuid(line,"productId");
            BigDecimal qty = positive(line,"quantity"), unitCost = nonNegative(line,"unitCost");
            Map<String,Object> product = jdbc.queryForMap("""
                    SELECT p.name,p.sku,COALESCE(t.gst_rate,0) AS gst_rate FROM public.products p
                    LEFT JOIN public.tax_rates t ON t.id=p.tax_rate_id AND t.is_active=true WHERE p.id=? AND p.is_active=true
                    """, productId);
            BigDecimal discount = amount(line,"discountAmount",ZERO);
            if (discount.signum()<0 || discount.compareTo(qty.multiply(unitCost))>0) throw bad("Purchase line discount is invalid.");
            BigDecimal taxRate = decimal(product.get("gst_rate"));
            BigDecimal lineTax = qty.multiply(unitCost).subtract(discount).multiply(taxRate).divide(new BigDecimal("100"),2,RoundingMode.HALF_UP);
            BigDecimal lineTotal = qty.multiply(unitCost).subtract(discount).add(lineTax);
            subtotal = subtotal.add(qty.multiply(unitCost)); discounts = discounts.add(discount); taxes = taxes.add(lineTax); total = total.add(lineTotal);
            lines.add(new PoLine(productId,qty,unitCost,discount,taxRate,lineTotal));
        }
        UUID id=jdbc.queryForObject("""
                INSERT INTO public.purchase_orders(po_number,supplier_id,order_date,expected_date,status,subtotal,discount_total,tax_total,grand_total,notes,created_by)
                VALUES (?,?,COALESCE(?,(now() AT TIME ZONE 'Asia/Kolkata')::date),?,'DRAFT',?,?,?,?,?,?) RETURNING id
                """, UUID.class, poNumber, supplierId, dateOrNull(body,"orderDate"), dateOrNull(body,"expectedDate"), subtotal, discounts, taxes, total, value(body,"notes"), actor.userId());
        int lineNo=1;
        for (PoLine line: lines) jdbc.update("""
                INSERT INTO public.purchase_order_items(purchase_order_id,line_number,product_id,ordered_quantity,unit_cost,discount_amount,tax_rate,line_total)
                VALUES (?,?,?,?,?,?,?,?)
                """, id,lineNo++,line.productId(),line.quantity(),line.unitCost(),line.discount(),line.taxRate(),line.lineTotal());
        audit(actor,"PURCHASE_ORDER_CREATED","PURCHASE_ORDER",id,Map.of("poNumber",poNumber,"grandTotal",total));
        return jdbc.queryForMap("SELECT id,po_number AS \"poNumber\",status,grand_total AS \"grandTotal\" FROM public.purchase_orders WHERE id=?",id);
    }

    @Transactional
    public Map<String, Object> approvePurchaseOrder(UUID id, MarketFlowPrincipal actor) {
        int changed = jdbc.update("UPDATE public.purchase_orders SET status='APPROVED',approved_by=?,approved_at=now(),updated_at=now() WHERE id=? AND status='DRAFT'",actor.userId(),id);
        if (changed!=1) throw conflict("Only a draft purchase order can be approved.");
        audit(actor,"PURCHASE_ORDER_APPROVED","PURCHASE_ORDER",id,Map.of("status","APPROVED"));
        return jdbc.queryForMap("SELECT id,po_number AS \"poNumber\",status FROM public.purchase_orders WHERE id=?",id);
    }

    @Transactional
    public Map<String, Object> createGoodsReceipt(Map<String, Object> body, MarketFlowPrincipal actor) {
        UUID supplierId=uuid(body,"supplierId");
        requireExists("SELECT id FROM public.suppliers WHERE id=? AND is_active=true",supplierId,"Active supplier was not found.");
        UUID poId=optionalUuid(body,"purchaseOrderId");
        if (poId!=null) {
            Map<String,Object> po=jdbc.queryForMap("SELECT supplier_id,status FROM public.purchase_orders WHERE id=? FOR UPDATE",poId);
            if (!supplierId.equals(po.get("supplier_id"))) throw bad("Goods receipt supplier does not match the purchase order.");
            if (!List.of("APPROVED","SENT","PARTIALLY_RECEIVED").contains(String.valueOf(po.get("status")))) throw conflict("Approve or send the purchase order before receiving goods.");
        }
        List<Map<String,Object>> items=objectList(body,"items");
        if(items.isEmpty()) throw bad("Add at least one received item.");
        String grn=nextDocumentNumber("grn_prefix","next_grn_number","GRN");
        UUID id=jdbc.queryForObject("""
                INSERT INTO public.goods_receipts(grn_number,supplier_id,purchase_order_id,received_at,supplier_delivery_note,status,notes,created_by)
                VALUES (?,?,?,COALESCE(?,now()),?,'DRAFT',?,?) RETURNING id
                """,UUID.class,grn,supplierId,poId,dateTimeOrNull(body,"receivedAt"),value(body,"deliveryNote"),value(body,"notes"),actor.userId());
        int lineNo=1;
        for(Map<String,Object> line:items){
            UUID productId=uuid(line,"productId");
            BigDecimal accepted=positive(line,"acceptedQuantity"), rejected=amount(line,"rejectedQuantity",ZERO), cost=nonNegative(line,"unitCost");
            if(rejected.signum()<0) throw bad("Rejected quantity cannot be negative.");
            Map<String,Object> product=jdbc.queryForMap("SELECT track_expiry FROM public.products WHERE id=? AND is_active=true",productId);
            String expiry=value(line,"expiryDate");
            if(Boolean.TRUE.equals(product.get("track_expiry")) && (expiry==null || expiry.isBlank())) throw bad("Expiry date is required for this product.");
            UUID poItemId=optionalUuid(line,"purchaseOrderItemId");
            if(poId!=null && poItemId==null) throw bad("Each purchase order receipt line must reference its purchase order item.");
            if(poItemId!=null){
                Map<String,Object> poLine=jdbc.queryForMap("""
                        SELECT i.product_id,i.ordered_quantity,i.received_quantity,po.supplier_id
                        FROM public.purchase_order_items i JOIN public.purchase_orders po ON po.id=i.purchase_order_id
                        WHERE i.id=? AND po.id=? FOR UPDATE OF i
                        """,poItemId,poId);
                if(!productId.equals(poLine.get("product_id")) || !supplierId.equals(poLine.get("supplier_id"))) throw bad("Receipt item does not match the selected purchase order line.");
                BigDecimal remaining=decimal(poLine.get("ordered_quantity")).subtract(decimal(poLine.get("received_quantity")));
                if(accepted.compareTo(remaining)>0) throw bad("Accepted quantity exceeds the remaining quantity on the purchase order.");
            }
            jdbc.update("""
                    INSERT INTO public.goods_receipt_items(goods_receipt_id,line_number,purchase_order_item_id,product_id,accepted_quantity,rejected_quantity,unit_cost,batch_number,manufacturer_batch_number,manufactured_date,expiry_date,notes)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                    """,id,lineNo++,poItemId,productId,accepted,rejected,cost,value(line,"batchNumber"),value(line,"manufacturerBatchNumber"),dateOrNull(line,"manufacturedDate"),dateOrNull(line,"expiryDate"),value(line,"notes"));
        }
        audit(actor,"GOODS_RECEIPT_CREATED","GOODS_RECEIPT",id,Map.of("grnNumber",grn,"status","DRAFT"));
        return jdbc.queryForMap("SELECT id,grn_number AS \"grnNumber\",status FROM public.goods_receipts WHERE id=?",id);
    }

    @Transactional
    public Map<String, Object> postGoodsReceipt(UUID id, MarketFlowPrincipal actor) {
        Map<String,Object> receipt=jdbc.queryForMap("SELECT id,supplier_id,purchase_order_id,status FROM public.goods_receipts WHERE id=? FOR UPDATE",id);
        if(!"DRAFT".equals(receipt.get("status"))) throw conflict("Only a draft goods receipt can be posted.");
        List<Map<String,Object>> lines=jdbc.queryForList("SELECT * FROM public.goods_receipt_items WHERE goods_receipt_id=? ORDER BY line_number FOR UPDATE",id);
        if(lines.isEmpty()) throw bad("The goods receipt has no lines.");
        for(Map<String,Object> line:lines){
            UUID productId=(UUID)line.get("product_id");
            BigDecimal qty=decimal(line.get("accepted_quantity"));
            if(qty.signum()<=0) throw bad("Accepted quantities must be positive.");
            if(line.get("purchase_order_item_id")!=null){
                UUID poItem=(UUID)line.get("purchase_order_item_id");
                Map<String,Object> poLine=jdbc.queryForMap("SELECT ordered_quantity,received_quantity FROM public.purchase_order_items WHERE id=? FOR UPDATE",poItem);
                if(decimal(poLine.get("received_quantity")).add(qty).compareTo(decimal(poLine.get("ordered_quantity")))>0) throw bad("Posting would exceed the ordered quantity.");
                jdbc.update("UPDATE public.purchase_order_items SET received_quantity=received_quantity+? WHERE id=?",qty,poItem);
            }
            UUID batch=jdbc.queryForObject("""
                    INSERT INTO public.stock_batches(product_id,batch_number,manufacturer_batch_number,manufactured_date,expiry_date,received_at,purchase_cost,received_quantity,available_quantity,status,source_type,source_reference_id,created_by)
                    VALUES (?,?,?,?,?,now(),?,?,?,'ACTIVE','PURCHASE_RECEIPT',?,?) RETURNING id
                    """,UUID.class,productId,line.get("batch_number"),line.get("manufacturer_batch_number"),line.get("manufactured_date"),line.get("expiry_date"),line.get("unit_cost"),qty,qty,id,actor.userId());
            jdbc.update("UPDATE public.goods_receipt_items SET stock_batch_id=? WHERE id=?",batch,line.get("id"));
            jdbc.update("""
                    INSERT INTO public.stock_movements(product_id,stock_batch_id,movement_type,quantity_delta,unit_cost,reference_type,reference_id,reason,created_by)
                    VALUES (?,?,'PURCHASE_RECEIPT',?,?, 'GOODS_RECEIPT',?,'Posted goods receipt',?)
                    """,productId,batch,qty,line.get("unit_cost"),id,actor.userId());
        }
        jdbc.update("UPDATE public.goods_receipts SET status='POSTED',posted_by=?,posted_at=now() WHERE id=?",actor.userId(),id);
        Object poId=receipt.get("purchase_order_id");
        if(poId!=null){
            Integer outstanding=jdbc.queryForObject("SELECT COUNT(*) FROM public.purchase_order_items WHERE purchase_order_id=? AND received_quantity<ordered_quantity",Integer.class,poId);
            jdbc.update("UPDATE public.purchase_orders SET status=?,updated_at=now() WHERE id=?",
                    outstanding!=null && outstanding==0 ? "RECEIVED" : "PARTIALLY_RECEIVED",poId);
        }
        audit(actor,"GOODS_RECEIPT_POSTED","GOODS_RECEIPT",id,Map.of("status","POSTED"));
        return jdbc.queryForMap("SELECT id,grn_number AS \"grnNumber\",status,posted_at AS \"postedAt\" FROM public.goods_receipts WHERE id=?",id);
    }

    @Transactional
    public Map<String, Object> createPurchaseBill(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID supplierId=uuid(body,"supplierId");
        requireExists("SELECT id FROM public.suppliers WHERE id=? AND is_active=true",supplierId,"Active supplier was not found.");
        UUID poId=optionalUuid(body,"purchaseOrderId"), grnId=optionalUuid(body,"goodsReceiptId");
        if(poId!=null) requireExists("SELECT id FROM public.purchase_orders WHERE id=? AND supplier_id=? AND status NOT IN ('CANCELLED')",poId,supplierId,"Purchase order must belong to the selected supplier.");
        if(grnId!=null) requireExists("SELECT id FROM public.goods_receipts WHERE id=? AND status='POSTED' AND supplier_id=?",grnId,supplierId,"Bill must reference a posted goods receipt for the same supplier.");
        String supplierInvoice=value(body,"supplierInvoiceNumber");
        String billNumber=valueOr(body,"billNumber","PB-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT));
        // The server derives every header total from validated bill lines; client totals are never authoritative.
        BigDecimal subtotal=ZERO, discount=ZERO, taxable=ZERO, cgst=ZERO, sgst=ZERO, igst=ZERO, total=ZERO;
        List<Map<String,Object>> items=objectList(body,"items");
        if(items.isEmpty()) throw bad("A purchase bill must contain at least one line item.");
        BigDecimal lineSubtotal=ZERO,lineDiscount=ZERO,lineTaxable=ZERO,lineCgst=ZERO,lineSgst=ZERO,lineIgst=ZERO,lineGrand=ZERO;
        for(Map<String,Object> item:items){
            UUID productId=uuid(item,"productId");
            Map<String,Object> product=jdbc.queryForMap("SELECT name,sku,hsn_code,tax_rate_id FROM public.products WHERE id=? AND is_active=true",productId);
            BigDecimal qty=positive(item,"quantity"),cost=nonNegative(item,"unitCost"),disc=amount(item,"discountAmount",ZERO),rate=amount(item,"gstRate",ZERO);
            BigDecimal base=qty.multiply(cost);
            if(disc.signum()<0 || disc.compareTo(base)>0 || rate.signum()<0 || rate.compareTo(new BigDecimal("100"))>0) throw bad("Purchase bill line discount or GST rate is invalid.");
            BigDecimal taxableLine=base.subtract(disc);
            BigDecimal expectedTax=taxableLine.multiply(rate).divide(new BigDecimal("100"),2,RoundingMode.HALF_UP);
            BigDecimal cg=amount(item,"cgstAmount",ZERO), sg=amount(item,"sgstAmount",ZERO), ig=amount(item,"igstAmount",ZERO);
            if(cg.signum()<0 || sg.signum()<0 || ig.signum()<0 || (ig.signum()>0 && (cg.signum()>0 || sg.signum()>0)) || cg.add(sg).add(ig).compareTo(expectedTax)!=0)
                throw bad("Purchase bill line tax amounts must match the entered GST rate and be either IGST or CGST plus SGST.");
            Object configuredTaxId=product.get("tax_rate_id");
            if(configuredTaxId!=null){
                BigDecimal configuredRate=jdbc.query("SELECT gst_rate FROM public.tax_rates WHERE id=? AND is_active=true AND effective_from<=(now() AT TIME ZONE 'Asia/Kolkata')::date AND (effective_to IS NULL OR effective_to>=(now() AT TIME ZONE 'Asia/Kolkata')::date)",rs->rs.next()?rs.getBigDecimal(1):null,configuredTaxId);
                if(configuredRate==null || configuredRate.compareTo(rate)!=0) throw bad("The entered GST rate does not match this product's active configured tax rate.");
            }
            Object receiptItemId=item.get("goodsReceiptItemId");
            if(receiptItemId!=null && grnId==null) throw bad("A goods receipt line requires a posted goods receipt on the bill header.");
            if(receiptItemId!=null) {
                Integer matchingReceiptLine=jdbc.queryForObject("SELECT COUNT(*) FROM public.goods_receipt_items WHERE id=? AND goods_receipt_id=? AND product_id=?",Integer.class,UUID.fromString(String.valueOf(receiptItemId)),grnId,productId);
                if(matchingReceiptLine==null || matchingReceiptLine!=1) throw bad("Goods receipt line does not match the bill receipt and product.");
            }
            BigDecimal lineTotal=taxableLine.add(cg).add(sg).add(ig);
            lineSubtotal=lineSubtotal.add(base); lineDiscount=lineDiscount.add(disc); lineTaxable=lineTaxable.add(taxableLine);
            lineCgst=lineCgst.add(cg); lineSgst=lineSgst.add(sg); lineIgst=lineIgst.add(ig); lineGrand=lineGrand.add(lineTotal);
        }
        subtotal=lineSubtotal; discount=lineDiscount; taxable=lineTaxable;
        cgst=lineCgst; sgst=lineSgst; igst=lineIgst; total=lineGrand;
        String insertSql="""
                INSERT INTO public.purchase_bills(bill_number,supplier_id,supplier_invoice_number,purchase_order_id,goods_receipt_id,bill_date,due_date,subtotal,discount_total,taxable_total,cgst_total,sgst_total,igst_total,grand_total,status,notes,created_by)
                VALUES (?,?,?,?,?,COALESCE(?,(now() AT TIME ZONE 'Asia/Kolkata')::date),?,?,?,?,?,?,?,?,'UNPAID',?,?) RETURNING id
                """;
        UUID id=jdbc.queryForObject(insertSql,UUID.class,billNumber,supplierId,supplierInvoice,poId,grnId,dateOrNull(body,"billDate"),dateOrNull(body,"dueDate"),subtotal,discount,taxable,cgst,sgst,igst,total,value(body,"notes"),actor.userId());
        int line=1;
        for(Map<String,Object> item:items){
            UUID productId=uuid(item,"productId");
            Map<String,Object> product=jdbc.queryForMap("SELECT name,sku,hsn_code FROM public.products WHERE id=?",productId);
            BigDecimal qty=positive(item,"quantity"),cost=nonNegative(item,"unitCost"),disc=amount(item,"discountAmount",ZERO),rate=amount(item,"gstRate",ZERO);
            BigDecimal base=qty.multiply(cost).subtract(disc), cg=amount(item,"cgstAmount",ZERO), sg=amount(item,"sgstAmount",ZERO), ig=amount(item,"igstAmount",ZERO);
            jdbc.update("""
                    INSERT INTO public.purchase_bill_items(purchase_bill_id,line_number,goods_receipt_item_id,product_id,product_name_snapshot,sku_snapshot,hsn_snapshot,quantity,unit_cost,discount_amount,gst_rate,cgst_amount,sgst_amount,igst_amount,line_total)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """,id,line++,optionalUuid(item,"goodsReceiptItemId"),productId,product.get("name"),product.get("sku"),product.get("hsn_code"),qty,cost,disc,rate,cg,sg,ig,base.add(cg).add(sg).add(ig));
        }
        audit(actor,"PURCHASE_BILL_CREATED","PURCHASE_BILL",id,Map.of("billNumber",billNumber,"grandTotal",total));
        return jdbc.queryForMap("SELECT id,bill_number AS \"billNumber\",status,grand_total AS \"grandTotal\" FROM public.purchase_bills WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> createPurchaseReturn(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID supplier=uuid(body,"supplierId");
        requireExists("SELECT id FROM public.suppliers WHERE id=? AND is_active=true",supplier,"Active supplier was not found.");
        UUID bill=uuid(body,"purchaseBillId");
        Map<String,Object> header=jdbc.queryForMap("SELECT supplier_id,status,goods_receipt_id FROM public.purchase_bills WHERE id=? FOR UPDATE",bill);
        if(!supplier.equals(header.get("supplier_id"))) throw bad("Purchase bill belongs to a different supplier.");
        if("VOIDED".equals(header.get("status"))) throw conflict("A voided purchase bill cannot be returned.");
        Object sourceReceipt=header.get("goods_receipt_id");
        if(sourceReceipt==null) throw conflict("This bill is not linked to a goods receipt. Supplier returns require traceable received stock.");
        Integer postedReceipt=jdbc.queryForObject("SELECT COUNT(*) FROM public.goods_receipts WHERE id=? AND supplier_id=? AND status='POSTED'",Integer.class,sourceReceipt,supplier);
        if(postedReceipt==null || postedReceipt!=1) throw conflict("The bill's goods receipt is not posted for this supplier. Supplier return is blocked.");
        List<Map<String,Object>> items=objectList(body,"items");
        if(items.isEmpty()) throw bad("Add at least one product to the purchase return.");
        String number="PR-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        BigDecimal subtotal=ZERO,taxTotal=ZERO,total=ZERO;
        UUID id=jdbc.queryForObject("""
                INSERT INTO public.purchase_returns(return_number,supplier_id,purchase_bill_id,reason,status,created_by)
                VALUES (?,?,?,?,'DRAFT',?) RETURNING id
                """,UUID.class,number,supplier,bill,required(body,"reason"),actor.userId());
        for(Map<String,Object> item:items){
            UUID product=uuid(item,"productId");
            BigDecimal quantity=positive(item,"quantity");
            BigDecimal unitCost=amount(item,"unitCost",null);
            UUID billItem=optionalUuid(item,"purchaseBillItemId");
            if(billItem!=null){
                if(bill==null) throw bad("A purchase bill must be selected when a bill line is supplied.");
                Map<String,Object> source=jdbc.queryForMap("SELECT product_id,quantity,unit_cost FROM public.purchase_bill_items WHERE id=? AND purchase_bill_id=? FOR UPDATE",billItem,bill);
                if(!product.equals(source.get("product_id"))) throw bad("Return product does not match the selected purchase bill line.");
                BigDecimal already=jdbc.queryForObject("""
                        SELECT COALESCE(SUM(i.quantity),0) FROM public.purchase_return_items i
                        JOIN public.purchase_returns r ON r.id=i.purchase_return_id
                        WHERE i.purchase_bill_item_id=? AND r.status NOT IN ('CANCELLED')
                        """,BigDecimal.class,billItem);
                if(quantity.add(already).compareTo(decimal(source.get("quantity")))>0) throw bad("Return quantity exceeds the quantity on the purchase bill.");
                if(unitCost==null) unitCost=decimal(source.get("unit_cost"));
            }
            if(unitCost==null) unitCost=jdbc.queryForObject("SELECT purchase_cost FROM public.products WHERE id=? AND is_active=true",BigDecimal.class,product);
            if(unitCost.signum()<0) throw bad("Unit cost cannot be negative.");
            BigDecimal tax=amount(item,"taxAmount",ZERO);
            if(tax.signum()<0) throw bad("Tax amount cannot be negative.");
            BigDecimal base=quantity.multiply(unitCost);
            BigDecimal lineTotal=base.add(tax);
            jdbc.update("""
                    INSERT INTO public.purchase_return_items(purchase_return_id,purchase_bill_item_id,product_id,stock_batch_id,quantity,unit_cost,tax_amount,line_total,reason)
                    VALUES (?,?,?,? ,?,?,?, ?,?)
                    """,id,billItem,product,optionalUuid(item,"stockBatchId"),quantity,unitCost,tax,lineTotal,value(item,"reason"));
            subtotal=subtotal.add(base); taxTotal=taxTotal.add(tax); total=total.add(lineTotal);
        }
        if(total.signum()<=0) throw bad("Purchase return total must be greater than zero.");
        jdbc.update("UPDATE public.purchase_returns SET subtotal=?,tax_total=?,total_amount=? WHERE id=?",subtotal,taxTotal,total,id);
        audit(actor,"PURCHASE_RETURN_CREATED","PURCHASE_RETURN",id,Map.of("returnNumber",number,"totalAmount",total));
        return jdbc.queryForMap("SELECT id,return_number AS \"returnNumber\",status,total_amount AS \"totalAmount\" FROM public.purchase_returns WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> approvePurchaseReturn(UUID id,MarketFlowPrincipal actor){
        int changed=jdbc.update("UPDATE public.purchase_returns SET status='APPROVED',approved_by=? WHERE id=? AND status='DRAFT'",actor.userId(),id);
        if(changed!=1) throw conflict("Only a draft purchase return can be approved.");
        audit(actor,"PURCHASE_RETURN_APPROVED","PURCHASE_RETURN",id,Map.of("status","APPROVED"));
        return jdbc.queryForMap("SELECT id,return_number AS \"returnNumber\",status,total_amount AS \"totalAmount\" FROM public.purchase_returns WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> postPurchaseReturn(UUID id,MarketFlowPrincipal actor){
        Map<String,Object> header=jdbc.queryForMap("SELECT * FROM public.purchase_returns WHERE id=? FOR UPDATE",id);
        if(!"APPROVED".equals(header.get("status"))) throw conflict("Approve the purchase return before posting it.");
        List<Map<String,Object>> lines=jdbc.queryForList("SELECT * FROM public.purchase_return_items WHERE purchase_return_id=? ORDER BY id FOR UPDATE",id);
        if(lines.isEmpty()) throw bad("The purchase return has no item lines.");
        for(Map<String,Object> line:lines){
            UUID product=(UUID)line.get("product_id");
            BigDecimal remaining=decimal(line.get("quantity"));
            UUID selected=(UUID)line.get("stock_batch_id");
            List<Map<String,Object>> batches;
            Object billId=header.get("purchase_bill_id");
            Object goodsReceiptId=billId==null?null:jdbc.query("SELECT goods_receipt_id FROM public.purchase_bills WHERE id=?",rs->rs.next()?rs.getObject(1):null,billId);
            if(selected!=null){
                batches=jdbc.queryForList("""
                        SELECT b.id,b.available_quantity,b.purchase_cost FROM public.stock_batches b
                        JOIN public.goods_receipts gr ON gr.id=b.source_reference_id
                        WHERE b.id=? AND b.product_id=? AND b.source_type='PURCHASE_RECEIPT'
                          AND gr.supplier_id=? AND gr.status='POSTED'
                          AND (?::uuid IS NULL OR gr.id=?::uuid)
                          AND b.status IN ('ACTIVE','QUARANTINED') AND b.available_quantity>0
                        FOR UPDATE OF b
                        """,selected,product,header.get("supplier_id"),goodsReceiptId,goodsReceiptId);
                if(batches.isEmpty()) throw bad("Selected batch is not from a posted receipt for this supplier and bill.");
            }else{
                if(goodsReceiptId!=null){
                    batches=jdbc.queryForList("""
                            SELECT id,available_quantity,purchase_cost FROM public.stock_batches
                            WHERE product_id=? AND source_type='PURCHASE_RECEIPT' AND source_reference_id=?
                              AND status IN ('ACTIVE','QUARANTINED') AND available_quantity>0
                            ORDER BY expiry_date NULLS LAST,received_at FOR UPDATE
                            """,product,goodsReceiptId);
                }else{
                    throw conflict("This purchase return cannot be traced to a posted goods receipt. Select the original stock batch for each return line.");
                }
            }
            BigDecimal available=batches.stream().map(b->decimal(b.get("available_quantity"))).reduce(ZERO,BigDecimal::add);
            if(available.compareTo(remaining)<0) throw conflict("Insufficient on-hand batch quantity to post the supplier return for product "+product+".");
            boolean first=true;
            for(Map<String,Object> batch:batches){
                if(remaining.signum()==0) break;
                BigDecimal take=remaining.min(decimal(batch.get("available_quantity")));
                UUID batchId=(UUID)batch.get("id"); BigDecimal cost=decimal(batch.get("purchase_cost"));
                jdbc.update("UPDATE public.stock_batches SET available_quantity=available_quantity-?,status=CASE WHEN available_quantity-?=0 THEN 'CLOSED' ELSE status END,updated_at=now() WHERE id=?",take,take,batchId);
                if(first){ jdbc.update("UPDATE public.purchase_return_items SET stock_batch_id=? WHERE id=?",batchId,line.get("id")); first=false; }
                movement(product,batchId,"PURCHASE_RETURN",take.negate(),cost,"PURCHASE_RETURN",id,"Posted supplier return",actor.userId());
                remaining=remaining.subtract(take);
            }
        }
        String creditNumber="SCN-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        BigDecimal total=decimal(header.get("total_amount"));
        if(total.signum()<=0) throw bad("Purchase return total must be positive.");
        UUID credit=jdbc.queryForObject("""
                INSERT INTO public.supplier_credit_notes(supplier_id,credit_note_number,purchase_return_id,note_date,total_amount,status,notes,created_by)
                VALUES (?,?,?,(now() AT TIME ZONE 'Asia/Kolkata')::date,?,'OPEN',?,?) RETURNING id
                """,UUID.class,header.get("supplier_id"),creditNumber,id,total,"Credit for purchase return "+header.get("return_number"),actor.userId());
        Object billId=header.get("purchase_bill_id");
        if(billId!=null){
            jdbc.queryForMap("SELECT id FROM public.purchase_bills WHERE id=? FOR UPDATE",billId);
            BigDecimal outstanding=jdbc.queryForObject("SELECT outstanding_amount FROM public.supplier_bill_balances WHERE purchase_bill_id=?",BigDecimal.class,billId);
            BigDecimal allocation=total.min(decimal(outstanding));
            if(allocation.signum()>0){
                jdbc.update("INSERT INTO public.supplier_credit_note_allocations(supplier_credit_note_id,purchase_bill_id,allocated_amount) VALUES (?,?,?)",credit,billId,allocation);
                jdbc.update("UPDATE public.supplier_credit_notes SET status=? WHERE id=?",allocation.compareTo(total)>=0?"APPLIED":"PARTIALLY_APPLIED",credit);
                BigDecimal remainingDue=jdbc.queryForObject("SELECT outstanding_amount FROM public.supplier_bill_balances WHERE purchase_bill_id=?",BigDecimal.class,billId);
                BigDecimal paid=jdbc.queryForObject("SELECT paid_amount FROM public.supplier_bill_balances WHERE purchase_bill_id=?",BigDecimal.class,billId);
                jdbc.update("UPDATE public.purchase_bills SET status=? WHERE id=?",decimal(remainingDue).signum()==0?"PAID":decimal(paid).signum()>0?"PARTIALLY_PAID":"UNPAID",billId);
            }
        }
        jdbc.update("UPDATE public.purchase_returns SET status='POSTED' WHERE id=?",id);
        audit(actor,"PURCHASE_RETURN_POSTED","PURCHASE_RETURN",id,Map.of("creditNoteId",credit,"totalAmount",total));
        return jdbc.queryForMap("SELECT id,return_number AS \"returnNumber\",status,total_amount AS \"totalAmount\" FROM public.purchase_returns WHERE id=?",id);
    }

    // ---------------------------------------------------------------------
    // Inventory adjustments and stock counts. All ledger entries are append-only.
    // ---------------------------------------------------------------------

    @Transactional
    public Map<String, Object> postAdjustment(Map<String,Object> body, MarketFlowPrincipal actor) {
        String type=required(body,"adjustmentType").toUpperCase(Locale.ROOT);
        String reason=required(body,"reason");
        String direction=valueOr(body,"direction","DECREASE").toUpperCase(Locale.ROOT);
        String referenceNumber=valueOr(body,"referenceNumber",null);
        String notes=valueOr(body,"notes",null);
        LocalDate adjustmentDate=dateOrNull(body,"adjustmentDate");
        if(adjustmentDate==null) adjustmentDate=businessDate();
        if(!List.of("INCREASE","DECREASE","DAMAGE","WASTAGE","EXPIRY","CORRECTION").contains(type)) throw bad("Unsupported stock adjustment type.");
        List<Map<String,Object>> items=objectList(body,"items");
        if(items.isEmpty()) throw bad("Add at least one adjustment line.");
        String number="ADJ-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        UUID adjustment=jdbc.queryForObject("INSERT INTO public.stock_adjustments(adjustment_number,adjustment_type,reason,adjustment_date,reference_number,notes,status,created_by) VALUES (?,?,?,?,?,?,'POSTED',?) RETURNING id",UUID.class,number,type,reason,adjustmentDate,referenceNumber,notes,actor.userId());
        for(Map<String,Object> line:items){
            UUID product=uuid(line,"productId"); BigDecimal qty=positive(line,"quantity");
            BigDecimal cost=amount(line,"unitCost",jdbc.queryForObject("SELECT purchase_cost FROM public.products WHERE id=?",BigDecimal.class,product));
            UUID selected=optionalUuid(line,"batchId");
            boolean isIncrease=type.equals("INCREASE")||(type.equals("CORRECTION")&&direction.equals("INCREASE"));
            if(isIncrease) {
                Map<String,Object> prod=jdbc.queryForMap("SELECT track_expiry FROM public.products WHERE id=?",product);
                LocalDate expiry=dateOrNull(line,"expiryDate");
                if(Boolean.TRUE.equals(prod.get("track_expiry")) && expiry==null) throw bad("Expiry date is required for this product.");
                UUID batch=jdbc.queryForObject("""
                        INSERT INTO public.stock_batches(product_id,batch_number,expiry_date,received_at,purchase_cost,received_quantity,available_quantity,status,source_type,source_reference_id,created_by)
                        VALUES (?,?,?,now(),?,?,?,'ACTIVE','ADJUSTMENT',?,?) RETURNING id
                        """,UUID.class,product,value(line,"batchNumber"),expiry,cost,qty,qty,adjustment,actor.userId());
                jdbc.update("INSERT INTO public.stock_adjustment_items(adjustment_id,product_id,stock_batch_id,quantity,unit_cost,note) VALUES (?,?,?,?,?,?)",adjustment,product,batch,qty,cost,value(line,"note"));
                movement(product,batch,"ADJUSTMENT_IN",qty,cost,"STOCK_ADJUSTMENT",adjustment,reason,actor.userId());
            } else {
                List<Map<String,Object>> batches=adjustmentBatches(product,selected,type);
                BigDecimal available=batches.stream().map(b->decimal(b.get("available_quantity"))).reduce(ZERO,BigDecimal::add);
                if(available.compareTo(qty)<0) throw conflict("Insufficient sellable batch quantity for stock reduction.");
                BigDecimal remaining=qty;
                for(Map<String,Object> batch:batches){
                    if(remaining.signum()==0) break;
                    BigDecimal take=remaining.min(decimal(batch.get("available_quantity")));
                    UUID batchId=(UUID)batch.get("id"); BigDecimal batchCost=decimal(batch.get("purchase_cost"));
                    jdbc.update("UPDATE public.stock_batches SET available_quantity=available_quantity-?,updated_at=now() WHERE id=?",take,batchId);
                    jdbc.update("INSERT INTO public.stock_adjustment_items(adjustment_id,product_id,stock_batch_id,quantity,unit_cost,note) VALUES (?,?,?,?,?,?)",adjustment,product,batchId,take,batchCost,value(line,"note"));
                    String movementType=switch(type){case "DAMAGE"->"DAMAGE";case "WASTAGE"->"WASTAGE";case "EXPIRY"->"EXPIRY";default->"ADJUSTMENT_OUT";};
                    movement(product,batchId,movementType,take.negate(),batchCost,"STOCK_ADJUSTMENT",adjustment,reason,actor.userId());
                    remaining=remaining.subtract(take);
                }
            }
        }
        audit(actor,"STOCK_ADJUSTMENT_POSTED","STOCK_ADJUSTMENT",adjustment,Map.of("adjustmentNumber",number,"adjustmentType",type,"reason",reason,"direction",direction,"adjustmentDate",adjustmentDate.toString(),"referenceNumber",referenceNumber,"notes",notes));
        return jdbc.queryForMap("SELECT id,adjustment_number AS \"adjustmentNumber\",adjustment_type AS \"adjustmentType\",adjustment_date AS \"adjustmentDate\",reference_number AS \"referenceNumber\",notes,status FROM public.stock_adjustments WHERE id=?",adjustment);
    }

    @Transactional(readOnly = true)
    public List<Map<String,Object>> stockCounts(){
        return jdbc.queryForList("""
                SELECT c.id,c.count_number AS "countNumber",c.count_scope AS "countScope",c.status,
                       c.started_at AS "startedAt",c.completed_at AS "completedAt",c.notes,
                       COUNT(i.id) AS "lineCount",COUNT(i.id) FILTER (WHERE i.counted_quantity IS NOT NULL) AS "countedLines"
                FROM public.stock_counts c LEFT JOIN public.stock_count_items i ON i.stock_count_id=c.id
                GROUP BY c.id ORDER BY c.created_at DESC LIMIT 200
                """);
    }

    @Transactional
    public Map<String, Object> createStockCount(Map<String,Object> body, MarketFlowPrincipal actor) {
        String number="CNT-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        String scope=valueOr(body,"countScope","SELECTED_PRODUCTS");
        UUID id=jdbc.queryForObject("INSERT INTO public.stock_counts(count_number,count_scope,status,notes,created_by,started_at) VALUES (?,?,'IN_PROGRESS',?,?,now()) RETURNING id",UUID.class,number,scope,value(body,"notes"),actor.userId());
        List<Map<String,Object>> items=objectList(body,"items");
        if(items.isEmpty()) throw bad("Add at least one product/batch to count.");
        for(Map<String,Object> item:items){
            UUID product=uuid(item,"productId"),batch=uuid(item,"batchId");
            Map<String,Object> current=jdbc.queryForMap("SELECT product_id,available_quantity FROM public.stock_batches WHERE id=? FOR UPDATE",batch);
            if(!product.equals(current.get("product_id"))) throw bad("The selected batch does not belong to the selected product.");
            BigDecimal counted=positiveOrZero(item,"countedQuantity");
            jdbc.update("INSERT INTO public.stock_count_items(stock_count_id,product_id,stock_batch_id,system_quantity,counted_quantity,variance,note) VALUES (?,?,?,?,?,?,?)",id,product,batch,current.get("available_quantity"),counted,counted.subtract(decimal(current.get("available_quantity"))),value(item,"note"));
        }
        audit(actor,"STOCK_COUNT_CREATED","STOCK_COUNT",id,Map.of("countNumber",number));
        return jdbc.queryForMap("SELECT id,count_number AS \"countNumber\",status FROM public.stock_counts WHERE id=?",id);
    }

    @Transactional
    public Map<String, Object> applyStockCount(UUID id, MarketFlowPrincipal actor) {
        Map<String,Object> count=jdbc.queryForMap("SELECT status FROM public.stock_counts WHERE id=? FOR UPDATE",id);
        if(!"IN_PROGRESS".equals(count.get("status"))) throw conflict("Only an in-progress stock count can be applied.");
        List<Map<String,Object>> lines=jdbc.queryForList("SELECT * FROM public.stock_count_items WHERE stock_count_id=? ORDER BY id FOR UPDATE",id);
        if(lines.isEmpty()) throw bad("The count has no lines.");
        for(Map<String,Object> line:lines){
            if(line.get("counted_quantity")==null) throw bad("Every count line needs a counted quantity.");
            UUID batch=(UUID)line.get("stock_batch_id");
            Map<String,Object> current=jdbc.queryForMap("SELECT available_quantity,received_quantity,purchase_cost FROM public.stock_batches WHERE id=? FOR UPDATE",batch);
            BigDecimal counted=decimal(line.get("counted_quantity")), old=decimal(current.get("available_quantity")), delta=counted.subtract(old);
            if(delta.signum()>0) jdbc.update("UPDATE public.stock_batches SET available_quantity=?,received_quantity=received_quantity+?,updated_at=now() WHERE id=?",counted,delta,batch);
            else jdbc.update("UPDATE public.stock_batches SET available_quantity=?,updated_at=now() WHERE id=?",counted,batch);
            if(delta.signum()!=0) movement((UUID)line.get("product_id"),batch,"STOCK_COUNT",delta,decimal(current.get("purchase_cost")),"STOCK_COUNT",id,"Physical stock count variance",actor.userId());
            jdbc.update("UPDATE public.stock_count_items SET variance=? WHERE id=?",delta,line.get("id"));
        }
        jdbc.update("UPDATE public.stock_counts SET status='POSTED',posted_by=?,completed_at=now() WHERE id=?",actor.userId(),id);
        audit(actor,"STOCK_COUNT_POSTED","STOCK_COUNT",id,Map.of("status","POSTED"));
        return jdbc.queryForMap("SELECT id,count_number AS \"countNumber\",status,completed_at AS \"completedAt\" FROM public.stock_counts WHERE id=?",id);
    }

    // ---------------------------------------------------------------------
    // POS, cashier shifts, sales returns and payment integrity.
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public Map<String, Object> openShift(MarketFlowPrincipal actor) {
        List<Map<String,Object>> rows=jdbc.queryForList("""
                SELECT id,shift_number AS \"shiftNumber\",opened_at AS \"openedAt\",opening_cash AS \"openingCash\",opening_note AS \"openingNote\"
                FROM public.cashier_shifts WHERE cashier_app_user_id=? AND status='OPEN' ORDER BY opened_at DESC LIMIT 1
                """,actor.userId());
        return rows.isEmpty()?Map.of("open",false):Map.of("open",true,"shift",rows.getFirst());
    }

    @Transactional
    public Map<String,Object> openCashierShift(Map<String,Object> body, MarketFlowPrincipal actor) {
        BigDecimal opening=amount(body,"openingCash",ZERO); if(opening.signum()<0) throw bad("Opening cash cannot be negative.");
        UUID existing=jdbc.query("SELECT id FROM public.cashier_shifts WHERE cashier_app_user_id=? AND status='OPEN'",rs->rs.next()?rs.getObject(1,UUID.class):null,actor.userId());
        if(existing!=null) throw conflict("You already have an open cashier shift.");
        UUID staff=jdbc.query("SELECT id FROM public.staff_profiles WHERE app_user_id=?",rs->rs.next()?rs.getObject(1,UUID.class):null,actor.userId());
        String number="CS-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,6).toUpperCase(Locale.ROOT);
        UUID id=jdbc.queryForObject("INSERT INTO public.cashier_shifts(shift_number,cashier_app_user_id,staff_id,opening_cash,opening_note,status) VALUES (?,?,?,?,?,'OPEN') RETURNING id",UUID.class,number,actor.userId(),staff,opening,value(body,"openingNote"));
        audit(actor,"CASHIER_SHIFT_OPENED","CASHIER_SHIFT",id,Map.of("shiftNumber",number,"openingCash",opening));
        return jdbc.queryForMap("SELECT id,shift_number AS \"shiftNumber\",opened_at AS \"openedAt\",opening_cash AS \"openingCash\",status FROM public.cashier_shifts WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> closeCashierShift(Map<String,Object> body, MarketFlowPrincipal actor) {
        Map<String,Object> shift=jdbc.queryForMap("SELECT * FROM public.cashier_shifts WHERE cashier_app_user_id=? AND status='OPEN' FOR UPDATE",actor.userId());
        UUID id=(UUID)shift.get("id");
        BigDecimal cashIn=jdbc.queryForObject("SELECT COALESCE(SUM(amount),0) FROM public.payment_transactions WHERE cashier_shift_id=? AND status='POSTED' AND payment_method='CASH' AND direction='IN'",BigDecimal.class,id);
        BigDecimal cashOut=jdbc.queryForObject("SELECT COALESCE(SUM(amount),0) FROM public.payment_transactions WHERE cashier_shift_id=? AND status='POSTED' AND payment_method='CASH' AND direction='OUT'",BigDecimal.class,id);
        BigDecimal expected=decimal(shift.get("opening_cash")).add(cashIn).subtract(cashOut);
        BigDecimal counted=positiveOrZero(body,"countedCash");
        jdbc.update("UPDATE public.cashier_shifts SET expected_cash=?,counted_cash=?,cash_variance=?,closed_at=now(),closed_by=?,closing_note=?,status='CLOSED' WHERE id=?",
                expected,counted,counted.subtract(expected),actor.userId(),value(body,"closingNote"),id);
        audit(actor,"CASHIER_SHIFT_CLOSED","CASHIER_SHIFT",id,Map.of("expectedCash",expected,"countedCash",counted));
        return jdbc.queryForMap("SELECT id,shift_number AS \"shiftNumber\",expected_cash AS \"expectedCash\",counted_cash AS \"countedCash\",cash_variance AS \"cashVariance\",status FROM public.cashier_shifts WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> checkout(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID idempotency=uuid(body,"idempotencyKey");
        jdbc.queryForList("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", idempotency.toString());
        List<Map<String,Object>> prior=jdbc.queryForList("""
                SELECT DISTINCT s.id,s.invoice_number AS \"invoiceNumber\",s.grand_total AS \"grandTotal\",
                       s.grand_total-(s.taxable_total+s.cgst_total+s.sgst_total+s.igst_total) AS \"roundOff\"
                FROM public.payment_transactions t JOIN public.sale_payments sp ON sp.payment_transaction_id=t.id
                JOIN public.sales s ON s.id=sp.sale_id
                WHERE t.external_reference LIKE ? AND s.cashier_app_user_id=? LIMIT 1
                ""","MF-CHECKOUT:"+idempotency+":%",actor.userId());
        if(!prior.isEmpty()) return Map.of("alreadyProcessed",true,"sale",prior.getFirst());

        Map<String,Object> store=jdbc.query("SELECT * FROM public.shop_settings WHERE id=1",rs->{if(!rs.next()) return null; return mapRow(rs);});
        if(store==null) throw conflict("Configure shop details before processing a sale.");
        Map<String,Object> shift=jdbc.query("SELECT id FROM public.cashier_shifts WHERE cashier_app_user_id=? AND status='OPEN' FOR UPDATE",rs->rs.next()?mapRow(rs):null,actor.userId());
        if(shift==null) throw conflict("Open a cashier shift before checkout.");
        UUID shiftId=(UUID)shift.get("id");
        UUID customer=optionalUuid(body,"customerId");
        String placeCode=valueOr(body,"placeOfSupplyStateCode",(String)store.get("state_code"));
        String storeCode=(String)store.get("state_code");
        if(placeCode==null || !placeCode.matches("\\d{2}") || storeCode==null || !storeCode.matches("\\d{2}")) throw conflict("Configure the store state code and enter a valid two-digit place-of-supply state code before GST billing.");

        List<Map<String,Object>> cart=objectList(body,"items");
        if(cart.isEmpty()) throw bad("The cart is empty.");
        BigDecimal subtotal=ZERO,discountTotal=ZERO,taxableTotal=ZERO,cgstTotal=ZERO,sgstTotal=ZERO,igstTotal=ZERO,grandTotal=ZERO,mrpLimitTotal=ZERO;
        List<CheckoutLine> lines=new ArrayList<>();
        for(Map<String,Object> requested:cart){
            UUID productId=uuid(requested,"productId");
            Map<String,Object> p=jdbc.queryForMap("""
                    SELECT p.id,p.sku,p.name,p.selling_price,p.mrp,p.purchase_cost,p.allow_price_override,p.track_expiry,
                           u.allows_fractional,u.decimal_places,t.gst_rate,t.cgst_rate,t.sgst_rate,t.igst_rate
                    FROM public.products p JOIN public.units u ON u.id=p.unit_id
                    JOIN public.tax_rates t ON t.id=p.tax_rate_id AND t.is_active=true AND t.effective_from<=? AND (t.effective_to IS NULL OR t.effective_to>=?)
                    WHERE p.id=? AND p.is_active=true FOR UPDATE OF p
                    """,businessDate(),businessDate(),productId);
            BigDecimal qty=positive(requested,"quantity");
            boolean fractional=Boolean.TRUE.equals(p.get("allows_fractional"));
            int decimalPlaces=((Number)p.get("decimal_places")).intValue();
            validateQuantityPrecision(qty,fractional,decimalPlaces);
            BigDecimal unitPrice=resolveUnitPrice(requested, decimal(p.get("selling_price")),
                    Boolean.TRUE.equals(p.get("allow_price_override")) && isManagement(actor));
            BigDecimal mrp=decimalOrNull(p.get("mrp"));
            if(mrp==null) throw conflict("A verified MRP is required before this product can be billed.");
            enforceMrpCeiling(unitPrice,mrp);
            BigDecimal discount=amount(requested,"discountAmount",ZERO).setScale(2,RoundingMode.HALF_UP);
            BigDecimal base=qty.multiply(unitPrice).setScale(2,RoundingMode.HALF_UP);
            if(discount.signum()<0 || discount.compareTo(base)>0) throw bad("Sale line discount is invalid.");
            if(discount.signum()>0 && !isManagement(actor)) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Only an authorised manager can apply a manual line discount.");
            TaxAmounts tax= inclusiveTax(base.subtract(discount),decimal(p.get("cgst_rate")),
                    decimal(p.get("sgst_rate")),decimal(p.get("igst_rate")),
                    placeCode.equalsIgnoreCase(storeCode));
            BigDecimal rate=decimal(p.get("gst_rate"));
            BigDecimal taxable=tax.taxable();
            BigDecimal cg=tax.cgst(),sg=tax.sgst(),ig=tax.igst();
            BigDecimal lineTotal=tax.lineTotal();
            subtotal=subtotal.add(base);discountTotal=discountTotal.add(discount);taxableTotal=taxableTotal.add(taxable);
            cgstTotal=cgstTotal.add(cg);sgstTotal=sgstTotal.add(sg);igstTotal=igstTotal.add(ig);grandTotal=grandTotal.add(lineTotal);
            mrpLimitTotal=mrpLimitTotal.add(qty.multiply(mrp).subtract(discount).max(ZERO));
            lines.add(new CheckoutLine(productId,qty,unitPrice,discount,taxable,rate,cg,sg,ig,lineTotal,p));
        }

        grandTotal=roundWithinMrp(grandTotal,mrpLimitTotal);
        List<Map<String,Object>> tenders=objectList(body,"payments");
        if(tenders.isEmpty()) throw bad("At least one payment is required. Fully unpaid sales are not supported at POS.");
        Map<String,BigDecimal> tenderTotals=new LinkedHashMap<>();
        for(Map<String,Object> tender:tenders){
            String method=required(tender,"paymentMethod").toUpperCase(Locale.ROOT);
            if(!List.of("CASH","UPI","CARD","BANK_TRANSFER","CHEQUE","OTHER").contains(method)) throw bad("Unsupported payment method.");
            BigDecimal amount=positive(tender,"amount");
            tenderTotals.merge(method,amount,BigDecimal::add);
        }
        BigDecimal paid=tenderTotals.values().stream().reduce(ZERO,BigDecimal::add);
        if(paid.compareTo(grandTotal)>0) throw bad("Payment total exceeds the invoice total.");
        BigDecimal due=grandTotal.subtract(paid);
        if(due.signum()>0){
            if(customer==null) throw bad("Select a customer before recording a credit sale.");
            Map<String,Object> c=jdbc.queryForMap("SELECT credit_limit FROM public.customers WHERE id=? AND is_active=true FOR UPDATE",customer);
            BigDecimal creditLimit=decimal(c.get("credit_limit"));
            BigDecimal existingDue=jdbc.queryForObject("SELECT COALESCE(total_outstanding,0) FROM public.customer_account_balances WHERE customer_id=?",BigDecimal.class,customer);
            if(creditLimit.signum()<=0 || existingDue.add(due).compareTo(creditLimit)>0) throw bad("The customer credit limit is missing or would be exceeded.");
        }

        Map<String,Object> number=jdbc.query("UPDATE public.shop_settings SET next_invoice_number=next_invoice_number+1,updated_at=now() WHERE id=1 RETURNING invoice_prefix,next_invoice_number-1 AS allocated",rs->rs.next()?mapRow(rs):null);
        if(number==null) throw conflict("Invoice numbering is not configured.");
        String invoice=String.valueOf(number.get("invoice_prefix"))+"-"+businessDate().getYear()+"-"+String.format(Locale.ROOT,"%06d",((Number)number.get("allocated")).longValue());
        UUID sale=jdbc.queryForObject("""
                INSERT INTO public.sales(invoice_number,customer_id,cashier_shift_id,cashier_app_user_id,status,subtotal,discount_total,taxable_total,cgst_total,sgst_total,igst_total,grand_total,notes,completed_at)
                VALUES (?,?,?,?,'COMPLETED',?,?,?,?,?,?,?,?,now()) RETURNING id
                """,UUID.class,invoice,customer,shiftId,actor.userId(),subtotal,discountTotal,taxableTotal,cgstTotal,sgstTotal,igstTotal,grandTotal,value(body,"notes"));

        int lineNo=1;
        for(CheckoutLine line:lines){
            BigDecimal costTotal=ZERO;
            List<Map<String,Object>> batches=eligibleBatches(line.productId(),null);
            BigDecimal available=batches.stream().map(b->decimal(b.get("available_quantity"))).reduce(ZERO,BigDecimal::add);
            if(available.compareTo(line.quantity())<0) throw conflict("Insufficient sellable stock for SKU "+line.product().get("sku")+".");
            UUID saleItem=jdbc.queryForObject("""
                    INSERT INTO public.sale_items(sale_id,line_number,product_id,product_name_snapshot,sku_snapshot,unit_symbol_snapshot,hsn_snapshot,quantity,unit_price,purchase_cost_snapshot,discount_amount,taxable_value,gst_rate,cgst_amount,sgst_amount,igst_amount,line_total)
                    SELECT ?,?,p.id,p.name,p.sku,u.symbol,p.hsn_code,?,?,?,?,?,?,?,?,?,?
                    FROM public.products p JOIN public.units u ON u.id=p.unit_id WHERE p.id=? RETURNING id
                    """,UUID.class,sale,lineNo++,line.quantity(),line.unitPrice(),ZERO,line.discount(),line.taxable(),line.taxRate(),line.cgst(),line.sgst(),line.igst(),line.lineTotal(),line.productId());
            BigDecimal remaining=line.quantity();
            for(Map<String,Object> batch:batches){
                if(remaining.signum()==0) break;
                BigDecimal take=remaining.min(decimal(batch.get("available_quantity")));
                UUID batchId=(UUID)batch.get("id"); BigDecimal cost=decimal(batch.get("purchase_cost"));
                jdbc.update("UPDATE public.stock_batches SET available_quantity=available_quantity-?,updated_at=now() WHERE id=?",take,batchId);
                jdbc.update("INSERT INTO public.sale_item_batch_allocations(sale_item_id,stock_batch_id,quantity,unit_cost_snapshot) VALUES (?,?,?,?)",saleItem,batchId,take,cost);
                movement(line.productId(),batchId,"SALE",take.negate(),cost,"SALE",sale,"POS invoice "+invoice,actor.userId());
                costTotal=costTotal.add(take.multiply(cost));
                remaining=remaining.subtract(take);
            }
            BigDecimal avgCost=costTotal.divide(line.quantity(),4,RoundingMode.HALF_UP);
            jdbc.update("UPDATE public.sale_items SET purchase_cost_snapshot=? WHERE id=?",avgCost,saleItem);
        }

        for(Map.Entry<String,BigDecimal> tender:tenderTotals.entrySet()){
            String method=tender.getKey(); BigDecimal amount=tender.getValue();
            UUID account=defaultAccount(method);
            String external="MF-CHECKOUT:"+idempotency+":"+method;
            UUID txn=insertPaymentTransaction("SALE_RECEIPT","IN",method,account,null,amount,external,"CUSTOMER",customer,shiftId,actor.userId(),"POS invoice "+invoice);
            jdbc.update("INSERT INTO public.sale_payments(sale_id,payment_transaction_id,amount) VALUES (?,?,?)",sale,txn,amount);
        }
        if(due.signum()>0) jdbc.update("INSERT INTO public.customer_credit_transactions(customer_id,transaction_type,sale_id,amount,direction,notes,created_by) VALUES (?,'CREDIT_SALE',?,?,'DEBIT',?,?)",customer,sale,due,"Outstanding from invoice "+invoice,actor.userId());
        audit(actor,"POS_CHECKOUT_COMPLETED","SALE",sale,Map.of("invoiceNumber",invoice,"grandTotal",grandTotal,"idempotencyKey",idempotency.toString()));
        Map<String,Object> savedSale=jdbc.queryForMap("SELECT id,invoice_number AS \"invoiceNumber\",grand_total AS \"grandTotal\",grand_total-(taxable_total+cgst_total+sgst_total+igst_total) AS \"roundOff\",status,completed_at AS \"completedAt\" FROM public.sales WHERE id=?",sale);
        return Map.of("alreadyProcessed",false,"sale",savedSale,"paidAmount",paid,"dueAmount",due);
    }

    @Transactional
    public Map<String,Object> createSalesReturn(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID saleId=uuid(body,"saleId");
        requireExists("SELECT id FROM public.sales WHERE id=? AND status='COMPLETED' FOR UPDATE",saleId,"Completed sale was not found.");
        List<Map<String,Object>> items=objectList(body,"items"); if(items.isEmpty()) throw bad("Add at least one item to return.");
        String number="SR-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        String reason=required(body,"reason");
        UUID ret=jdbc.queryForObject("INSERT INTO public.sales_returns(return_number,sale_id,reason,reason_code,status,refund_status,created_by) VALUES (?,?,?,?,'DRAFT','PENDING',?) RETURNING id",UUID.class,number,saleId,reason,value(body,"reasonCode"),actor.userId());
        BigDecimal subtotal=ZERO,tax=ZERO,total=ZERO;
        Map<UUID,BigDecimal> quantitiesInReturn=new LinkedHashMap<>();
        for(Map<String,Object> item:items){
            UUID saleItem=uuid(item,"saleItemId");
            Map<String,Object> sold=jdbc.queryForMap("SELECT product_id,quantity,taxable_value,line_total FROM public.sale_items WHERE id=? AND sale_id=? FOR UPDATE",saleItem,saleId);
            BigDecimal qty=positive(item,"quantity");
            BigDecimal already=jdbc.queryForObject("SELECT COALESCE(SUM(quantity),0) FROM public.sales_return_items ri JOIN public.sales_returns r ON r.id=ri.sales_return_id WHERE ri.sale_item_id=? AND r.status NOT IN ('REJECTED','CANCELLED')",BigDecimal.class,saleItem);
            already=already.add(quantitiesInReturn.getOrDefault(saleItem,ZERO));
            BigDecimal soldQty=decimal(sold.get("quantity"));
            if(qty.add(already).compareTo(soldQty)>0) throw bad("Return quantity exceeds the quantity sold.");
            BigDecimal line=proportionalAmount(decimal(sold.get("taxable_value")),already,qty,soldQty);
            BigDecimal lineGross=proportionalAmount(decimal(sold.get("line_total")),already,qty,soldQty);
            BigDecimal lineTax=lineGross.subtract(line);
            BigDecimal unitRefund=line.divide(qty,4,RoundingMode.HALF_UP);
            String condition=valueOr(item,"conditionStatus","SELLABLE").toUpperCase(Locale.ROOT);
            if(!List.of("SELLABLE","DAMAGED","QUARANTINE","EXPIRED").contains(condition)) throw bad("Invalid return item condition.");
            jdbc.update("INSERT INTO public.sales_return_items(sales_return_id,sale_item_id,product_id,quantity,refund_unit_price,restock_quantity,line_total,condition_status,notes) VALUES (?,?,?,?,?,?,?,?,?)",ret,saleItem,sold.get("product_id"),qty,unitRefund,condition.equals("SELLABLE")?qty:ZERO,lineGross,condition,value(item,"notes"));
            subtotal=subtotal.add(line); tax=tax.add(lineTax); total=total.add(lineGross);
            quantitiesInReturn.merge(saleItem,qty,BigDecimal::add);
        }
        total=roundReturnWithinOriginalAmount(total);
        jdbc.update("UPDATE public.sales_returns SET subtotal=?,tax_total=?,total_amount=?,updated_at=now() WHERE id=?",subtotal,tax,total,ret);
        audit(actor,"SALES_RETURN_CREATED","SALES_RETURN",ret,Map.of("returnNumber",number,"totalAmount",total));
        return jdbc.queryForMap("SELECT id,return_number AS \"returnNumber\",status,total_amount AS \"totalAmount\" FROM public.sales_returns WHERE id=?",ret);
    }

    @Transactional
    public Map<String,Object> approveSalesReturn(UUID id, MarketFlowPrincipal actor) {
        Map<String,Object> ret=jdbc.queryForMap("SELECT * FROM public.sales_returns WHERE id=? FOR UPDATE",id);
        if(!"DRAFT".equals(ret.get("status"))) throw conflict("Only a draft sales return can be approved.");
        List<Map<String,Object>> items=jdbc.queryForList("SELECT * FROM public.sales_return_items WHERE sales_return_id=? FOR UPDATE",id);
        for(Map<String,Object> item:items){
            String condition=String.valueOf(item.get("condition_status"));
            if("SELLABLE".equals(condition)) continue;
            if(item.get("inspected_at")==null) jdbc.update("UPDATE public.sales_return_items SET inspected_by=?,inspected_at=now() WHERE id=?",actor.userId(),item.get("id"));
        }
        jdbc.update("UPDATE public.sales_returns SET status='APPROVED',approved_by=?,updated_at=now() WHERE id=?",actor.userId(),id);
        audit(actor,"SALES_RETURN_APPROVED","SALES_RETURN",id,Map.of("status","APPROVED"));
        return jdbc.queryForMap("SELECT id,return_number AS \"returnNumber\",status,total_amount AS \"totalAmount\" FROM public.sales_returns WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> processSalesReturnRefund(UUID id, Map<String,Object> body, MarketFlowPrincipal actor) {
        Map<String,Object> ret=jdbc.queryForMap("SELECT * FROM public.sales_returns WHERE id=? FOR UPDATE",id);
        if(!"APPROVED".equals(ret.get("status"))) throw conflict("Approve the return before refund processing.");
        if("COMPLETED".equals(ret.get("refund_status"))) throw conflict("Refund has already been completed.");
        String method=required(body,"paymentMethod").toUpperCase(Locale.ROOT);
        if(!List.of("CASH","UPI","CARD","BANK_TRANSFER","OTHER","STORE_CREDIT").contains(method)) throw bad("Unsupported refund method.");
        BigDecimal amount=decimal(ret.get("total_amount"));
        if(amount.signum()<=0) throw bad("Refund amount must be positive.");
        UUID saleId=(UUID)ret.get("sale_id");
        Map<String,Object> sale=jdbc.queryForMap("SELECT customer_id,grand_total FROM public.sales WHERE id=? FOR UPDATE",saleId);
        BigDecimal collected=jdbc.queryForObject("SELECT COALESCE(SUM(sp.amount),0) FROM public.sale_payments sp JOIN public.payment_transactions pt ON pt.id=sp.payment_transaction_id WHERE sp.sale_id=? AND pt.status='POSTED'",BigDecimal.class,saleId);
        BigDecimal refunded=jdbc.queryForObject("SELECT COALESCE(SUM(srp.amount),0) FROM public.sales_return_payments srp JOIN public.payment_transactions pt ON pt.id=srp.payment_transaction_id WHERE srp.sales_return_id IN (SELECT id FROM public.sales_returns WHERE sale_id=?) AND pt.status='POSTED'",BigDecimal.class,saleId);
        BigDecimal priorPostedReturns=jdbc.queryForObject("SELECT COALESCE(SUM(total_amount),0) FROM public.sales_returns WHERE sale_id=? AND status='POSTED'",BigDecimal.class,saleId);
        BigDecimal dueBeforeReturn=decimal(sale.get("grand_total")).subtract(collected).subtract(priorPostedReturns).max(ZERO);
        BigDecimal dueReduction=amount.min(dueBeforeReturn);
        BigDecimal payableRefund=amount.subtract(dueReduction);
        UUID customer=sale.get("customer_id")==null?null:(UUID)sale.get("customer_id");
        if(method.equals("STORE_CREDIT") && customer==null) throw bad("Store credit requires a customer on the original sale.");
        if(method.equals("STORE_CREDIT") && payableRefund.signum()>0) {
            jdbc.update("""
                    INSERT INTO public.customer_credit_transactions(customer_id,transaction_type,sale_id,amount,direction,notes,created_by)
                    VALUES (?,'CREDIT_NOTE',?,?,'CREDIT',?,?)
                    """,customer,saleId,payableRefund,"Store credit for return "+ret.get("return_number"),actor.userId());
        } else if(payableRefund.signum()>0) {
            BigDecimal availableCollected=collected.subtract(refunded).max(ZERO);
            if(payableRefund.compareTo(availableCollected)>0) throw conflict("Cash refund exceeds the remaining amount collected after the return was applied to the customer's outstanding balance.");
            UUID shiftId=null;
            if(method.equals("CASH")) {
                Map<String,Object> shift=jdbc.query("SELECT id FROM public.cashier_shifts WHERE cashier_app_user_id=? AND status='OPEN' FOR UPDATE",rs->rs.next()?mapRow(rs):null,actor.userId());
                if(shift==null) throw conflict("An open cashier shift is required to issue a cash refund.");
                shiftId=(UUID)shift.get("id");
            }
            UUID account=defaultAccount(method);
            UUID txn=insertPaymentTransaction("SALES_REFUND","OUT",method,account,null,payableRefund,
                    "MF-RETURN:"+id+":"+method,"CUSTOMER",customer,shiftId,actor.userId(),"Refund for return "+ret.get("return_number"));
            jdbc.update("INSERT INTO public.sales_return_payments(sales_return_id,payment_transaction_id,amount) VALUES (?,?,?)",id,txn,payableRefund);
        }
        List<Map<String,Object>> items=jdbc.queryForList("SELECT * FROM public.sales_return_items WHERE sales_return_id=? FOR UPDATE",id);
        for(Map<String,Object> item:items){
            BigDecimal qty=decimal(item.get("quantity"));
            UUID product=(UUID)item.get("product_id");
            String condition=String.valueOf(item.get("condition_status"));
            List<Map<String,Object>> allocations=jdbc.queryForList("""
                    SELECT a.stock_batch_id,a.quantity,b.purchase_cost,b.expiry_date FROM public.sale_item_batch_allocations a
                    JOIN public.stock_batches b ON b.id=a.stock_batch_id WHERE a.sale_item_id=? ORDER BY b.expiry_date NULLS LAST,b.received_at
                    """,item.get("sale_item_id"));
            BigDecimal alreadyRestocked=jdbc.queryForObject("""
                    SELECT COALESCE(SUM(ri.quantity),0) FROM public.sales_return_items ri
                    JOIN public.sales_returns sr ON sr.id=ri.sales_return_id
                    WHERE ri.sale_item_id=? AND sr.status='POSTED'
                    """,BigDecimal.class,item.get("sale_item_id"));
            BigDecimal remaining=qty;
            for(Map<String,Object> allocation:allocations){
                BigDecimal allocated=decimal(allocation.get("quantity"));
                BigDecimal skipped=alreadyRestocked.min(allocated);
                alreadyRestocked=alreadyRestocked.subtract(skipped);
                BigDecimal availableFromAllocation=allocated.subtract(skipped);
                if(availableFromAllocation.signum()<=0) continue;
                if(remaining.signum()==0) break;
                BigDecimal take=remaining.min(availableFromAllocation);
                UUID batch=jdbc.queryForObject("""
                        INSERT INTO public.stock_batches(product_id,batch_number,expiry_date,received_at,purchase_cost,received_quantity,available_quantity,status,source_type,source_reference_id,created_by)
                        VALUES (?, ?, ?, now(), ?, ?, ?, ?, 'SALES_RETURN', ?, ?) RETURNING id
                        """,UUID.class,product,"RET-"+id.toString().substring(0,8),allocation.get("expiry_date"),allocation.get("purchase_cost"),take,take,"SELLABLE".equals(condition) && (allocation.get("expiry_date")==null || ((java.sql.Date)allocation.get("expiry_date")).toLocalDate().isAfter(businessDate()))?"ACTIVE":"QUARANTINED",id,actor.userId());
                jdbc.update("UPDATE public.sales_return_items SET restock_batch_id=?,restock_quantity=CASE WHEN condition_status='SELLABLE' THEN ? ELSE 0 END,inspected_by=?,inspected_at=COALESCE(inspected_at,now()) WHERE id=?",batch,"SELLABLE".equals(condition)?take:ZERO,actor.userId(),item.get("id"));
                movement(product,batch,"SALES_RETURN",take,decimal(allocation.get("purchase_cost")),"SALES_RETURN",id,"Approved sales return",actor.userId());
                remaining=remaining.subtract(take);
            }
            if(remaining.signum()>0) throw conflict("Could not trace the full returned quantity to its original stock batches.");
        }
        String recordedMethod=payableRefund.signum()==0?"STORE_CREDIT":method;
        jdbc.update("UPDATE public.sales_returns SET status='POSTED',refund_status='COMPLETED',refund_method=?,updated_at=now() WHERE id=?",recordedMethod,id);
        audit(actor,"SALES_RETURN_REFUNDED","SALES_RETURN",id,Map.of("amount",amount,"method",method));
        return jdbc.queryForMap("SELECT id,return_number AS \"returnNumber\",status,refund_status AS \"refundStatus\",refund_method AS \"refundMethod\" FROM public.sales_returns WHERE id=?",id);
    }

    // ---------------------------------------------------------------------
    // Expenses, financial transactions, customer dues and reconciliations.
    // ---------------------------------------------------------------------

    @Transactional
    public Map<String,Object> createExpense(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID category=uuid(body,"categoryId");
        requireExists("SELECT id FROM public.expense_categories WHERE id=? AND is_active=true",category,"Expense category was not found.");
        BigDecimal before=amount(body,"amountBeforeTax",ZERO),tax=amount(body,"taxAmount",ZERO),total=amount(body,"totalAmount",before.add(tax));
        if(before.signum()<0 || tax.signum()<0 || total.signum()<=0 || total.compareTo(before.add(tax))!=0) throw bad("Expense amounts are invalid or do not reconcile.");
        String number="EXP-"+businessDate().format(DAY)+"-"+UUID.randomUUID().toString().substring(0,8).toUpperCase(Locale.ROOT);
        UUID id=jdbc.queryForObject("""
                INSERT INTO public.expenses(expense_number,category_id,expense_date,description,vendor_name,invoice_reference,amount_before_tax,tax_amount,total_amount,status,created_by)
                VALUES (?,?,COALESCE(?,(now() AT TIME ZONE 'Asia/Kolkata')::date),?,?,?,?,?,?,'POSTED',?) RETURNING id
                """,UUID.class,number,category,dateOrNull(body,"expenseDate"),required(body,"description"),value(body,"vendorName"),value(body,"invoiceReference"),before,tax,total,actor.userId());
        BigDecimal paid=amount(body,"paidAmount",ZERO);
        if(paid.signum()<0 || paid.compareTo(total)>0) throw bad("Expense payment must be between zero and the expense total.");
        if(paid.signum()>0){
            String method=valueOr(body,"paymentMethod","CASH").toUpperCase(Locale.ROOT);
            UUID account=uuid(body,"financialAccountId");
            UUID txn=insertPaymentTransaction("EXPENSE_PAYMENT","OUT",method,account,null,paid,null,"OTHER",null,null,actor.userId(),"Expense "+number);
            jdbc.update("INSERT INTO public.expense_payments(expense_id,payment_transaction_id,amount) VALUES (?,?,?)",id,txn,paid);
        }
        audit(actor,"EXPENSE_POSTED","EXPENSE",id,Map.of("expenseNumber",number,"totalAmount",total,"paidAmount",paid));
        return jdbc.queryForMap("SELECT id,expense_number AS \"expenseNumber\",status,total_amount AS \"totalAmount\" FROM public.expenses WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> supplierPayment(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID supplier=uuid(body,"supplierId"),account=uuid(body,"financialAccountId"),bill=uuid(body,"purchaseBillId");
        requireExists("SELECT id FROM public.suppliers WHERE id=? AND is_active=true",supplier,"Supplier was not found.");
        BigDecimal amount=positive(body,"amount");
        String method=required(body,"paymentMethod").toUpperCase(Locale.ROOT);
        Map<String,Object> billRow=jdbc.queryForMap("SELECT supplier_id FROM public.purchase_bills WHERE id=? FOR UPDATE",bill);
        if(!supplier.equals(billRow.get("supplier_id"))) throw bad("The purchase bill belongs to another supplier.");
        Map<String,Object> due=jdbc.queryForMap("SELECT outstanding_amount FROM public.supplier_bill_balances WHERE purchase_bill_id=?",bill);
        if(amount.compareTo(decimal(due.get("outstanding_amount")))>0) throw bad("Payment exceeds bill outstanding amount.");
        UUID txn=insertPaymentTransaction("SUPPLIER_PAYMENT","OUT",method,account,null,amount,value(body,"reference"),"SUPPLIER",supplier,null,actor.userId(),value(body,"notes"));
        if(bill!=null){
            jdbc.update("INSERT INTO public.supplier_payment_allocations(payment_transaction_id,purchase_bill_id,allocated_amount,allocated_by) VALUES (?,?,?,?)",txn,bill,amount,actor.userId());
            BigDecimal paid=jdbc.queryForObject("SELECT COALESCE(SUM(allocated_amount),0) FROM public.supplier_payment_allocations WHERE purchase_bill_id=?",BigDecimal.class,bill);
            BigDecimal total=jdbc.queryForObject("SELECT grand_total FROM public.purchase_bills WHERE id=?",BigDecimal.class,bill);
            jdbc.update("UPDATE public.purchase_bills SET status=? ,updated_at=now() WHERE id=?",paid.compareTo(total)>=0?"PAID":"PARTIALLY_PAID",bill);
        }
        audit(actor,"SUPPLIER_PAYMENT_POSTED","PAYMENT_TRANSACTION",txn,Map.of("supplierId",supplier,"amount",amount));
        return jdbc.queryForMap("SELECT id,transaction_number AS \"transactionNumber\",amount,status FROM public.payment_transactions WHERE id=?",txn);
    }

    @Transactional
    public Map<String,Object> customerCollection(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID customer=uuid(body,"customerId"),account=uuid(body,"financialAccountId"),sale=optionalUuid(body,"saleId");
        BigDecimal amount=positive(body,"amount");
        requireExists("SELECT id FROM public.customers WHERE id=? AND is_active=true",customer,"Customer was not found.");
        if(sale==null) throw bad("Select an outstanding customer invoice so the receipt can reduce that invoice balance.");
        Map<String,Object> saleRow=jdbc.queryForMap("SELECT customer_id FROM public.sales WHERE id=? AND status='COMPLETED' FOR UPDATE",sale);
        if(!customer.equals(saleRow.get("customer_id"))) throw bad("The selected sale belongs to another customer.");
        Map<String,Object> due=jdbc.queryForMap("SELECT outstanding_amount FROM public.customer_sale_balances WHERE sale_id=?",sale);
        if(amount.compareTo(decimal(due.get("outstanding_amount")))>0) throw bad("Collection exceeds invoice outstanding amount.");
        String method=required(body,"paymentMethod").toUpperCase(Locale.ROOT);
        UUID txn=insertPaymentTransaction("CUSTOMER_DUE_RECEIPT","IN",method,account,null,amount,value(body,"reference"),"CUSTOMER",customer,null,actor.userId(),value(body,"notes"));
        jdbc.update("INSERT INTO public.customer_credit_transactions(customer_id,transaction_type,sale_id,payment_transaction_id,amount,direction,notes,created_by) VALUES (?,'DUE_RECEIPT',?,?,?,'CREDIT',?,?)",customer,sale,txn,amount,value(body,"notes"),actor.userId());
        if(sale!=null) jdbc.update("INSERT INTO public.sale_payments(sale_id,payment_transaction_id,amount) VALUES (?,?,?)",sale,txn,amount);
        audit(actor,"CUSTOMER_DUE_COLLECTED","PAYMENT_TRANSACTION",txn,Map.of("customerId",customer,"amount",amount));
        return jdbc.queryForMap("SELECT id,transaction_number AS \"transactionNumber\",amount,status FROM public.payment_transactions WHERE id=?",txn);
    }

    @Transactional
    public Map<String,Object> accountTransfer(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID from=uuid(body,"sourceAccountId"),to=uuid(body,"destinationAccountId");
        if(from.equals(to)) throw bad("Source and destination accounts must be different.");
        BigDecimal amount=positive(body,"amount");
        UUID txn=insertPaymentTransaction("ACCOUNT_TRANSFER","TRANSFER","BANK_TRANSFER",from,to,amount,value(body,"reference"),null,null,null,actor.userId(),value(body,"notes"));
        audit(actor,"ACCOUNT_TRANSFER_POSTED","PAYMENT_TRANSACTION",txn,Map.of("amount",amount,"sourceAccountId",from,"destinationAccountId",to));
        return jdbc.queryForMap("SELECT id,transaction_number AS \"transactionNumber\",amount,status FROM public.payment_transactions WHERE id=?",txn);
    }

    @Transactional
    public Map<String,Object> reconcileAccount(Map<String,Object> body, MarketFlowPrincipal actor) {
        UUID account=uuid(body,"financialAccountId");
        jdbc.queryForMap("SELECT id FROM public.financial_accounts WHERE id=? FOR UPDATE",account);
        LocalDate date=dateOrDefault(body,"reconciliationDate",businessDate());
        BigDecimal counted=amount(body,"countedClosingBalance",ZERO);
        Map<String,Object> current=jdbc.queryForMap("""
                SELECT a.opening_balance + COALESCE(SUM(CASE
                  WHEN t.transaction_at < ?::date AND t.direction='IN' AND t.status='POSTED' THEN t.amount
                  WHEN t.transaction_at < ?::date AND t.direction='OUT' AND t.status='POSTED' THEN -t.amount
                  WHEN t.transaction_at < ?::date AND t.direction='TRANSFER' AND t.status='POSTED' AND t.financial_account_id=a.id THEN -t.amount
                  WHEN t.transaction_at < ?::date AND t.direction='TRANSFER' AND t.status='POSTED' AND t.destination_account_id=a.id THEN t.amount ELSE 0 END),0) AS opening_balance,
                  a.opening_balance + COALESCE(SUM(CASE
                  WHEN t.direction='IN' AND t.status='POSTED' THEN t.amount
                  WHEN t.direction='OUT' AND t.status='POSTED' THEN -t.amount
                  WHEN t.direction='TRANSFER' AND t.status='POSTED' AND t.financial_account_id=a.id THEN -t.amount
                  WHEN t.direction='TRANSFER' AND t.status='POSTED' AND t.destination_account_id=a.id THEN t.amount ELSE 0 END),0) AS expected_balance
                FROM public.financial_accounts a LEFT JOIN public.payment_transactions t
                  ON (t.financial_account_id=a.id OR t.destination_account_id=a.id)
                 AND (a.opening_balance_date IS NULL OR t.transaction_at::date>=a.opening_balance_date)
                 AND t.transaction_at < (?::date + INTERVAL '1 day')
                WHERE a.id=? GROUP BY a.id
                """,date,date,date,date,date,account);
        BigDecimal opening=decimal(current.get("opening_balance"));
        BigDecimal expected=decimal(current.get("expected_balance"));
        UUID id=jdbc.queryForObject("""
                INSERT INTO public.account_reconciliations(financial_account_id,reconciliation_date,opening_balance,expected_closing_balance,counted_closing_balance,variance,status,notes,reconciled_by)
                VALUES (?,?,?,?,?,?,'CLOSED',?,?) RETURNING id
                """,UUID.class,account,date,opening,expected,counted,counted.subtract(expected),value(body,"notes"),actor.userId());
        audit(actor,"ACCOUNT_RECONCILIATION_CLOSED","ACCOUNT_RECONCILIATION",id,Map.of("expected",expected,"counted",counted));
        return jdbc.queryForMap("SELECT id,reconciliation_date AS \"reconciliationDate\",expected_closing_balance AS \"expectedClosingBalance\",counted_closing_balance AS \"countedClosingBalance\",variance,status FROM public.account_reconciliations WHERE id=?",id);
    }

    // ---------------------------------------------------------------------
    // Staff operations: shifts, attendance and payroll use existing tables.
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<Map<String,Object>> attendance(LocalDate from,LocalDate to){
        return jdbc.queryForList("""
                SELECT a.id,a.attendance_date AS \"attendanceDate\",a.status,a.check_in_at AS \"checkInAt\",a.check_out_at AS \"checkOutAt\",
                       p.id AS \"staffId\",p.employee_code AS \"employeeCode\",p.full_name AS \"staffName\",s.shift_name AS \"shiftName\"
                FROM public.attendance_records a JOIN public.staff_profiles p ON p.id=a.staff_id
                LEFT JOIN public.staff_shifts s ON s.id=a.staff_shift_id
                WHERE a.attendance_date BETWEEN ? AND ? ORDER BY a.attendance_date DESC,p.full_name LIMIT 500
                """,from,to);
    }

    @Transactional
    public Map<String,Object> markAttendance(Map<String,Object> body,MarketFlowPrincipal actor){
        UUID staff=uuid(body,"staffId"); LocalDate date=dateOrDefault(body,"attendanceDate",businessDate());
        String action=required(body,"action").toUpperCase(Locale.ROOT);
        requireExists("SELECT id FROM public.staff_profiles WHERE id=? AND employment_status IN ('ACTIVE','ON_LEAVE')",staff,"Active staff profile was not found.");
        if("CHECK_IN".equals(action)){
            jdbc.update("""
                    INSERT INTO public.attendance_records(staff_id,attendance_date,check_in_at,status,notes,recorded_by)
                    VALUES (?,?,now(),'PRESENT',?,?) ON CONFLICT (staff_id,attendance_date) WHERE staff_shift_id IS NULL
                    DO UPDATE SET check_in_at=COALESCE(attendance_records.check_in_at,now()),status='PRESENT',notes=EXCLUDED.notes,recorded_by=EXCLUDED.recorded_by
                    """,staff,date,value(body,"notes"),actor.userId());
        } else if("CHECK_OUT".equals(action)){
            int n=jdbc.update("UPDATE public.attendance_records SET check_out_at=now(),recorded_by=? WHERE staff_id=? AND attendance_date=? AND staff_shift_id IS NULL AND check_in_at IS NOT NULL AND check_out_at IS NULL",actor.userId(),staff,date);
            if(n!=1) throw conflict("No open check-in record exists for this employee and date.");
        } else throw bad("Attendance action must be CHECK_IN or CHECK_OUT.");
        return jdbc.queryForMap("SELECT a.id,a.attendance_date AS \"attendanceDate\",a.status,a.check_in_at AS \"checkInAt\",a.check_out_at AS \"checkOutAt\",p.full_name AS \"staffName\" FROM public.attendance_records a JOIN public.staff_profiles p ON p.id=a.staff_id WHERE a.staff_id=? AND a.attendance_date=? AND a.staff_shift_id IS NULL",staff,date);
    }

    @Transactional
    public Map<String,Object> createStaffShift(Map<String,Object> body,MarketFlowPrincipal actor){
        UUID staff=uuid(body,"staffId"); LocalDate date=dateOrDefault(body,"shiftDate",businessDate());
        String name=value(body,"shiftName"),start=required(body,"plannedStart"),end=required(body,"plannedEnd");
        UUID id=jdbc.queryForObject("INSERT INTO public.staff_shifts(staff_id,shift_date,shift_name,planned_start,planned_end,status,notes,created_by) VALUES (?,?,?,?,?,'SCHEDULED',?,?) RETURNING id",UUID.class,staff,date,name,java.time.LocalTime.parse(start),java.time.LocalTime.parse(end),value(body,"notes"),actor.userId());
        audit(actor,"STAFF_SHIFT_SCHEDULED","STAFF_SHIFT",id,Map.of("staffId",staff,"shiftDate",date.toString()));
        return jdbc.queryForMap("SELECT id,staff_id AS \"staffId\",shift_date AS \"shiftDate\",shift_name AS \"shiftName\",planned_start AS \"plannedStart\",planned_end AS \"plannedEnd\",status FROM public.staff_shifts WHERE id=?",id);
    }

    @Transactional(readOnly=true)
    public Map<String,Object> payroll(){
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("periods",jdbc.queryForList("SELECT id,period_name AS \"periodName\",period_start AS \"periodStart\",period_end AS \"periodEnd\",status FROM public.payroll_periods ORDER BY period_start DESC LIMIT 100"));
        result.put("records",jdbc.queryForList("""
                SELECT r.id,r.payroll_period_id AS \"payrollPeriodId\",pp.period_name AS \"periodName\",p.id AS \"staffId\",
                       p.employee_code AS \"employeeCode\",p.full_name AS \"staffName\",r.basic_salary AS \"basicSalary\",
                       r.allowances,r.overtime_amount AS \"overtimeAmount\",r.deductions,r.gross_amount AS \"grossAmount\",
                       r.net_amount AS \"netAmount\",r.status,r.paid_at AS \"paidAt\"
                FROM public.payroll_records r JOIN public.payroll_periods pp ON pp.id=r.payroll_period_id
                JOIN public.staff_profiles p ON p.id=r.staff_id ORDER BY pp.period_start DESC,p.full_name LIMIT 500
                """));
        return result;
    }

    @Transactional
    public Map<String,Object> createPayrollPeriod(Map<String,Object> body,MarketFlowPrincipal actor){
        String name=required(body,"periodName"); LocalDate start=dateOrDefault(body,"periodStart",businessDate().withDayOfMonth(1));
        LocalDate end=dateOrDefault(body,"periodEnd",start.withDayOfMonth(start.lengthOfMonth()));
        UUID period=jdbc.queryForObject("INSERT INTO public.payroll_periods(period_name,period_start,period_end,status,created_by) VALUES (?,?,?,'OPEN',?) RETURNING id",UUID.class,name,start,end,actor.userId());
        List<Map<String,Object>> staff=jdbc.queryForList("SELECT id,base_salary FROM public.staff_profiles WHERE employment_status='ACTIVE' ORDER BY employee_code");
        for(Map<String,Object> p:staff){
            BigDecimal basic=decimal(p.get("base_salary"));
            jdbc.update("INSERT INTO public.payroll_records(payroll_period_id,staff_id,basic_salary,gross_amount,net_amount,status) VALUES (?,?,?, ?,?,'DRAFT') ON CONFLICT (payroll_period_id,staff_id) DO NOTHING",period,p.get("id"),basic,basic,basic);
        }
        audit(actor,"PAYROLL_PERIOD_CREATED","PAYROLL_PERIOD",period,Map.of("periodName",name,"recordsCreated",staff.size()));
        return jdbc.queryForMap("SELECT id,period_name AS \"periodName\",period_start AS \"periodStart\",period_end AS \"periodEnd\",status FROM public.payroll_periods WHERE id=?",period);
    }

    @Transactional
    public Map<String,Object> updatePayrollRecord(UUID id,Map<String,Object> body,MarketFlowPrincipal actor){
        Map<String,Object> current=jdbc.queryForMap("SELECT status FROM public.payroll_records WHERE id=? FOR UPDATE",id);
        if(!"DRAFT".equals(current.get("status"))) throw conflict("Only a draft payroll record can be edited.");
        BigDecimal basic=amount(body,"basicSalary",ZERO),allowance=amount(body,"allowances",ZERO),overtime=amount(body,"overtimeAmount",ZERO),deductions=amount(body,"deductions",ZERO);
        if(basic.signum()<0||allowance.signum()<0||overtime.signum()<0||deductions.signum()<0) throw bad("Payroll amounts cannot be negative.");
        BigDecimal gross=basic.add(allowance).add(overtime),net=gross.subtract(deductions);
        if(net.signum()<0) throw bad("Payroll deductions cannot exceed gross pay.");
        jdbc.update("UPDATE public.payroll_records SET basic_salary=?,allowances=?,overtime_amount=?,deductions=?,gross_amount=?,net_amount=?,notes=? WHERE id=?",basic,allowance,overtime,deductions,gross,net,value(body,"notes"),id);
        audit(actor,"PAYROLL_RECORD_UPDATED","PAYROLL_RECORD",id,Map.of("grossAmount",gross,"netAmount",net));
        return jdbc.queryForMap("SELECT id,basic_salary AS \"basicSalary\",gross_amount AS \"grossAmount\",net_amount AS \"netAmount\",status FROM public.payroll_records WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> approvePayrollRecord(UUID id,MarketFlowPrincipal actor){
        int changed=jdbc.update("UPDATE public.payroll_records SET status='APPROVED' WHERE id=? AND status='DRAFT'",id);
        if(changed!=1) throw conflict("Only a draft payroll record can be approved.");
        audit(actor,"PAYROLL_RECORD_APPROVED","PAYROLL_RECORD",id,Map.of("status","APPROVED"));
        return jdbc.queryForMap("SELECT id,status,net_amount AS \"netAmount\" FROM public.payroll_records WHERE id=?",id);
    }

    @Transactional
    public Map<String,Object> payPayrollRecord(UUID id,Map<String,Object> body,MarketFlowPrincipal actor){
        Map<String,Object> r=jdbc.queryForMap("SELECT r.*,p.full_name FROM public.payroll_records r JOIN public.staff_profiles p ON p.id=r.staff_id WHERE r.id=? FOR UPDATE",id);
        if(!"APPROVED".equals(r.get("status"))) throw conflict("Approve the payroll record before paying it.");
        BigDecimal net=decimal(r.get("net_amount")); if(net.signum()<=0) throw bad("Net pay must be positive before payment.");
        UUID account=uuid(body,"financialAccountId"); String method=valueOr(body,"paymentMethod","BANK_TRANSFER").toUpperCase(Locale.ROOT);
        UUID txn=insertPaymentTransaction("PAYROLL_PAYMENT","OUT",method,account,null,net,value(body,"reference"),"STAFF",r.get("staff_id"),null,actor.userId(),"Payroll payment: "+r.get("full_name"));
        jdbc.update("UPDATE public.payroll_records SET status='PAID',payment_transaction_id=?,paid_at=now() WHERE id=?",txn,id);
        audit(actor,"PAYROLL_PAID","PAYROLL_RECORD",id,Map.of("amount",net,"paymentTransactionId",txn));
        return jdbc.queryForMap("SELECT id,status,net_amount AS \"netAmount\",paid_at AS \"paidAt\" FROM public.payroll_records WHERE id=?",id);
    }

    // ---------------------------------------------------------------------
    // Store settings and general helpers.
    // ---------------------------------------------------------------------

    @Transactional
    public Map<String,Object> initializeShopSettings(Map<String,Object> body,MarketFlowPrincipal actor){
        ShopSettingsValues values=validatedShopSettings(body);
        int inserted=jdbc.update("""
                INSERT INTO public.shop_settings(id,store_name,legal_name,gstin,pan,phone,email,address_line1,address_line2,city,district,state,state_code,postal_code,country,currency_code,time_zone,invoice_prefix,purchase_prefix,grn_prefix,footer_message,logo_url,updated_by,updated_at)
                VALUES (1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,now())
                ON CONFLICT (id) DO NOTHING
                """,values.storeName(),values.legalName(),values.gstin(),values.pan(),values.phone(),values.email(),
                values.addressLine1(),values.addressLine2(),values.city(),values.district(),values.state(),
                values.stateCode(),values.postalCode(),values.country(),values.currencyCode(),values.timeZone(),
                values.invoicePrefix(),values.purchasePrefix(),values.grnPrefix(),values.footerMessage(),values.logoUrl(),actor.userId());
        if(inserted==0) throw conflict("Store setup is already complete. Refresh settings before making updates.");
        audit(actor,"SHOP_SETTINGS_INITIALIZED","SHOP_SETTINGS",null,Map.of("storeName",values.storeName(),"currencyCode",values.currencyCode()));
        return shopSettings();
    }

    @Transactional
    public Map<String,Object> saveShopSettings(Map<String,Object> body,MarketFlowPrincipal actor){
        ShopSettingsValues values=validatedShopSettings(body);
        int updated=jdbc.update("""
                UPDATE public.shop_settings SET store_name=?,legal_name=?,gstin=?,pan=?,phone=?,email=?,
                address_line1=?,address_line2=?,city=?,district=?,state=?,state_code=?,postal_code=?,country=?,
                currency_code=?,time_zone=?,invoice_prefix=?,purchase_prefix=?,grn_prefix=?,footer_message=?,logo_url=?,
                updated_by=?,updated_at=now() WHERE id=1
                """,values.storeName(),values.legalName(),values.gstin(),values.pan(),values.phone(),values.email(),
                values.addressLine1(),values.addressLine2(),values.city(),values.district(),values.state(),
                values.stateCode(),values.postalCode(),values.country(),values.currencyCode(),values.timeZone(),
                values.invoicePrefix(),values.purchasePrefix(),values.grnPrefix(),values.footerMessage(),values.logoUrl(),actor.userId());
        if(updated==0) throw conflict("Store setup has not been completed. Use the initial setup workflow first.");
        audit(actor,"SHOP_SETTINGS_UPDATED","SHOP_SETTINGS",null,Map.of("storeName",values.storeName(),"currencyCode",values.currencyCode()));
        return shopSettings();
    }

    private static ShopSettingsValues validatedShopSettings(Map<String,Object> body){
        String storeName=required(body,"storeName");
        String phone=required(body,"phone"),email=required(body,"email");
        String addressLine1=required(body,"addressLine1"),city=required(body,"city");
        String state=required(body,"state"),stateCode=required(body,"stateCode"),postalCode=required(body,"postalCode");
        if(!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw bad("Enter a valid store email address.");
        if(!stateCode.matches("\\d{2}")) throw bad("State code must contain exactly two digits.");
        String currency=valueOr(body,"currencyCode","INR").toUpperCase(Locale.ROOT);
        if(!currency.matches("[A-Z]{3}")) throw bad("Currency code must be a three-letter ISO code.");
        return new ShopSettingsValues(storeName,value(body,"legalName"),value(body,"gstin"),value(body,"pan"),
                phone,email,addressLine1,value(body,"addressLine2"),city,value(body,"district"),state,stateCode,
                postalCode,valueOr(body,"country","India"),currency,valueOr(body,"timeZone","Asia/Kolkata"),
                valueOr(body,"invoicePrefix","INV"),valueOr(body,"purchasePrefix","PO"),valueOr(body,"grnPrefix","GRN"),
                value(body,"footerMessage"),value(body,"logoUrl"));
    }

    private static void validateDateRange(LocalDate from,LocalDate to){
        if(from!=null&&to!=null&&from.isAfter(to)) throw bad("Start date must be on or before end date.");
    }

    private Map<String,Object> supplierById(UUID id){
        return jdbc.queryForMap("SELECT id,supplier_code AS \"supplierCode\",name,phone,email,gstin,is_active AS active FROM public.suppliers WHERE id=?",id);
    }
    private String nextDocumentNumber(String prefixColumn,String sequenceColumn,String fallback){
        if(!List.of("purchase_prefix","grn_prefix").contains(prefixColumn) || !List.of("next_purchase_number","next_grn_number").contains(sequenceColumn)) throw new IllegalArgumentException("Unsupported sequence.");
        Map<String,Object> row=jdbc.query("UPDATE public.shop_settings SET "+sequenceColumn+"="+sequenceColumn+"+1,updated_at=now() WHERE id=1 RETURNING "+prefixColumn+", "+sequenceColumn+"-1 AS allocated",rs->rs.next()?mapRow(rs):null);
        if(row==null) throw conflict("Configure shop details before creating purchasing documents.");
        return String.valueOf(row.getOrDefault(prefixColumn,fallback))+"-"+businessDate().getYear()+"-"+String.format(Locale.ROOT,"%06d",((Number)row.get("allocated")).longValue());
    }
    private UUID defaultAccount(String method){
        String type=switch(method){case "CASH"->"CASH";case "UPI"->"UPI";case "CARD"->"CARD_CLEARING";case "BANK_TRANSFER","CHEQUE"->"BANK";default->"OTHER";};
        return jdbc.query("SELECT id FROM public.financial_accounts WHERE account_type=? AND is_active=true ORDER BY account_code LIMIT 1",rs->rs.next()?rs.getObject(1,UUID.class):null,type) != null
                ? jdbc.queryForObject("SELECT id FROM public.financial_accounts WHERE account_type=? AND is_active=true ORDER BY account_code LIMIT 1",UUID.class,type)
                : throwConflict("No active financial account is configured for payment method "+method+".");
    }
    private UUID insertPaymentTransaction(String type,String direction,String method,UUID account,UUID destination,BigDecimal amount,String reference,String counterpartyType,Object counterparty,UUID shift,UUID actor,String notes){
        if(!List.of("CASH","UPI","CARD","BANK_TRANSFER","CHEQUE","OTHER").contains(method)) throw bad("Unsupported payment method.");
        String number="TXN-"+LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"))+"-"+UUID.randomUUID().toString().substring(0,6).toUpperCase(Locale.ROOT);
        return jdbc.queryForObject("""
                INSERT INTO public.payment_transactions(transaction_number,transaction_type,direction,payment_method,financial_account_id,destination_account_id,amount,external_reference,counterparty_type,counterparty_id,cashier_shift_id,status,notes,created_by)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,'POSTED',?,?) RETURNING id
                """,UUID.class,number,type,direction,method,account,destination,amount,reference,counterpartyType,counterparty,shift,notes,actor);
    }
    private List<Map<String,Object>> eligibleBatches(UUID product,UUID selected){
        String sql="SELECT id,available_quantity,purchase_cost,expiry_date FROM public.stock_batches WHERE product_id=? AND status='ACTIVE' AND available_quantity>0 AND (expiry_date IS NULL OR expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date)"+(selected==null?"":" AND id=?")+" ORDER BY expiry_date NULLS LAST,received_at FOR UPDATE";
        return selected==null?jdbc.queryForList(sql,product):jdbc.queryForList(sql,product,selected);
    }
    private List<Map<String,Object>> adjustmentBatches(UUID product,UUID selected,String adjustmentType){
        boolean allowNonSellable=List.of("DAMAGE","WASTAGE","EXPIRY").contains(adjustmentType);
        String sql="SELECT id,available_quantity,purchase_cost,expiry_date FROM public.stock_batches WHERE product_id=? AND available_quantity>0 "+
                (allowNonSellable?"AND status IN ('ACTIVE','QUARANTINED') ":"AND status='ACTIVE' AND (expiry_date IS NULL OR expiry_date>=(now() AT TIME ZONE 'Asia/Kolkata')::date) ")+
                (selected==null?"":"AND id=? ")+"ORDER BY expiry_date NULLS LAST,received_at FOR UPDATE";
        return selected==null?jdbc.queryForList(sql,product):jdbc.queryForList(sql,product,selected);
    }

    private void movement(UUID product,UUID batch,String type,BigDecimal delta,BigDecimal cost,String refType,UUID ref,String reason,UUID actor){
        if(delta.signum()==0) return;
        jdbc.update("INSERT INTO public.stock_movements(product_id,stock_batch_id,movement_type,quantity_delta,unit_cost,reference_type,reference_id,reason,created_by) VALUES (?,?,?,?,?,?,?,?,?)",product,batch,type,delta,cost,refType,ref,reason,actor);
    }
    private void audit(MarketFlowPrincipal actor,String action,String entity,UUID id,Map<String,Object> payload){
        try { jdbc.update("INSERT INTO public.audit_logs(user_id,action,entity_type,entity_id,new_values) VALUES (?,?,?,?,?::jsonb)",actor.userId(),action,entity,id,mapper.writeValueAsString(payload)); }
        catch(JacksonException e){ throw new IllegalStateException("Could not serialise audit details.",e); }
    }
    private void requireExists(String sql,Object a,String message){ Integer count=jdbc.query(sql,rs->rs.next()?1:0,a); if(count==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,message); }
    private void requireExists(String sql,Object a,Object b,String message){ Integer count=jdbc.query(sql,rs->rs.next()?1:0,a,b); if(count==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,message); }
    private static Map<String,Object> mapRow(ResultSet rs) throws SQLException { Map<String,Object> m=new LinkedHashMap<>(); var md=rs.getMetaData(); for(int i=1;i<=md.getColumnCount();i++) m.put(md.getColumnLabel(i),rs.getObject(i)); return m; }
    private static String required(Map<String,Object> m,String key){ String v=value(m,key); if(v==null||v.isBlank()) throw bad(key+" is required."); return v.trim(); }
    private static String value(Map<String,Object> m,String key){ Object v=m.get(key); return v==null?null:String.valueOf(v); }
    private static String valueOr(Map<String,Object> m,String key,String fallback){String v=value(m,key);return v==null||v.isBlank()?fallback:v.trim();}
    private static String blankToNull(String s){return s==null||s.isBlank()?null:s.trim();}
    private static BigDecimal decimal(Object v){if(v==null)return ZERO;if(v instanceof BigDecimal b)return b;if(v instanceof Number n)return new BigDecimal(n.toString());return new BigDecimal(String.valueOf(v));}
    private static BigDecimal decimalOrNull(Object v){return v==null?null:decimal(v);}
    private static BigDecimal amount(Map<String,Object> m,String key,BigDecimal fallback){Object v=m.get(key);return v==null || (v instanceof String text && text.isBlank())?fallback:decimal(v);}
    static BigDecimal resolveUnitPrice(Map<String,Object> requested, BigDecimal databaseSellingPrice, boolean overrideAuthorized) {
        BigDecimal unitPrice=amount(requested,"unitPrice",databaseSellingPrice);
        if(unitPrice.signum()<0) throw bad("Unit price cannot be negative.");
        if(unitPrice.compareTo(databaseSellingPrice)!=0 && !overrideAuthorized) throw bad("Price override is not permitted for this product or role.");
        return unitPrice;
    }
    static BigDecimal enforceMrpCeiling(BigDecimal unitPrice, BigDecimal mrp) {
        if (mrp != null && unitPrice.compareTo(mrp) > 0) {
            throw bad("Unit price cannot exceed the product MRP.");
        }
        return unitPrice;
    }
    static void validateQuantityPrecision(BigDecimal quantity, boolean allowsFractional, int decimalPlaces) {
        if (quantity.signum()<=0 || decimalPlaces<0
                || (!allowsFractional && quantity.stripTrailingZeros().scale()>0)
                || quantity.stripTrailingZeros().scale()>decimalPlaces) {
            throw bad("Quantity exceeds the precision allowed by this product unit.");
        }
    }
    static TaxAmounts inclusiveTax(BigDecimal gross, BigDecimal cgstRate, BigDecimal sgstRate,
                                  BigDecimal igstRate, boolean intraState) {
        BigDecimal cgRate=intraState?cgstRate:ZERO;
        BigDecimal sgRate=intraState?sgstRate:ZERO;
        BigDecimal igRate=intraState?ZERO:igstRate;
        BigDecimal rate=cgRate.add(sgRate).add(igRate);
        if (gross.signum()<0 || rate.signum()<0 || rate.compareTo(new BigDecimal("100"))>0) {
            throw bad("Tax-inclusive price or GST rate is invalid.");
        }
        BigDecimal taxable=rate.signum()==0?gross:
                gross.multiply(new BigDecimal("100")).divide(new BigDecimal("100").add(rate),2,RoundingMode.HALF_UP);
        BigDecimal tax=gross.subtract(taxable);
        BigDecimal cg=ZERO,sg=ZERO,ig=ZERO;
        if (igRate.signum()>0) {
            ig=tax;
        } else if (rate.signum()>0) {
            cg=tax.multiply(cgRate).divide(rate,2,RoundingMode.HALF_UP);
            sg=tax.subtract(cg);
        }
        return new TaxAmounts(taxable,cg,sg,ig,gross);
    }
    static BigDecimal roundToRupee(BigDecimal total) {
        return total.setScale(0,RoundingMode.HALF_UP).setScale(2,RoundingMode.UNNECESSARY);
    }
    static BigDecimal roundWithinMrp(BigDecimal total, BigDecimal mrpLimit) {
        if (total.signum()<0 || mrpLimit.signum()<0) throw bad("Invoice total or MRP ceiling is invalid.");
        BigDecimal rounded=roundToRupee(total);
        BigDecimal ceiling=mrpLimit.setScale(2,RoundingMode.HALF_UP);
        return rounded.min(ceiling);
    }
    static BigDecimal roundReturnWithinOriginalAmount(BigDecimal returnAmount) {
        if (returnAmount.signum()<0) throw bad("Return amount cannot be negative.");
        return roundToRupee(returnAmount).min(returnAmount.setScale(2,RoundingMode.HALF_UP));
    }
    static BigDecimal roundOff(BigDecimal total) {
        return roundToRupee(total).subtract(total).setScale(2,RoundingMode.HALF_UP);
    }
    static BigDecimal proportionalAmount(BigDecimal total, BigDecimal alreadyAllocated,
                                         BigDecimal quantity, BigDecimal soldQuantity) {
        if (total.signum()<0 || alreadyAllocated.signum()<0 || quantity.signum()<=0
                || soldQuantity.signum()<=0 || alreadyAllocated.add(quantity).compareTo(soldQuantity)>0) {
            throw bad("Return amount allocation is invalid.");
        }
        BigDecimal before=total.multiply(alreadyAllocated).divide(soldQuantity,2,RoundingMode.HALF_UP);
        BigDecimal after=total.multiply(alreadyAllocated.add(quantity)).divide(soldQuantity,2,RoundingMode.HALF_UP);
        return after.subtract(before);
    }
    static LocalDate businessDate(Instant instant) {
        return instant.atZone(BUSINESS_ZONE).toLocalDate();
    }
    private static LocalDate businessDate() {
        return LocalDate.now(BUSINESS_ZONE);
    }
    private static BigDecimal positive(Map<String,Object> m,String key){BigDecimal v=amount(m,key,null);if(v==null||v.signum()<=0)throw bad(key+" must be greater than zero.");return v;}
    private static BigDecimal positiveOrZero(Map<String,Object> m,String key){BigDecimal v=amount(m,key,null);if(v==null||v.signum()<0)throw bad(key+" cannot be negative.");return v;}
    private static BigDecimal nonNegative(Map<String,Object> m,String key){BigDecimal v=amount(m,key,null);if(v==null||v.signum()<0)throw bad(key+" cannot be negative.");return v;}
    private static UUID uuid(Map<String,Object> m,String key){try{return UUID.fromString(required(m,key));}catch(IllegalArgumentException e){throw bad(key+" must be a valid identifier.");}}
    private static UUID optionalUuid(Map<String,Object> m,String key){String v=value(m,key);return v==null||v.isBlank()?null:UUID.fromString(v);}
    private static int integer(Map<String,Object> m,String key,int fallback){String v=value(m,key);return v==null||v.isBlank()?fallback:Integer.parseInt(v);}
    private static boolean bool(Map<String,Object> m,String key,boolean fallback){Object v=m.get(key);return v==null?fallback:Boolean.parseBoolean(String.valueOf(v));}
    @SuppressWarnings("unchecked") private static List<Map<String,Object>> objectList(Map<String,Object> m,String key){Object v=m.get(key);if(!(v instanceof List<?> list))return List.of();List<Map<String,Object>> out=new ArrayList<>();for(Object item:list){if(!(item instanceof Map<?,?> map))throw bad(key+" contains an invalid object.");Map<String,Object> typed=new LinkedHashMap<>();map.forEach((k,val)->typed.put(String.valueOf(k),val));out.add(typed);}return out;}
    private static LocalDate dateOrNull(Map<String,Object> m,String key){String v=value(m,key);return v==null||v.isBlank()?null:LocalDate.parse(v);}
    private static LocalDate dateOrDefault(Map<String,Object> m,String key,LocalDate fallback){LocalDate d=dateOrNull(m,key);return d==null?fallback:d;}
    private static LocalDateTime dateTimeOrNull(Map<String,Object> m,String key){String v=value(m,key);return v==null||v.isBlank()?null:LocalDateTime.parse(v);}
    private static boolean isManagement(MarketFlowPrincipal actor){return actor.role()!=null && List.of("ADMIN","MANAGER").contains(actor.role().name());}
    private static ResponseStatusException bad(String message){return new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
    private static ResponseStatusException conflict(String message){return new ResponseStatusException(HttpStatus.CONFLICT,message);}
    private static UUID throwConflict(String message){throw conflict(message);}
    private record PoLine(UUID productId,BigDecimal quantity,BigDecimal unitCost,BigDecimal discount,BigDecimal taxRate,BigDecimal lineTotal){}
    record TaxAmounts(BigDecimal taxable,BigDecimal cgst,BigDecimal sgst,BigDecimal igst,BigDecimal lineTotal){}
    private record CheckoutLine(UUID productId,BigDecimal quantity,BigDecimal unitPrice,BigDecimal discount,BigDecimal taxable,BigDecimal taxRate,BigDecimal cgst,BigDecimal sgst,BigDecimal igst,BigDecimal lineTotal,Map<String,Object> product){}
    private record ShopSettingsValues(String storeName,String legalName,String gstin,String pan,String phone,String email,
                                      String addressLine1,String addressLine2,String city,String district,String state,
                                      String stateCode,String postalCode,String country,String currencyCode,String timeZone,
                                      String invoicePrefix,String purchasePrefix,String grnPrefix,String footerMessage,String logoUrl){}
}
