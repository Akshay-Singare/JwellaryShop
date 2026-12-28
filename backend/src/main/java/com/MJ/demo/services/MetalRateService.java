package com.MJ.demo.services;

import com.MJ.demo.dto.MetalRatesDTO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Map;

@Slf4j
@Service
public class MetalRateService {

    private static final BigDecimal GRAMS_PER_TROY_OUNCE = new BigDecimal("31.1034768");
    private static final long CACHE_TTL_MS = 5 * 60 * 1000L;
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;
    private volatile MetalRatesDTO cachedRates;
    private volatile long lastFetchedAtMs;

    public MetalRateService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(7000);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    public synchronized MetalRatesDTO getRates(boolean forceRefresh) {
        long now = System.currentTimeMillis();
        if (!forceRefresh && cachedRates != null && (now - lastFetchedAtMs) < CACHE_TTL_MS) {
            return cachedRates;
        }

        try {
            Map<String, Object> xauResp = fetchJson("https://api.gold-api.com/price/XAU");
            Map<String, Object> xagResp = fetchJson("https://api.gold-api.com/price/XAG");
            Map<String, Object> xptResp = fetchJson("https://api.gold-api.com/price/XPT");
            Map<String, Object> fxResp = fetchJson("https://open.er-api.com/v6/latest/USD");

            BigDecimal xauUsd = extractBigDecimal(xauResp, "price");
            BigDecimal xagUsd = extractBigDecimal(xagResp, "price");
            BigDecimal xptUsd = extractBigDecimal(xptResp, "price");
            BigDecimal usdToInr = extractInrRate(fxResp);

            if (xauUsd == null || xagUsd == null || xptUsd == null || usdToInr == null) {
                throw new IllegalStateException("Incomplete metal rate response from live provider.");
            }

            BigDecimal gold24kRaw = toInrPerGramHighPrecision(xauUsd, usdToInr);
            BigDecimal gold24k = gold24kRaw.setScale(2, RoundingMode.HALF_UP);
            BigDecimal gold22k = gold24kRaw.multiply(BigDecimal.valueOf(22))
                    .divide(BigDecimal.valueOf(24), 2, RoundingMode.HALF_UP);
            BigDecimal gold18k = gold24kRaw.multiply(BigDecimal.valueOf(18))
                    .divide(BigDecimal.valueOf(24), 2, RoundingMode.HALF_UP);
            BigDecimal silverPerGram = toInrPerGramHighPrecision(xagUsd, usdToInr)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal platinumPerGram = toInrPerGramHighPrecision(xptUsd, usdToInr)
                    .setScale(2, RoundingMode.HALF_UP);

            String updatedAt = xauResp.get("updatedAt") instanceof String s
                    ? s
                    : Instant.now().toString();

            MetalRatesDTO result = MetalRatesDTO.builder()
                    .available(true)
                    .note("Base live INR/g spot rates (excl. import duty, local bullion premium & 3% GST). Editable.")
                    .updatedAt(updatedAt)
                    .gold24kPerGram(gold24k)
                    .gold22kPerGram(gold22k)
                    .gold18kPerGram(gold18k)
                    .silverPerGram(silverPerGram)
                    .platinumPerGram(platinumPerGram)
                    .build();

            this.cachedRates = result;
            this.lastFetchedAtMs = now;
            return result;
        } catch (Exception ex) {
            log.warn("Failed to fetch live metal rates: {}", ex.getMessage());
            if (cachedRates != null) {
                return cachedRates;
            }
            return MetalRatesDTO.builder()
                    .available(false)
                    .note("Could not fetch live rates right now. You can enter Maharashtra showroom rates manually below.")
                    .updatedAt(Instant.now().toString())
                    .build();
        }
    }

    private Map<String, Object> fetchJson(String url) {
        Map<String, Object> body = restClient.get()
                .uri(url)
                .retrieve()
                .body(MAP_TYPE);
        if (body == null) {
            throw new IllegalStateException("Empty response from " + url);
        }
        return body;
    }

    private BigDecimal extractBigDecimal(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null) return null;
        return new BigDecimal(String.valueOf(val));
    }

    @SuppressWarnings("unchecked")
    private BigDecimal extractInrRate(Map<String, Object> fxResp) {
        Object ratesObj = fxResp.get("rates");
        if (ratesObj instanceof Map<?, ?> rawMap) {
            Object inr = ((Map<String, Object>) rawMap).get("INR");
            if (inr != null) {
                return new BigDecimal(String.valueOf(inr));
            }
        }
        return null;
    }

    private BigDecimal toInrPerGramHighPrecision(BigDecimal usdPerOunce, BigDecimal usdToInr) {
        return usdPerOunce
                .multiply(usdToInr)
                .divide(GRAMS_PER_TROY_OUNCE, 10, RoundingMode.HALF_UP);
    }
}
