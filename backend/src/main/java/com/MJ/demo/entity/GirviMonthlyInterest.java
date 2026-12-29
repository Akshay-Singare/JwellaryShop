package com.MJ.demo.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "girvi_monthly_interest",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_girvi_billing_month", columnNames = {"girvi_id", "billing_month"})
    },
    indexes = {
        @Index(name = "idx_girvi_mi_status", columnList = "status"),
        @Index(name = "idx_girvi_mi_girvi_id", columnList = "girvi_id"),
        @Index(name = "idx_girvi_mi_month", columnList = "billing_month")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GirviMonthlyInterest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "girvi_id", nullable = false)
    private Long girviId;

    /** Format: YYYY-MM (e.g. "2027-01") */
    @Column(name = "billing_month", nullable = false, length = 7)
    private String billingMonth;

    @Column(name = "generated_date", nullable = false)
    private LocalDate generatedDate;

    @Column(name = "principal_snapshot", nullable = false, precision = 14, scale = 2)
    private BigDecimal principalSnapshot;

    @Column(name = "interest_rate_monthly", nullable = false, precision = 6, scale = 3)
    private BigDecimal interestRateMonthly;

    @Column(name = "interest_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal interestAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 24)
    private GirviMonthlyInterestStatus status;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
