package com.MJ.demo.services.girvi;

import com.MJ.demo.dto.GirviClientDTO;
import com.MJ.demo.dto.GirviClientRequestDTO;
import com.MJ.demo.dto.PagedResponseDTO;
import com.MJ.demo.entity.GirviClient;
import com.MJ.demo.entity.GirviRecord;
import com.MJ.demo.entity.GirviStatus;
import com.MJ.demo.exception.ResourceNotFoundException;
import com.MJ.demo.repositorys.GirviClientRepository;
import com.MJ.demo.repositorys.GirviRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Manages reusable Girvi client profiles and ADMIN-only compressed client photos stored in TiDB.
 * Photo safety checks live in GirviPhotoValidator; DTO mapping lives in GirviClientMapper.
 */
@Service
@RequiredArgsConstructor
public class GirviClientService {

    private final GirviClientRepository clientRepository;
    private final GirviRecordRepository recordRepository;
    private final GirviPhotoStorageService photoStorageService;

    @Transactional
    public GirviClientDTO createClient(GirviClientRequestDTO req) {
        GirviValidator.validateClientFields(
                req.getFullName(), req.getMobileNumber(), req.getGuarantorPhone(),
                req.getIdProofType(), req.getIdProofNumber()
        );

        GirviClient client = GirviClient.builder()
                .fullName(req.getFullName().trim())
                .mobileNumber(trimToNull(req.getMobileNumber()))
                .address(trimToNull(req.getAddress()))
                .idProofType(trimToNull(req.getIdProofNumber()) != null ? trimToNull(req.getIdProofType()) : null)
                .idProofNumber(trimToNull(req.getIdProofNumber()))
                .guarantorName(trimToNull(req.getGuarantorName()))
                .guarantorPhone(trimToNull(req.getGuarantorPhone()))
                .hasPhoto(false)
                .build();

        return GirviClientMapper.toDto(clientRepository.save(client), 0, 0);
    }

    @Transactional
    public GirviClientDTO updateClient(Long id, GirviClientRequestDTO req) {
        GirviClient client = findOrThrow(id);
        GirviValidator.validateClientFields(
                req.getFullName(), req.getMobileNumber(), req.getGuarantorPhone(),
                req.getIdProofType(), req.getIdProofNumber()
        );

        client.setFullName(req.getFullName().trim());
        client.setMobileNumber(trimToNull(req.getMobileNumber()));
        client.setAddress(trimToNull(req.getAddress()));
        client.setIdProofType(trimToNull(req.getIdProofNumber()) != null ? trimToNull(req.getIdProofType()) : null);
        client.setIdProofNumber(trimToNull(req.getIdProofNumber()));
        client.setGuarantorName(trimToNull(req.getGuarantorName()));
        client.setGuarantorPhone(trimToNull(req.getGuarantorPhone()));

        GirviClient saved = clientRepository.save(client);
        List<GirviRecord> pledges = recordRepository.findByClientIdIn(List.of(id));
        long active = pledges.stream().filter(p -> p.getStatus() != GirviStatus.CLOSED).count();
        return GirviClientMapper.toDto(saved, active, pledges.size());
    }

