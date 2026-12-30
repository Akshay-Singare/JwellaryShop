package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviPaymentDTO;
import com.MJ.demo.dto.GirviResponseDTO;
import com.MJ.demo.entity.GirviPayment;
import com.MJ.demo.entity.GirviPaymentType;
import com.MJ.demo.entity.GirviRecord;
import com.MJ.demo.entity.GirviStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Pure mapper converting Girvi entities + payment lists into response DTOs.
 */
public final class GirviMapper {

    private GirviMapper() {
    }

    public static GirviResponseDTO toResponse(GirviRecord r, List<GirviPayment> payments, LocalDate asOfDate) {
        return toResponse(r, payments, asOfDate, false);
    }

    public static GirviResponseDTO toResponse(
            GirviRecord r, List<GirviPayment> payments, LocalDate asOfDate, boolean clientHasPhoto) {
        BigDecimal interestPaid = GirviInterestCalculator.sumByType(payments, GirviPaymentType.INTEREST);
        BigDecimal principalPaid = GirviInterestCalculator.sumByType(payments, GirviPaymentType.PRINCIPAL);
        BigDecimal fullSettlementPaid = GirviInterestCalculator.sumByType(payments, GirviPaymentType.FULL_SETTLEMENT);
        BigDecimal totalPaid = interestPaid.add(principalPaid).add(fullSettlementPaid).setScale(2, RoundingMode.HALF_UP);

        // principalAmount in DB is already reduced when PART_PRINCIPAL payments are recorded
        BigDecimal remainingPrincipal = r.getStatus() == GirviStatus.CLOSED
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : r.getPrincipalAmount().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        LocalDate calcEnd = r.getReleaseDate() != null ? r.getReleaseDate() : asOfDate;
        long days = Math.max(ChronoUnit.DAYS.between(r.getPledgeDate(), calcEnd), 0);

        BigDecimal suggestedInterest = GirviInterestCalculator.calculateSimpleInterest(
                remainingPrincipal.compareTo(BigDecimal.ZERO) > 0 ? remainingPrincipal : r.getPrincipalAmount(),
                r.getInterestRateMonthly(),
                days,
                r.getInterestCalcMode()
        );
        BigDecimal interestPending = suggestedInterest.subtract(interestPaid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal suggestedPayable = r.getStatus() == GirviStatus.CLOSED
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : remainingPrincipal.add(interestPending).setScale(2, RoundingMode.HALF_UP);

        List<GirviPaymentDTO> paymentDTOs = payments.stream()
                .map(GirviMapper::toPaymentDto)
                .toList();

        return GirviResponseDTO.builder()
                .id(r.getId())
                .receiptNo(r.getReceiptNo())
                .clientId(r.getClientId())
                .clientHasPhoto(clientHasPhoto)
                .clientName(r.getClientName())
                .mobileNumber(r.getMobileNumber())
                .address(r.getAddress())
                .idProofType(r.getIdProofType())
                .idProofNumber(r.getIdProofNumber())
                .guarantorName(r.getGuarantorName())
                .guarantorPhone(r.getGuarantorPhone())
                .metalType(r.getMetalType())
                .itemName(r.getItemName())
                .purity(r.getPurity())
                .grossWeightGrams(r.getGrossWeightGrams())
                .netWeightGrams(r.getNetWeightGrams())
                .estimatedValue(r.getEstimatedValue())
                .packetNo(r.getPacketNo())
                .hasItemPhoto(r.isHasItemPhoto())
                .principalAmount(r.getPrincipalAmount())
                .paymentMode(r.getPaymentMode())
                .interestRateMonthly(r.getInterestRateMonthly())
                .interestCalcMode(r.getInterestCalcMode())
                .pledgeDate(r.getPledgeDate())
                .dueDate(r.getDueDate())
                .status(r.getStatus())
                .releaseDate(r.getReleaseDate())
                .settlementInterest(r.getSettlementInterest())
                .settlementDiscount(r.getSettlementDiscount())
                .notes(r.getNotes())
                .interestPaid(interestPaid)
                .principalPaid(principalPaid)
                .fullSettlementPaid(fullSettlementPaid)
                .totalPaid(totalPaid)
                .remainingPrincipal(remainingPrincipal)
                .daysElapsed(days)
                .suggestedInterest(suggestedInterest)
                .suggestedPayable(suggestedPayable)
                .payments(paymentDTOs)
                .createdAt(r.getCreatedAt())
                .updatedAt(r.getUpdatedAt())
                .build();
    }

    public static GirviPaymentDTO toPaymentDto(GirviPayment p) {
        return GirviPaymentDTO.builder()
                .id(p.getId())
                .girviId(p.getGirviId())
                .paymentDate(p.getPaymentDate())
                .amount(p.getAmount())
                .paymentType(p.getPaymentType())
                .paymentMode(p.getPaymentMode())
                .note(p.getNote())
                .billingMonth(p.getBillingMonth())
                .createdAt(p.getCreatedAt())
                .build();
    }
}
