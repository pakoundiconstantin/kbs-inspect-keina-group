package com.keinagroup.kbs.inspection;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.keinagroup.kbs.auth.AppUser;
import com.keinagroup.kbs.auth.UserRole;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class InspectionControllerTest {
    @Mock
    private InspectionService inspectionService;

    @Mock
    private InspectionPdfService pdfService;

    @Mock
    private ReportDeliveryService reportDeliveryService;

    @Mock
    private InspectionPhotoStorageService photoStorage;

    @InjectMocks
    private InspectionController inspectionController;

    @Test
    void finalizingRiaInspectionLeavesReportDeliveryChoiceToTechnician() {
        AppUser technician = new AppUser(
                "tech-id", "Technicien Test", "tech@example.com", "hash", UserRole.TECHNICIAN);
        CreateInspectionRequest request = new CreateInspectionRequest(
                "ria", "ref-1", "Société", "Site", "RIA-1", "Hall", JsonNodeFactory.instance.objectNode());
        Inspection inspection = new Inspection(
                "KBS-2026-001",
                "ria",
                "ref-1",
                "Société",
                "Site",
                "RIA-1",
                "Hall",
                technician.getDisplayName(),
                null,
                technician.getEmail(),
                true,
                request.details());
        inspection.beforeInsert();

        when(inspectionService.create(any(CreateInspectionRequest.class), same(technician)))
                .thenReturn(inspection);
        InspectionResponse response = inspectionController.createInspection(request, technician);

        verify(reportDeliveryService, never()).deliver(inspection);
        assertEquals(EmailDeliveryStatus.PENDING, response.emailDeliveryStatus());
        assertEquals(
                "Rapport final enregistré. Choisissez une action depuis Rapports.",
                response.emailMessage());
    }

    @Test
    void hydrantReportWaitsForTechnicianToChooseEmailDelivery() {
        AppUser technician = new AppUser(
                "tech-id", "Technicien Test", "tech@example.com", "hash", UserRole.TECHNICIAN);
        CreateInspectionRequest request = new CreateInspectionRequest(
                "hydrant", null, "Société", "Site", "HYD-1", "Entrée", JsonNodeFactory.instance.objectNode());
        Inspection inspection = new Inspection(
                "KBS-2026-002",
                "hydrant",
                null,
                "Société",
                "Site",
                "HYD-1",
                "Entrée",
                technician.getDisplayName(),
                null,
                technician.getEmail(),
                null,
                request.details());
        inspection.beforeInsert();

        when(inspectionService.create(any(CreateInspectionRequest.class), same(technician)))
                .thenReturn(inspection);

        InspectionResponse response = inspectionController.createInspection(request, technician);

        verify(reportDeliveryService, never()).deliver(inspection);
        assertEquals(EmailDeliveryStatus.PENDING, response.emailDeliveryStatus());
        assertEquals(
                "Rapport final enregistré. Choisissez une action depuis Rapports.",
                response.emailMessage());
    }
}
