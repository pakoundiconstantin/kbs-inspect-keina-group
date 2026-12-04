package com.keinagroup.kbs.inspection;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "inspection")
public class Inspection {
    @Id
    private UUID id;

    @Column(nullable = false, unique = true)
    private String reference;

    @Column(name = "equipment_key", nullable = false)
    private String equipmentKey;

    @Column(name = "referential_id")
    private String referentialId;

    @Column(nullable = false)
    private String company;

    @Column(nullable = false)
    private String site;

    @Column(name = "equipment_number", nullable = false)
    private String equipmentNumber;

    @Column(name = "equipment_position", nullable = false)
    private String position;

    @Column(nullable = false)
    private String technician;

    @Column(name = "technician_id")
    private UUID technicianId;

    @Column(name = "client_submission_id")
    private UUID clientSubmissionId;

    @Column(name = "technician_email", length = 254)
    private String technicianEmail;

    @Column(nullable = false)
    private Boolean compliant;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InspectionStatus status;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private JsonNode details;

    @Enumerated(EnumType.STRING)
    @Column(name = "email_delivery_status", nullable = false, length = 20)
    private EmailDeliveryStatus emailDeliveryStatus = EmailDeliveryStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Inspection() {}

    public Inspection(
            String reference,
            String equipmentKey,
            String referentialId,
            String company,
            String site,
            String equipmentNumber,
            String position,
            String technician,
            UUID technicianId,
            String technicianEmail,
            Boolean compliant,
            JsonNode details) {
        this.reference = reference;
        this.equipmentKey = equipmentKey;
        this.referentialId = referentialId;
        this.company = company;
        this.site = site;
        this.equipmentNumber = equipmentNumber;
        this.position = position;
        this.technician = technician;
        this.technicianId = technicianId;
        this.technicianEmail = technicianEmail;
        this.compliant = compliant;
        this.details = details;
        this.status = InspectionStatus.APPROVED;
    }

    @PrePersist
    void beforeInsert() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public String getReference() {
        return reference;
    }

    public String getEquipmentKey() {
        return equipmentKey;
    }

    public String getReferentialId() {
        return referentialId;
    }

    public String getCompany() {
        return company;
    }

    public String getSite() {
        return site;
    }

    public String getEquipmentNumber() {
        return equipmentNumber;
    }

    public String getPosition() {
        return position;
    }

    public String getTechnician() {
        return technician;
    }

    public UUID getTechnicianId() {
        return technicianId;
    }

    public UUID getClientSubmissionId() {
        return clientSubmissionId;
    }

    void setId(UUID id) {
        this.id = id;
    }

    void setClientSubmissionId(UUID clientSubmissionId) {
        this.clientSubmissionId = clientSubmissionId;
    }

    public String getTechnicianEmail() {
        return technicianEmail;
    }

    public Boolean getCompliant() {
        return compliant;
    }

    public InspectionStatus getStatus() {
        return status;
    }

    public JsonNode getDetails() {
        return details;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public EmailDeliveryStatus getEmailDeliveryStatus() {
        return emailDeliveryStatus;
    }

    public void setEmailDeliveryStatus(EmailDeliveryStatus emailDeliveryStatus) {
        this.emailDeliveryStatus = emailDeliveryStatus;
    }

}
