package com.MJ.demo.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "customers",
    indexes = {
        @Index(name = "idx_customer_mobile", columnList = "mobile_number"),
        @Index(name = "idx_customer_full_name", columnList = "full_name"),
        @Index(name = "idx_customer_active", columnList = "active")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Customer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "mobile_number", length = 20)
    private String mobileNumber;

    @Column(name = "alternate_mobile_number", length = 20)
    private String alternateMobileNumber;

    @Column(name = "email", length = 150)
    private String email;

    @Column(name = "address", length = 500)
    private String address;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "anniversary_date")
    private LocalDate anniversaryDate;

    @Column(name = "notes", length = 1000)
    private String notes;

    @Column(name = "report_item_name", length = 200)
    private String reportItemName;

    @Column(name = "report_category", length = 40)
    private String reportCategory;

    @Column(name = "report_weight_grams", precision = 10, scale = 3)
    private BigDecimal reportWeightGrams;

    @Column(name = "report_total_price", precision = 14, scale = 2)
    private BigDecimal reportTotalPrice;

    @Column(name = "report_final_amount", precision = 14, scale = 2)
    private BigDecimal reportFinalAmount;

    @Column(name = "report_note", length = 500)
    private String reportNote;

    @Column(name = "report_pdf_path", length = 500)
    private String reportPdfPath;

    @Column(name = "report_share_token", unique = true, length = 32)
    private String reportShareToken;

    @Column(name = "report_share_expires_at")
    private LocalDateTime reportShareExpiresAt;

    @Builder.Default
    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
