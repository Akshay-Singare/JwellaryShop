package com.MJ.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GirviClientDTO {
    private Long id;
    private String fullName;
    private String mobileNumber;
    private String address;
    private String idProofType;
    private String idProofNumber;
    private String guarantorName;
    private String guarantorPhone;
    private Boolean hasPhoto;
    private Long activePledgeCount;
    private Long totalPledgeCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
