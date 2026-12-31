package com.marketflow.erp.products;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;

public record ProductRequest(
        @NotBlank @Size(max = 64) String sku,
        @NotBlank @Size(max = 180) String name,
        String description,
        @NotNull UUID categoryId,
        UUID brandId,
        @NotNull UUID unitId,
        UUID taxRateId,
        @Size(max = 16) String hsnCode,
        @NotNull @DecimalMin("0.00") BigDecimal purchaseCost,
        @NotNull @DecimalMin("0.00") BigDecimal sellingPrice,
        @DecimalMin("0.00") BigDecimal mrp,
        @NotNull @DecimalMin("0.00") BigDecimal reorderLevel,
        @DecimalMin("0.00") BigDecimal targetStock,
        boolean trackBatch,
        boolean trackExpiry,
        boolean weighable,
        boolean allowPriceOverride,
        @Size(max = 80) String packSizeText,
        @Size(max = 2000) String imageUrl,
        @Size(max = 64) String barcode,
        @Size(max = 24) String barcodeType,
        Boolean active
) {
    @AssertTrue(message = "MRP cannot be lower than the selling price.")
    public boolean isMrpAtLeastSellingPrice() {
        return mrp == null || sellingPrice == null || mrp.compareTo(sellingPrice) >= 0;
    }
}
