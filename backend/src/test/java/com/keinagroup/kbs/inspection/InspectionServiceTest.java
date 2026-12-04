package com.keinagroup.kbs.inspection;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.keinagroup.kbs.catalog.EquipmentRepository;
import com.keinagroup.kbs.catalog.Referential;
import com.keinagroup.kbs.catalog.ReferentialRepository;
import com.keinagroup.kbs.auth.AppUser;
import com.keinagroup.kbs.auth.UserRole;
import java.time.Year;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class InspectionServiceTest {
    @Mock
    private InspectionRepository inspectionRepository;

    @Mock
    private EquipmentRepository equipmentRepository;

    @Mock
    private ReferentialRepository referentialRepository;

    @Mock
    private InspectionPhotoStorageService photoStorage;

    @InjectMocks
    private InspectionService inspectionService;

    @BeforeEach
    void configurePhotoStorageMock() {
        lenient().when(photoStorage.storePhotos(any(), any()))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void returnsPreviouslySavedInspectionForRepeatedOfflineSubmission() {
        UUID submissionId = UUID.randomUUID();
        Inspection existing = new Inspection(
                "KBS-2026-EXISTING",
                "ria",
                "nf-en-671",
                "CEET",
                "Agoè",
                "1454",
                "Bureau",
                "K. Amegbo",
                null,
                "tech@example.com",
                null,
                JsonNodeFactory.instance.objectNode());
        when(inspectionRepository.findByTechnicianIdAndClientSubmissionId(null, submissionId))
                .thenReturn(Optional.of(existing));

        Inspection result = inspectionService.create(
                new CreateInspectionRequest(
                        "invalid-equipment",
                        null,
                        "CEET",
                        "Agoè",
                        "1454",
                        "Bureau",
                        JsonNodeFactory.instance.objectNode(),
                        submissionId),
                technician());

        assertSame(existing, result);
        verify(equipmentRepository, never()).existsById(any());
        verify(photoStorage, never()).storePhotos(any(), any());
    }

    @Test
    void createsFinalInspectionOwnedByTechnicianAfterValidatingCatalogEntries() {
        when(equipmentRepository.existsById("ria")).thenReturn(true);
        Referential referential = new Referential(
                "nf-en-671", "NF EN 671-3", "2009", null, null, null, null, false);
        when(referentialRepository.findById("nf-en-671")).thenReturn(Optional.of(referential));
        when(inspectionRepository.save(any(Inspection.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        ObjectNode details = completedDetails();
        CreateInspectionRequest request = new CreateInspectionRequest(
                "ria",
                "nf-en-671",
                " CEET ",
                " Agoè ",
                " 1454 ",
                " Bureau ",
                details);

        Inspection created = inspectionService.create(request, technician());

        assertEquals(InspectionStatus.APPROVED, created.getStatus());
        assertEquals("CEET", created.getCompany());
        assertEquals("Agoè", created.getSite());
        assertEquals("K. Amegbo", created.getTechnician());
        assertNull(created.getCompliant());
        assertEquals("NF EN 671-3", created.getDetails().path("referentialSnapshot").path("name").asText());
        assertEquals(Year.now().toString(), created.getReference().substring(4, 8));
    }

    @Test
    void recordsQualitativeFailureWithoutClaimingNormativeThresholds() {
        when(equipmentRepository.existsById("ria")).thenReturn(true);
        when(referentialRepository.findById("nf-en-671")).thenReturn(Optional.of(
                new Referential("nf-en-671", "NF EN 671-3", "2009", null, null, null, null, false)));
        when(inspectionRepository.save(any(Inspection.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        ObjectNode details = completedDetails();
        ((ObjectNode) details.path("answers").path("etat")).put("value", "nok").put("comment", "Corrosion visible");
        CreateInspectionRequest request = new CreateInspectionRequest(
                "ria", "nf-en-671", "CEET", "Agoè", "1454", "Bureau", details);

        Inspection created = inspectionService.create(request, technician());

        assertFalse(created.getCompliant());
    }

    @Test
    void refusesNonconformityWithoutRequiredComment() {
        when(equipmentRepository.existsById("ria")).thenReturn(true);
        when(referentialRepository.findById("nf-en-671")).thenReturn(Optional.of(
                new Referential("nf-en-671", "NF EN 671-3", "2009", null, null, null, null, false)));

        ObjectNode details = completedDetails();
        ((ObjectNode) details.path("answers").path("etat")).put("value", "nok");
        CreateInspectionRequest request = new CreateInspectionRequest(
                "ria", "nf-en-671", "CEET", "Agoè", "1454", "Bureau", details);

        assertThrows(ResponseStatusException.class, () -> inspectionService.create(request, technician()));
        verify(inspectionRepository, never()).save(any(Inspection.class));
    }

    @Test
    void createsQualitativeEquipmentInspectionWithoutNormativeReferential() {
        when(equipmentRepository.existsById("extincteur")).thenReturn(true);
        when(inspectionRepository.save(any(Inspection.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        CreateInspectionRequest request = new CreateInspectionRequest(
                "extincteur",
                null,
                "CEET",
                "Agoè",
                "EXT-1",
                "Accueil",
                genericDetails("extincteur"));

        Inspection created = inspectionService.create(request, technician());

        assertNull(created.getReferentialId());
        assertNull(created.getCompliant());
        assertFalse(created.getDetails().has("referentialSnapshot"));
    }

    @Test
    void rejectsGenericFindingWithoutComment() {
        when(equipmentRepository.existsById("extincteur")).thenReturn(true);
        ObjectNode details = genericDetails("extincteur");
        ((ObjectNode) details.path("answers").path("body")).put("value", "no");
        CreateInspectionRequest request = new CreateInspectionRequest(
                "extincteur", null, "CEET", "Agoè", "EXT-1", "Accueil", details);

        assertThrows(ResponseStatusException.class, () -> inspectionService.create(request, technician()));
        verify(inspectionRepository, never()).save(any(Inspection.class));
    }

    @Test
    void acceptsHydrantChecksNotPerformedWithAnExplanationWithoutClaimingCompliance() {
        when(equipmentRepository.existsById("hydrant")).thenReturn(true);
        when(inspectionRepository.save(any(Inspection.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        ObjectNode details = genericDetails("hydrant");
        ((ObjectNode) details.path("answers").path("operation"))
                .put("value", "not_tested")
                .put("comment", "Essai non autorisé sur ce site");
        CreateInspectionRequest request = new CreateInspectionRequest(
                "hydrant", null, "CEET", "Agoè", "HYD-1", "Entrée", details);

        Inspection created = inspectionService.create(request, technician());

        assertNull(created.getCompliant());
        assertEquals(InspectionStatus.APPROVED, created.getStatus());
    }

    @Test
    void acceptsAuthorizedEquipmentFunctionalChecksNotPerformedWithAnExplanation() {
        when(equipmentRepository.existsById(any())).thenReturn(true);
        when(inspectionRepository.save(any(Inspection.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        String[][] checks = {
            {"canon", "water_pattern"},
            {"tuyau", "leak_test"},
            {"lance", "control_operation"}
        };

        for (String[] check : checks) {
            ObjectNode details = genericDetails(check[0]);
            ((ObjectNode) details.path("answers").path(check[1]))
                    .put("value", "not_tested")
                    .put("comment", "Essai non autorisé sur ce site");
            CreateInspectionRequest request = new CreateInspectionRequest(
                    check[0], null, "CEET", "Agoè", "EQ-1", "Entrée", details);

            Inspection created = inspectionService.create(request, technician());

            assertNull(created.getCompliant());
            assertEquals(InspectionStatus.APPROVED, created.getStatus());
        }
    }

    @Test
    void rejectsUnperformedFunctionalCheckWithoutExplanation() {
        when(equipmentRepository.existsById("canon")).thenReturn(true);
        ObjectNode details = genericDetails("canon");
        ((ObjectNode) details.path("answers").path("water_pattern")).put("value", "not_tested");
        CreateInspectionRequest request = new CreateInspectionRequest(
                "canon", null, "CEET", "Agoè", "CAN-1", "Entrée", details);

        assertThrows(ResponseStatusException.class, () -> inspectionService.create(request, technician()));
        verify(inspectionRepository, never()).save(any(Inspection.class));
    }

    @Test
    void hydrantObservationsDoNotClaimNormativeNonCompliance() {
        when(equipmentRepository.existsById("hydrant")).thenReturn(true);
        when(inspectionRepository.save(any(Inspection.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        ObjectNode details = genericDetails("hydrant");
        ((ObjectNode) details.path("answers").path("body"))
                .put("value", "no")
                .put("comment", "Corrosion observée");
        CreateInspectionRequest request = new CreateInspectionRequest(
                "hydrant", null, "CEET", "Agoè", "HYD-1", "Entrée", details);

        Inspection created = inspectionService.create(request, technician());

        assertNull(created.getCompliant());
    }

    private ObjectNode completedDetails() {
        var answers = JsonNodeFactory.instance.objectNode();
        answers.putObject("degagement").put("value", "ok");
        answers.putObject("encombrement").put("value", "ok");
        answers.putObject("etat").put("value", "ok");
        answers.putObject("etiquetage").put("value", "ok");
        answers.putObject("porte").put("value", "ok");
        answers.putObject("robinet").put("value", "ok");
        answers.putObject("deroulement").put("value", "yes");
        answers.putObject("fuite").put("value", "no");
        answers.putObject("reenroulement").put("value", "yes");
        answers.putObject("lance").put("value", "ok");
        answers.putObject("signalisation").put("value", "ok");
        answers.putObject("raccord").put("value", "ok");
        ObjectNode details = JsonNodeFactory.instance.objectNode();
        details.set("answers", answers);
        details.set("measures", JsonNodeFactory.instance.objectNode()
                .put("statique", "4")
                .put("dynamique", "4")
                .put("debit", "1.5"));
        return details;
    }

    private ObjectNode genericDetails(String equipmentKey) {
        var answers = JsonNodeFactory.instance.objectNode();
        InspectionChecklistCatalog.forEquipment(equipmentKey).keySet().forEach(
                checkId -> answers.putObject(checkId).put("value", "yes"));
        ObjectNode details = JsonNodeFactory.instance.objectNode();
        details.set("answers", answers);
        return details;
    }

    @Test
    void refusesUnknownEquipmentWithoutSaving() {
        when(equipmentRepository.existsById("unknown")).thenReturn(false);

        CreateInspectionRequest request = new CreateInspectionRequest(
                "unknown",
                "nf-en-671",
                "CEET",
                "Agoè",
                "1454",
                "Bureau",
                JsonNodeFactory.instance.objectNode());

        assertThrows(ResponseStatusException.class, () -> inspectionService.create(request, technician()));
        verify(inspectionRepository, never()).save(any(Inspection.class));
    }

    @Test
    void doesNotExposeAnotherTechniciansReport() {
        UUID reportId = UUID.randomUUID();
        Inspection otherTechniciansReport = new Inspection(
                "KBS-2026-TEST0001",
                "ria",
                "nf-en-671",
                "CEET",
                "Agoe",
                "1454",
                "Bureau",
                "Autre technicien",
                UUID.randomUUID(),
                "other@example.com",
                null,
                JsonNodeFactory.instance.objectNode());
        when(inspectionRepository.findById(reportId)).thenReturn(Optional.of(otherTechniciansReport));

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> inspectionService.findForTechnician(reportId, technician()));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
    }

    private AppUser technician() {
        return new AppUser("tech.test", "K. Amegbo", "tech@example.com", "hashed-password", UserRole.TECHNICIAN);
    }
}
