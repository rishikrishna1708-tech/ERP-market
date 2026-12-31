package com.marketflow.erp.returns;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface RefundTransactionRepository extends JpaRepository<RefundTransactionEntity, UUID> {
    List<RefundTransactionEntity> findByRefundMethod(RefundTransactionEntity.RefundMethod refundMethod);
    List<RefundTransactionEntity> findByProcessedBy(UUID processedBy);
    List<RefundTransactionEntity> findByTransactionDateBetween(Instant start, Instant end);
    java.util.Optional<RefundTransactionEntity> findByRefundNumber(String refundNumber);
    List<RefundTransactionEntity> findByReversedFalse();

    @Query("SELECT rt FROM RefundTransactionEntity rt " +
           "JOIN SalesReturnEntity sr ON rt.returnId = sr.id " +
           "WHERE sr.customer.id = :customerId")
    List<RefundTransactionEntity> findByCustomerId(@Param("customerId") UUID customerId);

    @Query("SELECT rt FROM RefundTransactionEntity rt " +
           "JOIN SalesReturnEntity sr ON rt.returnId = sr.id " +
           "WHERE sr.customer.id = :customerId AND rt.reversed = false")
    List<RefundTransactionEntity> findByCustomerIdAndReversedFalse(@Param("customerId") UUID customerId);
}
