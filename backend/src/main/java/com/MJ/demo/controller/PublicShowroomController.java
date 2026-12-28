package com.MJ.demo.controller;

import com.MJ.demo.dto.MetalRatesDTO;
import com.MJ.demo.dto.ShopSettingsDTO;
import com.MJ.demo.entity.JewelleryPhoto;
import com.MJ.demo.repositorys.JewelleryPhotoRepository;
import com.MJ.demo.services.JewelleryPhotoService;
import com.MJ.demo.services.MetalRateService;
import com.MJ.demo.services.ShopSettingsService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Strictly read-only public endpoints for the MJ Jewellers showroom home page.
 * Never exposes customer records, admin settings, or internal disk paths.
 */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicShowroomController {

    private final ShopSettingsService shopSettingsService;
    private final MetalRateService metalRateService;
    private final JewelleryPhotoRepository photoRepository;
    private final JewelleryPhotoService photoService;

    @GetMapping("/shop")
    public ResponseEntity<ShopSettingsDTO> getPublicShop() {
        return ResponseEntity.ok(shopSettingsService.getSettings());
    }

    @GetMapping("/rates")
    public ResponseEntity<MetalRatesDTO> getPublicRates() {
        return ResponseEntity.ok(metalRateService.getRates(false));
    }

    @GetMapping("/photos")
    public ResponseEntity<List<Map<String, Object>>> getPublicPhotos() {
        List<JewelleryPhoto> photos = photoRepository.findAllByOrderByCreatedAtDescIdDesc();
        List<Map<String, Object>> result = photos.stream().map(p -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", p.getId());
            item.put("title", p.getTitle());
            item.put("description", p.getDescription());
            item.put("category", p.getCategory());
            item.put("imageUrl", "/api/public/photos/" + p.getId() + "/file");
            item.put("createdAt", p.getCreatedAt());
            return item;
        }).toList();
        return ResponseEntity.ok(result);
    }

    @GetMapping("/photos/{id}/file")
    public ResponseEntity<Resource> getPublicPhotoFile(@PathVariable Long id) {
        JewelleryPhotoService.PhotoFileResource photo = photoService.loadPhotoFile(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(photo.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + photo.fileName() + "\"")
                .body(photo.resource());
    }
}
