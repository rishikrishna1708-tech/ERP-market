package com.marketflow.erp.returns;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ReturnsDtos {
    private ReturnsDtos() {}

    public record SalesReturnDto(
            UUID id,
            String returnNumber,
            UUID customerId,
            UUID originalSaleId,
            BigDecimal subtotal,
            BigDecimal discountAmount,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            BigDecimal refundAmount,
            String status,
            String returnReason,
            String returnNotes,
            UUID requestedBy,
            Instant createdAt,
            UUID approvedBy,
            Instant approvedAt,
            Instant completedAt,
            Instant cancelledAt
    ) {}

    public record SalesReturnItemDto(
            UUID id,
            UUID returnId,
            UUID productId,
            Integer quantity,
            BigDecimal unitPrice,
            BigDecimal totalPrice,
            String reasonCode,
            String reasonNotes,
            String conditionOnReturn,
            Instant createdAt
    ) {}

    public record RefundTransactionDto(
            UUID id,
            UUID returnId,
            String refundNumber,
            BigDecimal amount,
            String refundMethod,
            BigDecimal pointsRedeemed,
            Instant transactionDate
    ) {}

    public record CreateReturnRequest(
            @NotNull UUID customerId,
            @NotNull UUID originalSaleId,
            @NotBlank String returnReason,
            String returnNotes,
            List<ReturnItem> returnItems
    ) {}

    public record ReturnItem(
            @NotNull UUID productId,
            @NotNull @Min(1) Integer quantity,
            SalesReturnItemEntity.ReasonCode reasonCode,
            String reasonNotes
    ) {}

    public record ApproveReturnRequest(
            @NotBlank String notes
    ) {}

    public record ProcessRefundRequest(
            @NotNull RefundTransactionEntity.RefundMethod refundMethod,
            String referenceNumber
    ) {}
}