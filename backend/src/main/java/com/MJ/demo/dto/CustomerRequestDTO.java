package com.MJ.demo.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PastOrPresent;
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
public class CustomerRequestDTO {

    @NotBlank(message = "Full name is required.")
    @Size(max = 120, message = "Full name must not exceed 120 characters.")
    private String fullName;

    @Pattern(regexp = "^$|^[0-9]{10}$", message = "Phone number must be exactly 10 digits.")
    private String mobileNumber;

    @Pattern(regexp = "^$|^[0-9]{10}$", message = "Alternate phone number must be exactly 10 digits.")
    private String alternateMobileNumber;

    @Email(message = "Enter a valid email address.")
    @Size(max = 150, message = "Email must not exceed 150 characters.")
    private String email;

    @Size(max = 500, message = "Address must not exceed 500 characters.")
    private String address;

    @Size(max = 100, message = "City must not exceed 100 characters.")
    private String city;

    @PastOrPresent(message = "Date of birth cannot be in the future.")
    private LocalDate dateOfBirth;

    @PastOrPresent(message = "Anniversary date cannot be in the future.")
    private LocalDate anniversaryDate;

    @Size(max = 1000, message = "Notes must not exceed 1000 characters.")
    private String notes;

    @Size(max = 200, message = "Item name must not exceed 200 characters.")
    private String reportItemName;

    @Size(max = 40, message = "Category must not exceed 40 characters.")
    private String reportCategory;

    @DecimalMin(value = "0.0", inclusive = true, message = "Weight cannot be negative.")
    @Digits(integer = 7, fraction = 3, message = "Weight can have up to 3 decimal places.")
    private BigDecimal reportWeightGrams;

    @DecimalMin(value = "0.0", inclusive = true, message = "Total price cannot be negative.")
    @Digits(integer = 12, fraction = 2, message = "Total price can have up to 2 decimal places.")
    private BigDecimal reportTotalPrice;

    @DecimalMin(value = "0.0", inclusive = true, message = "Final amount cannot be negative.")
    @Digits(integer = 12, fraction = 2, message = "Final amount can have up to 2 decimal places.")
    private BigDecimal reportFinalAmount;

    @Size(max = 500, message = "Report note must not exceed 500 characters.")
    private String reportNote;
}
