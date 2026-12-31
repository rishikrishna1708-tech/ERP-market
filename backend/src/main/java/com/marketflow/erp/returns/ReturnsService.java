package com.marketflow.erp.returns;

import com.marketflow.erp.audit.AuditLogService;
import com.marketflow.erp.customers.CustomerEntity;
import com.marketflow.erp.customers.CustomerRepository;
import com.marketflow.erp.products.ProductEntity;
import com.marketflow.erp.products.ProductRepository;
import com.marketflow.erp.sale.SaleEntity;
import com.marketflow.erp.sale.SaleRepository;
import com.marketflow.erp.security.MarketFlowPrincipal;
import com.marketflow.erp.staff.StaffProfileEntity;
import com.marketflow.erp.staff.StaffProfileRepository;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.marketflow.erp.returns.ReturnsDtos.*;

@Service
@Profile("legacy-compat")
public class ReturnsService {
    private final SalesReturnRepository returnRepo;
    private final SalesReturnItemRepository returnItemRepo;
    private final ReturnApprovalRepository approvalRepo;
    private final RefundTransactionRepository refundRepo;
    private final RefundAuditLogRepository refundAuditRepo;
    private final ProductRepository productRepo;
    private final CustomerRepository customerRepo;
    private final SaleRepository saleRepo;
    private final StaffProfileRepository staffProfileRepo;
    private final AuditLogService auditLog;

    public ReturnsService(SalesReturnRepository returnRepo,
                          SalesReturnItemRepository returnItemRepo,
                          ReturnApprovalRepository approvalRepo,
                          RefundTransactionRepository refundRepo,
                          RefundAuditLogRepository refundAuditRepo,
                          ProductRepository productRepo,
                          CustomerRepository customerRepo,
                          SaleRepository saleRepo,
                          StaffProfileRepository staffProfileRepo,
                          AuditLogService auditLog) {
        this.returnRepo = returnRepo;
        this.returnItemRepo = returnItemRepo;
        this.approvalRepo = approvalRepo;
        this.refundRepo = refundRepo;
        this.refundAuditRepo = refundAuditRepo;
        this.productRepo = productRepo;
        this.customerRepo = customerRepo;
        this.saleRepo = saleRepo;
        this.staffProfileRepo = staffProfileRepo;
        this.auditLog = auditLog;
    }

