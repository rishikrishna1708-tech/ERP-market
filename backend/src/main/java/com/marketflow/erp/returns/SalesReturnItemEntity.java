package com.marketflow.erp.returns;

import com.marketflow.erp.products.ProductEntity;
import com.marketflow.erp.staff.StaffProfileEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import org.hibernate.annotations.ColumnDefault;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@jakarta.persistence.Table(name = "sales_return_items", schema = "public")
public class SalesReturnItemEntity {
    public enum ReasonCode {
        DEFECTIVE, WRONG_PURCHASE, NO_LONGER_WANTED, SEASONAL_RETURN, OTHER
    }

    public enum Condition {
        NEW, USED, DEFECTIVE, DAMAGED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "return_id")
    private SalesReturnEntity salesReturn;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private ProductEntity product;

    @Column(name = "batch_id")
    private UUID batchId;

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "unit_price", nullable = false, precision = 15, scale = 2)
    private BigDecimal unitPrice;

    @Column(name = "total_price", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalPrice;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason_code", nullable = false, length = 50)
    private ReasonCode reasonCode;

    @Column(columnDefinition = "text")
    private String reasonNotes;

    @Enumerated(EnumType.STRING)
    @Column(name = "condition_on_return", nullable = false, length = 50)
    @ColumnDefault("'NEW'")
    private Condition conditionOnReturn = Condition.NEW;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "inspected_by")
    private StaffProfileEntity inspectedBy;

    protected SalesReturnItemEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public SalesReturnEntity getSalesReturn() { return salesReturn; }
    public void setSalesReturn(SalesReturnEntity salesReturn) { this.salesReturn = salesReturn; }
    public ProductEntity getProduct() { return product; }
    public void setProduct(ProductEntity product) { this.product = product; }
    public UUID getBatchId() { return batchId; }
    public void setBatchId(UUID batchId) { this.batchId = batchId; }
    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }
    public BigDecimal getUnitPrice() { return unitPrice; }
    public void setUnitPrice(BigDecimal unitPrice) { this.unitPrice = unitPrice; }
    public BigDecimal getTotalPrice() { return totalPrice; }
    public void setTotalPrice(BigDecimal totalPrice) { this.totalPrice = totalPrice; }
    public ReasonCode getReasonCode() { return reasonCode; }
    public void setReasonCode(ReasonCode reasonCode) { this.reasonCode = reasonCode; }
    public String getReasonNotes() { return reasonNotes; }
    public void setReasonNotes(String reasonNotes) { this.reasonNotes = reasonNotes; }
    public Condition getConditionOnReturn() { return conditionOnReturn; }
    public void setConditionOnReturn(Condition conditionOnReturn) { this.conditionOnReturn = conditionOnReturn; }
    public Instant getCreatedAt() { return createdAt; }
    public StaffProfileEntity getInspectedBy() { return inspectedBy; }
    public void setInspectedBy(StaffProfileEntity inspectedBy) { this.inspectedBy = inspectedBy; }
}
