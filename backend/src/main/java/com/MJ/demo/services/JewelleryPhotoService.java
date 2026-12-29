package com.MJ.demo.services;

import com.MJ.demo.dto.JewelleryPhotoDTO;
import com.MJ.demo.dto.JewelleryPhotoListDTO;
import com.MJ.demo.entity.JewelleryPhoto;
import com.MJ.demo.exception.BadRequestException;
import com.MJ.demo.exception.ResourceNotFoundException;
import com.MJ.demo.repositorys.JewelleryPhotoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class JewelleryPhotoService {

    private static final Map<String, String> ALLOWED_EXTENSIONS = Map.of(
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "png", "image/png",
            "webp", "image/webp",
            "gif", "image/gif"
    );

    private final JewelleryPhotoRepository photoRepository;

    @Value("${app.photos.storage-dir:public/photos}")
    private String photosStorageDir;

    @Value("${app.photos.max-count:35}")
    private int maxPhotos;

    public JewelleryPhotoListDTO getAllPhotos() {
        List<JewelleryPhotoDTO> photos = photoRepository.findAllByOrderByCreatedAtDescIdDesc()
                .stream()
                .map(JewelleryPhotoService::toDTO)
                .toList();
        long count = photos.size();
        return JewelleryPhotoListDTO.builder()
                .photos(photos)
                .count(count)
                .maxLimit(maxPhotos)
                .remaining(Math.max(maxPhotos - count, 0))
                .build();
    }

    @Transactional
    public synchronized JewelleryPhotoDTO uploadPhoto(
            MultipartFile file, String title, String description, String category) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please select an image file to upload.");
        }

        long currentCount = photoRepository.count();
        if (currentCount >= maxPhotos) {
            throw new BadRequestException(
                "Maximum limit of " + maxPhotos + " photos reached. Please delete an existing photo before uploading a new one."
            );
        }

        String detectedType = detectImageType(file);
        String ext = extensionForContentType(detectedType);

        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
        String shortId = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        String storedFileName = "mj-photo-" + timestamp + "-" + shortId + "." + ext;

        Path storageRoot = Paths.get(photosStorageDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(storageRoot);
            Path targetPath = storageRoot.resolve(storedFileName).normalize();
            if (!targetPath.startsWith(storageRoot)) {
                throw new BadRequestException("Invalid photo file path.");
            }
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to save jewellery photo: " + ex.getMessage(), ex);
        }

        String normalizedDir = photosStorageDir.replace('\\', '/').replaceAll("/+$", "");
        String relativePath = normalizedDir + "/" + storedFileName;

        JewelleryPhoto saved = photoRepository.save(JewelleryPhoto.builder()
                .title(normalizeOptional(title))
                .description(normalizeOptional(description))
                .category(normalizeOptional(category))
                .fileName(storedFileName)
                .filePath(relativePath)
                .contentType(detectedType)
                .fileSize(file.getSize())
                .build());

        return toDTO(saved);
    }

    @Transactional
    public JewelleryPhotoDTO updatePhoto(
            Long id, MultipartFile file, String title, String description, String category) {
        JewelleryPhoto photo = photoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Photo not found with ID: " + id));

        // Only replace metadata fields that were provided in the request
        if (title != null) {
            photo.setTitle(normalizeOptional(title));
        }
        if (description != null) {
            photo.setDescription(normalizeOptional(description));
        }
        if (category != null) {
            photo.setCategory(normalizeOptional(category));
        }

        // Only replace the image file on disk if the admin selected a new image
        if (file != null && !file.isEmpty()) {
            String detectedType = detectImageType(file);
            String ext = extensionForContentType(detectedType);

            String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
            String shortId = UUID.randomUUID().toString().replace("-", "").substring(0, 8);
            String newFileName = "mj-photo-" + timestamp + "-" + shortId + "." + ext;

            Path storageRoot = Paths.get(photosStorageDir).toAbsolutePath().normalize();
            String oldFilePath = photo.getFilePath();
            String oldFileName = photo.getFileName();

            try {
                Files.createDirectories(storageRoot);
                Path targetPath = storageRoot.resolve(newFileName).normalize();
                if (!targetPath.startsWith(storageRoot)) {
                    throw new BadRequestException("Invalid photo file path.");
                }
                try (InputStream in = file.getInputStream()) {
                    Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
                }
            } catch (IOException ex) {
                throw new IllegalStateException("Failed to save updated jewellery photo: " + ex.getMessage(), ex);
            }

            String normalizedDir = photosStorageDir.replace('\\', '/').replaceAll("/+$", "");
            photo.setFileName(newFileName);
            photo.setFilePath(normalizedDir + "/" + newFileName);
            photo.setContentType(detectedType);
            photo.setFileSize(file.getSize());

            // Safely remove old image file after new one is saved
            Path oldResolved = resolveStoredPath(storageRoot, oldFilePath, oldFileName);
            if (oldResolved != null && !oldResolved.getFileName().toString().equals(newFileName)) {
                try {
                    Files.deleteIfExists(oldResolved);
                } catch (IOException ex) {
                    log.warn("Could not delete replaced photo file {}: {}", oldResolved, ex.getMessage());
                }
            }
        }

        return toDTO(photoRepository.save(photo));
    }

    public PhotoFileResource loadPhotoFile(Long id) {
        JewelleryPhoto photo = photoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Photo not found with ID: " + id));

        Path storageRoot = Paths.get(photosStorageDir).toAbsolutePath().normalize();
        Path resolved = resolveStoredPath(storageRoot, photo.getFilePath(), photo.getFileName());

        if (resolved == null || !Files.exists(resolved)) {
            throw new ResourceNotFoundException("Photo file not found on server.");
        }

        try {
            Resource resource = new UrlResource(resolved.toUri());
            return new PhotoFileResource(resource, photo.getContentType(), photo.getFileName());
        } catch (MalformedURLException ex) {
            throw new IllegalStateException("Failed to load photo resource.", ex);
        }
    }

    @Transactional
    public Map<String, Object> deletePhoto(Long id) {
        JewelleryPhoto photo = photoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Photo not found with ID: " + id));

        Path storageRoot = Paths.get(photosStorageDir).toAbsolutePath().normalize();
        Path resolved = resolveStoredPath(storageRoot, photo.getFilePath(), photo.getFileName());

        boolean fileDeleted = false;
        if (resolved != null) {
            try {
                fileDeleted = Files.deleteIfExists(resolved);
            } catch (IOException ex) {
                log.warn("Could not delete photo file {}: {}", resolved, ex.getMessage());
            }
        }

        photoRepository.delete(photo);
        long remaining = Math.max(maxPhotos - photoRepository.count(), 0);
        return Map.of(
                "id", id,
                "message", "Photo deleted successfully.",
                "fileDeleted", fileDeleted,
                "remaining", remaining
        );
    }

    private Path resolveStoredPath(Path storageRoot, String filePath, String fallbackFileName) {
        String candidate = null;
        if (filePath != null && !filePath.isBlank()) {
            String normalized = filePath.replace('\\', '/');
            int lastSlash = normalized.lastIndexOf('/');
            candidate = lastSlash >= 0 ? normalized.substring(lastSlash + 1) : normalized;
        } else if (fallbackFileName != null && !fallbackFileName.isBlank()) {
            candidate = fallbackFileName.trim();
        }
        if (candidate == null || candidate.isBlank()) {
            return null;
        }
        Path resolved = storageRoot.resolve(candidate).normalize();
        return resolved.startsWith(storageRoot) ? resolved : null;
    }

    private String detectImageType(MultipartFile file) {
        String originalName = file.getOriginalFilename();
        String ext = "";
        if (originalName != null && originalName.contains(".")) {
            ext = originalName.substring(originalName.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        }
        String expectedType = ALLOWED_EXTENSIONS.get(ext);
        if (expectedType == null) {
            throw new BadRequestException("Only JPG, JPEG, PNG, WEBP, or GIF images are allowed.");
        }

        byte[] header;
        try (InputStream in = file.getInputStream()) {
            header = in.readNBytes(12);
        } catch (IOException ex) {
            throw new BadRequestException("Could not read uploaded image file.");
        }

        if (isJpeg(header)) return "image/jpeg";
        if (isPng(header)) return "image/png";
        if (isGif(header)) return "image/gif";
        if (isWebp(header)) return "image/webp";

        throw new BadRequestException("Uploaded file is not a valid image.");
    }

    private boolean isJpeg(byte[] h) {
        return h.length >= 3 && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF;
    }

    private boolean isPng(byte[] h) {
        return h.length >= 4
                && (h[0] & 0xFF) == 0x89
                && h[1] == 'P'
                && h[2] == 'N'
                && h[3] == 'G';
    }

    private boolean isGif(byte[] h) {
        return h.length >= 4 && h[0] == 'G' && h[1] == 'I' && h[2] == 'F' && h[3] == '8';
    }

    private boolean isWebp(byte[] h) {
        return h.length >= 12
                && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P';
    }

    private String extensionForContentType(String contentType) {
        return switch (contentType) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "image/gif" -> "gif";
            default -> "jpg";
        };
    }

    private String normalizeOptional(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static JewelleryPhotoDTO toDTO(JewelleryPhoto photo) {
        return JewelleryPhotoDTO.builder()
                .id(photo.getId())
                .title(photo.getTitle())
                .description(photo.getDescription())
                .category(photo.getCategory())
                .fileName(photo.getFileName())
                .filePath(photo.getFilePath())
                .contentType(photo.getContentType())
                .fileSize(photo.getFileSize())
                .imageUrl("/api/photos/" + photo.getId() + "/file")
                .createdAt(photo.getCreatedAt())
                .build();
    }

    public record PhotoFileResource(Resource resource, String contentType, String fileName) {}
}
