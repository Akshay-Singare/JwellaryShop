package com.MJ.demo.services.girvi;

import com.MJ.demo.exception.BadRequestException;
import com.MJ.demo.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

/**
 * Stores and serves Girvi client photos (public/clients/) and pledged item photos (public/items/)
 * with strict MIME/magic-byte validation and path-traversal protection.
 */
@Service
public class GirviPhotoStorageService {

    public enum Folder {
        CLIENTS,
        ITEMS
    }

    public record StoredPhoto(String relativePath, String contentType) {
    }

    private final Path clientsRoot;
    private final Path itemsRoot;
    private final String clientsConfigPath;
    private final String itemsConfigPath;

    public GirviPhotoStorageService(
            @Value("${app.girvi.clients-dir:public/clients}") String clientsDir,
            @Value("${app.girvi.items-dir:public/items}") String itemsDir) {
        this.clientsConfigPath = normalizeSlash(clientsDir);
        this.itemsConfigPath = normalizeSlash(itemsDir);
        this.clientsRoot = Paths.get(clientsDir).toAbsolutePath().normalize();
        this.itemsRoot = Paths.get(itemsDir).toAbsolutePath().normalize();
    }

    public StoredPhoto savePhoto(Folder folder, String prefix, Long entityId, MultipartFile file) {
        GirviPhotoValidator.ValidatedPhoto validated = GirviPhotoValidator.validateAndRead(file);
        String ext = extensionFor(validated.contentType());
        String fileName = prefix + "_" + entityId + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12) + ext;

        Path root = rootFor(folder);
        try {
            Files.createDirectories(root);
            Path target = root.resolve(fileName).normalize();
            if (!target.startsWith(root)) {
                throw new BadRequestException("Invalid photo file path.");
            }
            Files.write(target, validated.bytes());
        } catch (IOException ex) {
            throw new BadRequestException("Failed to save photo to server storage.");
        }

        String relPath = configPathFor(folder) + "/" + fileName;
        return new StoredPhoto(relPath, validated.contentType());
    }

    public byte[] loadPhoto(Folder folder, String storedPath) {
        Path target = resolveSafePath(folder, storedPath);
        if (target == null || !Files.isRegularFile(target)) {
            throw new ResourceNotFoundException("Photo file not found on server.");
        }
        try {
            return Files.readAllBytes(target);
        } catch (IOException ex) {
            throw new ResourceNotFoundException("Could not read photo file.");
        }
    }

    public void deletePhotoQuietly(Folder folder, String storedPath) {
        Path target = resolveSafePath(folder, storedPath);
        if (target == null) return;
        try {
            Files.deleteIfExists(target);
        } catch (IOException ignored) {
            // Avoid failing DB update if old file was already removed externally
        }
    }

    private Path resolveSafePath(Folder folder, String storedPath) {
        if (storedPath == null || storedPath.isBlank()) return null;
        Path root = rootFor(folder);
        String normalized = normalizeSlash(storedPath.trim());
        String fileName = Paths.get(normalized).getFileName().toString();
        if (fileName.isBlank()) return null;

        Path candidate = root.resolve(fileName).normalize();
        if (!candidate.startsWith(root)) return null;
        return candidate;
    }

    private Path rootFor(Folder folder) {
        return folder == Folder.CLIENTS ? clientsRoot : itemsRoot;
    }

    private String configPathFor(Folder folder) {
        return folder == Folder.CLIENTS ? clientsConfigPath : itemsConfigPath;
    }

    private String extensionFor(String contentType) {
        return switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
    }

    private String normalizeSlash(String path) {
        return path.replace('\\', '/').replaceAll("/+$", "");
    }
}
