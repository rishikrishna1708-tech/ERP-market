package com.marketflow.erp.products;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ProductResponse(
        UUID id,
        String sku,
        String barcode,
        String barcodeType,
        String name,
        String description,
        UUID categoryId,
        String categoryName,
        UUID brandId,
        String brandName,
        UUID unitId,
        String unitName,
        String unitSymbol,
        boolean allowsFractional,
        int decimalPlaces,
        UUID taxRateId,
        String taxRateName,
        BigDecimal gstRate,
        String hsnCode,
        BigDecimal purchaseCost,
        BigDecimal sellingPrice,
        BigDecimal mrp,
        BigDecimal reorderLevel,
        BigDecimal targetStock,
        boolean trackBatch,
        boolean trackExpiry,
        boolean weighable,
        boolean allowPriceOverride,
        String packSizeText,
        String imageUrl,
        String catalogStatus,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) { }
