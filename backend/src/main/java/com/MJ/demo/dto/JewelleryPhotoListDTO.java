package com.MJ.demo.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JewelleryPhotoListDTO {
    private List<JewelleryPhotoDTO> photos;
    private long count;
    private int maxLimit;
    private long remaining;
}
