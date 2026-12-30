package com.MJ.demo.services;

import com.MJ.demo.dto.*;
import com.MJ.demo.entity.*;
import com.MJ.demo.exception.BadRequestException;
import com.MJ.demo.exception.DuplicateResourceException;
import com.MJ.demo.exception.ResourceNotFoundException;
import com.MJ.demo.repositorys.GirviClientRepository;
import com.MJ.demo.repositorys.GirviPaymentRepository;
import com.MJ.demo.repositorys.GirviRecordRepository;
import com.MJ.demo.services.girvi.GirviCsvExporter;
import com.MJ.demo.services.girvi.GirviInterestCalculator;
import com.MJ.demo.services.girvi.GirviMapper;
import com.MJ.demo.services.girvi.GirviMonthlyInterestService;
import com.MJ.demo.services.girvi.GirviPhotoStorageService;
import com.MJ.demo.services.girvi.GirviValidator;
import org.springframework.web.multipart.MultipartFile;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Orchestrates Girvi pledge & payment operations; delegates math, mapping, and CSV export
 * to focused helpers under com.MJ.demo.services.girvi.
 */
@Service
@RequiredArgsConstructor
public class GirviService {

    private static final DateTimeFormatter RECEIPT_DATE_FMT = DateTimeFormatter.ofPattern("yyMMdd");

    private final GirviRecordRepository girviRecordRepository;
    private final GirviPaymentRepository girviPaymentRepository;
    private final GirviClientRepository girviClientRepository;
    private final GirviMonthlyInterestService monthlyInterestService;
    private final GirviPhotoStorageService photoStorageService;

    @Transactional
    public GirviResponseDTO createRecord(GirviRequestDTO req) {
        if (req.getClientId() == null) {
            throw new BadRequestException("Please select an existing Girvi client (or add a new client first).");
        }
        GirviClient client = girviClientRepository.findById(req.getClientId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected Girvi client not found with ID: " + req.getClientId()));

        String receiptNo = resolveReceiptNo(req.getReceiptNo(), null);
        GirviValidator.validateRecordRequest(req);

        GirviRecord record = GirviRecord.builder()
                .receiptNo(receiptNo)
                .clientId(client.getId())
                .clientName(client.getFullName())
                .mobileNumber(client.getMobileNumber())
                .address(client.getAddress())
                .idProofType(client.getIdProofType())
                .idProofNumber(client.getIdProofNumber())
                .guarantorName(client.getGuarantorName())
                .guarantorPhone(client.getGuarantorPhone())
                .metalType(req.getMetalType())
                .itemName(req.getItemName().trim())
                .purity(trimToNull(req.getPurity()))
                .grossWeightGrams(scaleWeight(req.getGrossWeightGrams()))
                .netWeightGrams(scaleWeight(req.getNetWeightGrams()))
                .estimatedValue(scaleMoney(req.getEstimatedValue()))
                .packetNo(trimToNull(req.getPacketNo()))
                .principalAmount(scaleMoney(req.getPrincipalAmount()))
                .paymentMode(req.getPaymentMode())
                .interestRateMonthly(scaleRate(req.getInterestRateMonthly()))
                .interestCalcMode(req.getInterestCalcMode())
                .pledgeDate(req.getPledgeDate())
                .dueDate(req.getDueDate())
                .status(GirviStatus.ACTIVE)
                .notes(trimToNull(req.getNotes()))
                .build();

        GirviRecord saved = girviRecordRepository.save(record);
        return GirviMapper.toResponse(saved, List.of(), LocalDate.now(), client.isHasPhoto());
    }

    @Transactional(readOnly = true)
    public PagedResponseDTO<GirviResponseDTO> getRecordsPage(String search, GirviStatus status, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize);

        String trimmed = search == null ? "" : search.trim();
        Page<GirviRecord> result = girviRecordRepository.searchRecords(status, trimmed, pageable);
        List<GirviRecord> records = result.getContent();

        Map<Long, List<GirviPayment>> paymentsByGirvi = loadPaymentsGrouped(records);
        Set<Long> photoClientIds = loadPhotoClientIds(records);
        LocalDate today = LocalDate.now();

        List<GirviResponseDTO> content = records.stream()
                .map(r -> GirviMapper.toResponse(
                        r,
                        paymentsByGirvi.getOrDefault(r.getId(), List.of()),
                        today,
                        r.getClientId() != null && photoClientIds.contains(r.getClientId())))
                .toList();

        return PagedResponseDTO.<GirviResponseDTO>builder()
                .content(content)
                .page(result.getNumber())
                .size(result.getSize())
                .totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .first(result.isFirst())
                .last(result.isLast())
                .build();
    }

