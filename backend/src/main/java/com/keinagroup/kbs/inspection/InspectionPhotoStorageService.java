package com.keinagroup.kbs.inspection;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Base64;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import jakarta.annotation.PreDestroy;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Service
public class InspectionPhotoStorageService {
    private static final long MAX_PHOTO_BYTES = 2_000_000;

    private final String endpoint;
    private final String region;
    private final String bucket;
    private final String accessKey;
    private final String secretKey;
    private volatile S3Client s3Client;

    public InspectionPhotoStorageService(
            @Value("${app.photo-storage.endpoint:}") String endpoint,
            @Value("${app.photo-storage.region:gra}") String region,
            @Value("${app.photo-storage.bucket:}") String bucket,
            @Value("${app.photo-storage.access-key:}") String accessKey,
            @Value("${app.photo-storage.secret-key:}") String secretKey) {
        this.endpoint = endpoint;
        this.region = region;
        this.bucket = bucket;
        this.accessKey = accessKey;
        this.secretKey = secretKey;
    }

    public JsonNode storePhotos(JsonNode details, UUID inspectionId) {
        JsonNode copy = details.deepCopy();
        storePhotosRecursively(copy, inspectionId);
        return copy;
    }

    public byte[] read(UUID inspectionId, UUID photoId) {
        S3Client client = client();
        return client.getObjectAsBytes(GetObjectRequest.builder()
                        .bucket(bucket)
                        .key(objectKey(inspectionId, photoId))
                        .build())
                .asByteArray();
    }

    private void storePhotosRecursively(JsonNode node, UUID inspectionId) {
        if (node instanceof ObjectNode object) {
            object.remove("photoRef");
            JsonNode photoData = object.get("photoData");
            if (photoData != null && photoData.isTextual() && !photoData.asText().isBlank()) {
                byte[] bytes = decodePhoto(photoData.asText());
                UUID photoId = UUID.randomUUID();
                client().putObject(
                        PutObjectRequest.builder()
                                .bucket(bucket)
                                .key(objectKey(inspectionId, photoId))
                                .contentType("image/jpeg")
                                .build(),
                        RequestBody.fromBytes(bytes));
                object.put("photoRef", photoId.toString());
                object.remove("photoData");
            }
            object.elements().forEachRemaining(child -> storePhotosRecursively(child, inspectionId));
        } else if (node instanceof ArrayNode array) {
            array.forEach(child -> storePhotosRecursively(child, inspectionId));
        }
    }

    private byte[] decodePhoto(String dataUrl) {
        int separator = dataUrl.indexOf(',');
        if (separator < 0
                || !dataUrl.substring(0, separator).equals("data:image/jpeg;base64")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La photo doit être au format JPEG.");
        }
        try {
            byte[] bytes = Base64.getDecoder().decode(dataUrl.substring(separator + 1));
            if (bytes.length == 0 || bytes.length > MAX_PHOTO_BYTES) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La taille de la photo est invalide.");
            }
            return bytes;
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La photo est illisible.");
        }
    }

    private S3Client client() {
        if (endpoint.isBlank() || bucket.isBlank() || accessKey.isBlank() || secretKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Le stockage des photos n'est pas configuré. Contactez l'administrateur.");
        }
        if (s3Client == null) {
            synchronized (this) {
                if (s3Client == null) {
                    s3Client = S3Client.builder()
                            .endpointOverride(java.net.URI.create(endpoint))
                            .region(Region.of(region))
                            .credentialsProvider(StaticCredentialsProvider.create(
                                    AwsBasicCredentials.create(accessKey, secretKey)))
                            .serviceConfiguration(
                                    S3Configuration.builder().pathStyleAccessEnabled(true).build())
                            .build();
                }
            }
        }
        return s3Client;
    }

    @PreDestroy
    void closeClient() {
        if (s3Client != null) s3Client.close();
    }

    private String objectKey(UUID inspectionId, UUID photoId) {
        return "inspections/" + inspectionId + "/" + photoId + ".jpg";
    }
}
