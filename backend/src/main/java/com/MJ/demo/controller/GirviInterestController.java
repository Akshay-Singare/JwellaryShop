package com.MJ.demo.controller;

import com.MJ.demo.dto.GirviPendingInterestDTO;
import com.MJ.demo.services.girvi.GirviMonthlyInterestService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/girvi/pending-interest")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class GirviInterestController {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final GirviMonthlyInterestService monthlyInterestService;

    @GetMapping
    public ResponseEntity<List<GirviPendingInterestDTO>> getPendingInterests(
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(monthlyInterestService.getPendingInterests(search));
    }

    @PostMapping("/generate")
    public ResponseEntity<Map<String, Object>> generateNow() {
        int created = monthlyInterestService.generateMissingMonthlyInterests(YearMonth.now(IST));
        return ResponseEntity.ok(Map.of(
                "createdCount", created,
                "message", created > 0
                        ? created + " pending interest entr" + (created == 1 ? "y" : "ies") + " generated."
                        : "All monthly pending interest entries are already up to date."
        ));
    }

    @PostMapping("/{id}/add-to-principal")
    public ResponseEntity<Map<String, Object>> addToPrincipal(@PathVariable Long id) {
        return ResponseEntity.ok(monthlyInterestService.addInterestToPrincipal(id));
    }

    @PostMapping("/{id}/mark-paid")
    public ResponseEntity<Map<String, Object>> markPaid(@PathVariable Long id) {
        return ResponseEntity.ok(monthlyInterestService.markInterestPaid(id));
    }
}
