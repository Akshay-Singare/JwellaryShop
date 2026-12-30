package com.MJ.demo.dto;

import com.MJ.demo.entity.GirviInterestMode;
import com.MJ.demo.entity.GirviMetalType;
import com.MJ.demo.entity.GirviPaymentMode;
import com.MJ.demo.entity.GirviStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GirviResponseDTO {
    private Long id;
    private String receiptNo;
    private Long clientId;
    private Boolean clientHasPhoto;

    private String clientName;
    private String mobileNumber;
    private String address;
    private String idProofType;
    private String idProofNumber;
    private String guarantorName;
    private String guarantorPhone;

    private GirviMetalType metalType;
    private String itemName;
    private String purity;
    private BigDecimal grossWeightGrams;
    private BigDecimal netWeightGrams;
    private BigDecimal estimatedValue;
    private String packetNo;
    private Boolean hasItemPhoto;

    private BigDecimal principalAmount;
    private GirviPaymentMode paymentMode;
    private BigDecimal interestRateMonthly;
    private GirviInterestMode interestCalcMode;
    private LocalDate pledgeDate;
    private LocalDate dueDate;

    private GirviStatus status;
    private LocalDate releaseDate;
    private BigDecimal settlementInterest;
    private BigDecimal settlementDiscount;
    private String notes;

    // Aggregated payment summary
    private BigDecimal interestPaid;
    private BigDecimal principalPaid;
    private BigDecimal fullSettlementPaid;
    private BigDecimal totalPaid;
    private BigDecimal remainingPrincipal;
    private Long daysElapsed;
    private BigDecimal suggestedInterest;
    private BigDecimal suggestedPayable;

    private List<GirviPaymentDTO> payments;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
