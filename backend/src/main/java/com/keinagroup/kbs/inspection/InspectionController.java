package com.keinagroup.kbs.inspection;

import jakarta.validation.Valid;
import com.keinagroup.kbs.auth.AppUser;
import com.keinagroup.kbs.auth.UserRole;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/inspections")
public class InspectionController {
    private final InspectionService inspectionService;
    private final InspectionPdfService pdfService;
    private final ReportDeliveryService reportDeliveryService;
    private final InspectionPhotoStorageService photoStorage;

    public InspectionController(
            InspectionService inspectionService,
            InspectionPdfService pdfService,
            ReportDeliveryService reportDeliveryService,
            InspectionPhotoStorageService photoStorage) {
        this.inspectionService = inspectionService;
        this.pdfService = pdfService;
        this.reportDeliveryService = reportDeliveryService;
        this.photoStorage = photoStorage;
    }

    @GetMapping
    public List<InspectionResponse> listInspections(@AuthenticationPrincipal AppUser technician) {
        requireTechnician(technician);
        return inspectionService.findForTechnician(technician).stream()
                .map(inspection -> InspectionResponse.from(inspection, null))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public InspectionResponse createInspection(
            @Valid @RequestBody CreateInspectionRequest request,
            @AuthenticationPrincipal AppUser technician) {
        requireTechnician(technician);
        Inspection inspection = inspectionService.create(request, technician);
        return InspectionResponse.from(
                inspection,
                "Rapport final enregistré. Choisissez une action depuis Rapports.");
    }

    @GetMapping("/{inspectionId}/pdf")
    public ResponseEntity<byte[]> downloadPdf(
            @PathVariable UUID inspectionId,
            @AuthenticationPrincipal AppUser technician) {
        Inspection inspection = inspectionService.findForTechnician(inspectionId, technician);
        byte[] pdf = pdfService.generate(
                inspection, photoRef -> photoStorage.read(inspection.getId(), UUID.fromString(photoRef)));
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        org.springframework.http.ContentDisposition.attachment()
                                .filename(inspection.getReference() + ".pdf")
                                .build()
                                .toString())
                .body(pdf);
    }

    @PostMapping("/{inspectionId}/email")
    public InspectionResponse resendEmail(
            @PathVariable UUID inspectionId,
            @AuthenticationPrincipal AppUser technician) {
        Inspection inspection = inspectionService.findForTechnician(inspectionId, technician);
        ReportDeliveryService.DeliveryResult delivery = reportDeliveryService.deliver(inspection);
        return InspectionResponse.from(inspection, delivery.message());
    }

    private void requireTechnician(AppUser user) {
        if (user.getRole() != UserRole.TECHNICIAN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cette fonction est reservee aux techniciens.");
        }
    }
}
