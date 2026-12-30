package com.MJ.demo.controller;

import com.MJ.demo.dto.*;
import com.MJ.demo.entity.GirviStatus;
import com.MJ.demo.services.GirviService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/girvi")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class GirviController {

    private final GirviService girviService;

    @GetMapping("/summary")
    public ResponseEntity<GirviSummaryDTO> getSummary() {
        return ResponseEntity.ok(girviService.getSummary());
    }

    @GetMapping
    public ResponseEntity<PagedResponseDTO<GirviResponseDTO>> getRecordsPage(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) GirviStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(girviService.getRecordsPage(search, status, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<GirviResponseDTO> getRecordById(@PathVariable Long id) {
        return ResponseEntity.ok(girviService.getRecordById(id));
    }

    @PostMapping
    public ResponseEntity<GirviResponseDTO> createRecord(@Valid @RequestBody GirviRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(girviService.createRecord(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<GirviResponseDTO> updateRecord(
            @PathVariable Long id,
            @Valid @RequestBody GirviRequestDTO request) {
        return ResponseEntity.ok(girviService.updateRecord(id, request));
    }

    @PostMapping("/{id}/payments")
    public ResponseEntity<GirviResponseDTO> addPayment(
            @PathVariable Long id,
            @Valid @RequestBody GirviPaymentRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(girviService.addPayment(id, request));
    }

    @DeleteMapping("/{id}/payments/{paymentId}")
    public ResponseEntity<GirviResponseDTO> deletePayment(
            @PathVariable Long id,
            @PathVariable Long paymentId) {
        return ResponseEntity.ok(girviService.deletePayment(id, paymentId));
    }

    @PostMapping("/{id}/close")
    public ResponseEntity<GirviResponseDTO> closeAndRelease(
            @PathVariable Long id,
            @Valid @RequestBody GirviCloseRequestDTO request) {
        return ResponseEntity.ok(girviService.closeAndRelease(id, request));
    }

    @PostMapping(value = "/{id}/item-photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<GirviResponseDTO> uploadItemPhoto(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(girviService.uploadItemPhoto(id, file));
    }

    @DeleteMapping("/{id}/item-photo")
    public ResponseEntity<GirviResponseDTO> deleteItemPhoto(@PathVariable Long id) {
        return ResponseEntity.ok(girviService.deleteItemPhoto(id));
    }

    @GetMapping("/{id}/item-photo")
    public ResponseEntity<byte[]> getItemPhoto(@PathVariable Long id) {
        GirviService.ItemPhotoPayload payload = girviService.loadItemPhoto(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store, max-age=0")
                .header("X-Content-Type-Options", "nosniff")
                .body(payload.data());
    }

    @GetMapping(value = "/export", produces = "text/csv")
    public ResponseEntity<byte[]> exportCsv() {
        String csv = girviService.exportBackupCsv();
        String fileName = "MJ-Girvi-Backup-" + LocalDate.now() + ".csv";
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                .header(HttpHeaders.CACHE_CONTROL, "no-store, no-cache, must-revalidate, private")
                .header("Pragma", "no-cache")
                .header("X-Content-Type-Options", "nosniff")
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
