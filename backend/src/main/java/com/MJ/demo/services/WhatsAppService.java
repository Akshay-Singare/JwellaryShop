package com.MJ.demo.services;

import com.MJ.demo.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.Map;

/**
 * Sends Pavti PDF documents directly to a customer's WhatsApp number via
 * the official Meta WhatsApp Business Cloud API.
 */
@Slf4j
@Service
public class WhatsAppService {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;

    @Value("${app.whatsapp.phone-number-id:}")
    private String phoneNumberId;

    @Value("${app.whatsapp.access-token:}")
    private String accessToken;

    @Value("${app.whatsapp.api-version:v21.0}")
    private String apiVersion;

    public WhatsAppService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(20000);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    public boolean isConfigured() {
        return phoneNumberId != null && !phoneNumberId.isBlank()
                && accessToken != null && !accessToken.isBlank();
    }

    public String sendPdfDocument(String rawPhone, byte[] pdfBytes, String fileName, String caption) {
        if (!isConfigured()) {
            throw new BadRequestException(
                "WhatsApp Cloud API is not configured yet. Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN."
            );
        }

        String recipient = normalizePhone(rawPhone);
        if (recipient == null) {
            throw new BadRequestException("A valid 10-digit customer phone number is required to send directly on WhatsApp.");
        }

        String baseUrl = "https://graph.facebook.com/" + apiVersion.trim() + "/" + phoneNumberId.trim();

        // 1. Upload the PDF binary to Meta Media API
        String mediaId = uploadPdfMedia(baseUrl, pdfBytes, fileName);

        // 2. Send the uploaded PDF directly as a WhatsApp document message
        Map<String, Object> documentPayload = Map.of(
                "id", mediaId,
                "filename", fileName,
                "caption", caption == null ? "" : caption
        );
        Map<String, Object> messagePayload = Map.of(
                "messaging_product", "whatsapp",
                "to", recipient,
                "type", "document",
                "document", documentPayload
        );

        try {
            Map<String, Object> sendResp = restClient.post()
                    .uri(baseUrl + "/messages")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken.trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(messagePayload)
                    .retrieve()
                    .body(MAP_TYPE);
            return extractMessageId(sendResp);
        } catch (RestClientResponseException ex) {
            log.error("WhatsApp send message failed ({}): {}", ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new IllegalStateException("WhatsApp API rejected the message: " + ex.getStatusCode());
        }
    }

    private String uploadPdfMedia(String baseUrl, byte[] pdfBytes, String fileName) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("messaging_product", "whatsapp");
        body.add("type", "application/pdf");
        body.add("file", new ByteArrayResource(pdfBytes) {
            @Override
            public String getFilename() {
                return fileName;
            }
        });

        try {
            Map<String, Object> uploadResp = restClient.post()
                    .uri(baseUrl + "/media")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken.trim())
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(MAP_TYPE);
            Object id = uploadResp != null ? uploadResp.get("id") : null;
            if (id == null) {
                throw new IllegalStateException("Meta Media API did not return a media ID.");
            }
            return String.valueOf(id);
        } catch (RestClientResponseException ex) {
            log.error("WhatsApp media upload failed ({}): {}", ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new IllegalStateException("Failed to upload Pavti PDF to WhatsApp API: " + ex.getStatusCode());
        }
    }

    @SuppressWarnings("unchecked")
    private String extractMessageId(Map<String, Object> response) {
        if (response == null) return null;
        Object messages = response.get("messages");
        if (messages instanceof java.util.List<?> list && !list.isEmpty() && list.get(0) instanceof Map<?, ?> first) {
            Object id = ((Map<String, Object>) first).get("id");
            return id != null ? String.valueOf(id) : null;
        }
        return null;
    }

    private String normalizePhone(String raw) {
        if (raw == null) return null;
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() == 10) return "91" + digits;
        if (digits.length() >= 11 && digits.length() <= 15) return digits;
        return null;
    }
}
