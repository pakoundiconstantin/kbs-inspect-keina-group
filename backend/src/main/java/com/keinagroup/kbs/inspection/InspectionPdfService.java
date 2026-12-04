package com.keinagroup.kbs.inspection;

import com.fasterxml.jackson.databind.JsonNode;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.text.Normalizer;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDDocumentInformation;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;

@Service
public class InspectionPdfService {
    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMMM yyyy 'à' HH:mm", Locale.FRANCE)
                    .withZone(ZoneId.systemDefault());
    private static final Map<String, String> RIA_CHECK_LABELS = Map.ofEntries(
            Map.entry("degagement", "Dégagement"),
            Map.entry("encombrement", "Absence d'encombrement"),
            Map.entry("etat", "État général"),
            Map.entry("etiquetage", "Étiquetage"),
            Map.entry("porte", "Porte du coffret"),
            Map.entry("robinet", "Robinet et lance"),
            Map.entry("deroulement", "Déroulement du tuyau"),
            Map.entry("fuite", "Absence de fuite"),
            Map.entry("reenroulement", "Réenroulement"),
            Map.entry("lance", "Lance présente et en bon état"),
            Map.entry("signalisation", "Signalisation du coffret"),
            Map.entry("raccord", "Raccordements au repos"));
    private static final List<String> RIA_CHECK_ORDER = List.of(
            "degagement",
            "encombrement",
            "etat",
            "etiquetage",
            "porte",
            "robinet",
            "lance",
            "signalisation",
            "raccord",
            "deroulement",
            "fuite",
            "reenroulement");
    private static final Map<String, String> RIA_EXPECTED_VALUES = Map.ofEntries(
            Map.entry("degagement", "ok"),
            Map.entry("encombrement", "ok"),
            Map.entry("etat", "ok"),
            Map.entry("etiquetage", "ok"),
            Map.entry("porte", "ok"),
            Map.entry("robinet", "ok"),
            Map.entry("deroulement", "yes"),
            Map.entry("fuite", "no"),
            Map.entry("reenroulement", "yes"),
            Map.entry("lance", "ok"),
            Map.entry("signalisation", "ok"),
            Map.entry("raccord", "ok"));
    private static final Map<String, List<String>> CHECK_ORDER = Map.of(
            "extincteur",
            List.of("access", "body", "security", "pressure", "hose_nozzle", "label", "leak", "maintenance"),
            "hydrant",
            List.of("access", "sign", "body", "caps", "valve", "operation", "leak", "drainage"),
            "canon",
            List.of("mount", "access", "body", "nozzle", "controls", "movement", "control_operation", "water_pattern", "leak"),
            "tuyau",
            List.of("identification", "surface", "couplings", "storage", "continuity", "leak_test"),
            "lance",
            List.of("identification", "control", "body", "nozzle", "seals", "control_operation", "water_pattern", "leak"));

    private static final Color NAVY = new Color(28, 48, 67);
    private static final Color GREEN = new Color(19, 122, 76);
    private static final Color TEXT = new Color(40, 50, 60);
    private static final Color MUTED = new Color(100, 112, 124);
    private static final Color BORDER = new Color(220, 226, 232);
    private static final Color PALE = new Color(244, 247, 249);
    private static final Color GREEN_PALE = new Color(231, 245, 237);
    private static final Color RED = new Color(174, 48, 54);
    private static final Color RED_PALE = new Color(252, 237, 237);
    private static final Color AMBER = new Color(149, 98, 15);
    private static final Color AMBER_PALE = new Color(251, 245, 226);

    public byte[] generate(Inspection inspection) {
        return generate(inspection, photoRef -> null);
    }

