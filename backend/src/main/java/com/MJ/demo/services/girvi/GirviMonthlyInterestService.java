package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviPendingInterestDTO;
import com.MJ.demo.entity.GirviMonthlyInterest;
import com.MJ.demo.entity.GirviMonthlyInterestStatus;
import com.MJ.demo.entity.GirviRecord;
import com.MJ.demo.entity.GirviStatus;
import com.MJ.demo.exception.BadRequestException;
import com.MJ.demo.exception.ResourceNotFoundException;
import com.MJ.demo.repositorys.GirviMonthlyInterestRepository;
import com.MJ.demo.repositorys.GirviRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Business logic for monthly pending Girvi interest generation and resolution.
 * Scheduling lives in GirviMonthlyInterestScheduler; mapping lives in GirviPendingInterestMapper.
 */
@Service
@RequiredArgsConstructor
public class GirviMonthlyInterestService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final int MAX_BACKFILL_MONTHS = 24;

    private final GirviRecordRepository girviRecordRepository;
    private final GirviMonthlyInterestRepository monthlyInterestRepository;

    @Transactional
    public int generateMissingMonthlyInterests(YearMonth currentMonth) {
        List<GirviRecord> records = girviRecordRepository.findAll();
        int createdCount = 0;

        for (GirviRecord r : records) {
            if (!isEligibleForMonthlyInterest(r)) continue;

            YearMonth firstDueMonth = YearMonth.from(r.getPledgeDate()).plusMonths(1);
            if (firstDueMonth.isAfter(currentMonth)) continue;

            YearMonth earliestAllowed = currentMonth.minusMonths(MAX_BACKFILL_MONTHS);
            YearMonth month = firstDueMonth.isBefore(earliestAllowed) ? earliestAllowed : firstDueMonth;

            while (!month.isAfter(currentMonth)) {
                if (createIfMissing(r, month)) {
                    createdCount++;
                }
                month = month.plusMonths(1);
            }
        }

        return createdCount;
    }

    @Transactional
    public List<GirviPendingInterestDTO> getPendingInterests(String search) {
        generateMissingMonthlyInterests(YearMonth.now(IST));

        List<GirviMonthlyInterest> pending =
                monthlyInterestRepository.findByStatusOrderByBillingMonthDescIdDesc(GirviMonthlyInterestStatus.PENDING);
        if (pending.isEmpty()) return List.of();

        Set<Long> girviIds = pending.stream().map(GirviMonthlyInterest::getGirviId).collect(Collectors.toSet());
        Map<Long, GirviRecord> recordById = girviRecordRepository.findAllById(girviIds).stream()
                .collect(Collectors.toMap(GirviRecord::getId, Function.identity()));

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        List<GirviPendingInterestDTO> result = new ArrayList<>();

        for (GirviMonthlyInterest entry : pending) {
            GirviRecord r = recordById.get(entry.getGirviId());
            if (r == null || r.getStatus() == GirviStatus.CLOSED) continue;
            if (!GirviPendingInterestMapper.matchesSearch(entry, r, q)) continue;
            result.add(GirviPendingInterestMapper.toDto(entry, r));
        }

        return result;
    }

    /**
     * Option 1: Add the pending interest directly into girvi_records.principal_amount in DB
     * and remove this entry from the Pending Interest list.
     */
    @Transactional
    public Map<String, Object> addInterestToPrincipal(Long pendingId) {
        GirviMonthlyInterest entry = findPendingOrThrow(pendingId);
        GirviRecord record = girviRecordRepository.findById(entry.getGirviId())
                .orElseThrow(() -> new ResourceNotFoundException("Linked Girvi record not found."));

        if (record.getStatus() == GirviStatus.CLOSED) {
            throw new BadRequestException("Cannot add interest to a closed Girvi record.");
        }

        BigDecimal nextPrincipal = record.getPrincipalAmount()
                .add(entry.getInterestAmount())
                .setScale(2, RoundingMode.HALF_UP);
        record.setPrincipalAmount(nextPrincipal);
        girviRecordRepository.save(record);

        entry.setStatus(GirviMonthlyInterestStatus.ADDED_TO_PRINCIPAL);
        entry.setResolvedAt(LocalDateTime.now());
        monthlyInterestRepository.save(entry);

        return Map.of(
                "message", "Interest added to principal amount in database.",
                "girviId", record.getId(),
                "updatedPrincipalAmount", nextPrincipal
        );
    }

    /**
     * Option 2: Mark interest as PAID without adding it to principal_amount in DB
     * and hide it from the Pending Interest list.
     */
    @Transactional
    public Map<String, Object> markInterestPaid(Long pendingId) {
        GirviMonthlyInterest entry = findPendingOrThrow(pendingId);
        entry.setStatus(GirviMonthlyInterestStatus.PAID);
        entry.setResolvedAt(LocalDateTime.now());
        monthlyInterestRepository.save(entry);

        return Map.of(
                "message", "Interest marked as paid and removed from pending list.",
                "id", entry.getId()
        );
    }

    /**
     * Marks a specific billing month (YYYY-MM) as PAID early so the 1st-of-month scheduler
     * and Pending Interest tab will skip it automatically.
     */
    @Transactional
    public void markMonthPaidEarly(GirviRecord record, String billingMonth, java.math.BigDecimal paidAmount) {
        if (billingMonth == null || billingMonth.isBlank()) return;
        String cleanMonth = billingMonth.trim();
        YearMonth ym = YearMonth.parse(cleanMonth);

        GirviMonthlyInterest entry = monthlyInterestRepository
                .findByGirviIdAndBillingMonth(record.getId(), cleanMonth)
                .orElseGet(() -> GirviMonthlyInterest.builder()
                        .girviId(record.getId())
                        .billingMonth(cleanMonth)
                        .generatedDate(ym.atDay(1))
                        .principalSnapshot(record.getPrincipalAmount().setScale(2, RoundingMode.HALF_UP))
                        .interestRateMonthly(record.getInterestRateMonthly().setScale(3, RoundingMode.HALF_UP))
                        .interestAmount(paidAmount.setScale(2, RoundingMode.HALF_UP))
                        .build());

        if (entry.getStatus() == GirviMonthlyInterestStatus.ADDED_TO_PRINCIPAL) {
            throw new BadRequestException(
                    "Interest for " + cleanMonth + " was already added to the principal amount.");
        }

        entry.setStatus(GirviMonthlyInterestStatus.PAID);
        entry.setResolvedAt(LocalDateTime.now());
        monthlyInterestRepository.save(entry);
    }

    /**
     * Reverts an early-paid month marker when a mistaken interest payment is removed.
     */
    @Transactional
    public void revertEarlyPaidMonth(Long girviId, String billingMonth) {
        if (billingMonth == null || billingMonth.isBlank()) return;
        monthlyInterestRepository.findByGirviIdAndBillingMonth(girviId, billingMonth.trim())
                .ifPresent(entry -> {
                    if (entry.getStatus() == GirviMonthlyInterestStatus.PAID) {
                        YearMonth current = YearMonth.now(IST);
                        YearMonth entryMonth = YearMonth.parse(entry.getBillingMonth());
                        if (entryMonth.isAfter(current)) {
                            monthlyInterestRepository.delete(entry);
                        } else {
                            entry.setStatus(GirviMonthlyInterestStatus.PENDING);
                            entry.setResolvedAt(null);
                            monthlyInterestRepository.save(entry);
                        }
                    }
                });
    }

    private boolean isEligibleForMonthlyInterest(GirviRecord r) {
        return r.getStatus() != GirviStatus.CLOSED
                && r.getPledgeDate() != null
                && r.getPrincipalAmount() != null
                && r.getPrincipalAmount().compareTo(BigDecimal.ZERO) > 0
                && r.getInterestRateMonthly() != null
                && r.getInterestRateMonthly().compareTo(BigDecimal.ZERO) > 0;
    }

    private boolean createIfMissing(GirviRecord r, YearMonth month) {
        String billingMonth = month.toString();
        if (monthlyInterestRepository.existsByGirviIdAndBillingMonth(r.getId(), billingMonth)) {
            return false;
        }

        BigDecimal interestAmount = r.getPrincipalAmount()
                .multiply(r.getInterestRateMonthly())
                .divide(HUNDRED, 2, RoundingMode.HALF_UP);

        if (interestAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return false;
        }

        GirviMonthlyInterest entry = GirviMonthlyInterest.builder()
                .girviId(r.getId())
                .billingMonth(billingMonth)
                .generatedDate(month.atDay(1))
                .principalSnapshot(r.getPrincipalAmount().setScale(2, RoundingMode.HALF_UP))
                .interestRateMonthly(r.getInterestRateMonthly().setScale(3, RoundingMode.HALF_UP))
                .interestAmount(interestAmount)
                .status(GirviMonthlyInterestStatus.PENDING)
                .build();
        monthlyInterestRepository.save(entry);
        return true;
    }

    private GirviMonthlyInterest findPendingOrThrow(Long id) {
        GirviMonthlyInterest entry = monthlyInterestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pending interest entry not found."));
        if (entry.getStatus() != GirviMonthlyInterestStatus.PENDING) {
            throw new BadRequestException("This monthly interest entry is already resolved.");
        }
        return entry;
    }
}
