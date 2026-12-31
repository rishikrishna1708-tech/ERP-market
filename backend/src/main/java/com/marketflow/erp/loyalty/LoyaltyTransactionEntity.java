package com.marketflow.erp.loyalty;

import com.marketflow.erp.customers.CustomerEntity;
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
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.ColumnDefault;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "loyalty_transactions", schema = "public",
       uniqueConstraints = @UniqueConstraint(columnNames = {"membership_id", "created_at"}))
public class LoyaltyTransactionEntity {
    public enum TransactionType {
        EARNED, REDEEMED, ADJUSTMENT
    }

    public enum ReferenceType {
        SALE, SALE_RETURN
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "membership_id", nullable = false)
    private LoyaltyMembershipEntity membership;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false, length = 20)
    private TransactionType transactionType;

    @Column(name = "points_amount", nullable = false)
    private Integer pointsAmount;

    @Column(name = "reference_id")
    private UUID referenceId;

    @Enumerated(EnumType.STRING)
    @Column(name = "reference_type", length = 20)
    private ReferenceType referenceType;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "balance_after", nullable = false)
    private Integer balanceAfter;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private StaffProfileEntity createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected LoyaltyTransactionEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public LoyaltyMembershipEntity getMembership() { return membership; }
    public void setMembership(LoyaltyMembershipEntity membership) { this.membership = membership; }
    public TransactionType getTransactionType() { return transactionType; }
    public void setTransactionType(TransactionType transactionType) { this.transactionType = transactionType; }
    public Integer getPointsAmount() { return pointsAmount; }
    public void setPointsAmount(Integer pointsAmount) { this.pointsAmount = pointsAmount; }
    public UUID getReferenceId() { return referenceId; }
    public void setReferenceId(UUID referenceId) { this.referenceId = referenceId; }
    public ReferenceType getReferenceType() { return referenceType; }
    public void setReferenceType(ReferenceType referenceType) { this.referenceType = referenceType; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Integer getBalanceAfter() { return balanceAfter; }
    public void setBalanceAfter(Integer balanceAfter) { this.balanceAfter = balanceAfter; }
    public StaffProfileEntity getCreatedBy() { return createdBy; }
    public void setCreatedBy(StaffProfileEntity createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
}
