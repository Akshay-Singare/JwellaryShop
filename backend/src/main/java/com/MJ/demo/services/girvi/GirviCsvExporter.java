package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviResponseDTO;
import com.MJ.demo.entity.GirviPayment;
import com.MJ.demo.entity.GirviRecord;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Generates an Excel-friendly UTF-8 BOM CSV backup of all Girvi records and payments.
 */
public final class GirviCsvExporter {

    private GirviCsvExporter() {
    }

    public static String export(
            List<GirviRecord> records,
            Map<Long, List<GirviPayment>> paymentsByGirvi,
            List<GirviPayment> allPayments,
            LocalDate asOfDate) {
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF');
        sb.append("GIRVI RECORDS BACKUP\n");
        sb.append(String.join(",",
                "Receipt No", "Status", "Packet No", "Pledge Date", "Due Date", "Release Date",
                "Client Name", "Mobile", "Address", "ID Proof Type", "ID Proof No",
                "Guarantor Name", "Guarantor Phone", "Metal", "Item Name", "Purity",
                "Gross Weight (g)", "Net Weight (g)", "Estimated Value",
                "Principal Given", "Payment Mode", "Monthly Interest %", "Interest Mode",
                "Interest Paid", "Principal Paid", "Full Settlement Paid", "Total Paid",
                "Remaining Principal", "Settlement Interest", "Settlement Discount", "Notes"
        )).append('\n');

        for (GirviRecord r : records) {
            GirviResponseDTO dto = GirviMapper.toResponse(
                    r, paymentsByGirvi.getOrDefault(r.getId(), List.of()), asOfDate);
            sb.append(String.join(",",
                    csv(dto.getReceiptNo()), csv(dto.getStatus()), csv(dto.getPacketNo()),
                    csv(dto.getPledgeDate()), csv(dto.getDueDate()), csv(dto.getReleaseDate()),
                    csv(dto.getClientName()), csv(dto.getMobileNumber()), csv(dto.getAddress()),
                    csv(dto.getIdProofType()), csv(dto.getIdProofNumber()),
                    csv(dto.getGuarantorName()), csv(dto.getGuarantorPhone()),
                    csv(dto.getMetalType()), csv(dto.getItemName()), csv(dto.getPurity()),
                    csv(dto.getGrossWeightGrams()), csv(dto.getNetWeightGrams()), csv(dto.getEstimatedValue()),
                    csv(dto.getPrincipalAmount()), csv(dto.getPaymentMode()), csv(dto.getInterestRateMonthly()),
                    csv(dto.getInterestCalcMode()), csv(dto.getInterestPaid()), csv(dto.getPrincipalPaid()),
                    csv(dto.getFullSettlementPaid()), csv(dto.getTotalPaid()), csv(dto.getRemainingPrincipal()),
                    csv(dto.getSettlementInterest()), csv(dto.getSettlementDiscount()), csv(dto.getNotes())
            )).append('\n');
        }

        sb.append("\nGIRVI PAYMENTS BACKUP\n");
        sb.append(String.join(",",
                "Payment ID", "Girvi ID", "Receipt No", "Payment Date", "Billing Month", "Amount", "Type", "Mode", "Note"
        )).append('\n');

        Map<Long, String> receiptById = records.stream()
                .collect(Collectors.toMap(GirviRecord::getId, GirviRecord::getReceiptNo));

        for (GirviPayment p : allPayments) {
            sb.append(String.join(",",
                    csv(p.getId()), csv(p.getGirviId()), csv(receiptById.getOrDefault(p.getGirviId(), "")),
                    csv(p.getPaymentDate()), csv(p.getBillingMonth()), csv(p.getAmount()),
                    csv(p.getPaymentType()), csv(p.getPaymentMode()), csv(p.getNote())
            )).append('\n');
        }

        return sb.toString();
    }

    /**
     * Escapes quotes and neutralizes CSV/Excel formula injection (=, +, -, @, tab, CR).
     */
    private static String csv(Object value) {
        if (value == null) return "\"\"";
        String str = String.valueOf(value);
        boolean isNumber = value instanceof Number;
        if (!isNumber && !str.isEmpty()) {
            char first = str.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                str = "'" + str;
            }
        }
        return "\"" + str.replace("\"", "\"\"") + "\"";
    }
}
