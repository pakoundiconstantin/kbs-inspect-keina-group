package com.keinagroup.kbs.inspection;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import java.util.UUID;
import java.io.InputStream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

class InspectionPdfServiceTest {
    @Test
    void mapsRiaResultsAgainstTheExpectedValueForEachCheck() {
        ObjectNode answer = JsonNodeFactory.instance.objectNode();
        answer.put("value", "no");
        assertEquals("Vérifié", InspectionPdfService.checkResultLabel("ria", "fuite", answer));
        assertEquals("Anomalie", InspectionPdfService.checkResultLabel("ria", "etat", answer));
        answer.put("value", "yes");
        assertEquals("Vérifié", InspectionPdfService.checkResultLabel("ria", "deroulement", answer));
    }

    @Test
    void generatesBrandedReportWithInspectionDetailsAndBothLogos() throws Exception {
        ObjectNode details = JsonNodeFactory.instance.objectNode();
        details.putObject("answers")
                .putObject("etat")
                .put("value", "nok")
                .put("comment", "Corrosion visible sur le coffret");
        details.putObject("measures")
                .put("statique", "4.2")
                .put("dynamique", "3.1")
                .put("debit", "1.5");
        details.putObject("referentialSnapshot")
                .put("name", "NF EN 671")
                .put("version", "2025")
                .put("validated", true)
                .put("staticMin", 4.0);
        details.put("recommendation", "Remplacer le coffret après validation.");
        details.put("complianceNote", "Contrôle effectué selon la procédure autorisée.");
        details.putArray("anomalies")
                .addObject()
                .put("label", "Corrosion")
                .put("comment", "À traiter lors de la prochaine intervention");

        Inspection inspection = new Inspection(
                "KBS-2026-TEST0001",
                "ria",
                "nf-en-671",
                "CEET",
                "Agoe",
                "1454",
                "Bureau",
                "K. Amegbo",
                UUID.randomUUID(),
                "tech@example.com",
                true,
                details);
        inspection.beforeInsert();

        byte[] pdf = new InspectionPdfService().generate(inspection);
        try (var document = Loader.loadPDF(pdf)) {
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("RAPPORT D'INSPECTION"));
            assertTrue(text.contains("KBS-2026-TEST0001"));
            assertTrue(text.contains("RÉFÉRENTIEL ET CONFORMITÉ"));
            assertTrue(text.contains("NF EN 671"));
            assertTrue(text.contains("Corrosion visible sur le coffret"));
            assertTrue(text.contains("4.2 bar"));
            assertTrue(text.contains("Remplacer le coffret après validation."));
            assertTrue(text.contains("À traiter lors de la prochaine intervention"));

            int embeddedImages = 0;
            for (var name : document.getPage(0).getResources().getXObjectNames()) {
                if (document.getPage(0).getResources().getXObject(name) instanceof PDImageXObject) {
                    embeddedImages++;
                }
            }
            assertTrue(embeddedImages >= 2, "Le PDF doit intégrer les deux logos.");
        }
    }

    @Test
    void includesQualitativeChecklistInNonRiaReport() throws Exception {
        ObjectNode details = JsonNodeFactory.instance.objectNode();
        ObjectNode answers = JsonNodeFactory.instance.objectNode();
        InspectionChecklistCatalog.forEquipment("extincteur").keySet().forEach(
                checkId -> answers.putObject(checkId).put("value", "yes"));
        details.set("answers", answers);
        Inspection inspection = new Inspection(
                "KBS-2026-EXT00001",
                "extincteur",
                null,
                "CEET",
                "Agoe",
                "EXT-1",
                "Accueil",
                "K. Amegbo",
                UUID.randomUUID(),
                "tech@example.com",
                null,
                details);
        inspection.beforeInsert();

        byte[] pdf = new InspectionPdfService().generate(inspection);
        try (var document = Loader.loadPDF(pdf)) {
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("Corps sans dommage apparent"));
            assertTrue(text.contains("Contrôle qualitatif; aucun seuil normatif appliqué"));
            assertTrue(text.contains("À confirmer techniquement"));
        }
    }

    @Test
    void embedsPhotosLoadedFromPrivateStorageReferences() throws Exception {
        ObjectNode details = JsonNodeFactory.instance.objectNode();
        details.putObject("answers")
                .putObject("etat")
                .put("value", "nok")
                .put("comment", "Corrosion visible")
                .put("photoRef", UUID.randomUUID().toString());
        Inspection inspection = new Inspection(
                "KBS-2026-PHOTO001",
                "ria",
                null,
                "CEET",
                "Agoè",
                "1454",
                "Bureau",
                "K. Amegbo",
                UUID.randomUUID(),
                "tech@example.com",
                false,
                details);
        inspection.beforeInsert();

        byte[] imageBytes;
        try (InputStream input = getClass().getResourceAsStream("/report-assets/keinagroup.jpeg")) {
            imageBytes = input.readAllBytes();
        }
        byte[] pdf = new InspectionPdfService().generate(inspection, ignored -> imageBytes);

        try (var document = Loader.loadPDF(pdf)) {
            int embeddedImages = 0;
            for (var page : document.getPages()) {
                for (var name : page.getResources().getXObjectNames()) {
                    if (page.getResources().getXObject(name) instanceof PDImageXObject) {
                        embeddedImages++;
                    }
                }
            }
            assertTrue(embeddedImages >= 3, "Le PDF doit intégrer la photo stockée et les deux logos.");
        }
    }
}
