package com.keinagroup.kbs.inspection;

import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.mail.MailProperties;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class ReportDeliveryService {
    private static final Logger LOGGER = LoggerFactory.getLogger(ReportDeliveryService.class);

    private final InspectionService inspectionService;
    private final InspectionPdfService pdfService;
    private final InspectionPhotoStorageService photoStorage;
    private final ObjectProvider<JavaMailSender> mailSenders;
    private final MailProperties mailProperties;
    private final String recipient;
    private final String senderAddress;

    public ReportDeliveryService(
            InspectionService inspectionService,
            InspectionPdfService pdfService,
            InspectionPhotoStorageService photoStorage,
            ObjectProvider<JavaMailSender> mailSenders,
            MailProperties mailProperties,
            @Value("${app.report.recipient:}") String recipient,
            @Value("${app.report.from:no-reply@keinagroup.local}") String senderAddress) {
        this.inspectionService = inspectionService;
        this.pdfService = pdfService;
        this.photoStorage = photoStorage;
        this.mailSenders = mailSenders;
        this.mailProperties = mailProperties;
        this.recipient = recipient;
        this.senderAddress = senderAddress;
    }

    public DeliveryResult deliver(Inspection inspection) {
        if (inspection.getEmailDeliveryStatus() == EmailDeliveryStatus.SENT) {
            return new DeliveryResult(EmailDeliveryStatus.SENT, "Le rapport a deja ete envoye.");
        }
        byte[] pdf = pdfService.generate(
                inspection, photoRef -> photoStorage.read(inspection.getId(), java.util.UUID.fromString(photoRef)));
        JavaMailSender mailSender = mailSenders.getIfAvailable();
        if (mailSender == null || mailProperties.getHost() == null || mailProperties.getHost().isBlank()
                || recipient.isBlank()) {
            inspectionService.updateEmailDeliveryStatus(inspection, EmailDeliveryStatus.PENDING);
            return new DeliveryResult(
                    EmailDeliveryStatus.PENDING,
                    "Rapport final enregistre. Configurez le SMTP pour envoyer le PDF par email.");
        }

        try {
            var message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(senderAddress);
            helper.setTo(recipient);
            helper.setSubject("Rapport KBS final - " + inspection.getReference());
            helper.setText("Le rapport final de l'intervention est joint a cet email.\n"
                    + "Technicien : " + inspection.getTechnician() + "\n"
                    + "Societe : " + inspection.getCompany() + "\n"
                    + "Site : " + inspection.getSite() + "\n"
                    + "Equipement : " + inspection.getEquipmentKey() + " " + inspection.getEquipmentNumber());
            helper.addAttachment(inspection.getReference() + ".pdf", new ByteArrayResource(pdf), "application/pdf");
            mailSender.send(message);
            inspectionService.updateEmailDeliveryStatus(inspection, EmailDeliveryStatus.SENT);
            return new DeliveryResult(EmailDeliveryStatus.SENT, "Rapport final envoye par email.");
        } catch (MailException | MessagingException exception) {
            LOGGER.warn("Email delivery failed for report {}", inspection.getReference(), exception);
            inspectionService.updateEmailDeliveryStatus(inspection, EmailDeliveryStatus.FAILED);
            return new DeliveryResult(
                    EmailDeliveryStatus.FAILED,
                    "Le rapport est enregistre, mais l'email n'a pas ete envoye. Verifiez la configuration SMTP.");
        }
    }

    public record DeliveryResult(EmailDeliveryStatus status, String message) {}
}
