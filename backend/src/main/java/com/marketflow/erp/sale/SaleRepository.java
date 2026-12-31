package com.marketflow.erp.sale;

import com.marketflow.erp.customers.CustomerEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SaleRepository extends JpaRepository<SaleEntity, UUID> {
    Optional<SaleEntity> findByInvoiceNumber(String invoiceNumber);

    List<SaleEntity> findByCustomerId(UUID customerId);

    List<SaleEntity> findByStatus(SaleEntity.Status status);

    List<SaleEntity> findBySaleAtBetween(Instant start, Instant end);

    List<SaleEntity> findByCreatedBy(UUID createdBy);
}