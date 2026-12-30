package com.MJ.demo.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "girvi_clients",
    indexes = {
        @Index(name = "idx_girvi_client_name", columnList = "full_name"),
        @Index(name = "idx_girvi_client_mobile", columnList = "mobile_number")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GirviClient {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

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

    @Column(name = "photo_path", length = 255)
    private String photoPath;

    @Column(name = "photo_content_type", length = 40)
    private String photoContentType;

    @Column(name = "has_photo", nullable = false)
    @Builder.Default
    private boolean hasPhoto = false;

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
