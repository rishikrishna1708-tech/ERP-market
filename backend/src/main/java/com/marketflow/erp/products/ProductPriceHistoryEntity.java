package com.marketflow.erp.products;

import com.marketflow.erp.users.AppUserEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "product_price_history", schema = "public")
public class ProductPriceHistoryEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private ProductEntity product;

    @Column(name = "change_type", nullable = false, length = 24)
    private String changeType;

    @Column(name = "old_purchase_cost", precision = 14, scale = 2)
    private BigDecimal oldPurchaseCost;
    @Column(name = "new_purchase_cost", precision = 14, scale = 2)
    private BigDecimal newPurchaseCost;
    @Column(name = "old_selling_price", precision = 14, scale = 2)
    private BigDecimal oldSellingPrice;
    @Column(name = "new_selling_price", precision = 14, scale = 2)
    private BigDecimal newSellingPrice;
    @Column(name = "old_mrp", precision = 14, scale = 2)
    private BigDecimal oldMrp;
    @Column(name = "new_mrp", precision = 14, scale = 2)
    private BigDecimal newMrp;

    @Column(name = "effective_at", nullable = false)
    private Instant effectiveAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by")
    private AppUserEntity changedBy;

    @Column(columnDefinition = "text")
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected ProductPriceHistoryEntity() { }

    public ProductPriceHistoryEntity(ProductEntity product, String changeType,
                                     BigDecimal oldPurchaseCost, BigDecimal newPurchaseCost,
                                     BigDecimal oldSellingPrice, BigDecimal newSellingPrice,
                                     BigDecimal oldMrp, BigDecimal newMrp,
                                     AppUserEntity changedBy, String note) {
        this.product = product; this.changeType = changeType;
        this.oldPurchaseCost = oldPurchaseCost; this.newPurchaseCost = newPurchaseCost;
        this.oldSellingPrice = oldSellingPrice; this.newSellingPrice = newSellingPrice;
        this.oldMrp = oldMrp; this.newMrp = newMrp; this.changedBy = changedBy; this.note = note;
    }

    @jakarta.persistence.PrePersist
    void onCreate() { Instant now = Instant.now(); effectiveAt = now; createdAt = now; }

    public UUID getId() { return id; }
    public String getChangeType() { return changeType; }
    public BigDecimal getOldPurchaseCost() { return oldPurchaseCost; }
    public BigDecimal getNewPurchaseCost() { return newPurchaseCost; }
    public BigDecimal getOldSellingPrice() { return oldSellingPrice; }
    public BigDecimal getNewSellingPrice() { return newSellingPrice; }
    public BigDecimal getOldMrp() { return oldMrp; }
    public BigDecimal getNewMrp() { return newMrp; }
    public Instant getEffectiveAt() { return effectiveAt; }
    public AppUserEntity getChangedBy() { return changedBy; }
    public String getNote() { return note; }
}
