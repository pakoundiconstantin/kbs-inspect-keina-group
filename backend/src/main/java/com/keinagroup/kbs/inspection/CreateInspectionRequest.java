package com.keinagroup.kbs.inspection;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CreateInspectionRequest(
        @NotBlank String equipmentKey,
        String referentialId,
        @NotBlank String company,
        @NotBlank String site,
        @NotBlank String equipmentNumber,
        @NotBlank String position,
        @NotNull JsonNode details,
        UUID clientSubmissionId) {
    public CreateInspectionRequest(
            String equipmentKey,
            String referentialId,
            String company,
            String site,
            String equipmentNumber,
            String position,
            JsonNode details) {
        this(equipmentKey, referentialId, company, site, equipmentNumber, position, details, null);
    }
}
