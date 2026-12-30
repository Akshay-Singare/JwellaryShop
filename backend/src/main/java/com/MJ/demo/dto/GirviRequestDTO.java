package com.MJ.demo.dto;

import com.MJ.demo.entity.GirviInterestMode;
import com.MJ.demo.entity.GirviMetalType;
import com.MJ.demo.entity.GirviPaymentMode;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GirviRequestDTO {

    @Size(max = 40, message = "Receipt number must be at most 40 characters.")
    private String receiptNo;

    private Long clientId;

    @NotBlank(message = "Client name is required.")
    @Size(max = 120, message = "Client name must be at most 120 characters.")
    private String clientName;

    @Size(max = 20, message = "Mobile number must be 10 digits.")
    @Pattern(regexp = "^$|^[6-9]\\d{9}$", message = "Mobile number must be a valid 10-digit number starting with 6-9.")
    private String mobileNumber;

    @Size(max = 500, message = "Address must be at most 500 characters.")
    private String address;

    @Size(max = 40, message = "ID proof type must be at most 40 characters.")
    private String idProofType;

    @Size(max = 60, message = "ID proof number must be at most 60 characters.")
    private String idProofNumber;

    @Size(max = 120, message = "Guarantor name must be at most 120 characters.")
    private String guarantorName;

    @Size(max = 20, message = "Guarantor phone must be 10 digits.")
    @Pattern(regexp = "^$|^[6-9]\\d{9}$", message = "Guarantor phone must be a valid 10-digit number starting with 6-9.")
    private String guarantorPhone;

    @NotNull(message = "Metal type is required.")
    private GirviMetalType metalType;

    @NotBlank(message = "Item / ornament name is required.")
    @Size(max = 200, message = "Item name must be at most 200 characters.")
    private String itemName;

    @Size(max = 30, message = "Purity must be at most 30 characters.")
    private String purity;

    @DecimalMin(value = "0.000", message = "Gross weight cannot be negative.")
    private BigDecimal grossWeightGrams;

    @DecimalMin(value = "0.000", message = "Net weight cannot be negative.")
    private BigDecimal netWeightGrams;

    @DecimalMin(value = "0.00", message = "Estimated value cannot be negative.")
    private BigDecimal estimatedValue;

    @Size(max = 40, message = "Packet / locker number must be at most 40 characters.")
    private String packetNo;

    @NotNull(message = "Principal amount given is required.")
    @DecimalMin(value = "0.01", message = "Principal amount must be greater than 0.")
    private BigDecimal principalAmount;

    @NotNull(message = "Payment mode is required.")
    private GirviPaymentMode paymentMode;

    @NotNull(message = "Monthly interest rate is required.")
    @DecimalMin(value = "0.000", message = "Interest rate cannot be negative.")
    @DecimalMax(value = "25.000", message = "Monthly interest rate cannot exceed 25%.")
    private BigDecimal interestRateMonthly;

    @NotNull(message = "Interest calculation mode is required.")
    private GirviInterestMode interestCalcMode;

    @NotNull(message = "Pledge date is required.")
    private LocalDate pledgeDate;

    private LocalDate dueDate;

    @Size(max = 1000, message = "Notes must be at most 1000 characters.")
    private String notes;
}