    public byte[] generate(Inspection inspection, Function<String, byte[]> photoLoader) {
        try (PDDocument document = new PDDocument();
                ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDDocumentInformation metadata = document.getDocumentInformation();
            metadata.setTitle("Rapport d'inspection " + inspection.getReference());
            metadata.setAuthor("Keina Group - KBS Inspect");
            metadata.setSubject("Contrôle d'équipement de sécurité incendie");

            PDImageXObject keinaLogo = loadLogo(document, "/report-assets/keinagroup.jpeg");
            PDImageXObject kbsLogo = loadLogo(document, "/report-assets/kbsc.jpg");
            PageWriter writer = new PageWriter(document, inspection.getReference(), keinaLogo, kbsLogo, photoLoader);
            JsonNode details = inspection.getDetails();

            writer.title(inspection.getReference());
            writer.section("Synthèse du rapport");
            writer.keyValues(List.of(
                    new Field("Référence", inspection.getReference()),
                    new Field("Date d'inspection", formatDate(inspection)),
                    new Field("Statut", statusLabel(inspection)),
                    new Field("Résultat", resultLabel(inspection)),
                    new Field("Transmission", emailStatusLabel(inspection))));

            writer.section("Informations de l'intervention");
            writer.keyValues(List.of(
                    new Field("Société", inspection.getCompany()),
                    new Field("Site", inspection.getSite()),
                    new Field("Équipement", equipmentName(inspection.getEquipmentKey())),
                    new Field("Numéro d'équipement", inspection.getEquipmentNumber()),
                    new Field("Position", inspection.getPosition()),
                    new Field("Technicien", inspection.getTechnician()),
                    new Field("Email du technicien", valueOrMissing(inspection.getTechnicianEmail()))));

            writeReferential(writer, inspection, details.path("referentialSnapshot"));
            writeAnomalies(writer, details.path("anomalies"));
            writeChecklist(writer, inspection.getEquipmentKey(), details.path("answers"));
            writeMeasures(writer, details.path("measures"));
            writeTextSection(writer, "Recommandation technique", details.path("recommendation").asText(""));
            writeTextSection(writer, "Note technique", details.path("complianceNote").asText(""));
            writer.signature(inspection.getTechnician(), formatDate(inspection));
            writer.finish();

            document.save(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Impossible de générer le rapport PDF.", exception);
        }
    }

    private PDImageXObject loadLogo(PDDocument document, String resourcePath) throws IOException {
        try (InputStream input = getClass().getResourceAsStream(resourcePath)) {
            if (input == null) {
                throw new IOException("Logo PDF introuvable : " + resourcePath);
            }
            return PDImageXObject.createFromByteArray(document, input.readAllBytes(), resourcePath);
        }
    }

    private void writeReferential(PageWriter writer, Inspection inspection, JsonNode referential)
            throws IOException {
        writer.section("Référentiel et conformité");
        if (referential.isObject() && !referential.isEmpty()) {
            List<Field> fields = new ArrayList<>();
            fields.add(new Field("Référentiel", referential.path("name").asText("Non renseigné")));
            fields.add(new Field("Version", referential.path("version").asText("Non renseignée")));
            fields.add(new Field(
                    "Validation du référentiel",
                    referential.path("validated").asBoolean(false) ? "Validé" : "Non validé"));
            addThreshold(fields, referential, "staticMin", "Seuil de pression statique", "bar");
            addThreshold(fields, referential, "dynamicMin", "Seuil de pression dynamique", "bar");
            addThreshold(fields, referential, "flowMin", "Seuil de débit", "L/s");
            addThreshold(fields, referential, "clearanceCm", "Dégagement minimal", "cm");
            writer.keyValues(fields);
        } else if (inspection.getReferentialId() != null && !inspection.getReferentialId().isBlank()) {
            writer.keyValues(List.of(
                    new Field("Identifiant du référentiel", inspection.getReferentialId()),
                    new Field("État", "Référentiel non détaillé dans le rapport")));
        } else {
            writer.keyValues(List.of(
                    new Field("Référentiel", "Non configuré pour cette catégorie"),
                    new Field("Évaluation", "Contrôle qualitatif; aucun seuil normatif appliqué")));
        }
    }

    private void addThreshold(
            List<Field> fields, JsonNode referential, String key, String label, String unit) {
        JsonNode threshold = referential.path(key);
        if (threshold.isNumber()) {
            fields.add(new Field(label, threshold.asText() + " " + unit));
        }
    }

    private void writeAnomalies(PageWriter writer, JsonNode anomalies) throws IOException {
        if (!anomalies.isArray() || anomalies.isEmpty()) {
            return;
        }
        writer.section("Anomalies signalées");
        for (JsonNode anomaly : anomalies) {
            String label = anomaly.path("label").asText("Anomalie");
            String comment = anomaly.path("comment").asText("");
            writer.bullet(label + (comment.isBlank() ? "" : " - " + comment));
        }
    }

    private void writeChecklist(PageWriter writer, String equipmentKey, JsonNode answers)
            throws IOException {
        Map<String, String> labels =
                "ria".equals(equipmentKey)
                        ? RIA_CHECK_LABELS
                        : InspectionChecklistCatalog.forEquipment(equipmentKey);
        List<String> order =
                "ria".equals(equipmentKey)
                        ? RIA_CHECK_ORDER
                        : CHECK_ORDER.getOrDefault(equipmentKey, List.of());
        Set<String> written = new HashSet<>();

        writer.section("Points de contrôle");
        writer.checklistHeader();
        if (labels.isEmpty()) {
            writer.checkRow("Liste de contrôle", "Non disponible", "Aucune liste configurée.");
            return;
        }

        for (String key : order) {
            String label = labels.get(key);
            if (label != null) {
                JsonNode answer = answers.path(key);
                writer.checkRow(label, answer, checkResultLabel(equipmentKey, key, answer));
                written.add(key);
            }
        }
        List<Map.Entry<String, String>> remainingChecks = labels.entrySet().stream()
                .filter(entry -> !written.contains(entry.getKey()))
                .sorted(Map.Entry.comparingByKey())
                .toList();
        for (Map.Entry<String, String> entry : remainingChecks) {
            writer.checkRow(entry.getValue(), answers.path(entry.getKey()));
        }

        if (answers.isObject()) {
            var fields = answers.fields();
            while (fields.hasNext()) {
                var answer = fields.next();
                if (!labels.containsKey(answer.getKey())) {
                    writer.checkRow(humanize(answer.getKey()), answer.getValue());
                }
            }
        }
    }

    private void writeMeasures(PageWriter writer, JsonNode measures) throws IOException {
        if (!measures.isObject() || measures.isEmpty()) {
            return;
        }
        writer.section("Mesures relevées");
        writer.keyValues(List.of(
                new Field("Pression statique", measureValue(measures, "statique", "bar")),
                new Field("Pression dynamique", measureValue(measures, "dynamique", "bar")),
                new Field("Débit", measureValue(measures, "debit", "L/s"))));
    }

    private String measureValue(JsonNode measures, String key, String unit) {
        String value = measures.path(key).asText("");
        return value.isBlank() ? "Non renseignée" : value + " " + unit;
    }

    private void writeTextSection(PageWriter writer, String title, String value) throws IOException {
        if (value == null || value.isBlank()) {
            return;
        }
        writer.section(title);
        writer.paragraph(value);
    }

    private String formatDate(Inspection inspection) {
        return inspection.getCreatedAt() == null
                ? "Non renseignée"
                : DATE_FORMAT.format(inspection.getCreatedAt());
    }

    private String statusLabel(Inspection inspection) {
        if (inspection.getStatus() == null) {
            return "À confirmer";
        }
        return switch (inspection.getStatus()) {
            case PROVISIONAL -> "Provisoire";
            case CORRECTION -> "À corriger";
            case APPROVED -> "Finalisé";
        };
    }

    private String resultLabel(Inspection inspection) {
        Boolean compliant = inspection.getCompliant();
        if (compliant == null) {
            return "À confirmer techniquement";
        }
        return compliant ? "Conforme" : "Non conforme";
    }

    static String checkResultLabel(String equipmentKey, String checkId, JsonNode answer) {
        String value = answer.path("value").asText("");
        if (value.isBlank()) {
            return "Non renseigné";
        }
        if ("ria".equals(equipmentKey)) {
            return value.equals(RIA_EXPECTED_VALUES.get(checkId)) ? "Vérifié" : "Anomalie";
        }
        return PageWriter.answerLabel(value);
    }

    private String emailStatusLabel(Inspection inspection) {
        if (inspection.getEmailDeliveryStatus() == null) {
            return "Non renseignée";
        }
        return switch (inspection.getEmailDeliveryStatus()) {
            case PENDING -> "En attente d'envoi";
            case SENT -> "Envoyé à l'administrateur";
            case FAILED -> "Échec de l'envoi";
        };
    }

    private String equipmentName(String key) {
        return switch (key) {
            case "ria" -> "RIA";
            case "extincteur" -> "Extincteur";
            case "hydrant" -> "Hydrant";
            case "canon" -> "Canon incendie";
            case "tuyau" -> "Tuyau flexible";
            case "lance" -> "Lance incendie";
            default -> key;
        };
    }

    private String valueOrMissing(String value) {
        return value == null || value.isBlank() ? "Non renseigné" : value;
    }

    private static String humanize(String key) {
        String[] parts = key.replace('_', ' ').split("\\s+");
        StringBuilder label = new StringBuilder();
        for (String part : parts) {
            if (part.isBlank()) continue;
            if (!label.isEmpty()) label.append(' ');
            label.append(Character.toUpperCase(part.charAt(0))).append(part.substring(1));
        }
        return label.toString();
    }

    private static String printable(String value) {
        return Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFC)
                .replace('’', '\'')
                .replace('–', '-')
                .replace('—', '-')
                .replace('•', '-')
                .replace('\u00a0', ' ')
                .replaceAll("[^\\x20-\\xFF]", "?");
    }

