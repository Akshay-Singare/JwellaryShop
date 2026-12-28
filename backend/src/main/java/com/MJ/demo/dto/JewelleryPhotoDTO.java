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
public class JewelleryPhotoDTO {
    private Long id;
    private String title;
    private String description;
    private String category;
    private String fileName;
    private String filePath;
    private String contentType;
    private Long fileSize;
    private String imageUrl;
    private LocalDateTime createdAt;
}
