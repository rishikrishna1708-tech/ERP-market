package com.marketflow.erp.returns;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SalesReturnItemRepository extends JpaRepository<SalesReturnItemEntity, UUID> {
    List<SalesReturnItemEntity> findBySalesReturnId(UUID returnId);

    List<SalesReturnItemEntity> findByProductId(UUID productId);

    void deleteBySalesReturnId(UUID returnId);
}
