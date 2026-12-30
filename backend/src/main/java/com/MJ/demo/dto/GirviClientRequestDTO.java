package com.MJ.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GirviClientRequestDTO {

    @NotBlank(message = "Client name is required.")
    @Size(max = 120, message = "Client name must be at most 120 characters.")
    private String fullName;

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
}
