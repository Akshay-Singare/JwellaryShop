package com.MJ.demo.dto;

import com.MJ.demo.entity.GirviPaymentMode;
import com.MJ.demo.entity.GirviPaymentType;
import jakarta.validation.constraints.DecimalMin;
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
public class GirviPaymentRequestDTO {

    @NotNull(message = "Payment date is required.")
    private LocalDate paymentDate;

    @NotNull(message = "Payment amount is required.")
    @DecimalMin(value = "0.01", message = "Payment amount must be greater than 0.")
    private BigDecimal amount;

    @NotNull(message = "Payment type is required.")
    private GirviPaymentType paymentType;

    @NotNull(message = "Payment mode is required.")
    private GirviPaymentMode paymentMode;

    @Size(max = 500, message = "Note must be at most 500 characters.")
    private String note;

    @Pattern(regexp = "^$|^\\d{4}-(0[1-9]|1[0-2])$", message = "Billing month must use format YYYY-MM.")
    private String billingMonth;
}