    @Transactional(readOnly = true)
    public List<SalesReturnDto> listReturns(String status, UUID customerId, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 50));

        List<SalesReturnEntity> returns;
        if (customerId != null) {
            CustomerEntity customer = customerRepo.findById(customerId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));
            returns = returnRepo.findByCustomer(customer);
        } else if (status != null && !status.isBlank()) {
            returns = returnRepo.findByStatus(SalesReturnEntity.Status.valueOf(status.toUpperCase()));
        } else {
            returns = returnRepo.findAll().stream()
                    .sorted((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()))
                    .collect(Collectors.toList());
        }

        return returns.stream()
                .skip((long) safePage * safeSize)
                .limit(safeSize)
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public SalesReturnDto createReturn(CreateReturnRequest request, MarketFlowPrincipal actor) {
        CustomerEntity customer = customerRepo.findById(request.customerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found."));

        SaleEntity originalSale = saleRepo.findById(request.originalSaleId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Original sale not found."));

        StaffProfileEntity requester = staffProfileRepo.findByAppUserId(actor.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff profile not found."));

        SalesReturnEntity salesReturn = new SalesReturnEntity();
        salesReturn.setCustomer(customer);
        salesReturn.setOriginalSale(originalSale);
        salesReturn.setReturnReason(request.returnReason());
        salesReturn.setReturnNotes(request.returnNotes());
        salesReturn.setStatus(SalesReturnEntity.Status.PENDING);
        salesReturn.setReturnRequestedBy(requester);

        // Calculate return amounts from original sale
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal discountAmount = BigDecimal.ZERO;
        BigDecimal taxAmount = BigDecimal.ZERO;

        java.util.List<ReturnItem> itemsToReturn = request.returnItems() != null ? request.returnItems() : List.of();

        for (ReturnItem item : itemsToReturn) {
            ProductEntity product = productRepo.findById(item.productId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Product not found: " + item.productId()));

            BigDecimal lineTotal = product.getSellingPrice().multiply(BigDecimal.valueOf(item.quantity()));
            subtotal = subtotal.add(lineTotal);
        }

        salesReturn.setSubtotal(subtotal);
        salesReturn.setDiscountAmount(discountAmount);
        salesReturn.setTaxAmount(taxAmount);
        salesReturn.setTotalAmount(subtotal.add(discountAmount).add(taxAmount));
        salesReturn.setRefundAmount(BigDecimal.ZERO);

        SalesReturnEntity saved = returnRepo.save(salesReturn);

        // Create return items
        for (ReturnItem item : itemsToReturn) {
            SalesReturnItemEntity returnItem = new SalesReturnItemEntity();
            returnItem.setSalesReturn(saved);
            ProductEntity product = productRepo.findById(item.productId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
            returnItem.setProduct(product);
            returnItem.setQuantity(item.quantity());
            returnItem.setUnitPrice(product.getSellingPrice());
            returnItem.setTotalPrice(returnItem.getUnitPrice().multiply(BigDecimal.valueOf(item.quantity())));
            returnItem.setReasonCode(item.reasonCode());
            returnItem.setReasonNotes(item.reasonNotes());
            returnItemRepo.save(returnItem);
        }

        auditLog.record(actor.userId(), "SALES_RETURN_CREATED", "RETURNS", saved.getId(), null,
                Map.of("customerId", customer.getId(), "totalAmount", subtotal));

        return toDto(saved);
    }

    @Transactional
    public SalesReturnDto approveReturn(UUID returnId, ApproveReturnRequest request, MarketFlowPrincipal actor) {
        SalesReturnEntity salesReturn = returnRepo.findById(returnId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Return not found."));

        if (salesReturn.getStatus() != SalesReturnEntity.Status.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Return is not pending approval.");
        }

        StaffProfileEntity approver = staffProfileRepo.findByAppUserId(actor.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff profile not found."));

        ReturnApprovalEntity approval = new ReturnApprovalEntity();
        approval.setSalesReturn(salesReturn);
        approval.setApprover(approver);
        approval.setApprovalStatus(ReturnApprovalEntity.ApprovalStatus.APPROVED);
        approval.setApprovalNotes(request.notes());

        ReturnApprovalEntity savedApproval = approvalRepo.save(approval);

        salesReturn.setStatus(SalesReturnEntity.Status.APPROVED);
        salesReturn.setApprovedBy(approver);
        salesReturn.setApprovedAt(Instant.now());
        returnRepo.save(salesReturn);

        auditLog.record(actor.userId(), "SALES_RETURN_APPROVED", "RETURNS", returnId, null,
                Map.of("status", "APPROVED", "notes", request.notes()));

        return toDto(salesReturn);
    }

    @Transactional
    public SalesReturnDto rejectReturn(UUID returnId, String notes, MarketFlowPrincipal actor) {
        SalesReturnEntity salesReturn = returnRepo.findById(returnId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Return not found."));

        if (salesReturn.getStatus() != SalesReturnEntity.Status.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Return is not pending approval.");
        }

        StaffProfileEntity rejector = staffProfileRepo.findByAppUserId(actor.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Staff profile not found."));

        ReturnApprovalEntity approval = new ReturnApprovalEntity();
        approval.setSalesReturn(salesReturn);
        approval.setApprover(rejector);
        approval.setApprovalStatus(ReturnApprovalEntity.ApprovalStatus.REJECTED);
        approval.setApprovalNotes(notes);
        approvalRepo.save(approval);

        salesReturn.setStatus(SalesReturnEntity.Status.REJECTED);
        returnRepo.save(salesReturn);

        auditLog.record(actor.userId(), "SALES_RETURN_REJECTED", "RETURNS", returnId, null,
                Map.of("status", "REJECTED", "notes", notes));

        return toDto(salesReturn);
    }

    @Transactional
    public RefundTransactionDto processRefund(UUID returnId, ProcessRefundRequest request, MarketFlowPrincipal actor) {
        SalesReturnEntity salesReturn = returnRepo.findById(returnId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Return not found."));

        if (salesReturn.getStatus() != SalesReturnEntity.Status.APPROVED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Return must be approved before refund processing.");
        }

        if (salesReturn.getRefundAmount().compareTo(BigDecimal.ZERO) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Refund already processed for this return.");
        }

        RefundTransactionEntity refund = new RefundTransactionEntity();
        refund.setReturnId(returnId);
        refund.setRefundNumber("RF-" + System.currentTimeMillis());
        refund.setAmount(salesReturn.getTotalAmount());
        refund.setRefundMethod(request.refundMethod());
        refund.setTransactionDate(Instant.now());
        refund.setProcessedBy(actor.userId());

        RefundTransactionEntity savedRefund = refundRepo.save(refund);

        salesReturn.setRefundAmount(savedRefund.getAmount());
        salesReturn.setStatus(SalesReturnEntity.Status.COMPLETED);
        returnRepo.save(salesReturn);

        // Log refund action
        RefundAuditLogEntity audit = new RefundAuditLogEntity();
        audit.setRefundTransactionId(savedRefund.getId());
        audit.setActionType(RefundAuditLogEntity.ActionType.CREATED);
        audit.setNewAmount(savedRefund.getAmount().toString());
        audit.setNotes("Refund processed for return " + returnId);
        audit.setPerformedBy(actor.userId());
        refundAuditRepo.save(audit);

        auditLog.record(actor.userId(), "REFUND_PROCESSED", "RETURNS", savedRefund.getId(), null,
                Map.of("amount", savedRefund.getAmount(), "method", savedRefund.getRefundMethod().name()));

        return toRefundDto(savedRefund);
    }

    @Transactional(readOnly = true)
    public SalesReturnDto getReturn(UUID returnId) {
        return returnRepo.findById(returnId)
                .map(this::toDto)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<SalesReturnItemDto> getReturnItems(UUID returnId) {
        return returnItemRepo.findBySalesReturnId(returnId)
                .stream()
                .map(this::toItemDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<RefundTransactionDto> getRefunds(UUID customerId, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 50));

        List<RefundTransactionEntity> refunds;
        if (customerId != null) {
            refunds = refundRepo.findByCustomerId(customerId);
        } else {
            refunds = refundRepo.findAll();
        }

        return refunds.stream()
                .skip((long) safePage * safeSize)
                .limit(safeSize)
                .map(this::toRefundDto)
                .collect(Collectors.toList());
    }

    private SalesReturnDto toDto(SalesReturnEntity e) {
        return new SalesReturnDto(
                e.getId(),
                e.getReturnNumber(),
                e.getCustomer() != null ? e.getCustomer().getId() : null,
                e.getOriginalSale() != null ? e.getOriginalSale().getId() : null,
                e.getSubtotal(),
                e.getDiscountAmount(),
                e.getTaxAmount(),
                e.getTotalAmount(),
                e.getRefundAmount(),
                e.getStatus().name(),
                e.getReturnReason(),
                e.getReturnNotes(),
                e.getReturnRequestedBy() != null ? e.getReturnRequestedBy().getId() : null,
                e.getCreatedAt(),
                e.getApprovedBy() != null ? e.getApprovedBy().getId() : null,
                e.getApprovedAt(),
                e.getCompletedAt(),
                e.getCancelledAt()
        );
    }

    private SalesReturnItemDto toItemDto(SalesReturnItemEntity e) {
        return new SalesReturnItemDto(
                e.getId(),
                e.getSalesReturn() != null ? e.getSalesReturn().getId() : null,
                e.getProduct() != null ? e.getProduct().getId() : null,
                e.getQuantity(),
                e.getUnitPrice(),
                e.getTotalPrice(),
                e.getReasonCode() != null ? e.getReasonCode().name() : null,
                e.getReasonNotes(),
                e.getConditionOnReturn() != null ? e.getConditionOnReturn().name() : "NEW",
                e.getCreatedAt()
        );
    }

    private RefundTransactionDto toRefundDto(RefundTransactionEntity e) {
        BigDecimal pointsRedeemed = e.getPointsRedeemed() != null ? e.getPointsRedeemed() : BigDecimal.ZERO;
        return new RefundTransactionDto(
                e.getId(),
                e.getReturnId(),
                e.getRefundNumber(),
                e.getAmount(),
                e.getRefundMethod() != null ? e.getRefundMethod().name() : null,
                pointsRedeemed,
                e.getTransactionDate()
        );
    }
}