package com.MJ.demo.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "shop_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShopSettings {

    public static final Long SINGLETON_ID = 1L;
    public static final String DEFAULT_SHOP_NAME = "MJ JEWELLERS";
    public static final String DEFAULT_TAGLINE = "Fine Gold · Silver · Platinum";
    public static final String DEFAULT_ADDRESS = "Apna Corner, Near Hanuman Mandir, Khandoba Bazar, Parbhani - 431401";
    public static final String DEFAULT_PHONE = "7888255432";

    @Id
    private Long id;

    @Column(name = "shop_name", nullable = false, length = 150)
    private String shopName;

    @Column(name = "tagline", length = 200)
    private String tagline;

    @Column(name = "address", length = 500)
    private String address;

    @Column(name = "phone", length = 30)
    private String phone;

    @Column(name = "email", length = 150)
    private String email;

    @Column(name = "gstin", length = 60)
    private String gstin;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void onSave() {
        this.updatedAt = LocalDateTime.now();
    }
}