    @Transactional(readOnly = true)
    public GirviResponseDTO getRecordById(Long id) {
        GirviRecord record = findRecordOrThrow(id);
        List<GirviPayment> payments = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(id);
        boolean hasPhoto = record.getClientId() != null && loadClientHasPhotoSafe(record.getClientId());
        return GirviMapper.toResponse(record, payments, LocalDate.now(), hasPhoto);
    }

    @Transactional
    public GirviResponseDTO updateRecord(Long id, GirviRequestDTO req) {
        GirviRecord record = findRecordOrThrow(id);
        GirviValidator.validateRecordRequest(req);

        if (req.getReceiptNo() != null && !req.getReceiptNo().isBlank()) {
            String nextReceipt = req.getReceiptNo().trim().toUpperCase(Locale.ROOT);
            if (!nextReceipt.equals(record.getReceiptNo()) && girviRecordRepository.existsByReceiptNo(nextReceipt)) {
                throw new DuplicateResourceException("Receipt number '" + nextReceipt + "' already exists.");
            }
            record.setReceiptNo(nextReceipt);
        }

        if (req.getClientId() != null) {
            GirviClient client = girviClientRepository.findById(req.getClientId())
                    .orElseThrow(() -> new ResourceNotFoundException("Selected Girvi client not found with ID: " + req.getClientId()));
            record.setClientId(client.getId());
            record.setClientName(client.getFullName());
            record.setMobileNumber(client.getMobileNumber());
            record.setAddress(client.getAddress());
            record.setIdProofType(client.getIdProofType());
            record.setIdProofNumber(client.getIdProofNumber());
            record.setGuarantorName(client.getGuarantorName());
            record.setGuarantorPhone(client.getGuarantorPhone());
        } else if (record.getClientId() != null) {
            throw new BadRequestException("Please select an existing Girvi client (or add a new client first).");
        } else {
            // Legacy record created before girvi_clients table
            record.setClientName(req.getClientName().trim());
            record.setMobileNumber(trimToNull(req.getMobileNumber()));
            record.setAddress(trimToNull(req.getAddress()));
            record.setIdProofType(trimToNull(req.getIdProofType()));
            record.setIdProofNumber(trimToNull(req.getIdProofNumber()));
            record.setGuarantorName(trimToNull(req.getGuarantorName()));
            record.setGuarantorPhone(trimToNull(req.getGuarantorPhone()));
        }
        record.setMetalType(req.getMetalType());
        record.setItemName(req.getItemName().trim());
        record.setPurity(trimToNull(req.getPurity()));
        record.setGrossWeightGrams(scaleWeight(req.getGrossWeightGrams()));
        record.setNetWeightGrams(scaleWeight(req.getNetWeightGrams()));
        record.setEstimatedValue(scaleMoney(req.getEstimatedValue()));
        record.setPacketNo(trimToNull(req.getPacketNo()));
        record.setPrincipalAmount(scaleMoney(req.getPrincipalAmount()));
        record.setPaymentMode(req.getPaymentMode());
        record.setInterestRateMonthly(scaleRate(req.getInterestRateMonthly()));
        record.setInterestCalcMode(req.getInterestCalcMode());
        record.setPledgeDate(req.getPledgeDate());
        record.setDueDate(req.getDueDate());
        record.setNotes(trimToNull(req.getNotes()));

        GirviRecord saved = girviRecordRepository.save(record);
        List<GirviPayment> payments = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(id);
        boolean hasPhoto = resolveClientHasPhoto(saved.getClientId());
        return GirviMapper.toResponse(saved, payments, LocalDate.now(), hasPhoto);
    }

