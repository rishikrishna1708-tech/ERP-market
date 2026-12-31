package com.marketflow.erp.products;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "product_barcodes", schema = "public")
public class ProductBarcodeEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private ProductEntity product;

    @Column(nullable = false, unique = true, length = 64)
    private String barcode;

    @Column(name = "barcode_type", nullable = false, length = 24)
    private String barcodeType;

    @Column(name = "is_primary", nullable = false)
    private boolean primary;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected ProductBarcodeEntity() { }
    public ProductBarcodeEntity(ProductEntity product, String barcode, String barcodeType, boolean primary) {
        this.product = product; this.barcode = barcode; this.barcodeType = barcodeType; this.primary = primary;
    }
    @jakarta.persistence.PrePersist
    void onCreate() { createdAt = Instant.now(); }
    public UUID getId() { return id; }
    public ProductEntity getProduct() { return product; }
    public String getBarcode() { return barcode; }
    public void setBarcode(String barcode) { this.barcode = barcode; }
    public String getBarcodeType() { return barcodeType; }
    public void setBarcodeType(String barcodeType) { this.barcodeType = barcodeType; }
    public boolean isPrimary() { return primary; }
    public void setPrimary(boolean primary) { this.primary = primary; }
}
