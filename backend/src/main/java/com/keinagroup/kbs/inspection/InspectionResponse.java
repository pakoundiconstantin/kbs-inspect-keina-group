package com.keinagroup.kbs.inspection;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.UUID;

public record InspectionResponse(
        UUID id,
        String reference,
        String equipmentKey,
        String referentialId,
        String company,
        String site,
        String equipmentNumber,
        String position,
        String technician,
        String technicianEmail,
        Boolean compliant,
        InspectionStatus status,
        EmailDeliveryStatus emailDeliveryStatus,
        JsonNode details,
        Instant createdAt,
        String emailMessage) {
    public static InspectionResponse from(Inspection inspection, String emailMessage) {
        return new InspectionResponse(
                inspection.getId(),
                inspection.getReference(),
                inspection.getEquipmentKey(),
                inspection.getReferentialId(),
                inspection.getCompany(),
                inspection.getSite(),
                inspection.getEquipmentNumber(),
                inspection.getPosition(),
                inspection.getTechnician(),
                inspection.getTechnicianEmail(),
                inspection.getCompliant(),
                inspection.getStatus(),
                inspection.getEmailDeliveryStatus(),
                inspection.getDetails(),
                inspection.getCreatedAt(),
                emailMessage);
    }
}
