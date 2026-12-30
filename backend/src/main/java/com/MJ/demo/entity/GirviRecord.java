package com.MJ.demo.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "girvi_records",
    indexes = {
        @Index(name = "idx_girvi_receipt_no", columnList = "receipt_no", unique = true),
        @Index(name = "idx_girvi_client_id", columnList = "client_id"),
        @Index(name = "idx_girvi_mobile", columnList = "mobile_number"),
        @Index(name = "idx_girvi_client_name", columnList = "client_name"),
        @Index(name = "idx_girvi_status", columnList = "status"),
        @Index(name = "idx_girvi_packet_no", columnList = "packet_no")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GirviRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "receipt_no", nullable = false, unique = true, length = 40)
    private String receiptNo;

    /** Optional link to reusable girvi_clients profile (1 client -> many pledges). */
    @Column(name = "client_id")
    private Long clientId;

    // Client details snapshot (preserved on each pledge receipt)
    @Column(name = "client_name", nullable = false, length = 120)
    private String clientName;

    @Column(name = "mobile_number", length = 20)
    private String mobileNumber;

    @Column(name = "address", length = 500)
    private String address;

    @Column(name = "id_proof_type", length = 40)
    private String idProofType;

    @Column(name = "id_proof_number", length = 60)
    private String idProofNumber;

    @Column(name = "guarantor_name", length = 120)
    private String guarantorName;

    @Column(name = "guarantor_phone", length = 20)
    private String guarantorPhone;

    // Ornament details
    @Enumerated(EnumType.STRING)
    @Column(name = "metal_type", nullable = false, length = 20)
    private GirviMetalType metalType;

    @Column(name = "item_name", nullable = false, length = 200)
    private String itemName;

    @Column(name = "purity", length = 30)
    private String purity;

    @Column(name = "gross_weight_grams", precision = 10, scale = 3)
    private BigDecimal grossWeightGrams;

    @Column(name = "net_weight_grams", precision = 10, scale = 3)
    private BigDecimal netWeightGrams;

    @Column(name = "estimated_value", precision = 14, scale = 2)
    private BigDecimal estimatedValue;

    @Column(name = "packet_no", length = 40)
    private String packetNo;

    // Pledged ornament / item photo stored under public/items/
    @Column(name = "item_photo_path", length = 255)
    private String itemPhotoPath;

    @Column(name = "item_photo_content_type", length = 40)
    private String itemPhotoContentType;

    @Column(name = "has_item_photo", nullable = false)
    @Builder.Default
    private boolean hasItemPhoto = false;

    // Loan & interest terms (all entered by admin)
    @Column(name = "principal_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal principalAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false, length = 20)
    private GirviPaymentMode paymentMode;

    @Column(name = "interest_rate_monthly", nullable = false, precision = 6, scale = 3)
    private BigDecimal interestRateMonthly;

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_calc_mode", nullable = false, length = 24)
    private GirviInterestMode interestCalcMode;

    @Column(name = "pledge_date", nullable = false)
    private LocalDate pledgeDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    // Status & release/settlement details
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private GirviStatus status;

    @Column(name = "release_date")
    private LocalDate releaseDate;

    @Column(name = "settlement_interest", precision = 14, scale = 2)
    private BigDecimal settlementInterest;

    @Column(name = "settlement_discount", precision = 14, scale = 2)
    private BigDecimal settlementDiscount;

    @Column(name = "notes", length = 1000)
    private String notes;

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
