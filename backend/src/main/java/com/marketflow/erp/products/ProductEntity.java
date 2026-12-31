package com.marketflow.erp.products;

import com.marketflow.erp.catalog.BrandEntity;
import com.marketflow.erp.catalog.CategoryEntity;
import com.marketflow.erp.catalog.TaxRateEntity;
import com.marketflow.erp.catalog.UnitEntity;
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
@Table(name = "products", schema = "public")
public class ProductEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 64)
    private String sku;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(columnDefinition = "text")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private CategoryEntity category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "brand_id")
    private BrandEntity brand;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "unit_id", nullable = false)
    private UnitEntity unit;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tax_rate_id")
    private TaxRateEntity taxRate;

    @Column(name = "hsn_code", length = 16)
    private String hsnCode;

    @Column(name = "purchase_cost", nullable = false, precision = 14, scale = 2)
    private BigDecimal purchaseCost;

    @Column(name = "selling_price", nullable = false, precision = 14, scale = 2)
    private BigDecimal sellingPrice;

    @Column(precision = 14, scale = 2)
    private BigDecimal mrp;

    @Column(name = "reorder_level", nullable = false, precision = 14, scale = 3)
    private BigDecimal reorderLevel;

    @Column(name = "target_stock", precision = 14, scale = 3)
    private BigDecimal targetStock;

    @Column(name = "track_batch", nullable = false)
    private boolean trackBatch;

    @Column(name = "track_expiry", nullable = false)
    private boolean trackExpiry;

    @Column(name = "is_weighable", nullable = false)
    private boolean weighable;

    @Column(name = "allow_price_override", nullable = false)
    private boolean allowPriceOverride;

    @Column(name = "image_url", columnDefinition = "text")
    private String imageUrl;

    @Column(name = "is_active", nullable = false)
    private boolean active;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private AppUserEntity createdBy;

    @Column(name = "pack_size_text", length = 80)
    private String packSizeText;

    @Column(name = "catalog_status", nullable = false, length = 24)
    private String catalogStatus = "REVIEW_REQUIRED";

    @Column(name = "catalog_import_batch_id")
    private UUID catalogImportBatchId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ProductEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() { Instant now = Instant.now(); createdAt = now; updatedAt = now; }

    @jakarta.persistence.PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public CategoryEntity getCategory() { return category; }
    public void setCategory(CategoryEntity category) { this.category = category; }
    public BrandEntity getBrand() { return brand; }
    public void setBrand(BrandEntity brand) { this.brand = brand; }
    public UnitEntity getUnit() { return unit; }
    public void setUnit(UnitEntity unit) { this.unit = unit; }
    public TaxRateEntity getTaxRate() { return taxRate; }
    public void setTaxRate(TaxRateEntity taxRate) { this.taxRate = taxRate; }
    public String getHsnCode() { return hsnCode; }
    public void setHsnCode(String hsnCode) { this.hsnCode = hsnCode; }
    public BigDecimal getPurchaseCost() { return purchaseCost; }
    public void setPurchaseCost(BigDecimal purchaseCost) { this.purchaseCost = purchaseCost; }
    public BigDecimal getSellingPrice() { return sellingPrice; }
    public void setSellingPrice(BigDecimal sellingPrice) { this.sellingPrice = sellingPrice; }
    public BigDecimal getMrp() { return mrp; }
    public void setMrp(BigDecimal mrp) { this.mrp = mrp; }
    public BigDecimal getReorderLevel() { return reorderLevel; }
    public void setReorderLevel(BigDecimal reorderLevel) { this.reorderLevel = reorderLevel; }
    public BigDecimal getTargetStock() { return targetStock; }
    public void setTargetStock(BigDecimal targetStock) { this.targetStock = targetStock; }
    public boolean isTrackBatch() { return trackBatch; }
    public void setTrackBatch(boolean trackBatch) { this.trackBatch = trackBatch; }
    public boolean isTrackExpiry() { return trackExpiry; }
    public void setTrackExpiry(boolean trackExpiry) { this.trackExpiry = trackExpiry; }
    public boolean isWeighable() { return weighable; }
    public void setWeighable(boolean weighable) { this.weighable = weighable; }
    public boolean isAllowPriceOverride() { return allowPriceOverride; }
    public void setAllowPriceOverride(boolean allowPriceOverride) { this.allowPriceOverride = allowPriceOverride; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public AppUserEntity getCreatedBy() { return createdBy; }
    public void setCreatedBy(AppUserEntity createdBy) { this.createdBy = createdBy; }
    public String getPackSizeText() { return packSizeText; }
    public void setPackSizeText(String packSizeText) { this.packSizeText = packSizeText; }
    public String getCatalogStatus() { return catalogStatus; }
    public void setCatalogStatus(String catalogStatus) { this.catalogStatus = catalogStatus; }
    public UUID getCatalogImportBatchId() { return catalogImportBatchId; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
