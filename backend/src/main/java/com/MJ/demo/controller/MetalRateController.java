package com.MJ.demo.controller;

import com.MJ.demo.dto.MetalRatesDTO;
import com.MJ.demo.services.MetalRateService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/metal-rates")
@RequiredArgsConstructor
public class MetalRateController {

    private final MetalRateService metalRateService;

    @GetMapping
    public ResponseEntity<MetalRatesDTO> getMetalRates(
            @RequestParam(defaultValue = "false") boolean refresh) {
        return ResponseEntity.ok(metalRateService.getRates(refresh));
    }
}
