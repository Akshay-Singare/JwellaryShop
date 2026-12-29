package com.MJ.demo.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "girvi_payments",
    indexes = {
        @Index(name = "idx_girvi_payment_girvi_id", columnList = "girvi_id"),
        @Index(name = "idx_girvi_payment_date", columnList = "payment_date")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GirviPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "girvi_id", nullable = false)
    private Long girviId;

    @Column(name = "payment_date", nullable = false)
    private LocalDate paymentDate;

    @Column(name = "amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_type", nullable = false, length = 24)
    private GirviPaymentType paymentType;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false, length = 20)
    private GirviPaymentMode paymentMode;

    @Column(name = "note", length = 500)
    private String note;

    /** Optional YYYY-MM billing month covered when an interest payment is paid early. */
    @Column(name = "billing_month", length = 7)
    private String billingMonth;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
