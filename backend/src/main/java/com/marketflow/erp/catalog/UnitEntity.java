package com.marketflow.erp.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "units", schema = "public")
public class UnitEntity {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(nullable = false, length = 60)
    private String name;

    @Column(nullable = false, length = 16)
    private String symbol;

    @Column(name = "allows_fractional", nullable = false)
    private boolean allowsFractional;

    @Column(name = "decimal_places", nullable = false)
    private short decimalPlaces;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    protected UnitEntity() { }
    public UnitEntity(String code, String name, String symbol, boolean allowsFractional, short decimalPlaces) {
        this.code = code; this.name = name; this.symbol = symbol;
        this.allowsFractional = allowsFractional; this.decimalPlaces = decimalPlaces;
    }
    public UUID getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getSymbol() { return symbol; }
    public boolean isAllowsFractional() { return allowsFractional; }
    public short getDecimalPlaces() { return decimalPlaces; }
    public boolean isActive() { return active; }
}
