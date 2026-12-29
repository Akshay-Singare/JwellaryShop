package com.MJ.demo.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Size;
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
    private Boolean available;

    @Size(max = 300, message = "Note must not exceed 300 characters.")
    private String note;

    private String updatedAt;

    @DecimalMin(value = "0.01", message = "Gold 24K rate must be greater than 0.")
    @Digits(integer = 10, fraction = 2, message = "Gold 24K rate can have at most 2 decimal places.")
    private BigDecimal gold24kPerGram;

    @DecimalMin(value = "0.01", message = "Gold 22K rate must be greater than 0.")
    @Digits(integer = 10, fraction = 2, message = "Gold 22K rate can have at most 2 decimal places.")
    private BigDecimal gold22kPerGram;

    @DecimalMin(value = "0.01", message = "Gold 18K rate must be greater than 0.")
    @Digits(integer = 10, fraction = 2, message = "Gold 18K rate can have at most 2 decimal places.")
    private BigDecimal gold18kPerGram;

    @DecimalMin(value = "0.01", message = "Silver rate must be greater than 0.")
    @Digits(integer = 10, fraction = 2, message = "Silver rate can have at most 2 decimal places.")
    private BigDecimal silverPerGram;
}
