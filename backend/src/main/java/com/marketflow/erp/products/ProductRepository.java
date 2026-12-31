package com.marketflow.erp.products;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<ProductEntity, UUID> {
    boolean existsBySkuIgnoreCase(String sku);

    @EntityGraph(attributePaths = {"category", "brand", "unit", "taxRate"})
    @Query("""
        SELECT p FROM ProductEntity p
        WHERE (:search IS NULL OR :search = '' OR
               LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR
               LOWER(p.sku) LIKE LOWER(CONCAT('%', :search, '%')) OR
               EXISTS (SELECT b.id FROM ProductBarcodeEntity b WHERE b.product = p AND LOWER(b.barcode) LIKE LOWER(CONCAT('%', :search, '%'))))
          AND (:categoryId IS NULL OR p.category.id = :categoryId)
          AND (:active IS NULL OR p.active = :active)
        ORDER BY p.name ASC
        """)
    Page<ProductEntity> searchProducts(
            @Param("search") String search,
            @Param("categoryId") UUID categoryId,
            @Param("active") Boolean active,
            Pageable pageable);
}
