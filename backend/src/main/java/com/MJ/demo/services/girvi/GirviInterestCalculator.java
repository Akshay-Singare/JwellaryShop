package com.MJ.demo.services.girvi;

import com.MJ.demo.entity.GirviInterestMode;
import com.MJ.demo.entity.GirviPayment;
import com.MJ.demo.entity.GirviPaymentType;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * Pure financial calculation helpers for Girvi simple interest and payment totals.
 */
public final class GirviInterestCalculator {

    private static final BigDecimal THIRTY_DAYS = BigDecimal.valueOf(30);
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private GirviInterestCalculator() {
    }

    public static BigDecimal calculateSimpleInterest(
            BigDecimal principal,
            BigDecimal monthlyRatePercent,
            long days,
            GirviInterestMode mode) {
        if (principal == null || monthlyRatePercent == null
                || principal.compareTo(BigDecimal.ZERO) <= 0
                || monthlyRatePercent.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal effectiveMonths;
        if (mode == GirviInterestMode.MONTHLY_CEIL) {
            long months = Math.max((days + 29) / 30, 1);
            effectiveMonths = BigDecimal.valueOf(months);
        } else if (mode == GirviInterestMode.MIN_ONE_MONTH) {
            long effectiveDays = Math.max(days, 30);
            effectiveMonths = BigDecimal.valueOf(effectiveDays).divide(THIRTY_DAYS, 6, RoundingMode.HALF_UP);
        } else {
            effectiveMonths = BigDecimal.valueOf(Math.max(days, 0)).divide(THIRTY_DAYS, 6, RoundingMode.HALF_UP);
        }

        return principal
                .multiply(monthlyRatePercent)
                .divide(HUNDRED, 6, RoundingMode.HALF_UP)
                .multiply(effectiveMonths)
                .setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal sumByType(List<GirviPayment> payments, GirviPaymentType type) {
        return payments.stream()
                .filter(p -> p.getPaymentType() == type && p.getAmount() != null)
                .map(GirviPayment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }
}
