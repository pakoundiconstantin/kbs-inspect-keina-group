package com.keinagroup.kbs.inspection;

import com.keinagroup.kbs.catalog.EquipmentRepository;
import com.keinagroup.kbs.catalog.Referential;
import com.keinagroup.kbs.catalog.ReferentialRepository;
import com.keinagroup.kbs.auth.AppUser;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.math.BigDecimal;
import java.time.Year;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class InspectionService {
    private static final Set<String> HYDRANT_FUNCTIONAL_CHECKS = Set.of("operation", "leak", "drainage");
    private static final Map<String, Set<String>> OPTIONAL_FUNCTIONAL_CHECKS = Map.of(
            "canon", Set.of("movement", "control_operation", "water_pattern", "leak"),
            "tuyau", Set.of("continuity", "leak_test"),
            "lance", Set.of("control_operation", "water_pattern", "leak"));

    private final InspectionRepository inspectionRepository;
    private final EquipmentRepository equipmentRepository;
    private final ReferentialRepository referentialRepository;
    private final InspectionPhotoStorageService photoStorage;

    public InspectionService(
            InspectionRepository inspectionRepository,
            EquipmentRepository equipmentRepository,
            ReferentialRepository referentialRepository,
            InspectionPhotoStorageService photoStorage) {
        this.inspectionRepository = inspectionRepository;
        this.equipmentRepository = equipmentRepository;
        this.referentialRepository = referentialRepository;
        this.photoStorage = photoStorage;
    }

    @Transactional
    public Inspection create(CreateInspectionRequest request, AppUser technician) {
        if (request.clientSubmissionId() != null) {
            var existing = inspectionRepository.findByTechnicianIdAndClientSubmissionId(
                    technician.getId(), request.clientSubmissionId());
            if (existing.isPresent()) return existing.get();
        }
        if (!equipmentRepository.existsById(request.equipmentKey())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Équipement inconnu.");
        }
        Referential referential = null;
        if ("ria".equals(request.equipmentKey())) {
            if (request.referentialId() == null || request.referentialId().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Un référentiel est requis pour le contrôle RIA.");
            }
            referential = referentialRepository.findById(request.referentialId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Référentiel inconnu."));
        } else if (request.referentialId() != null && !request.referentialId().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Aucun référentiel normatif n'est configuré pour cet équipement.");
        }
        if (!request.details().isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Les détails de l'inspection sont invalides.");
        }

        ObjectNode details = (ObjectNode) request.details().deepCopy();
        if (referential != null) {
            details.set("referentialSnapshot", referentialSnapshot(referential));
        }

        Boolean compliant = assessCompliance(request.equipmentKey(), details, referential);
        UUID inspectionId = UUID.randomUUID();
        JsonNode storedDetails = photoStorage.storePhotos(details, inspectionId);
        String reference = "KBS-" + Year.now() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Inspection inspection = new Inspection(
                reference,
                request.equipmentKey(),
                request.referentialId(),
                request.company().trim(),
                request.site().trim(),
                request.equipmentNumber().trim(),
                request.position().trim(),
                technician.getDisplayName(),
                technician.getId(),
                technician.getEmail(),
                compliant,
                storedDetails);
        inspection.setId(inspectionId);
        inspection.setClientSubmissionId(request.clientSubmissionId());
        return inspectionRepository.save(inspection);
    }

    @Transactional(readOnly = true)
    public List<Inspection> findForTechnician(AppUser technician) {
        return inspectionRepository.findAllByTechnicianIdOrderByCreatedAtDesc(technician.getId());
    }

    @Transactional(readOnly = true)
    public Inspection findForTechnician(UUID inspectionId, AppUser technician) {
        Inspection inspection = inspectionRepository.findById(inspectionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rapport introuvable."));
        if (!Objects.equals(technician.getId(), inspection.getTechnicianId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Rapport introuvable.");
        }
        return inspection;
    }

    @Transactional
    public Inspection updateEmailDeliveryStatus(Inspection inspection, EmailDeliveryStatus status) {
        inspection.setEmailDeliveryStatus(status);
        return inspectionRepository.save(inspection);
    }

    private ObjectNode referentialSnapshot(Referential referential) {
        ObjectNode snapshot = com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.objectNode();
        snapshot.put("id", referential.getId());
        snapshot.put("name", referential.getName());
        snapshot.put("version", referential.getVersion());
        snapshot.put("validated", referential.isValidated());
        if (referential.getStaticMin() != null) snapshot.put("staticMin", referential.getStaticMin());
        if (referential.getDynamicMin() != null) snapshot.put("dynamicMin", referential.getDynamicMin());
        if (referential.getFlowMin() != null) snapshot.put("flowMin", referential.getFlowMin());
        if (referential.getClearanceCm() != null) snapshot.put("clearanceCm", referential.getClearanceCm());
        return snapshot;
    }

    private Boolean assessCompliance(String equipmentKey, JsonNode details, Referential referential) {
        if (!"ria".equals(equipmentKey)) {
            return assessQualitativeChecks(equipmentKey, details);
        }
        return assessRiaCompliance(details, referential);
    }

    private Boolean assessQualitativeChecks(String equipmentKey, JsonNode details) {
        var expectedChecks = InspectionChecklistCatalog.forEquipment(equipmentKey);
        JsonNode answers = details.path("answers");
        if (expectedChecks.isEmpty() || !answers.isObject() || answers.size() != expectedChecks.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La liste de contrôle est invalide.");
        }
        boolean failed = false;
        for (String checkId : expectedChecks.keySet()) {
            JsonNode answer = answers.path(checkId);
            String value = answer.path("value").asText("");
            if (("hydrant".equals(equipmentKey) && HYDRANT_FUNCTIONAL_CHECKS.contains(checkId)
                    || OPTIONAL_FUNCTIONAL_CHECKS
                            .getOrDefault(equipmentKey, Set.of())
                            .contains(checkId))
                    && value.equals("not_tested")) {
                if (answer.path("comment").asText("").isBlank()) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST, "Une raison est requise pour un contrôle non réalisé.");
                }
                continue;
            }
            if (!value.equals("yes") && !value.equals("no")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tous les critères doivent recevoir une réponse.");
            }
            if (value.equals("no")) {
                failed = true;
                if (answer.path("comment").asText("").isBlank()) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST, "Un commentaire est requis pour chaque anomalie.");
                }
            }
        }
        if ("hydrant".equals(equipmentKey)) return null;
        return failed ? false : null;
    }

    private Boolean assessRiaCompliance(JsonNode details, Referential referential) {
        JsonNode answers = details.path("answers");
        String[][] checks = {
            {"degagement", "ok"},
            {"encombrement", "ok"},
            {"etat", "ok"},
            {"etiquetage", "ok"},
            {"porte", "ok"},
            {"robinet", "ok"},
            {"deroulement", "yes"},
            {"fuite", "no"},
            {"reenroulement", "yes"},
            {"lance", "ok"},
            {"signalisation", "ok"},
            {"raccord", "ok"}
        };
        boolean nonCompliant = false;
        for (String[] check : checks) {
            JsonNode answer = answers.path(check[0]);
            String value = answer.path("value").asText("");
            if (value.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tous les critères doivent recevoir une réponse.");
            }
            if (!value.equals("ok") && !value.equals("nok") && !value.equals("yes") && !value.equals("no")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Réponse de contrôle invalide.");
            }
            if (!value.equals(check[1])) {
                nonCompliant = true;
                if (answer.path("comment").asText("").isBlank()) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST, "Un commentaire est requis pour chaque anomalie.");
                }
            }
        }
        JsonNode measures = details.path("measures");
        BigDecimal staticPressure = decimalValue(measures.path("statique"));
        BigDecimal dynamicPressure = decimalValue(measures.path("dynamique"));
        BigDecimal flow = decimalValue(measures.path("debit"));
        if (staticPressure == null || dynamicPressure == null || flow == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Les trois mesures sont obligatoires.");
        }
        if (staticPressure.signum() < 0 || dynamicPressure.signum() < 0 || flow.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Une mesure ne peut pas être négative.");
        }
        if (nonCompliant) return false;
        if (!referential.isValidated()
                || referential.getStaticMin() == null
                || referential.getDynamicMin() == null
                || referential.getFlowMin() == null) return null;
        return staticPressure.compareTo(referential.getStaticMin()) >= 0
                && dynamicPressure.compareTo(referential.getDynamicMin()) >= 0
                && flow.compareTo(referential.getFlowMin()) >= 0;
    }

    private BigDecimal decimalValue(JsonNode value) {
        if (value.isNumber()) return value.decimalValue();
        if (!value.isTextual() || value.asText().isBlank()) return null;
        try {
            return new BigDecimal(value.asText().trim().replace(',', '.'));
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Une mesure numérique est invalide.");
        }
    }

}
