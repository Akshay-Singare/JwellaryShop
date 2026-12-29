package com.MJ.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GirviSummaryDTO {
    private long totalActiveCount;
    private long totalPartialCount;
    private long totalClosedCount;
    private BigDecimal totalPrincipalOutstanding;
    private BigDecimal totalGoldNetWeightHeld;
    private BigDecimal totalSilverNetWeightHeld;
    private BigDecimal totalInterestCollected;
}