    private record Field(String label, String value) {}

    private static final class PageWriter {
        private static final float PAGE_WIDTH = PDRectangle.A4.getWidth();
        private static final float PAGE_HEIGHT = PDRectangle.A4.getHeight();
        private static final float MARGIN = 46;
        private static final float CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
        private static final float BOTTOM_LIMIT = 62;
        private static final float CHECK_LABEL_WIDTH = 228;
        private static final float CHECK_RESULT_WIDTH = 88;
        private static final float CHECK_COMMENT_WIDTH =
                CONTENT_WIDTH - CHECK_LABEL_WIDTH - CHECK_RESULT_WIDTH;

        private final PDDocument document;
        private final String reference;
        private final PDFont regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
        private final PDFont bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
        private final PDImageXObject keinaLogo;
        private final PDImageXObject kbsLogo;
        private final Function<String, byte[]> photoLoader;
        private PDPage page;
        private PDPageContentStream content;
        private float y;
        private int checkRowIndex;

        private PageWriter(
                PDDocument document,
                String reference,
                PDImageXObject keinaLogo,
                PDImageXObject kbsLogo,
                Function<String, byte[]> photoLoader)
                throws IOException {
            this.document = document;
            this.reference = reference;
            this.keinaLogo = keinaLogo;
            this.kbsLogo = kbsLogo;
            this.photoLoader = photoLoader;
            newPage();
        }

