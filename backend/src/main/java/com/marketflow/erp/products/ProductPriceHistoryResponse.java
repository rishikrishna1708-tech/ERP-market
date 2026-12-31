package com.marketflow.erp.products;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ProductPriceHistoryResponse(
        UUID id,
        String changeType,
        BigDecimal oldPurchaseCost,
        BigDecimal newPurchaseCost,
        BigDecimal oldSellingPrice,
        BigDecimal newSellingPrice,
        BigDecimal oldMrp,
        BigDecimal newMrp,
        Instant effectiveAt,
        String changedBy,
        String note
) { }