    @Transactional
    public GirviResponseDTO addPayment(Long girviId, GirviPaymentRequestDTO req) {
        GirviRecord record = findRecordOrThrow(girviId);
        if (record.getStatus() == GirviStatus.CLOSED) {
            throw new BadRequestException("This Girvi entry is already closed and released.");
        }
        if (req.getPaymentDate().isBefore(record.getPledgeDate())) {
            throw new BadRequestException("Payment date cannot be before the pledge date.");
        }

        if (req.getPaymentType() == GirviPaymentType.FULL_SETTLEMENT) {
            throw new BadRequestException("Use 'Return Gold & Close' to complete full settlement and release gold.");
        }

        BigDecimal paymentAmount = scaleMoney(req.getAmount());

        if (req.getPaymentType() == GirviPaymentType.PRINCIPAL) {
            if (paymentAmount.compareTo(record.getPrincipalAmount()) > 0) {
                throw new BadRequestException(
                        "Part principal cannot exceed remaining principal (₹" + record.getPrincipalAmount() + ").");
            }
            // Directly reduce principal_amount in girvi_records DB table
            BigDecimal updatedPrincipal = record.getPrincipalAmount().subtract(paymentAmount)
                    .max(BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
            record.setPrincipalAmount(updatedPrincipal);
        }

        String billingMonth = req.getPaymentType() == GirviPaymentType.INTEREST
                ? trimToNull(req.getBillingMonth())
                : null;

        GirviPayment payment = GirviPayment.builder()
                .girviId(girviId)
                .paymentDate(req.getPaymentDate())
                .amount(paymentAmount)
                .paymentType(req.getPaymentType())
                .paymentMode(req.getPaymentMode())
                .note(trimToNull(req.getNote()))
                .billingMonth(billingMonth)
                .build();
        girviPaymentRepository.save(payment);

        // If interest is paid early for a billing month, mark it PAID so it won't show on the 1st
        if (billingMonth != null) {
            monthlyInterestService.markMonthPaidEarly(record, billingMonth, paymentAmount);
        }

        record.setStatus(GirviStatus.PARTIAL);
        girviRecordRepository.save(record);

        List<GirviPayment> payments = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(girviId);
        return GirviMapper.toResponse(record, payments, LocalDate.now(), loadClientHasPhotoSafe(record.getClientId()));
    }

    @Transactional
    public GirviResponseDTO deletePayment(Long girviId, Long paymentId) {
        GirviRecord record = findRecordOrThrow(girviId);
        if (record.getStatus() == GirviStatus.CLOSED) {
            throw new BadRequestException("Cannot delete payment from a closed/released Girvi entry.");
        }

        GirviPayment payment = girviPaymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment entry not found."));
        if (!Objects.equals(payment.getGirviId(), girviId)) {
            throw new BadRequestException("Payment does not belong to this Girvi record.");
        }

        if (payment.getPaymentType() == GirviPaymentType.PRINCIPAL && payment.getAmount() != null) {
            // Restore principal_amount in girvi_records DB table when a part-principal entry is removed
            BigDecimal restored = record.getPrincipalAmount().add(payment.getAmount())
                    .setScale(2, RoundingMode.HALF_UP);
            record.setPrincipalAmount(restored);
        } else if (payment.getPaymentType() == GirviPaymentType.INTEREST && payment.getBillingMonth() != null) {
            monthlyInterestService.revertEarlyPaidMonth(girviId, payment.getBillingMonth());
        }

        girviPaymentRepository.delete(payment);

        List<GirviPayment> remaining = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(girviId);
        record.setStatus(remaining.isEmpty() ? GirviStatus.ACTIVE : GirviStatus.PARTIAL);
        girviRecordRepository.save(record);

        return GirviMapper.toResponse(record, remaining, LocalDate.now(), loadClientHasPhotoSafe(record.getClientId()));
    }

    @Transactional
    public GirviResponseDTO closeAndRelease(Long girviId, GirviCloseRequestDTO req) {
        GirviRecord record = findRecordOrThrow(girviId);
        if (record.getStatus() == GirviStatus.CLOSED) {
            throw new BadRequestException("This Girvi entry is already closed and released.");
        }
        if (req.getReleaseDate().isBefore(record.getPledgeDate())) {
            throw new BadRequestException("Release date cannot be before the pledge date.");
        }

        BigDecimal interest = req.getSettlementInterest() != null
                ? scaleMoney(req.getSettlementInterest())
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal discount = req.getSettlementDiscount() != null
                ? scaleMoney(req.getSettlementDiscount())
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal finalPayment = req.getFinalPaymentAmount() != null
                ? scaleMoney(req.getFinalPaymentAmount())
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        if (finalPayment.compareTo(BigDecimal.ZERO) > 0) {
            GirviPayment settlement = GirviPayment.builder()
                    .girviId(girviId)
                    .paymentDate(req.getReleaseDate())
                    .amount(finalPayment)
                    .paymentType(GirviPaymentType.FULL_SETTLEMENT)
                    .paymentMode(req.getPaymentMode())
                    .note(trimToNull(req.getNote()) != null ? req.getNote().trim() : "Full settlement & gold returned")
                    .build();
            girviPaymentRepository.save(settlement);
        }

        record.setStatus(GirviStatus.CLOSED);
        record.setReleaseDate(req.getReleaseDate());
        record.setSettlementInterest(interest);
        record.setSettlementDiscount(discount);
        girviRecordRepository.save(record);

        List<GirviPayment> payments = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(girviId);
        return GirviMapper.toResponse(record, payments, LocalDate.now(), loadClientHasPhotoSafe(record.getClientId()));
    }

    @Transactional(readOnly = true)
    public GirviSummaryDTO getSummary() {
        List<GirviRecord> all = girviRecordRepository.findAll();
        Map<Long, List<GirviPayment>> paymentsByGirvi = loadPaymentsGrouped(all);

        long active = 0;
        long partial = 0;
        long closed = 0;
        BigDecimal outstanding = BigDecimal.ZERO;
        BigDecimal goldWeight = BigDecimal.ZERO;
        BigDecimal silverWeight = BigDecimal.ZERO;
        BigDecimal interestCollected = BigDecimal.ZERO;

        for (GirviRecord r : all) {
            List<GirviPayment> payments = paymentsByGirvi.getOrDefault(r.getId(), List.of());
            BigDecimal intPaid = GirviInterestCalculator.sumByType(payments, GirviPaymentType.INTEREST);
            interestCollected = interestCollected.add(intPaid);

            if (r.getStatus() == GirviStatus.CLOSED) {
                closed++;
                if (r.getSettlementInterest() != null && r.getSettlementInterest().compareTo(intPaid) > 0) {
                    interestCollected = interestCollected.add(r.getSettlementInterest().subtract(intPaid));
                }
            } else {
                if (r.getStatus() == GirviStatus.PARTIAL) partial++;
                else active++;

                // principalAmount in DB already reflects any PART_PRINCIPAL deductions
                outstanding = outstanding.add(r.getPrincipalAmount().max(BigDecimal.ZERO));

                BigDecimal weight = r.getNetWeightGrams() != null ? r.getNetWeightGrams()
                        : (r.getGrossWeightGrams() != null ? r.getGrossWeightGrams() : BigDecimal.ZERO);
                if (r.getMetalType() == GirviMetalType.GOLD) goldWeight = goldWeight.add(weight);
                else if (r.getMetalType() == GirviMetalType.SILVER) silverWeight = silverWeight.add(weight);
            }
        }

        return GirviSummaryDTO.builder()
                .totalActiveCount(active)
                .totalPartialCount(partial)
                .totalClosedCount(closed)
                .totalPrincipalOutstanding(outstanding.setScale(2, RoundingMode.HALF_UP))
                .totalGoldNetWeightHeld(goldWeight.setScale(3, RoundingMode.HALF_UP))
                .totalSilverNetWeightHeld(silverWeight.setScale(3, RoundingMode.HALF_UP))
                .totalInterestCollected(interestCollected.setScale(2, RoundingMode.HALF_UP))
                .build();
    }

    @Transactional(readOnly = true)
    public String exportBackupCsv() {
        List<GirviRecord> records = girviRecordRepository.findAllByOrderByPledgeDateDescIdDesc();
        Map<Long, List<GirviPayment>> paymentsByGirvi = loadPaymentsGrouped(records);
        List<GirviPayment> allPayments = girviPaymentRepository.findAllByOrderByPaymentDateAscIdAsc();
        return GirviCsvExporter.export(records, paymentsByGirvi, allPayments, LocalDate.now());
    }

    @Transactional
    public GirviResponseDTO uploadItemPhoto(Long id, MultipartFile file) {
        GirviRecord record = findRecordOrThrow(id);
        String oldPath = record.getItemPhotoPath();

        GirviPhotoStorageService.StoredPhoto stored = photoStorageService.savePhoto(
                GirviPhotoStorageService.Folder.ITEMS, "item", id, file);

        record.setItemPhotoPath(stored.relativePath());
        record.setItemPhotoContentType(stored.contentType());
        record.setHasItemPhoto(true);
        GirviRecord saved = girviRecordRepository.save(record);

        if (oldPath != null && !oldPath.equals(stored.relativePath())) {
            photoStorageService.deletePhotoQuietly(GirviPhotoStorageService.Folder.ITEMS, oldPath);
        }

        List<GirviPayment> payments = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(id);
        return GirviMapper.toResponse(saved, payments, LocalDate.now(), loadClientHasPhotoSafe(saved.getClientId()));
    }

    @Transactional
    public GirviResponseDTO deleteItemPhoto(Long id) {
        GirviRecord record = findRecordOrThrow(id);
        String oldPath = record.getItemPhotoPath();

        record.setItemPhotoPath(null);
        record.setItemPhotoContentType(null);
        record.setHasItemPhoto(false);
        GirviRecord saved = girviRecordRepository.save(record);

        photoStorageService.deletePhotoQuietly(GirviPhotoStorageService.Folder.ITEMS, oldPath);

        List<GirviPayment> payments = girviPaymentRepository.findByGirviIdOrderByPaymentDateDescIdDesc(id);
        return GirviMapper.toResponse(saved, payments, LocalDate.now(), loadClientHasPhotoSafe(saved.getClientId()));
    }

    @Transactional(readOnly = true)
    public ItemPhotoPayload loadItemPhoto(Long id) {
        GirviRecord record = findRecordOrThrow(id);
        if (!record.isHasItemPhoto() || record.getItemPhotoPath() == null || record.getItemPhotoPath().isBlank()) {
            throw new ResourceNotFoundException("No ornament photo uploaded for this Girvi entry.");
        }
        byte[] bytes = photoStorageService.loadPhoto(GirviPhotoStorageService.Folder.ITEMS, record.getItemPhotoPath());
        String ct = record.getItemPhotoContentType() != null ? record.getItemPhotoContentType() : "image/jpeg";
        return new ItemPhotoPayload(bytes, ct);
    }

    public record ItemPhotoPayload(byte[] data, String contentType) {
    }

    private GirviRecord findRecordOrThrow(Long id) {
        return girviRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Girvi record not found with ID: " + id));
    }

    private Map<Long, List<GirviPayment>> loadPaymentsGrouped(List<GirviRecord> records) {
        if (records.isEmpty()) return Map.of();
        List<Long> ids = records.stream().map(GirviRecord::getId).toList();
        return girviPaymentRepository.findByGirviIdInOrderByPaymentDateAscIdAsc(ids)
                .stream()
                .collect(Collectors.groupingBy(GirviPayment::getGirviId));
    }

    private String resolveReceiptNo(String requested, String fallback) {
        if (requested != null && !requested.isBlank()) {
            String normalized = requested.trim().toUpperCase(Locale.ROOT);
            if (!normalized.equals(fallback) && girviRecordRepository.existsByReceiptNo(normalized)) {
                throw new DuplicateResourceException("Receipt number '" + normalized + "' already exists.");
            }
            return normalized;
        }
        String datePart = LocalDate.now().format(RECEIPT_DATE_FMT);
        for (int attempt = 0; attempt < 25; attempt++) {
            int rand = 1000 + new Random().nextInt(9000);
            String candidate = "GV-" + datePart + "-" + rand;
            if (!girviRecordRepository.existsByReceiptNo(candidate)) {
                return candidate;
            }
        }
        return "GV-" + datePart + "-" + (System.currentTimeMillis() % 100000);
    }

    private BigDecimal scaleMoney(BigDecimal val) {
        return val == null ? null : val.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal scaleWeight(BigDecimal val) {
        return val == null ? null : val.setScale(3, RoundingMode.HALF_UP);
    }

    private BigDecimal scaleRate(BigDecimal val) {
        return val == null ? BigDecimal.ZERO.setScale(3, RoundingMode.HALF_UP) : val.setScale(3, RoundingMode.HALF_UP);
    }

    private String trimToNull(String val) {
        if (val == null) return null;
        String trimmed = val.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private boolean resolveClientHasPhoto(Long clientId) {
        if (clientId == null) return false;
        return girviClientRepository.findById(clientId)
                .orElseThrow(() -> new ResourceNotFoundException("Selected Girvi client not found with ID: " + clientId))
                .isHasPhoto();
    }

    private boolean loadClientHasPhotoSafe(Long clientId) {
        if (clientId == null) return false;
        return girviClientRepository.findById(clientId)
                .map(com.MJ.demo.entity.GirviClient::isHasPhoto)
                .orElse(false);
    }

    private Set<Long> loadPhotoClientIds(List<GirviRecord> records) {
        List<Long> clientIds = records.stream()
                .map(GirviRecord::getClientId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (clientIds.isEmpty()) return Set.of();
        return girviClientRepository.findAllById(clientIds).stream()
                .filter(com.MJ.demo.entity.GirviClient::isHasPhoto)
                .map(com.MJ.demo.entity.GirviClient::getId)
                .collect(Collectors.toSet());
    }
}
