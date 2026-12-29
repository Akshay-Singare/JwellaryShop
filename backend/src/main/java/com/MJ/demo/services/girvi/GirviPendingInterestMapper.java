package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviPendingInterestDTO;
import com.MJ.demo.entity.GirviMonthlyInterest;
import com.MJ.demo.entity.GirviRecord;

import java.util.Locale;

/**
 * Pure mapper and search-filter helper for monthly pending Girvi interest rows.
 */
public final class GirviPendingInterestMapper {

    private GirviPendingInterestMapper() {
    }

    public static boolean matchesSearch(GirviMonthlyInterest entry, GirviRecord record, String queryLower) {
        if (queryLower == null || queryLower.isEmpty()) return true;
        return contains(record.getClientName(), queryLower)
                || contains(record.getMobileNumber(), queryLower)
                || contains(record.getReceiptNo(), queryLower)
                || contains(record.getPacketNo(), queryLower)
                || contains(record.getItemName(), queryLower)
                || contains(entry.getBillingMonth(), queryLower);
    }

    public static GirviPendingInterestDTO toDto(GirviMonthlyInterest entry, GirviRecord record) {
        return GirviPendingInterestDTO.builder()
                .id(entry.getId())
                .girviId(entry.getGirviId())
                .receiptNo(record.getReceiptNo())
                .packetNo(record.getPacketNo())
                .clientName(record.getClientName())
                .mobileNumber(record.getMobileNumber())
                .itemName(record.getItemName())
                .metalType(record.getMetalType())
                .billingMonth(entry.getBillingMonth())
                .generatedDate(entry.getGeneratedDate())
                .principalSnapshot(entry.getPrincipalSnapshot())
                .currentPrincipalAmount(record.getPrincipalAmount())
                .interestRateMonthly(entry.getInterestRateMonthly())
                .interestAmount(entry.getInterestAmount())
                .status(entry.getStatus())
                .resolvedAt(entry.getResolvedAt())
                .createdAt(entry.getCreatedAt())
                .build();
    }

    private static boolean contains(String source, String queryLower) {
        return source != null && source.toLowerCase(Locale.ROOT).contains(queryLower);
    }
}
