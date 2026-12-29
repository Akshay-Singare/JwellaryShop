package com.MJ.demo.controller;

import com.MJ.demo.dto.MetalRatesDTO;
import com.MJ.demo.services.MetalRateService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/metal-rates")
@RequiredArgsConstructor
public class MetalRateController {

    private final MetalRateService metalRateService;

    @GetMapping
    public ResponseEntity<MetalRatesDTO> getMetalRates() {
        return ResponseEntity.ok(metalRateService.getRates());
    }

    @PutMapping
    public ResponseEntity<MetalRatesDTO> updateMetalRates(@Valid @RequestBody MetalRatesDTO request) {
        return ResponseEntity.ok(metalRateService.saveRates(request));
    }
}
