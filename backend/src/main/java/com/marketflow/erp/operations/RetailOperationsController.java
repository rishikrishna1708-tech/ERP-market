package com.marketflow.erp.operations;

import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.security.Permission;
import com.marketflow.erp.security.RolePermissions;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class RetailOperationsController {
    private final RetailOperationsService service;

    public RetailOperationsController(RetailOperationsService service) { this.service = service; }

    @GetMapping("/inventory/workspace")
    @PreAuthorize("hasAuthority('PERM_INVENTORY_VIEW')")
    public Map<String,Object> inventory() { return service.inventoryWorkspace(); }

    @PostMapping("/inventory/adjustments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_INVENTORY_MANAGE')")
    public Map<String,Object> adjustInventory(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.postAdjustment(body,actor);
    }

    @GetMapping("/inventory/stock-counts")
    @PreAuthorize("hasAuthority('PERM_INVENTORY_VIEW')")
    public List<Map<String,Object>> stockCounts() { return service.stockCounts(); }

    @PostMapping("/inventory/stock-counts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_INVENTORY_MANAGE')")
    public Map<String,Object> createStockCount(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createStockCount(body,actor);
    }

    @PostMapping("/inventory/stock-counts/{id}/apply")
    @PreAuthorize("hasAuthority('PERM_INVENTORY_MANAGE')")
    public Map<String,Object> applyStockCount(@PathVariable UUID id, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.applyStockCount(id,actor);
    }

    @GetMapping("/suppliers")
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_VIEW')")
    public List<Map<String,Object>> suppliers(@RequestParam(required=false) String search) { return service.suppliers(search); }

    @GetMapping("/suppliers/{id}/history")
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_VIEW')")
    public List<Map<String,Object>> supplierHistory(@PathVariable UUID id) { return service.supplierHistory(id); }

    @PostMapping("/suppliers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_MANAGE')")
    public Map<String,Object> createSupplier(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createSupplier(body,actor);
    }

    @PutMapping("/suppliers/{id}")
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_MANAGE')")
    public Map<String,Object> updateSupplier(@PathVariable UUID id, @RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.updateSupplier(id,body,actor);
    }

    @GetMapping("/purchases/orders")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_VIEW')")
    public List<Map<String,Object>> purchaseOrders(@RequestParam(required=false) String status) { return service.purchaseOrders(status); }

    @PostMapping("/purchases/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PURCHASE_CREATE')")
    public Map<String,Object> createPurchaseOrder(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createPurchaseOrder(body,actor);
    }

    @PostMapping("/purchases/orders/{id}/approve")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_APPROVE')")
    public Map<String,Object> approvePurchaseOrder(@PathVariable UUID id, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.approvePurchaseOrder(id,actor);
    }

    @GetMapping("/purchases/returns")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_VIEW')")
    public List<Map<String,Object>> purchaseReturns() { return service.purchaseReturns(); }

    @PostMapping("/purchases/returns")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PURCHASE_CREATE')")
    public Map<String,Object> createPurchaseReturn(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createPurchaseReturn(body,actor);
    }

    @PostMapping("/purchases/returns/{id}/approve")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_APPROVE')")
    public Map<String,Object> approvePurchaseReturn(@PathVariable UUID id, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.approvePurchaseReturn(id,actor);
    }

    @PostMapping("/purchases/returns/{id}/post")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_RECEIVE')")
    public Map<String,Object> postPurchaseReturn(@PathVariable UUID id, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.postPurchaseReturn(id,actor);
    }

    @GetMapping("/purchases/goods-receipts")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_VIEW')")
    public List<Map<String,Object>> goodsReceipts() { return service.goodsReceipts(); }

    @PostMapping("/purchases/goods-receipts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PURCHASE_RECEIVE')")
    public Map<String,Object> createGoodsReceipt(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createGoodsReceipt(body,actor);
    }

    @PostMapping("/purchases/goods-receipts/{id}/post")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_RECEIVE')")
    public Map<String,Object> postGoodsReceipt(@PathVariable UUID id, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.postGoodsReceipt(id,actor);
    }

    @GetMapping("/purchases/orders/{id}/items")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_VIEW')")
    public List<Map<String,Object>> purchaseOrderItems(@PathVariable UUID id) { return service.purchaseOrderItems(id); }

    @GetMapping("/purchases/return-batches/{supplierId}/{goodsReceiptId}/{productId}")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_CREATE')")
    public List<Map<String,Object>> purchaseReturnBatches(@PathVariable UUID supplierId,@PathVariable UUID goodsReceiptId,@PathVariable UUID productId) { return service.purchaseReturnBatches(supplierId,goodsReceiptId,productId); }

    @GetMapping("/purchases/bills")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_VIEW')")
    public List<Map<String,Object>> purchaseBills() { return service.purchaseBills(); }

    @GetMapping("/purchases/bills/{id}/items")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_VIEW')")
    public List<Map<String,Object>> purchaseBillItems(@PathVariable UUID id) { return service.purchaseBillItems(id); }

    @PostMapping("/purchases/bills")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PURCHASE_CREATE')")
    public Map<String,Object> createPurchaseBill(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createPurchaseBill(body,actor);
    }

    @GetMapping("/pos/shift")
    @PreAuthorize("hasAuthority('PERM_POS_ACCESS')")
    public Map<String,Object> openShift(@AuthenticationPrincipal MarketFlowPrincipal actor) { return service.openShift(actor); }

    @PostMapping("/pos/shift/open")
    @PreAuthorize("hasAuthority('PERM_POS_ACCESS')")
    public Map<String,Object> openCashierShift(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.openCashierShift(body,actor);
    }

    @PostMapping("/pos/shift/close")
    @PreAuthorize("hasAuthority('PERM_POS_ACCESS')")
    public Map<String,Object> closeCashierShift(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.closeCashierShift(body,actor);
    }

    @PostMapping("/pos/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_POS_ACCESS')")
    public Map<String,Object> checkout(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.checkout(body,actor);
    }

    @GetMapping("/sales")
    @PreAuthorize("hasAuthority('PERM_SALES_VIEW')")
    public List<Map<String,Object>> sales(
            @RequestParam(required=false) String search,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.sales(search,from,to);
    }

    @GetMapping("/sales/{id}/items")
    @PreAuthorize("hasAuthority('PERM_SALES_VIEW')")
    public List<Map<String,Object>> saleItems(@PathVariable UUID id) { return service.saleItems(id); }

    @GetMapping("/sales/returns")
    @PreAuthorize("hasAuthority('PERM_RETURNS_VIEW')")
    public List<Map<String,Object>> salesReturns(
            @RequestParam(required=false) String search,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.salesReturns(search,from,to);
    }

    @PostMapping("/sales/returns")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_RETURNS_CREATE')")
    public Map<String,Object> createSalesReturn(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createSalesReturn(body,actor);
    }

    @PostMapping("/sales/returns/{id}/approve")
    @PreAuthorize("hasAuthority('PERM_RETURNS_APPROVE')")
    public Map<String,Object> approveSalesReturn(@PathVariable UUID id, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.approveSalesReturn(id,actor);
    }

    @PostMapping("/sales/returns/{id}/refund")
    @PreAuthorize("hasAuthority('PERM_REFUND_PROCESS')")
    public Map<String,Object> refundSalesReturn(@PathVariable UUID id, @RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.processSalesReturnRefund(id,body,actor);
    }

    @GetMapping("/customers/dues")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_VIEW')")
    public List<Map<String,Object>> customerDues() { return service.customerDues(); }

    @GetMapping("/customers/{id}/sales")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_VIEW')")
    public List<Map<String,Object>> customerSales(@PathVariable UUID id) { return service.customerSales(id); }

    @GetMapping("/expense-categories")
    @PreAuthorize("hasAuthority('PERM_EXPENSE_VIEW') or hasAuthority('PERM_EXPENSE_MANAGE')")
    public List<Map<String,Object>> expenseCategories() { return service.expenseCategories(); }

    @PostMapping("/expense-categories")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_EXPENSE_MANAGE')")
    public Map<String,Object> createExpenseCategory(@RequestBody Map<String,Object> body,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createExpenseCategory(body,actor);
    }

    @PutMapping("/expense-categories/{id}")
    @PreAuthorize("hasAuthority('PERM_EXPENSE_MANAGE')")
    public Map<String,Object> updateExpenseCategory(@PathVariable UUID id,@RequestBody Map<String,Object> body,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.updateExpenseCategory(id,body,actor);
    }

    @GetMapping("/expenses")
    @PreAuthorize("hasAuthority('PERM_EXPENSE_VIEW')")
    public List<Map<String,Object>> expenses(@RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
                                             @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.expenses(from,to);
    }

    @PostMapping("/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_EXPENSE_MANAGE')")
    public Map<String,Object> createExpense(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createExpense(body,actor);
    }

    @GetMapping("/accounts")
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_VIEW')")
    public List<Map<String,Object>> accounts() { return service.accounts(); }

    @PostMapping("/accounts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_MANAGE')")
    public Map<String,Object> createFinancialAccount(@RequestBody Map<String,Object> body,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createFinancialAccount(body,actor);
    }

    @PutMapping("/accounts/{id}")
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_MANAGE')")
    public Map<String,Object> updateFinancialAccount(@PathVariable UUID id,@RequestBody Map<String,Object> body,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.updateFinancialAccount(id,body,actor);
    }

    @GetMapping("/accounts/transactions")
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_VIEW')")
    public List<Map<String,Object>> transactions(@RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
                                                 @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.accountTransactions(from,to);
    }

    @PostMapping("/accounts/supplier-payments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_MANAGE')")
    public Map<String,Object> supplierPayment(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.supplierPayment(body,actor);
    }

    @PostMapping("/accounts/customer-collections")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_MANAGE')")
    public Map<String,Object> customerCollection(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.customerCollection(body,actor);
    }

    @PostMapping("/accounts/transfers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_MANAGE')")
    public Map<String,Object> accountTransfer(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.accountTransfer(body,actor);
    }

    @PostMapping("/accounts/reconciliations")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_ACCOUNTS_MANAGE')")
    public Map<String,Object> reconciliation(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.reconcileAccount(body,actor);
    }

    @GetMapping("/reports/{type}")
    @PreAuthorize("hasAuthority('PERM_REPORTS_VIEW')")
    public Map<String,Object> report(@PathVariable String type,
                                     @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
                                     @AuthenticationPrincipal MarketFlowPrincipal actor) {
        if (List.of("profit-loss", "profit_loss", "gst", "tax").contains(type.toLowerCase(java.util.Locale.ROOT))
                && !RolePermissions.has(actor.role(), Permission.REPORTS_FINANCIAL_VIEW)) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN, "Financial report access is not permitted for this role.");
        }
        return service.report(type,from,to);
    }

    @GetMapping("/settings/shop")
    @PreAuthorize("hasRole('ADMIN') and hasAuthority('PERM_SETTINGS_MANAGE')")
    public Map<String,Object> settings() { return service.shopSettings(); }

    @PostMapping("/settings/shop/setup")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') and hasAuthority('PERM_SETTINGS_MANAGE')")
    public Map<String,Object> setupShop(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.initializeShopSettings(body,actor);
    }

    @PutMapping("/settings/shop")
    @PreAuthorize("hasRole('ADMIN') and hasAuthority('PERM_SETTINGS_MANAGE')")
    public Map<String,Object> saveSettings(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.saveShopSettings(body,actor);
    }

    @GetMapping("/staff/attendance")
    @PreAuthorize("hasAuthority('PERM_STAFF_ATTENDANCE_MANAGE') or hasAuthority('PERM_STAFF_VIEW')")
    public List<Map<String,Object>> attendance(@RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
                                               @RequestParam @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.attendance(from,to);
    }

    @PostMapping("/staff/attendance")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_STAFF_ATTENDANCE_MANAGE')")
    public Map<String,Object> markAttendance(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.markAttendance(body,actor);
    }

    @PostMapping("/staff/shifts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_STAFF_ATTENDANCE_MANAGE')")
    public Map<String,Object> scheduleShift(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createStaffShift(body,actor);
    }

    @GetMapping("/staff/payroll")
    @PreAuthorize("hasAuthority('PERM_PAYROLL_MANAGE')")
    public Map<String,Object> payroll() { return service.payroll(); }

    @PostMapping("/staff/payroll/periods")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PAYROLL_MANAGE')")
    public Map<String,Object> createPayrollPeriod(@RequestBody Map<String,Object> body, @AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.createPayrollPeriod(body,actor);
    }

    @PutMapping("/staff/payroll/records/{id}")
    @PreAuthorize("hasAuthority('PERM_PAYROLL_MANAGE')")
    public Map<String,Object> updatePayrollRecord(@PathVariable UUID id,@RequestBody Map<String,Object> body,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.updatePayrollRecord(id,body,actor);
    }

    @PostMapping("/staff/payroll/records/{id}/approve")
    @PreAuthorize("hasAuthority('PERM_PAYROLL_MANAGE')")
    public Map<String,Object> approvePayrollRecord(@PathVariable UUID id,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.approvePayrollRecord(id,actor);
    }

    @PostMapping("/staff/payroll/records/{id}/pay")
    @PreAuthorize("hasAuthority('PERM_PAYROLL_MANAGE')")
    public Map<String,Object> payPayrollRecord(@PathVariable UUID id,@RequestBody Map<String,Object> body,@AuthenticationPrincipal MarketFlowPrincipal actor) {
        return service.payPayrollRecord(id,body,actor);
    }
}
