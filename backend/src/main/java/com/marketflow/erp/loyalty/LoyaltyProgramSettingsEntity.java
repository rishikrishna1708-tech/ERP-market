package com.marketflow.erp.loyalty;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.ColumnDefault;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "loyalty_program_settings", schema = "public")
public class LoyaltyProgramSettingsEntity {
    @Id
    private Long id = 1L; // Singleton settings table

    @Column(name = "program_name", nullable = false, length = 100)
    private String programName = "MarketFlow Loyalty";

    @Column(name = "points_per_rupee", nullable = false)
    private Integer pointsPerRupee = 1;

    @Column(name = "redeem_rate_rupees_per_point", nullable = false, precision = 10, scale = 4)
    private BigDecimal redeemRateRupeesPerPoint = new BigDecimal("1.0000");

    @Column(name = "enrollment_enabled", nullable = false)
    @ColumnDefault("true")
    private boolean enrollmentEnabled = true;

    @Column(name = "tier_based", nullable = false)
    @ColumnDefault("true")
    private boolean tierBased = true;

    @Column(name = "expiry_days")
    private Integer expiryDays = 365;

    @Column(name = "is_active", nullable = false)
    @ColumnDefault("true")
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected LoyaltyProgramSettingsEntity() { }

    @jakarta.persistence.PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @jakarta.persistence.PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getProgramName() { return programName; }
    public void setProgramName(String programName) { this.programName = programName; }
    public Integer getPointsPerRupee() { return pointsPerRupee; }
    public void setPointsPerRupee(Integer pointsPerRupee) { this.pointsPerRupee = pointsPerRupee; }
    public BigDecimal getRedeemRateRupeesPerPoint() { return redeemRateRupeesPerPoint; }
    public void setRedeemRateRupeesPerPoint(BigDecimal redeemRateRupeesPerPoint) { this.redeemRateRupeesPerPoint = redeemRateRupeesPerPoint; }
    public boolean isEnrollmentEnabled() { return enrollmentEnabled; }
    public void setEnrollmentEnabled(boolean enrollmentEnabled) { this.enrollmentEnabled = enrollmentEnabled; }
    public boolean isTierBased() { return tierBased; }
    public void setTierBased(boolean tierBased) { this.tierBased = tierBased; }
    public Integer getExpiryDays() { return expiryDays; }
    public void setExpiryDays(Integer expiryDays) { this.expiryDays = expiryDays; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
