package com.MJ.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CustomerResponseDTO {
    private Long id;
    private String fullName;
    private String mobileNumber;
    private String alternateMobileNumber;
    private String email;
    private String address;
    private String city;
    private LocalDate dateOfBirth;
    private LocalDate anniversaryDate;
    private String notes;
    private String reportItemName;
    private String reportCategory;
    private BigDecimal reportWeightGrams;
    private BigDecimal reportTotalPrice;
    private BigDecimal reportFinalAmount;
    private String reportNote;
    private String reportPdfPath;
    private boolean active;
    private LocalDateTime deletedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
