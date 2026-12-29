package com.MJ.demo.dto;

import com.MJ.demo.entity.GirviPaymentMode;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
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
public class GirviCloseRequestDTO {

    @NotNull(message = "Release date is required.")
    private LocalDate releaseDate;

    @DecimalMin(value = "0.00", message = "Interest cannot be negative.")
    private BigDecimal settlementInterest;

    @DecimalMin(value = "0.00", message = "Discount cannot be negative.")
    private BigDecimal settlementDiscount;

    @DecimalMin(value = "0.00", message = "Final payment cannot be negative.")
    private BigDecimal finalPaymentAmount;

    @NotNull(message = "Payment mode is required.")
    private GirviPaymentMode paymentMode;

    @Size(max = 500, message = "Note must be at most 500 characters.")
    private String note;
}
