package com.MJ.demo.controller;

import com.MJ.demo.dto.ShopSettingsDTO;
import com.MJ.demo.services.ShopSettingsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class ShopSettingsController {

    private final ShopSettingsService shopSettingsService;

    @GetMapping
    public ResponseEntity<ShopSettingsDTO> getSettings() {
        return ResponseEntity.ok(shopSettingsService.getSettings());
    }

    @PutMapping
    public ResponseEntity<ShopSettingsDTO> updateSettings(@Valid @RequestBody ShopSettingsDTO request) {
        return ResponseEntity.ok(shopSettingsService.updateSettings(request));
    }
}