        private void title(String reportReference) throws IOException {
            ensureSpace(78);
            content.setNonStrokingColor(NAVY);
            content.addRect(MARGIN, y - 64, CONTENT_WIDTH, 64);
            content.fill();
            content.setNonStrokingColor(GREEN);
            content.addRect(MARGIN, y - 64, 5, 64);
            content.fill();
            text("RAPPORT D'INSPECTION", MARGIN + 17, y - 25, 300, 17, true, Color.WHITE);
            text("Contrôle des équipements de sécurité incendie", MARGIN + 17, y - 45, 320, 9, false, new Color(218, 228, 236));
            text(reportReference, MARGIN + CONTENT_WIDTH - 150, y - 28, 136, 8, true, Color.WHITE);
            y -= 78;
        }

        private void section(String heading) throws IOException {
            ensureSpace(34);
            content.setNonStrokingColor(PALE);
            content.addRect(MARGIN, y - 24, CONTENT_WIDTH, 24);
            content.fill();
            content.setNonStrokingColor(GREEN);
            content.addRect(MARGIN, y - 24, 3, 24);
            content.fill();
            text(heading.toUpperCase(Locale.FRANCE), MARGIN + 11, y - 16, CONTENT_WIDTH - 22, 9, true, NAVY);
            y -= 33;
        }

