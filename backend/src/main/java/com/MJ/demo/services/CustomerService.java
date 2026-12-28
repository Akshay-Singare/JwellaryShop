package com.MJ.demo.services;

import com.MJ.demo.dto.CustomerRequestDTO;
import com.MJ.demo.dto.CustomerResponseDTO;
import com.MJ.demo.dto.PagedResponseDTO;
import com.MJ.demo.entity.Customer;
import com.MJ.demo.exception.BadRequestException;
import com.MJ.demo.exception.DuplicateResourceException;
import com.MJ.demo.exception.ResourceNotFoundException;
import com.MJ.demo.repositorys.CustomerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CustomerService {

    private final CustomerRepository customerRepository;

    @Value("${app.reports.storage-dir:public/reports}")
    private String reportsStorageDir;

    @Transactional
    public CustomerResponseDTO createCustomer(CustomerRequestDTO request) {
        String mobile = normalizeOptional(request.getMobileNumber());
        validateReportAmounts(request.getReportTotalPrice(), request.getReportFinalAmount());
        if (mobile != null && customerRepository.existsByMobileNumberAndActiveTrue(mobile)) {
            throw new DuplicateResourceException(
                "An active customer with mobile number '" + mobile + "' already exists."
            );
        }

        Customer customer = Customer.builder()
                .fullName(normalizeRequired(request.getFullName()))
                .mobileNumber(mobile)
                .alternateMobileNumber(normalizeOptional(request.getAlternateMobileNumber()))
                .email(normalizeOptional(request.getEmail()))
                .address(normalizeOptional(request.getAddress()))
                .city(normalizeOptional(request.getCity()))
                .dateOfBirth(request.getDateOfBirth())
                .anniversaryDate(request.getAnniversaryDate())
                .notes(normalizeOptional(request.getNotes()))
                .reportItemName(normalizeOptional(request.getReportItemName()))
                .reportCategory(normalizeOptional(request.getReportCategory()))
                .reportWeightGrams(request.getReportWeightGrams())
                .reportTotalPrice(request.getReportTotalPrice())
                .reportFinalAmount(request.getReportFinalAmount())
                .reportNote(normalizeOptional(request.getReportNote()))
                .active(true)
                .build();

        return toResponseDTO(customerRepository.save(customer));
    }

    public List<CustomerResponseDTO> getCustomers(String search, boolean includeInactive) {
        List<Customer> customers;
        String trimmed = search == null ? "" : search.trim();
        if (!trimmed.isEmpty()) {
            customers = customerRepository.searchCustomers(trimmed, includeInactive);
        } else if (includeInactive) {
            customers = customerRepository.findAllByOrderByActiveDescCreatedAtDesc();
        } else {
            customers = customerRepository.findAllByActiveTrueOrderByCreatedAtDesc();
        }
        return customers.stream().map(CustomerService::toResponseDTO).toList();
    }

    public PagedResponseDTO<CustomerResponseDTO> getCustomersPage(
            String search, boolean includeInactive, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Sort sort = Sort.by(
                Sort.Order.desc("active"),
                Sort.Order.desc("createdAt"),
                Sort.Order.desc("id")
        );
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);

        String trimmed = search == null ? "" : search.trim();
        Page<Customer> customerPage;
        if (!trimmed.isEmpty()) {
            customerPage = customerRepository.searchCustomersPaged(trimmed, includeInactive, pageable);
        } else if (includeInactive) {
            customerPage = customerRepository.findAll(pageable);
        } else {
            customerPage = customerRepository.findAllByActiveTrue(pageable);
        }

        List<CustomerResponseDTO> content = customerPage.getContent().stream()
                .map(CustomerService::toResponseDTO)
                .toList();

        return PagedResponseDTO.<CustomerResponseDTO>builder()
                .content(content)
                .page(customerPage.getNumber())
                .size(customerPage.getSize())
                .totalElements(customerPage.getTotalElements())
                .totalPages(customerPage.getTotalPages())
                .first(customerPage.isFirst())
                .last(customerPage.isLast())
                .build();
    }

    public CustomerResponseDTO getCustomerById(Long id) {
        return toResponseDTO(findCustomerOrThrow(id));
    }

    @Transactional
    public CustomerResponseDTO updateCustomer(Long id, CustomerRequestDTO request) {
        Customer customer = findCustomerOrThrow(id);
        String mobile = normalizeOptional(request.getMobileNumber());
        validateReportAmounts(request.getReportTotalPrice(), request.getReportFinalAmount());

        if (mobile != null && customer.isActive()
                && customerRepository.existsByMobileNumberAndActiveTrueAndIdNot(mobile, id)) {
            throw new DuplicateResourceException(
                "Another active customer with mobile number '" + mobile + "' already exists."
            );
        }

        customer.setFullName(normalizeRequired(request.getFullName()));
        customer.setMobileNumber(mobile);
        customer.setAlternateMobileNumber(normalizeOptional(request.getAlternateMobileNumber()));
        customer.setEmail(normalizeOptional(request.getEmail()));
        customer.setAddress(normalizeOptional(request.getAddress()));
        customer.setCity(normalizeOptional(request.getCity()));
        customer.setDateOfBirth(request.getDateOfBirth());
        customer.setAnniversaryDate(request.getAnniversaryDate());
        customer.setNotes(normalizeOptional(request.getNotes()));
        customer.setReportItemName(normalizeOptional(request.getReportItemName()));
        customer.setReportCategory(normalizeOptional(request.getReportCategory()));
        customer.setReportWeightGrams(request.getReportWeightGrams());
        customer.setReportTotalPrice(request.getReportTotalPrice());
        customer.setReportFinalAmount(request.getReportFinalAmount());
        customer.setReportNote(normalizeOptional(request.getReportNote()));

        return toResponseDTO(customerRepository.save(customer));
    }

    @Transactional
    public Map<String, Object> deleteCustomer(Long id) {
        Customer customer = findCustomerOrThrow(id);
        if (customer.isActive()) {
            customer.setActive(false);
            customer.setDeletedAt(LocalDateTime.now());
            customerRepository.save(customer);
        }

        Map<String, Object> result = new HashMap<>();
        result.put("id", customer.getId());
        result.put("fullName", customer.getFullName());
        result.put("active", customer.isActive());
        result.put("message", "Customer deleted.");
        return result;
    }

    @Transactional
    public CustomerResponseDTO restoreCustomer(Long id) {
        Customer customer = findCustomerOrThrow(id);
        if (!customer.isActive()) {
            if (customer.getMobileNumber() != null
                    && customerRepository.existsByMobileNumberAndActiveTrueAndIdNot(customer.getMobileNumber(), id)) {
                throw new DuplicateResourceException(
                    "Cannot restore customer because another active customer already uses mobile number '"
                    + customer.getMobileNumber() + "'."
                );
            }
            customer.setActive(true);
            customer.setDeletedAt(null);
            customerRepository.save(customer);
        }
        return toResponseDTO(customer);
    }

    @Transactional
    public CustomerResponseDTO saveReportPdf(Long id, String reportNo, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Report PDF file is required.");
        }

        try (InputStream headerIn = file.getInputStream()) {
            byte[] magic = headerIn.readNBytes(4);
            if (magic.length < 4
                    || magic[0] != '%'
                    || magic[1] != 'P'
                    || magic[2] != 'D'
                    || magic[3] != 'F') {
                throw new BadRequestException("Uploaded file must be a valid PDF.");
            }
        } catch (IOException ex) {
            throw new BadRequestException("Could not read uploaded PDF file.");
        }

        Customer customer = findCustomerOrThrow(id);
        String sanitizedNo = (reportNo == null ? "" : reportNo.replaceAll("[^A-Za-z0-9_-]", ""));
        if (sanitizedNo.isBlank()) {
            sanitizedNo = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
        }
        if (sanitizedNo.length() > 40) {
            sanitizedNo = sanitizedNo.substring(0, 40);
        }

        String fileName = "mj-report-customer-" + customer.getId() + "-" + sanitizedNo + ".pdf";
        Path storageRoot = Paths.get(reportsStorageDir).toAbsolutePath().normalize();

        try {
            Files.createDirectories(storageRoot);
            Path targetPath = storageRoot.resolve(fileName).normalize();
            if (!targetPath.startsWith(storageRoot)) {
                throw new BadRequestException("Invalid report file path.");
            }
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to save report PDF to disk: " + ex.getMessage(), ex);
        }

        String normalizedDir = reportsStorageDir.replace('\\', '/').replaceAll("/+$", "");
        customer.setReportPdfPath(normalizedDir + "/" + fileName);
        return toResponseDTO(customerRepository.save(customer));
    }

    public SavedReportResource loadReportPdf(Long id) {
        Customer customer = findCustomerOrThrow(id);
        String storedPath = customer.getReportPdfPath();
        if (storedPath == null || storedPath.isBlank()) {
            throw new ResourceNotFoundException("No saved report PDF found for customer ID: " + id);
        }

        Path storageRoot = Paths.get(reportsStorageDir).toAbsolutePath().normalize();
        Path fileNamePath = Paths.get(storedPath).getFileName();
        Path resolved = storageRoot.resolve(fileNamePath).normalize();

        if (!resolved.startsWith(storageRoot) || !Files.exists(resolved)) {
            throw new ResourceNotFoundException("Saved report PDF file not found on server.");
        }

        try {
            Resource resource = new UrlResource(resolved.toUri());
            return new SavedReportResource(resource, resolved.getFileName().toString());
        } catch (MalformedURLException ex) {
            throw new IllegalStateException("Failed to load report PDF resource.", ex);
        }
    }

    public Customer findCustomerOrThrow(Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found with ID: " + id));
    }

    public static CustomerResponseDTO toResponseDTO(Customer c) {
        return CustomerResponseDTO.builder()
                .id(c.getId())
                .fullName(c.getFullName())
                .mobileNumber(c.getMobileNumber())
                .alternateMobileNumber(c.getAlternateMobileNumber())
                .email(c.getEmail())
                .address(c.getAddress())
                .city(c.getCity())
                .dateOfBirth(c.getDateOfBirth())
                .anniversaryDate(c.getAnniversaryDate())
                .notes(c.getNotes())
                .reportItemName(c.getReportItemName())
                .reportCategory(c.getReportCategory())
                .reportWeightGrams(c.getReportWeightGrams())
                .reportTotalPrice(c.getReportTotalPrice())
                .reportFinalAmount(c.getReportFinalAmount())
                .reportNote(c.getReportNote())
                .reportPdfPath(c.getReportPdfPath())
                .active(c.isActive())
                .deletedAt(c.getDeletedAt())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    private String normalizeRequired(String value) {
        return value == null ? null : value.trim();
    }

    private String normalizeOptional(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void validateReportAmounts(BigDecimal totalPrice, BigDecimal finalAmount) {
        if (totalPrice != null && finalAmount != null && finalAmount.compareTo(totalPrice) > 0) {
            throw new BadRequestException("Final price cannot be greater than total price.");
        }
    }

    public record SavedReportResource(Resource resource, String fileName) {}
}
