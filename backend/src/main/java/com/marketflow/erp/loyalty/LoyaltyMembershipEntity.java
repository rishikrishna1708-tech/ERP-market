package com.marketflow.erp.loyalty;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.marketflow.erp.customers.CustomerEntity;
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
@Table(name = "loyalty_memberships", schema = "public",
       uniqueConstraints = @UniqueConstraint(columnNames = {"membership_number"}))
public class LoyaltyMembershipEntity {
    public enum MembershipStatus {
        ACTIVE, INACTIVE, SUSPENDED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private CustomerEntity customer;

    @Column(name = "membership_number", nullable = false, unique = true, length = 50)
    private String membershipNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tier_id")
    private LoyaltyTierEntity tier;

    @Column(name = "current_points", nullable = false)
    private Integer currentPoints = 0;

    @Column(name = "lifetime_points", nullable = false)
    private Integer lifetimePoints = 0;

    @Column(name = "total_earned", nullable = false)
    private Long totalEarned = 0L;

    @Column(name = "total_redeemed", nullable = false)
    private Long totalRedeemed = 0L;

    @Column(name = "enrollment_date", nullable = false)
    private Instant enrollmentDate;

    @Column(name = "last_activity_date")
    private Instant lastActivityDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @ColumnDefault("'ACTIVE'")
    private MembershipStatus status = MembershipStatus.ACTIVE;

    @Column(name = "is_active", nullable = false)
    @ColumnDefault("true")
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "enrolled_by")
    private StaffProfileEntity enrolledBy;

    @Column(name = "cancelled_by")
    private UUID cancelledBy;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(columnDefinition = "text")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected LoyaltyMembershipEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
        if (enrollmentDate == null) {
            enrollmentDate = now;
        }
        if (membershipNumber == null) {
            membershipNumber = "MEM" + System.currentTimeMillis();
        }
    }

    @jakarta.persistence.PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public void addPoints(int points) {
        this.currentPoints += points;
        this.lifetimePoints += points;
        this.totalEarned += points;
        this.lastActivityDate = Instant.now();
    }

    public boolean redeemPoints(int points) {
        if (this.currentPoints < points) {
            return false;
        }
        this.currentPoints -= points;
        this.totalRedeemed += points;
        this.lastActivityDate = Instant.now();
        return true;
    }

    public UUID getId() { return id; }
    public CustomerEntity getCustomer() { return customer; }
    public void setCustomer(CustomerEntity customer) { this.customer = customer; }
    public String getMembershipNumber() { return membershipNumber; }
    public void setMembershipNumber(String membershipNumber) { this.membershipNumber = membershipNumber; }
    public LoyaltyTierEntity getTier() { return tier; }
    public void setTier(LoyaltyTierEntity tier) { this.tier = tier; }
    public Integer getCurrentPoints() { return currentPoints; }
    public void setCurrentPoints(Integer currentPoints) { this.currentPoints = currentPoints; }
    public Integer getLifetimePoints() { return lifetimePoints; }
    public void setLifetimePoints(Integer lifetimePoints) { this.lifetimePoints = lifetimePoints; }
    public Long getTotalEarned() { return totalEarned; }
    public void setTotalEarned(Long totalEarned) { this.totalEarned = totalEarned; }
    public Long getTotalRedeemed() { return totalRedeemed; }
    public void setTotalRedeemed(Long totalRedeemed) { this.totalRedeemed = totalRedeemed; }
    public Instant getEnrollmentDate() { return enrollmentDate; }
    public void setEnrollmentDate(Instant enrollmentDate) { this.enrollmentDate = enrollmentDate; }
    public Instant getLastActivityDate() { return lastActivityDate; }
    public void setLastActivityDate(Instant lastActivityDate) { this.lastActivityDate = lastActivityDate; }
    public MembershipStatus getStatus() { return status; }
    public void setStatus(MembershipStatus status) { this.status = status; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public StaffProfileEntity getEnrolledBy() { return enrolledBy; }
    public void setEnrolledBy(StaffProfileEntity enrolledBy) { this.enrolledBy = enrolledBy; }
    public UUID getCancelledBy() { return cancelledBy; }
    public void setCancelledBy(UUID cancelledBy) { this.cancelledBy = cancelledBy; }
    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
