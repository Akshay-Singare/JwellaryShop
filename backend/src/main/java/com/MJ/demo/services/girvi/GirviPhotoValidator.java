package com.MJ.demo.services.girvi;

import com.MJ.demo.exception.BadRequestException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Locale;
import java.util.Set;

/**
 * Validates uploaded Girvi client photos (size, MIME type, and file magic bytes).
 */
public final class GirviPhotoValidator {

    private static final long MAX_PHOTO_BYTES = 2L * 1024L * 1024L;
    private static final Set<String> ALLOWED_MIME = Set.of("image/jpeg", "image/png", "image/webp");

    private GirviPhotoValidator() {
    }

    public record ValidatedPhoto(byte[] bytes, String contentType) {
    }

    public static ValidatedPhoto validateAndRead(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please select an image file.");
        }
        if (file.getSize() > MAX_PHOTO_BYTES) {
            throw new BadRequestException("Photo must be 2 MB or smaller.");
        }

        String contentType = file.getContentType() == null
                ? ""
                : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED_MIME.contains(contentType)) {
            throw new BadRequestException("Only JPG, PNG, or WebP images are allowed.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Failed to read uploaded photo.");
        }

        if (!matchesMagicBytes(bytes, contentType)) {
            throw new BadRequestException("Uploaded file does not appear to be a valid image.");
        }

        return new ValidatedPhoto(bytes, contentType);
    }

    private static boolean matchesMagicBytes(byte[] bytes, String contentType) {
        if (bytes.length < 12) return false;
        if ("image/jpeg".equals(contentType)) {
            return (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
        }
        if ("image/png".equals(contentType)) {
            return (bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G';
        }
        if ("image/webp".equals(contentType)) {
            return bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
        }
        return false;
    }
}
