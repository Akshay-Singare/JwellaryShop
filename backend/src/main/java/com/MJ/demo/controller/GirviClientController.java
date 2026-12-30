package com.MJ.demo.controller;

import com.MJ.demo.dto.GirviClientDTO;
import com.MJ.demo.dto.GirviClientRequestDTO;
import com.MJ.demo.dto.PagedResponseDTO;
import com.MJ.demo.services.girvi.GirviClientService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/girvi/clients")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class GirviClientController {

    private final GirviClientService clientService;

    @GetMapping
    public ResponseEntity<PagedResponseDTO<GirviClientDTO>> getClientsPage(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(clientService.getClientsPage(search, page, size));
    }

    @GetMapping("/search")
    public ResponseEntity<List<GirviClientDTO>> searchQuick(
            @RequestParam(required = false, defaultValue = "") String q) {
        return ResponseEntity.ok(clientService.searchQuick(q));
    }

    @GetMapping("/{id}")
    public ResponseEntity<GirviClientDTO> getClientById(@PathVariable Long id) {
        return ResponseEntity.ok(clientService.getClientById(id));
    }

    @PostMapping
    public ResponseEntity<GirviClientDTO> createClient(@Valid @RequestBody GirviClientRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(clientService.createClient(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<GirviClientDTO> updateClient(
            @PathVariable Long id,
            @Valid @RequestBody GirviClientRequestDTO request) {
        return ResponseEntity.ok(clientService.updateClient(id, request));
    }

    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<GirviClientDTO> uploadPhoto(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(clientService.uploadPhoto(id, file));
    }

    @DeleteMapping("/{id}/photo")
    public ResponseEntity<GirviClientDTO> deletePhoto(@PathVariable Long id) {
        return ResponseEntity.ok(clientService.deletePhoto(id));
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<byte[]> getPhoto(@PathVariable Long id) {
        GirviClientService.ClientPhotoPayload payload = clientService.loadPhoto(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store, max-age=0")
                .header("X-Content-Type-Options", "nosniff")
                .body(payload.data());
    }
}
