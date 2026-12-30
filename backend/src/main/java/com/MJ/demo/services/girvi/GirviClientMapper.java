package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviClientDTO;
import com.MJ.demo.entity.GirviClient;

/**
 * Pure mapper converting GirviClient entities into lightweight DTOs (never includes raw photo bytes).
 */
public final class GirviClientMapper {

    private GirviClientMapper() {
    }

    public static GirviClientDTO toDto(GirviClient c, long activePledges, long totalPledges) {
        return GirviClientDTO.builder()
                .id(c.getId())
                .fullName(c.getFullName())
                .mobileNumber(c.getMobileNumber())
                .address(c.getAddress())
                .idProofType(c.getIdProofType())
                .idProofNumber(c.getIdProofNumber())
                .guarantorName(c.getGuarantorName())
                .guarantorPhone(c.getGuarantorPhone())
                .hasPhoto(c.isHasPhoto())
                .activePledgeCount(activePledges)
                .totalPledgeCount(totalPledges)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
