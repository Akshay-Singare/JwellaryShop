package com.MJ.demo.controller;

import com.MJ.demo.dto.JewelleryPhotoDTO;
import com.MJ.demo.dto.JewelleryPhotoListDTO;
import com.MJ.demo.services.JewelleryPhotoService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/photos")
@RequiredArgsConstructor
public class JewelleryPhotoController {

    private final JewelleryPhotoService photoService;

    @GetMapping
    public ResponseEntity<JewelleryPhotoListDTO> getAllPhotos() {
        return ResponseEntity.ok(photoService.getAllPhotos());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<JewelleryPhotoDTO> uploadPhoto(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "category", required = false) String category) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(photoService.uploadPhoto(file, title, description, category));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<JewelleryPhotoDTO> updatePhoto(
            @PathVariable Long id,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "category", required = false) String category) {
        return ResponseEntity.ok(photoService.updatePhoto(id, file, title, description, category));
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> getPhotoFile(@PathVariable Long id) {
        JewelleryPhotoService.PhotoFileResource photo = photoService.loadPhotoFile(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(photo.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + photo.fileName() + "\"")
                .body(photo.resource());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deletePhoto(@PathVariable Long id) {
        return ResponseEntity.ok(photoService.deletePhoto(id));
    }
}
