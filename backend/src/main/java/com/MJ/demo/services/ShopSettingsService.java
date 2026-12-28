package com.MJ.demo.services;

import com.MJ.demo.dto.ShopSettingsDTO;
import com.MJ.demo.entity.ShopSettings;
import com.MJ.demo.repositorys.ShopSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ShopSettingsService {

    private final ShopSettingsRepository shopSettingsRepository;

    @Transactional
    public ShopSettingsDTO getSettings() {
        ShopSettings settings = shopSettingsRepository.findById(ShopSettings.SINGLETON_ID)
                .orElseGet(() -> shopSettingsRepository.save(ShopSettings.builder()
                        .id(ShopSettings.SINGLETON_ID)
                        .shopName(ShopSettings.DEFAULT_SHOP_NAME)
                        .tagline(ShopSettings.DEFAULT_TAGLINE)
                        .address(ShopSettings.DEFAULT_ADDRESS)
                        .phone(ShopSettings.DEFAULT_PHONE)
                        .build()));
        return toDTO(settings);
    }

    @Transactional
    public ShopSettingsDTO updateSettings(ShopSettingsDTO request) {
        ShopSettings settings = shopSettingsRepository.findById(ShopSettings.SINGLETON_ID)
                .orElseGet(() -> ShopSettings.builder().id(ShopSettings.SINGLETON_ID).build());

        settings.setShopName(request.getShopName().trim());
        settings.setTagline(normalizeOptional(request.getTagline()));
        settings.setAddress(normalizeOptional(request.getAddress()));
        settings.setPhone(normalizeOptional(request.getPhone()));
        settings.setEmail(normalizeOptional(request.getEmail()));
        settings.setGstin(normalizeOptional(request.getGstin()));

        return toDTO(shopSettingsRepository.save(settings));
    }

    private String normalizeOptional(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private ShopSettingsDTO toDTO(ShopSettings s) {
        return ShopSettingsDTO.builder()
                .shopName(s.getShopName())
                .tagline(s.getTagline())
                .address(s.getAddress())
                .phone(s.getPhone())
                .email(s.getEmail())
                .gstin(s.getGstin())
                .updatedAt(s.getUpdatedAt())
                .build();
    }
}
