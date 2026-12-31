package com.marketflow.erp.returns;

import com.marketflow.erp.customers.CustomerEntity;
import com.marketflow.erp.sale.SaleEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SalesReturnRepository extends JpaRepository<SalesReturnEntity, UUID> {
    List<SalesReturnEntity> findByStatus(SalesReturnEntity.Status status);

    List<SalesReturnEntity> findByCustomer(CustomerEntity customer);

    List<SalesReturnEntity> findByOriginalSale(SaleEntity originalSale);

    List<SalesReturnEntity> findByReturnRequestedBy_AppUserId(UUID userId);

    List<SalesReturnEntity> findByApprovedBy_AppUserId(UUID userId);
}
