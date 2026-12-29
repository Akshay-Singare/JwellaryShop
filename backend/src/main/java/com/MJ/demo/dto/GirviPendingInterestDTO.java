package com.MJ.demo.dto;

import com.MJ.demo.entity.GirviMetalType;
import com.MJ.demo.entity.GirviMonthlyInterestStatus;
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
public class GirviPendingInterestDTO {
    private Long id;
    private Long girviId;
    private String receiptNo;
    private String packetNo;

    private String clientName;
    private String mobileNumber;
    private String itemName;
    private GirviMetalType metalType;

    private String billingMonth;
    private LocalDate generatedDate;
    private BigDecimal principalSnapshot;
    private BigDecimal currentPrincipalAmount;
    private BigDecimal interestRateMonthly;
    private BigDecimal interestAmount;
    private GirviMonthlyInterestStatus status;

    private LocalDateTime resolvedAt;
    private LocalDateTime createdAt;
}
