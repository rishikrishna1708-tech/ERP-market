package com.marketflow.erp.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "tax_rates", schema = "public")
public class TaxRateEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(name = "gst_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal gstRate;

    @Column(name = "cgst_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal cgstRate;

    @Column(name = "sgst_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal sgstRate;

    @Column(name = "igst_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal igstRate;

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    protected TaxRateEntity() { }
    public TaxRateEntity(String name, BigDecimal gstRate, BigDecimal cgstRate, BigDecimal sgstRate,
                         BigDecimal igstRate, LocalDate effectiveFrom, LocalDate effectiveTo) {
        this.name = name; this.gstRate = gstRate; this.cgstRate = cgstRate; this.sgstRate = sgstRate;
        this.igstRate = igstRate; this.effectiveFrom = effectiveFrom; this.effectiveTo = effectiveTo;
    }
    public UUID getId() { return id; }
    public String getName() { return name; }
    public BigDecimal getGstRate() { return gstRate; }
    public BigDecimal getCgstRate() { return cgstRate; }
    public BigDecimal getSgstRate() { return sgstRate; }
    public BigDecimal getIgstRate() { return igstRate; }
    public LocalDate getEffectiveFrom() { return effectiveFrom; }
    public LocalDate getEffectiveTo() { return effectiveTo; }
    public boolean isActive() { return active; }
}
