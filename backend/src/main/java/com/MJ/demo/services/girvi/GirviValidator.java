package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviRequestDTO;
import com.MJ.demo.exception.BadRequestException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.regex.Pattern;

/**
 * Business-rule validation for Girvi records (kept separate from orchestration service).
 */
public final class GirviValidator {

    private static final Pattern INDIAN_MOBILE = Pattern.compile("^[6-9]\\d{9}$");
    private static final Pattern RECEIPT_NO = Pattern.compile("^[A-Za-z0-9\\-/]{3,40}$");
    private static final Pattern AADHAAR_FULL = Pattern.compile("^\\d{12}$");
    private static final Pattern PAN_NUMBER = Pattern.compile("^[A-Z]{5}\\d{4}[A-Z]$");
    private static final BigDecimal MAX_INTEREST_RATE = new BigDecimal("25.000");

    private GirviValidator() {
    }

    public static void validateClientFields(
            String fullName,
            String mobileNumber,
            String guarantorPhone,
            String idProofType,
            String idProofNumber) {
        if (fullName == null || fullName.trim().length() < 2) {
            throw new BadRequestException("Client name must be at least 2 characters.");
        }
        validateOptionalMobile(mobileNumber, "Mobile number");
        validateOptionalMobile(guarantorPhone, "Guarantor phone");
        validateIdProof(idProofType, idProofNumber);
    }

    public static void validateRecordRequest(GirviRequestDTO req) {
        validateClientFields(
                req.getClientName(),
                req.getMobileNumber(),
                req.getGuarantorPhone(),
                req.getIdProofType(),
                req.getIdProofNumber()
        );

        if (req.getReceiptNo() != null && !req.getReceiptNo().isBlank()) {
            String receipt = req.getReceiptNo().trim();
            if (!RECEIPT_NO.matcher(receipt).matches()) {
                throw new BadRequestException("Receipt number may only contain letters, numbers, '-' or '/' (3-40 chars).");
            }
        }

        validateIdProof(req.getIdProofType(), req.getIdProofNumber());

        if (req.getItemName() == null || req.getItemName().trim().length() < 2) {
            throw new BadRequestException("Item / ornament name must be at least 2 characters.");
        }

        if (req.getGrossWeightGrams() != null && req.getNetWeightGrams() != null
                && req.getNetWeightGrams().compareTo(req.getGrossWeightGrams()) > 0) {
            throw new BadRequestException("Net weight cannot be greater than gross weight.");
        }

        if (req.getInterestRateMonthly() != null
                && req.getInterestRateMonthly().compareTo(MAX_INTEREST_RATE) > 0) {
            throw new BadRequestException("Monthly interest rate cannot exceed 25%.");
        }

        LocalDate pledgeDate = req.getPledgeDate();
        LocalDate dueDate = req.getDueDate();
        if (pledgeDate != null && dueDate != null && dueDate.isBefore(pledgeDate)) {
            throw new BadRequestException("Due date cannot be before pledge date.");
        }
    }

    private static void validateOptionalMobile(String raw, String label) {
        if (raw == null || raw.isBlank()) return;
        String digits = raw.trim();
        if (!INDIAN_MOBILE.matcher(digits).matches()) {
            throw new BadRequestException(label + " must be a valid 10-digit Indian mobile number starting with 6-9.");
        }
    }

    private static void validateIdProof(String type, String number) {
        if (number == null || number.isBlank()) return;
        String value = number.trim();
        if ("Aadhaar Card".equalsIgnoreCase(type)) {
            String compact = value.replaceAll("[\\s-]+", "");
            if (!AADHAAR_FULL.matcher(compact).matches()) {
                throw new BadRequestException("Aadhaar number must be a valid 12-digit number.");
            }
        } else if ("PAN Card".equalsIgnoreCase(type)) {
            if (!PAN_NUMBER.matcher(value.toUpperCase()).matches()) {
                throw new BadRequestException("PAN number must match format ABCDE1234F.");
            }
        } else if (value.length() < 3) {
            throw new BadRequestException("ID proof number must be at least 3 characters.");
        }
    }
}
