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
public class MetalRatesDTO {
    private boolean available;
    private String note;
    private String updatedAt;
    private BigDecimal gold24kPerGram;
    private BigDecimal gold22kPerGram;
    private BigDecimal gold18kPerGram;
    private BigDecimal silverPerGram;
    private BigDecimal platinumPerGram;
}