        private void keyValues(List<Field> fields) throws IOException {
            float gap = 9;
            float cellWidth = (CONTENT_WIDTH - gap) / 2;
            for (int index = 0; index < fields.size(); index += 2) {
                Field left = fields.get(index);
                Field right = index + 1 < fields.size() ? fields.get(index + 1) : null;
                List<String> leftLines = wrap(left.value(), regular, 9, cellWidth - 20);
                List<String> rightLines =
                        right == null ? List.of() : wrap(right.value(), regular, 9, cellWidth - 20);
                int lineCount = Math.max(leftLines.size(), rightLines.size());
                float height = Math.max(40, 26 + lineCount * 11);
                ensureSpace(height + 7);
                drawField(left, leftLines, MARGIN, y, cellWidth, height);
                if (right != null) {
                    drawField(right, rightLines, MARGIN + cellWidth + gap, y, cellWidth, height);
                }
                y -= height + 7;
            }
            y -= 2;
        }

        private void drawField(
                Field field, List<String> lines, float x, float top, float width, float height)
                throws IOException {
            content.setNonStrokingColor(PALE);
            content.addRect(x, top - height, width, height);
            content.fill();
            text(field.label().toUpperCase(Locale.FRANCE), x + 10, top - 13, width - 20, 7, true, MUTED);
            float baseline = top - 27;
            for (String line : lines) {
                text(line, x + 10, baseline, width - 20, 9, true, TEXT);
                baseline -= 11;
            }
        }

        private void checklistHeader() throws IOException {
            ensureSpace(27);
            content.setNonStrokingColor(NAVY);
            content.addRect(MARGIN, y - 24, CONTENT_WIDTH, 24);
            content.fill();
            text("POINT CONTRÔLÉ", MARGIN + 8, y - 15, CHECK_LABEL_WIDTH - 12, 8, true, Color.WHITE);
            text("RÉSULTAT", MARGIN + CHECK_LABEL_WIDTH + 5, y - 15, CHECK_RESULT_WIDTH - 8, 8, true, Color.WHITE);
            text("OBSERVATION", MARGIN + CHECK_LABEL_WIDTH + CHECK_RESULT_WIDTH + 5, y - 15, CHECK_COMMENT_WIDTH - 10, 8, true, Color.WHITE);
            y -= 24;
            checkRowIndex = 0;
        }

        private void checkRow(String label, JsonNode answer) throws IOException {
            checkRow(label, answer, answerLabel(answer.path("value").asText("")));
        }

