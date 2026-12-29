package com.MJ.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ShopSettingsDTO {

    @NotBlank(message = "Shop name is required.")
    @Size(max = 150, message = "Shop name must not exceed 150 characters.")
    private String shopName;

    @Size(max = 200, message = "Tagline must not exceed 200 characters.")
    private String tagline;

    @Size(max = 500, message = "Address must not exceed 500 characters.")
    private String address;

    @Size(max = 60, message = "Phone number must not exceed 60 characters.")
    private String phone;

    @Size(max = 150, message = "Email must not exceed 150 characters.")
    private String email;

    @Size(max = 60, message = "GSTIN must not exceed 60 characters.")
    private String gstin;

    private LocalDateTime updatedAt;
}
