package com.MJ.demo.controller;

import com.MJ.demo.dto.CustomerRequestDTO;
import com.MJ.demo.dto.CustomerResponseDTO;
import com.MJ.demo.dto.PagedResponseDTO;
import com.MJ.demo.services.CustomerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    @PostMapping
    public ResponseEntity<CustomerResponseDTO> createCustomer(@Valid @RequestBody CustomerRequestDTO request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(customerService.createCustomer(request));
    }

    @GetMapping
    public ResponseEntity<List<CustomerResponseDTO>> getCustomers(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "false") boolean includeInactive) {
        return ResponseEntity.ok(customerService.getCustomers(search, includeInactive));
    }

    @GetMapping("/page")
    public ResponseEntity<PagedResponseDTO<CustomerResponseDTO>> getCustomersPage(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "false") boolean includeInactive,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(customerService.getCustomersPage(search, includeInactive, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<CustomerResponseDTO> getCustomerById(@PathVariable Long id) {
        return ResponseEntity.ok(customerService.getCustomerById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CustomerResponseDTO> updateCustomer(
            @PathVariable Long id,
            @Valid @RequestBody CustomerRequestDTO request) {
        return ResponseEntity.ok(customerService.updateCustomer(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteCustomer(@PathVariable Long id) {
        return ResponseEntity.ok(customerService.deleteCustomer(id));
    }

    @PatchMapping("/{id}/restore")
    public ResponseEntity<CustomerResponseDTO> restoreCustomer(@PathVariable Long id) {
        return ResponseEntity.ok(customerService.restoreCustomer(id));
    }

    @PostMapping(value = "/{id}/report", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CustomerResponseDTO> uploadReportPdf(
            @PathVariable Long id,
            @RequestParam(value = "reportNo", required = false) String reportNo,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(customerService.saveReportPdf(id, reportNo, file));
    }

    @GetMapping("/{id}/report")
    public ResponseEntity<Resource> downloadReportPdf(@PathVariable Long id) {
        CustomerService.SavedReportResource saved = customerService.loadReportPdf(id);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + saved.fileName() + "\"")
                .body(saved.resource());
    }
}