        private void checkRow(String label, JsonNode answer, String status) throws IOException {
            String comment = answer.path("comment").asText("");
            String photo = answer.path("photo").asText("");
            String photoData = answer.path("photoData").asText("");
            String photoRef = answer.path("photoRef").asText("");
            List<String> labelLines = wrap(label, regular, 8.5f, CHECK_LABEL_WIDTH - 16);
            List<String> commentLines =
                    wrap(comment.isBlank() ? "—" : comment, regular, 8.5f, CHECK_COMMENT_WIDTH - 16);
            int lineCount = Math.max(labelLines.size(), commentLines.size());
            float height = Math.max(30, 12 + lineCount * 10);
            if (ensureSpace(height)) {
                checklistHeader();
            }

            Color rowBackground = checkRowIndex++ % 2 == 0 ? Color.WHITE : PALE;
            content.setNonStrokingColor(rowBackground);
            content.addRect(MARGIN, y - height, CONTENT_WIDTH, height);
            content.fill();
            content.setStrokingColor(BORDER);
            content.setLineWidth(0.45f);
            content.moveTo(MARGIN, y - height);
            content.lineTo(MARGIN + CONTENT_WIDTH, y - height);
            content.stroke();

            float baseline = y - 13;
            for (String line : labelLines) {
                text(line, MARGIN + 8, baseline, CHECK_LABEL_WIDTH - 16, 8.5f, false, TEXT);
                baseline -= 10;
            }
            drawStatus(status, MARGIN + CHECK_LABEL_WIDTH + 5, y - height / 2 - 4);
            baseline = y - 13;
            for (String line : commentLines) {
                text(line, MARGIN + CHECK_LABEL_WIDTH + CHECK_RESULT_WIDTH + 5, baseline, CHECK_COMMENT_WIDTH - 16, 8.5f, false, MUTED);
                baseline -= 10;
            }
            y -= height;

            if (!photoData.isBlank()) {
                addPhoto(photoData, label);
            } else if (!photoRef.isBlank()) {
                byte[] bytes = photoLoader.apply(photoRef);
                if (bytes == null) throw new IOException("Photo de constat introuvable : " + photoRef);
                drawPhoto(PDImageXObject.createFromByteArray(document, bytes, label), label);
            } else if (!photo.isBlank()) {
                paragraph("Photo associée : " + photo);
            }
        }

        private void checkRow(String label, String result, String comment) throws IOException {
            checkRow(label, result, comment, null);
        }

        private void checkRow(
                String label, String result, String comment, PDImageXObject photo) throws IOException {
            List<String> labelLines = wrap(label, regular, 8.5f, CHECK_LABEL_WIDTH - 16);
            List<String> commentLines =
                    wrap(comment.isBlank() ? "—" : comment, regular, 8.5f, CHECK_COMMENT_WIDTH - 16);
            float height = Math.max(30, 12 + Math.max(labelLines.size(), commentLines.size()) * 10);
            if (ensureSpace(height)) {
                checklistHeader();
            }
            content.setNonStrokingColor(checkRowIndex++ % 2 == 0 ? Color.WHITE : PALE);
            content.addRect(MARGIN, y - height, CONTENT_WIDTH, height);
            content.fill();
            content.setStrokingColor(BORDER);
            content.setLineWidth(0.45f);
            content.moveTo(MARGIN, y - height);
            content.lineTo(MARGIN + CONTENT_WIDTH, y - height);
            content.stroke();

            float baseline = y - 13;
            for (String line : labelLines) {
                text(line, MARGIN + 8, baseline, CHECK_LABEL_WIDTH - 16, 8.5f, false, TEXT);
                baseline -= 10;
            }
            drawStatus(result, MARGIN + CHECK_LABEL_WIDTH + 5, y - height / 2 - 4);
            baseline = y - 13;
            for (String line : commentLines) {
                text(line, MARGIN + CHECK_LABEL_WIDTH + CHECK_RESULT_WIDTH + 5, baseline, CHECK_COMMENT_WIDTH - 16, 8.5f, false, MUTED);
                baseline -= 10;
            }
            y -= height;
            if (photo != null) {
                drawPhoto(photo, label);
            }
        }

        private void drawStatus(String status, float x, float yPosition) throws IOException {
            Color background = statusBackground(status);
            Color foreground = statusForeground(status);
            content.setNonStrokingColor(background);
            content.addRect(x, yPosition, CHECK_RESULT_WIDTH - 10, 16);
            content.fill();
            text(status, x + 5, yPosition + 5, CHECK_RESULT_WIDTH - 20, 7.5f, true, foreground);
        }