    @Transactional(readOnly = true)
    public PagedResponseDTO<GirviClientDTO> getClientsPage(String search, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(safePage, safeSize);

        Page<GirviClient> result = clientRepository.searchClients(search == null ? "" : search.trim(), pageable);
        List<GirviClient> clients = result.getContent();
        Map<Long, long[]> counts = computePledgeCounts(clients);

        List<GirviClientDTO> content = clients.stream()
                .map(c -> {
                    long[] cCounts = counts.getOrDefault(c.getId(), new long[]{0, 0});
                    return GirviClientMapper.toDto(c, cCounts[0], cCounts[1]);
                })
                .toList();

        return PagedResponseDTO.<GirviClientDTO>builder()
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
    public List<GirviClientDTO> searchQuick(String query) {
        List<GirviClient> matches = clientRepository.findMatching(
                query == null ? "" : query.trim(), PageRequest.of(0, 15));
        Map<Long, long[]> counts = computePledgeCounts(matches);
        return matches.stream()
                .map(c -> {
                    long[] cCounts = counts.getOrDefault(c.getId(), new long[]{0, 0});
                    return GirviClientMapper.toDto(c, cCounts[0], cCounts[1]);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public GirviClientDTO getClientById(Long id) {
        GirviClient client = findOrThrow(id);
        List<GirviRecord> pledges = recordRepository.findByClientIdIn(List.of(id));
        long active = pledges.stream().filter(p -> p.getStatus() != GirviStatus.CLOSED).count();
        return GirviClientMapper.toDto(client, active, pledges.size());
    }

    @Transactional
    public GirviClientDTO uploadPhoto(Long id, MultipartFile file) {
        GirviClient client = findOrThrow(id);
        String oldPath = client.getPhotoPath();

        GirviPhotoStorageService.StoredPhoto stored = photoStorageService.savePhoto(
                GirviPhotoStorageService.Folder.CLIENTS, "client", id, file);

        client.setPhotoPath(stored.relativePath());
        client.setPhotoContentType(stored.contentType());
        client.setHasPhoto(true);
        GirviClient saved = clientRepository.save(client);

        if (oldPath != null && !oldPath.equals(stored.relativePath())) {
            photoStorageService.deletePhotoQuietly(GirviPhotoStorageService.Folder.CLIENTS, oldPath);
        }

        List<GirviRecord> pledges = recordRepository.findByClientIdIn(List.of(id));
        long active = pledges.stream().filter(p -> p.getStatus() != GirviStatus.CLOSED).count();
        return GirviClientMapper.toDto(saved, active, pledges.size());
    }

    @Transactional
    public GirviClientDTO deletePhoto(Long id) {
        GirviClient client = findOrThrow(id);
        String oldPath = client.getPhotoPath();

        client.setPhotoPath(null);
        client.setPhotoContentType(null);
        client.setHasPhoto(false);
        GirviClient saved = clientRepository.save(client);

        photoStorageService.deletePhotoQuietly(GirviPhotoStorageService.Folder.CLIENTS, oldPath);

        List<GirviRecord> pledges = recordRepository.findByClientIdIn(List.of(id));
        long active = pledges.stream().filter(p -> p.getStatus() != GirviStatus.CLOSED).count();
        return GirviClientMapper.toDto(saved, active, pledges.size());
    }

    @Transactional(readOnly = true)
    public ClientPhotoPayload loadPhoto(Long id) {
        GirviClient client = findOrThrow(id);
        if (!client.isHasPhoto() || client.getPhotoPath() == null || client.getPhotoPath().isBlank()) {
            throw new ResourceNotFoundException("No photo uploaded for this client.");
        }
        byte[] bytes = photoStorageService.loadPhoto(GirviPhotoStorageService.Folder.CLIENTS, client.getPhotoPath());
        String ct = client.getPhotoContentType() != null ? client.getPhotoContentType() : "image/jpeg";
        return new ClientPhotoPayload(bytes, ct);
    }

    public record ClientPhotoPayload(byte[] data, String contentType) {
    }

    private GirviClient findOrThrow(Long id) {
        return clientRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Girvi client not found with ID: " + id));
    }

    private Map<Long, long[]> computePledgeCounts(List<GirviClient> clients) {
        if (clients.isEmpty()) return Map.of();
        List<Long> ids = clients.stream().map(GirviClient::getId).toList();
        Map<Long, List<GirviRecord>> grouped = recordRepository.findByClientIdIn(ids).stream()
                .filter(r -> r.getClientId() != null)
                .collect(Collectors.groupingBy(GirviRecord::getClientId));

        Map<Long, long[]> counts = new HashMap<>();
        for (Map.Entry<Long, List<GirviRecord>> e : grouped.entrySet()) {
            long total = e.getValue().size();
            long active = e.getValue().stream().filter(r -> r.getStatus() != GirviStatus.CLOSED).count();
            counts.put(e.getKey(), new long[]{active, total});
        }
        return counts;
    }

    private String trimToNull(String val) {
        if (val == null) return null;
        String trimmed = val.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
