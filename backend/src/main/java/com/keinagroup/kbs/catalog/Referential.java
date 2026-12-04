package com.keinagroup.kbs.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "referential")
public class Referential {
    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String version;

    @Column(name = "static_min", precision = 8, scale = 2)
    private BigDecimal staticMin;

    @Column(name = "dynamic_min", precision = 8, scale = 2)
    private BigDecimal dynamicMin;

    @Column(name = "flow_min", precision = 8, scale = 2)
    private BigDecimal flowMin;

    @Column(name = "clearance_cm")
    private Integer clearanceCm;

    @Column(nullable = false)
    private boolean validated;

    protected Referential() {}

    public Referential(
            String id,
            String name,
            String version,
            BigDecimal staticMin,
            BigDecimal dynamicMin,
            BigDecimal flowMin,
            Integer clearanceCm,
            boolean validated) {
        this.id = id;
        this.name = name;
        this.version = version;
        this.staticMin = staticMin;
        this.dynamicMin = dynamicMin;
        this.flowMin = flowMin;
        this.clearanceCm = clearanceCm;
        this.validated = validated;
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getVersion() {
        return version;
    }

    public BigDecimal getStaticMin() {
        return staticMin;
    }

    public BigDecimal getDynamicMin() {
        return dynamicMin;
    }

    public BigDecimal getFlowMin() {
        return flowMin;
    }

    public Integer getClearanceCm() {
        return clearanceCm;
    }

    public boolean isValidated() {
        return validated;
    }
}
