package com.MJ.demo.services;

import com.MJ.demo.dto.MetalRatesDTO;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
public class MetalRateService {

    private static final String AIB_MUMBAI_URL = "https://allindiabullion.com/gold-rate/maharashtra/mumbai";
    private static final String USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

    private static final BigDecimal TEN = BigDecimal.valueOf(10);
    private static final BigDecimal THOUSAND = BigDecimal.valueOf(1000);
    private static final BigDecimal GRAMS_PER_TROY_OUNCE = new BigDecimal("31.1034768");
    private static final long CACHE_TTL_MS = 5 * 60 * 1000L; // 5 minutes

    private static final Pattern LD_JSON_PATTERN = Pattern.compile(
            "<script[^>]*type=[\"']application/ld\\+json[\"'][^>]*>([\\s\\S]*?)</script>",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ROW_18K_10G_PATTERN = Pattern.compile(
            "18K\\s*\\(750\\)[\\s\\S]{0,400}?₹\\s*([0-9,]+(?:\\.[0-9]+)?)[\\s\\S]{0,120}?₹\\s*([0-9,]+(?:\\.[0-9]+)?)[\\s\\S]{0,120}?₹\\s*([0-9,]+(?:\\.[0-9]+)?)",
            Pattern.CASE_INSENSITIVE
    );

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile MetalRatesDTO cachedRates;
    private volatile long lastFetchedAtMs;

    public MetalRateService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(6000);
        factory.setReadTimeout(9000);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.USER_AGENT, USER_AGENT)
                .build();
    }

    /**
     * Automatically refresh live Maharashtra (Mumbai - Zaveri Bazar) rates every 5 minutes.
     */
    @Scheduled(initialDelay = 2000L, fixedRate = CACHE_TTL_MS)
    public void scheduledRefresh() {
        MetalRatesDTO refreshed = refreshNow();
        if (refreshed.isAvailable()) {
            log.info("Live rates refreshed (24K={} ₹/g, 22K={} ₹/g, 18K={} ₹/g, Silver={} ₹/g, updated={})",
                    refreshed.getGold24kPerGram(),
                    refreshed.getGold22kPerGram(),
                    refreshed.getGold18kPerGram(),
                    refreshed.getSilverPerGram(),
                    refreshed.getUpdatedAt());
        }
    }

    public MetalRatesDTO getRates(boolean forceRefresh) {
        long now = System.currentTimeMillis();
        MetalRatesDTO current = cachedRates;
        if (!forceRefresh && current != null && current.isAvailable() && (now - lastFetchedAtMs) < CACHE_TTL_MS) {
            return current;
        }
        return refreshNow();
    }

    private synchronized MetalRatesDTO refreshNow() {
        long now = System.currentTimeMillis();

        // 1. Primary source: All India Bullion (Maharashtra / Mumbai)
        try {
            MetalRatesDTO aibRates = fetchFromAllIndiaBullion();
            this.cachedRates = aibRates;
            this.lastFetchedAtMs = now;
            return aibRates;
        } catch (Exception ex) {
            log.warn("Failed to fetch rates from All India Bullion: {}", ex.getMessage());
        }

        // 2. If we already have valid cached rates, keep serving them instead of blanking out the UI
        if (cachedRates != null && cachedRates.isAvailable()) {
            return cachedRates;
        }

        // 3. Fallback source: international spot rate converted to INR/g
        try {
            MetalRatesDTO fallbackRates = fetchFromSpotFallback();
            this.cachedRates = fallbackRates;
            this.lastFetchedAtMs = now;
            return fallbackRates;
        } catch (Exception ex) {
            log.warn("Failed to fetch fallback metal rates: {}", ex.getMessage());
            return MetalRatesDTO.builder()
                    .available(false)
                    .note("Could not fetch live rates right now. You can enter Maharashtra showroom rates manually below.")
                    .updatedAt(Instant.now().toString())
                    .build();
        }
    }

    private MetalRatesDTO fetchFromAllIndiaBullion() throws Exception {
        String html = restClient.get()
                .uri(AIB_MUMBAI_URL)
                .header(HttpHeaders.ACCEPT, "text/html,application/xhtml+xml")
                .header(HttpHeaders.ACCEPT_LANGUAGE, "en-IN,en;q=0.9")
                .retrieve()
                .body(String.class);

        if (html == null || html.isBlank()) {
            throw new IllegalStateException("Empty HTML response from All India Bullion.");
        }

        BigDecimal gold24kPer10g = null;
        BigDecimal gold22kPer10g = null;
        BigDecimal silverPerKg = null;
        String dateModified = null;

        Matcher ldMatcher = LD_JSON_PATTERN.matcher(html);
        while (ldMatcher.find()) {
            String rawJson = ldMatcher.group(1).trim();
            if (!rawJson.contains("live-city-rate-dataset") && !rawJson.contains("\"Dataset\"")) {
                continue;
            }
            try {
                JsonNode root = objectMapper.readTree(rawJson);
                if (!"Dataset".equalsIgnoreCase(root.path("@type").asText())) {
                    continue;
                }
                if (root.hasNonNull("dateModified")) {
                    dateModified = root.get("dateModified").asText();
                }
                JsonNode vars = root.path("variableMeasured");
                if (vars.isArray()) {
                    for (JsonNode item : vars) {
                        String name = item.path("name").asText("").toLowerCase();
                        String valueText = item.path("value").asText("");
                        if (valueText.isBlank()) continue;
                        BigDecimal val = new BigDecimal(valueText.replace(",", "").trim());

                        if (name.contains("24k gold rate")) {
                            gold24kPer10g = val;
                        } else if (name.contains("gold 999 retail rate") && gold24kPer10g == null) {
                            gold24kPer10g = val;
                        } else if (name.contains("22k gold rate")) {
                            gold22kPer10g = val;
                        } else if (name.contains("silver 999 retail rate")) {
                            silverPerKg = val;
                        }
                    }
                }
                break;
            } catch (Exception parseEx) {
                log.debug("Skipping non-matching JSON-LD block: {}", parseEx.getMessage());
            }
        }

        if (gold24kPer10g == null || gold22kPer10g == null || silverPerKg == null) {
            throw new IllegalStateException("Could not find expected 24K/22K/Silver dataset values on All India Bullion.");
        }

        BigDecimal gold24kPerGram = gold24kPer10g.divide(TEN, 2, RoundingMode.HALF_UP);
        BigDecimal gold22kPerGram = gold22kPer10g.divide(TEN, 2, RoundingMode.HALF_UP);
        BigDecimal silverPerGram = silverPerKg.divide(THOUSAND, 2, RoundingMode.HALF_UP);

        // Extract exact 18K rate per 10g from purity table when available, else compute 24K * 18 / 24
        BigDecimal gold18kPerGram = extract18kPerGramFromTable(html);
        if (gold18kPerGram == null) {
            gold18kPerGram = gold24kPer10g
                    .multiply(BigDecimal.valueOf(18))
                    .divide(BigDecimal.valueOf(24), 4, RoundingMode.HALF_UP)
                    .divide(TEN, 2, RoundingMode.HALF_UP);
        }

        return MetalRatesDTO.builder()
                .available(true)
                .note("Live Maharashtra (Mumbai - Zaveri Bazar) rates via All India Bullion (excl. making charges & 3% GST). Auto-updates every 5 min.")
                .updatedAt(dateModified != null && !dateModified.isBlank() ? dateModified : Instant.now().toString())
                .gold24kPerGram(gold24kPerGram)
                .gold22kPerGram(gold22kPerGram)
                .gold18kPerGram(gold18kPerGram)
                .silverPerGram(silverPerGram)
                .build();
    }

    private BigDecimal extract18kPerGramFromTable(String html) {
        try {
            Matcher matcher = ROW_18K_10G_PATTERN.matcher(html);
            if (matcher.find()) {
                // Groups: (1) 1 gram, (2) 8 gram, (3) 10 gram -> divide 10g by 10 for exact paise precision
                String tenGramStr = matcher.group(3).replace(",", "").trim();
                BigDecimal tenGram = new BigDecimal(tenGramStr);
                if (tenGram.compareTo(BigDecimal.ZERO) > 0) {
                    return tenGram.divide(TEN, 2, RoundingMode.HALF_UP);
                }
            }
        } catch (Exception ex) {
            log.debug("Could not extract 18K table value, falling back to 18/24 ratio: {}", ex.getMessage());
        }
        return null;
    }

    private MetalRatesDTO fetchFromSpotFallback() {
        Map<String, Object> xauResp = fetchJson("https://api.gold-api.com/price/XAU");
        Map<String, Object> xagResp = fetchJson("https://api.gold-api.com/price/XAG");
        Map<String, Object> fxResp = fetchJson("https://open.er-api.com/v6/latest/USD");

        BigDecimal xauUsd = extractBigDecimal(xauResp, "price");
        BigDecimal xagUsd = extractBigDecimal(xagResp, "price");
        BigDecimal usdToInr = extractInrRate(fxResp);

        if (xauUsd == null || xagUsd == null || usdToInr == null) {
            throw new IllegalStateException("Incomplete metal rate response from fallback provider.");
        }

        BigDecimal gold24kRaw = toInrPerGramHighPrecision(xauUsd, usdToInr);
        BigDecimal gold24k = gold24kRaw.setScale(2, RoundingMode.HALF_UP);
        BigDecimal gold22k = gold24kRaw.multiply(BigDecimal.valueOf(22))
                .divide(BigDecimal.valueOf(24), 2, RoundingMode.HALF_UP);
        BigDecimal gold18k = gold24kRaw.multiply(BigDecimal.valueOf(18))
                .divide(BigDecimal.valueOf(24), 2, RoundingMode.HALF_UP);
        BigDecimal silverPerGram = toInrPerGramHighPrecision(xagUsd, usdToInr)
                .setScale(2, RoundingMode.HALF_UP);

        String updatedAt = xauResp.get("updatedAt") instanceof String s
                ? s
                : Instant.now().toString();

        return MetalRatesDTO.builder()
                .available(true)
                .note("Base live INR/g spot rates (fallback; excl. import duty, local bullion premium & 3% GST). Editable.")
                .updatedAt(updatedAt)
                .gold24kPerGram(gold24k)
                .gold22kPerGram(gold22k)
                .gold18kPerGram(gold18k)
                .silverPerGram(silverPerGram)
                .build();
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
