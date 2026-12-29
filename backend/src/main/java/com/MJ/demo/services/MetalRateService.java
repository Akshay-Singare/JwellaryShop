package com.MJ.demo.services;

import com.MJ.demo.dto.MetalRatesDTO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
public class MetalRateService {

    private static final String AIB_MUMBAI_URL = "https://allindiabullion.com/gold-rate/maharashtra/mumbai";
    private static final String USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    private static final BigDecimal TEN = BigDecimal.valueOf(10);
    private static final BigDecimal THOUSAND = BigDecimal.valueOf(1000);
    private static final BigDecimal GRAMS_PER_TROY_OUNCE = new BigDecimal("31.1034768");
    private static final long CACHE_TTL_MS = 5 * 60 * 1000L; // 5 minutes
    private static final long FALLBACK_RETRY_MS = 60 * 1000L; // retry primary after 1 min if on fallback

    private static final Pattern LD_JSON_PATTERN = Pattern.compile(
            "<script[^>]*type=[\"']application/ld\\+json[\"'][^>]*>([\\s\\S]*?)</script>",
            Pattern.CASE_INSENSITIVE
    );

    // Matches purity table rows: 24K (1000) ... ₹1g ₹8g ₹10g ...
    private static final Pattern ROW_24K_PATTERN = buildPurityRowPattern("24K\\s*\\(1000\\)", 3);
    private static final Pattern ROW_22K_PATTERN = buildPurityRowPattern("22K\\s*\\(916\\)", 3);
    private static final Pattern ROW_18K_PATTERN = buildPurityRowPattern("18K\\s*\\(750\\)", 3);
    private static final Pattern ROW_SILVER_PATTERN = buildPurityRowPattern("Silver\\s*\\(999\\)", 6);

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private volatile MetalRatesDTO cachedRates;
    private volatile boolean cachedFromPrimary;
    private volatile long lastFetchedAtMs;

