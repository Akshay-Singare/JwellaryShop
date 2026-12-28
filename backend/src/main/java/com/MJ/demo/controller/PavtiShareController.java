package com.MJ.demo.controller;

import com.MJ.demo.entity.Customer;
import com.MJ.demo.repositorys.CustomerRepository;
import com.MJ.demo.services.CustomerService;
import com.MJ.demo.services.WhatsAppService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class PavtiShareController {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int SHARE_LINK_DAYS = 30;

    private final CustomerService customerService;
    private final CustomerRepository customerRepository;
    private final WhatsAppService whatsAppService;

    @Value("${app.public-base-url:}")
    private String publicBaseUrl;

    @GetMapping("/api/whatsapp/status")
    public ResponseEntity<Map<String, Object>> getWhatsAppStatus() {
        return ResponseEntity.ok(Map.of("configured", whatsAppService.isConfigured()));
    }

    @Transactional
    @PostMapping("/api/customers/{id}/report/share-link")
    public ResponseEntity<Map<String, Object>> createShareLink(@PathVariable Long id) {
        Customer customer = customerService.findCustomerOrThrow(id);
        customerService.loadReportPdf(id); // Ensure PDF exists

        String token = customer.getReportShareToken();
        boolean expired = customer.getReportShareExpiresAt() == null
                || customer.getReportShareExpiresAt().isBefore(LocalDateTime.now());
        if (token == null || token.isBlank() || expired) {
            token = generateShortToken();
            customer.setReportShareToken(token);
        }
        customer.setReportShareExpiresAt(LocalDateTime.now().plusDays(SHARE_LINK_DAYS));
        customerRepository.save(customer);

        String path = "/api/public/pavti/" + token;
        String base = publicBaseUrl == null ? "" : publicBaseUrl.trim().replaceAll("/+$", "");
        String fullUrl = base.isEmpty() ? path : base + path;

        return ResponseEntity.ok(Map.of(
                "path", path,
                "shareUrl", fullUrl,
                "expiresInDays", SHARE_LINK_DAYS
        ));
    }

    @PostMapping(value = "/api/customers/{id}/report/send-whatsapp", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> sendPavtiOnWhatsApp(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "phone", required = false) String phone,
            @RequestParam(value = "caption", required = false) String caption) throws IOException {
        Customer customer = customerService.findCustomerOrThrow(id);
        String targetPhone = (phone != null && !phone.isBlank()) ? phone : customer.getMobileNumber();
        String fileName = (file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank())
                ? file.getOriginalFilename()
                : "MJ-Pavti.pdf";

        // Send directly from memory — does NOT save the PDF to disk or update the database
        String messageId = whatsAppService.sendPdfDocument(
                targetPhone,
                file.getBytes(),
                fileName,
                caption == null ? "" : caption
        );

        return ResponseEntity.ok(Map.of(
                "sent", true,
                "messageId", messageId == null ? "" : messageId,
                "fileName", fileName
        ));
    }

    @GetMapping("/api/public/pavti/{token}")
    public ResponseEntity<?> viewSharedPavti(@PathVariable String token) {
        Customer customer = customerRepository.findByReportShareToken(token).orElse(null);
        if (customer == null
                || customer.getReportShareExpiresAt() == null
                || customer.getReportShareExpiresAt().isBefore(LocalDateTime.now())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("status", 401, "message", "This Pavti link is invalid or expired."));
        }

        CustomerService.SavedReportResource saved = customerService.loadReportPdf(customer.getId());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + saved.fileName() + "\"")
                .body(saved.resource());
    }

    private String generateShortToken() {
        byte[] bytes = new byte[12]; // 16 URL-safe Base64 characters
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
