package com.MJ.demo.services;

import com.MJ.demo.dto.MetalRatesDTO;
import com.MJ.demo.entity.MetalRate;
import com.MJ.demo.repositorys.MetalRateRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
@RequiredArgsConstructor
public class MetalRateService {

    private final MetalRateRepository metalRateRepository;

    @Transactional(readOnly = true)
    public MetalRatesDTO getRates() {
        return metalRateRepository.findById(MetalRate.SINGLETON_ID)
                .map(this::toDTO)
                .orElseGet(() -> MetalRatesDTO.builder()
                        .available(false)
                        .note(MetalRate.DEFAULT_NOTE)
                        .build());
    }

    @Transactional
    public MetalRatesDTO saveRates(MetalRatesDTO request) {
        MetalRate rate = metalRateRepository.findById(MetalRate.SINGLETON_ID)
                .orElseGet(() -> MetalRate.builder().id(MetalRate.SINGLETON_ID).build());

        BigDecimal gold24 = scaleOrNull(request.getGold24kPerGram());
        BigDecimal gold22 = scaleOrNull(request.getGold22kPerGram());
        BigDecimal gold18 = scaleOrNull(request.getGold18kPerGram());
        BigDecimal silver = scaleOrNull(request.getSilverPerGram());

        rate.setGold24kPerGram(gold24);
        rate.setGold22kPerGram(gold22);
        rate.setGold18kPerGram(gold18);
        rate.setSilverPerGram(silver);

        String trimmedNote = request.getNote() == null ? "" : request.getNote().trim();
        rate.setNote(trimmedNote.isEmpty() ? MetalRate.DEFAULT_NOTE : trimmedNote);

        return toDTO(metalRateRepository.save(rate));
    }

    private BigDecimal scaleOrNull(BigDecimal value) {
        return value == null ? null : value.setScale(2, RoundingMode.HALF_UP);
    }

    private MetalRatesDTO toDTO(MetalRate rate) {
        boolean hasAnyRate = rate.getGold24kPerGram() != null
                || rate.getGold22kPerGram() != null
                || rate.getGold18kPerGram() != null
                || rate.getSilverPerGram() != null;

        return MetalRatesDTO.builder()
                .available(hasAnyRate)
                .note(rate.getNote() != null && !rate.getNote().isBlank()
                        ? rate.getNote()
                        : MetalRate.DEFAULT_NOTE)
                .updatedAt(rate.getUpdatedAt() != null ? rate.getUpdatedAt().toString() : null)
                .gold24kPerGram(rate.getGold24kPerGram())
                .gold22kPerGram(rate.getGold22kPerGram())
                .gold18kPerGram(rate.getGold18kPerGram())
                .silverPerGram(rate.getSilverPerGram())
                .build();
    }
}
