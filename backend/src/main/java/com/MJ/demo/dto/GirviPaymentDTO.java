package com.MJ.demo.dto;

import com.MJ.demo.entity.GirviPaymentMode;
import com.MJ.demo.entity.GirviPaymentType;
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
public class GirviPaymentDTO {
    private Long id;
    private Long girviId;
    private LocalDate paymentDate;
    private BigDecimal amount;
    private GirviPaymentType paymentType;
    private GirviPaymentMode paymentMode;
    private String note;
    private String billingMonth;
    private LocalDateTime createdAt;
}