        private void bullet(String value) throws IOException {
            List<String> lines = wrap(value, regular, 9, CONTENT_WIDTH - 30);
            float height = lines.size() * 12 + 8;
            ensureSpace(height);
            content.setNonStrokingColor(RED);
            content.addRect(MARGIN + 2, y - 10, 4, 4);
            content.fill();
            float baseline = y - 9;
            for (String line : lines) {
                text(line, MARGIN + 14, baseline, CONTENT_WIDTH - 25, 9, false, TEXT);
                baseline -= 12;
            }
            y -= height;
        }

        private void paragraph(String value) throws IOException {
            List<String> lines = wrap(value, regular, 9, CONTENT_WIDTH - 8);
            ensureSpace(lines.size() * 12 + 8);
            float baseline = y - 2;
            for (String line : lines) {
                text(line, MARGIN + 4, baseline, CONTENT_WIDTH - 8, 9, false, TEXT);
                baseline -= 12;
            }
            y = baseline - 5;
        }

        private void signature(String technician, String date) throws IOException {
            section("Validation");
            ensureSpace(58);
            content.setNonStrokingColor(GREEN_PALE);
            content.addRect(MARGIN, y - 48, CONTENT_WIDTH, 48);
            content.fill();
            text("Rapport finalisé par", MARGIN + 12, y - 17, 200, 8, false, MUTED);
            text(
                    technician == null || technician.isBlank() ? "Non renseigné" : technician,
                    MARGIN + 12,
                    y - 33,
                    225,
                    10,
                    true,
                    TEXT);
            text("Date de validation", MARGIN + 280, y - 17, 200, 8, false, MUTED);
            text(date, MARGIN + 280, y - 33, 210, 10, true, TEXT);
            y -= 58;
        }

        private void addPhoto(String dataUrl, String label) throws IOException {
            int separator = dataUrl.indexOf(',');
            if (separator < 0 || !dataUrl.substring(0, separator).contains(";base64")) {
                paragraph("Photo non intégrée (format de fichier non pris en charge) : " + label);
                return;
            }

            PDImageXObject image;
            try {
                byte[] bytes = Base64.getDecoder().decode(dataUrl.substring(separator + 1));
                image = PDImageXObject.createFromByteArray(document, bytes, "constat");
            } catch (IllegalArgumentException | IOException exception) {
                paragraph("Photo non intégrée (fichier illisible) : " + label);
                return;
            }
            drawPhoto(image, label);
        }

        private void drawPhoto(PDImageXObject image, String label) throws IOException {
            float maxWidth = 210;
            float maxHeight = 125;
            float scale = Math.min(maxWidth / image.getWidth(), maxHeight / image.getHeight());
            float width = image.getWidth() * scale;
            float height = image.getHeight() * scale;
            if (ensureSpace(height + 26)) {
                section("Photos de constat");
            }
            text("Photo de constat - " + label, MARGIN + 8, y - 10, CONTENT_WIDTH - 16, 8, true, MUTED);
            y -= 18;
            content.drawImage(image, MARGIN + 8, y - height, width, height);
            y -= height + 10;
        }

        private boolean ensureSpace(float height) throws IOException {
            if (y - height < BOTTOM_LIMIT) {
                newPage();
                return true;
            }
            return false;
        }

        private void newPage() throws IOException {
            if (content != null) {
                content.close();
            }
            page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            content = new PDPageContentStream(document, page);

            drawLogo(keinaLogo, MARGIN, PAGE_HEIGHT - 82, 155, 72);
            drawLogo(kbsLogo, PAGE_WIDTH - MARGIN - 58, PAGE_HEIGHT - 82, 58, 72);
            text("KBS INSPECT", 218, PAGE_HEIGHT - 34, 260, 11, true, NAVY);
            text("RAPPORT DE CONTRÔLE TECHNIQUE", 218, PAGE_HEIGHT - 52, 260, 8, false, MUTED);
            content.setStrokingColor(BORDER);
            content.setLineWidth(0.8f);
            content.moveTo(MARGIN, PAGE_HEIGHT - 91);
            content.lineTo(PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 91);
            content.stroke();
            y = PAGE_HEIGHT - 108;
        }