    public MetalRateService() {
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_2)
                .followRedirects(HttpClient.Redirect.NORMAL)
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(15));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.USER_AGENT, USER_AGENT)
                .build();
    }

    private static Pattern buildPurityRowPattern(String labelRegex, int rupeeCount) {
        StringBuilder sb = new StringBuilder(labelRegex);
        for (int i = 0; i < rupeeCount; i++) {
            sb.append(i == 0 ? "[\\s\\S]{0,400}?" : "[\\s\\S]{0,140}?");
            sb.append("₹\\s*([0-9,]+(?:\\.[0-9]+)?)");
        }
        return Pattern.compile(sb.toString(), Pattern.CASE_INSENSITIVE);
    }

    /**
     * Automatically refresh live Maharashtra (Mumbai - Zaveri Bazar) rates every 5 minutes.
     */
    @Scheduled(initialDelay = 2000L, fixedRate = CACHE_TTL_MS)
    public void scheduledRefresh() {
        MetalRatesDTO refreshed = refreshNow();
        if (refreshed.isAvailable()) {
            log.info("Live rates refreshed (source={}, 24K={} ₹/g, 22K={} ₹/g, 18K={} ₹/g, Silver={} ₹/g, updated={})",
                    cachedFromPrimary ? "AllIndiaBullion" : "SpotFallback",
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
        long ttl = cachedFromPrimary ? CACHE_TTL_MS : FALLBACK_RETRY_MS;
        if (!forceRefresh && current != null && current.isAvailable() && (now - lastFetchedAtMs) < ttl) {
            return current;
        }
        return refreshNow();
    }

    private synchronized MetalRatesDTO refreshNow() {
        long now = System.currentTimeMillis();
        String primaryError = null;

        // 1. Primary source: All India Bullion (Maharashtra / Mumbai - Zaveri Bazar)
        try {
            MetalRatesDTO aibRates = fetchFromAllIndiaBullion();
            this.cachedRates = aibRates;
            this.cachedFromPrimary = true;
            this.lastFetchedAtMs = now;
            return aibRates;
        } catch (Exception ex) {
            primaryError = ex.getClass().getSimpleName() + ": " + ex.getMessage();
            log.warn("Failed to fetch rates from All India Bullion: {}", primaryError);
        }

        // 2. If we already have valid primary cached rates, keep them instead of downgrading to fallback
        if (cachedRates != null && cachedRates.isAvailable() && cachedFromPrimary) {
            return cachedRates;
        }

        // 3. Fallback source: international spot rate converted to INR/g (retry primary after 1 min)
        try {
            MetalRatesDTO fallbackRates = fetchFromSpotFallback(primaryError);
            this.cachedRates = fallbackRates;
            this.cachedFromPrimary = false;
            this.lastFetchedAtMs = now;
            return fallbackRates;
        } catch (Exception ex) {
            log.warn("Failed to fetch fallback metal rates: {}", ex.getMessage());
            if (cachedRates != null && cachedRates.isAvailable()) {
                return cachedRates;
            }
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
                .header(HttpHeaders.ACCEPT, "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                .header(HttpHeaders.ACCEPT_LANGUAGE, "en-IN,en;q=0.9,mr;q=0.8")
                .header("Upgrade-Insecure-Requests", "1")
                .header("Sec-Fetch-Dest", "document")
                .header("Sec-Fetch-Mode", "navigate")
                .header("Sec-Fetch-Site", "none")
                .header("Sec-Fetch-User", "?1")
                .retrieve()
                .body(String.class);

        if (html == null || html.isBlank()) {
            throw new IllegalStateException("Empty HTML response from All India Bullion.");
        }

        BigDecimal gold24kPer10g = null;
        BigDecimal gold22kPer10g = null;
        BigDecimal silverPerKg = null;
        String dateModified = null;

        // Pass 1: structured Schema.org Dataset JSON-LD
        Matcher ldMatcher = LD_JSON_PATTERN.matcher(html);
        while (ldMatcher.find()) {
            String rawJson = ldMatcher.group(1).trim();
            if (!rawJson.contains("Dataset") && !rawJson.contains("variableMeasured")) {
                continue;
            }
            try {
                JsonNode root = objectMapper.readTree(rawJson);
                if (!"Dataset".equalsIgnoreCase(readString(root.path("@type")))) {
                    continue;
                }
                String mod = readString(root.path("dateModified"));
                if (mod != null && !mod.isBlank()) {
                    dateModified = mod;
                }
                JsonNode vars = root.path("variableMeasured");
                if (vars.isArray()) {
                    for (JsonNode item : vars) {
                        String name = readString(item.path("name")).toLowerCase();
                        BigDecimal val = readDecimal(item.path("value"));
                        if (val == null) continue;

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
                if (gold24kPer10g != null && gold22kPer10g != null && silverPerKg != null) {
                    break;
                }
            } catch (Exception parseEx) {
                log.debug("Skipping non-matching JSON-LD block: {}", parseEx.getMessage());
            }
        }

        // Pass 2: Purity table fallback inside the same All India Bullion page
        if (gold24kPer10g == null) {
            gold24kPer10g = extractTableAmount(html, ROW_24K_PATTERN, 3);
        }
        if (gold22kPer10g == null) {
            gold22kPer10g = extractTableAmount(html, ROW_22K_PATTERN, 3);
        }
        if (silverPerKg == null) {
            silverPerKg = extractTableAmount(html, ROW_SILVER_PATTERN, 6);
        }

        if (gold24kPer10g == null || gold22kPer10g == null || silverPerKg == null) {
            throw new IllegalStateException(
                    "Missing AIB values (len=" + html.length()
                            + ", 24K=" + gold24kPer10g
                            + ", 22K=" + gold22kPer10g
                            + ", silverKg=" + silverPerKg + ")"
            );
        }

        BigDecimal gold24kPerGram = gold24kPer10g.divide(TEN, 2, RoundingMode.HALF_UP);
        BigDecimal gold22kPerGram = gold22kPer10g.divide(TEN, 2, RoundingMode.HALF_UP);
        BigDecimal silverPerGram = silverPerKg.divide(THOUSAND, 2, RoundingMode.HALF_UP);

        BigDecimal gold18kPer10g = extractTableAmount(html, ROW_18K_PATTERN, 3);
        BigDecimal gold18kPerGram = gold18kPer10g != null
                ? gold18kPer10g.divide(TEN, 2, RoundingMode.HALF_UP)
                : gold24kPer10g
                        .multiply(BigDecimal.valueOf(18))
                        .divide(BigDecimal.valueOf(24), 4, RoundingMode.HALF_UP)
                        .divide(TEN, 2, RoundingMode.HALF_UP);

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

    private BigDecimal extractTableAmount(String html, Pattern pattern, int groupIndex) {
        try {
            Matcher matcher = pattern.matcher(html);
            if (matcher.find() && matcher.groupCount() >= groupIndex) {
                String cleaned = matcher.group(groupIndex).replace(",", "").trim();
                BigDecimal val = new BigDecimal(cleaned);
                if (val.compareTo(BigDecimal.ZERO) > 0) {
                    return val;
                }
            }
        } catch (Exception ex) {
            log.debug("Table regex parse failed: {}", ex.getMessage());
        }
        return null;
    }

    private String readString(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) return "";
        return node.isString() ? node.asString() : node.toString().replace("\"", "");
    }

    private BigDecimal readDecimal(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) return null;
        if (node.isNumber()) {
            return node.decimalValue();
        }
        String text = readString(node).replace(",", "").trim();
        if (text.isEmpty()) return null;
        return new BigDecimal(text);
    }

    private MetalRatesDTO fetchFromSpotFallback(String primaryError) {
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

        String shortErr = primaryError == null
                ? ""
                : " [AIB: " + (primaryError.length() > 90 ? primaryError.substring(0, 90) : primaryError) + "]";

        return MetalRatesDTO.builder()
                .available(true)
                .note("Base live INR/g spot rates (fallback; excl. import duty, local bullion premium & 3% GST). Editable." + shortErr)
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
