package com.marketflow.erp.products;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductBarcodeRepository extends JpaRepository<ProductBarcodeEntity, UUID> {
    boolean existsByBarcode(String barcode);
    Optional<ProductBarcodeEntity> findByProduct_IdAndPrimaryTrue(UUID productId);
    Optional<ProductBarcodeEntity> findByBarcode(String barcode);
    List<ProductBarcodeEntity> findByProduct_IdInAndPrimaryTrue(Collection<UUID> productIds);
}