        private void drawLogo(PDImageXObject image, float x, float y, float maxWidth, float maxHeight)
                throws IOException {
            float scale = Math.min(maxWidth / image.getWidth(), maxHeight / image.getHeight());
            float width = image.getWidth() * scale;
            float height = image.getHeight() * scale;
            content.drawImage(image, x, y, width, height);
        }

        private void text(
                String value,
                float x,
                float baseline,
                float maxWidth,
                float size,
                boolean isBold,
                Color color)
                throws IOException {
            PDFont font = isBold ? bold : regular;
            List<String> lines = wrap(value, font, size, maxWidth);
            float currentBaseline = baseline;
            for (String line : lines) {
                content.beginText();
                content.setFont(font, size);
                content.setNonStrokingColor(color);
                content.newLineAtOffset(x, currentBaseline);
                content.showText(line);
                content.endText();
                currentBaseline -= size + 2;
            }
        }

        private List<String> wrap(String value, PDFont font, float size, float maxWidth)
                throws IOException {
            String cleaned = printable(value).replace('\n', ' ').replace('\r', ' ').trim();
            if (cleaned.isEmpty()) {
                return List.of("—");
            }
            List<String> lines = new ArrayList<>();
            StringBuilder current = new StringBuilder();
            for (String word : cleaned.split("\\s+")) {
                String candidate = current.isEmpty() ? word : current + " " + word;
                if (font.getStringWidth(candidate) * size / 1000 <= maxWidth || current.isEmpty()) {
                    current.setLength(0);
                    current.append(candidate);
                } else {
                    lines.add(current.toString());
                    current.setLength(0);
                    current.append(word);
                }
            }
            if (!current.isEmpty()) {
                lines.add(current.toString());
            }
            return lines;
        }

        private void finish() throws IOException {
            if (content != null) {
                content.close();
                content = null;
            }
            int pageCount = document.getNumberOfPages();
            for (int index = 0; index < pageCount; index++) {
                PDPage currentPage = document.getPage(index);
                try (PDPageContentStream footer =
                        new PDPageContentStream(
                                document,
                                currentPage,
                                PDPageContentStream.AppendMode.APPEND,
                                true,
                                true)) {
                    footer.setStrokingColor(BORDER);
                    footer.setLineWidth(0.6f);
                    footer.moveTo(MARGIN, 48);
                    footer.lineTo(PAGE_WIDTH - MARGIN, 48);
                    footer.stroke();
                    footer.beginText();
                    footer.setFont(regular, 7.5f);
                    footer.setNonStrokingColor(MUTED);
                    footer.newLineAtOffset(MARGIN, 34);
                    footer.showText(printable("KBS Inspect - " + reference));
                    footer.endText();
                    footer.beginText();
                    footer.setFont(regular, 7.5f);
                    footer.setNonStrokingColor(MUTED);
                    footer.newLineAtOffset(PAGE_WIDTH - MARGIN - 60, 34);
                    footer.showText("Page " + (index + 1) + " / " + pageCount);
                    footer.endText();
                }
            }
        }

        private static String answerLabel(String value) {
            return switch (value) {
                case "ok", "yes" -> "Vérifié";
                case "nok", "no" -> "Anomalie";
                case "not_tested" -> "Non réalisé";
                default -> value == null || value.isBlank() ? "Non renseigné" : value;
            };
        }

        private static Color statusBackground(String status) {
            return switch (status.toLowerCase(Locale.FRANCE)) {
                case "vérifié", "conforme" -> GREEN_PALE;
                case "anomalie", "non conforme" -> RED_PALE;
                case "non réalisé", "à confirmer" -> AMBER_PALE;
                default -> PALE;
            };
        }

        private static Color statusForeground(String status) {
            return switch (status.toLowerCase(Locale.FRANCE)) {
                case "vérifié", "conforme" -> GREEN;
                case "anomalie", "non conforme" -> RED;
                case "non réalisé", "à confirmer" -> AMBER;
                default -> MUTED;
            };
        }
    }
}
