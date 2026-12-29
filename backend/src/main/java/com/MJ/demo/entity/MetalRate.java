package com.MJ.demo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "metal_rates")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MetalRate {

    public static final Long SINGLETON_ID = 1L;
    public static final String DEFAULT_NOTE = "Today's showroom rates (excl. making charges & 3% GST).";

    @Id
    private Long id;

    @Column(name = "gold_24k_per_gram", precision = 12, scale = 2)
    private BigDecimal gold24kPerGram;

    @Column(name = "gold_22k_per_gram", precision = 12, scale = 2)
    private BigDecimal gold22kPerGram;

    @Column(name = "gold_18k_per_gram", precision = 12, scale = 2)
    private BigDecimal gold18kPerGram;

    @Column(name = "silver_per_gram", precision = 12, scale = 2)
    private BigDecimal silverPerGram;

    @Column(name = "note", length = 300)
    private String note;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    public void touchUpdatedAt() {
        this.updatedAt = LocalDateTime.now();
    }
}
