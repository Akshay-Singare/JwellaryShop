package com.MJ.demo.services.girvi;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.YearMonth;
import java.time.ZoneId;

/**
 * Triggers automatic 1st-of-month Girvi pending interest generation at 00:05 AM IST.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GirviMonthlyInterestScheduler {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final GirviMonthlyInterestService monthlyInterestService;

    @Scheduled(cron = "0 5 0 1 * *", zone = "Asia/Kolkata")
    public void runMonthlyGeneration() {
        int created = monthlyInterestService.generateMissingMonthlyInterests(YearMonth.now(IST));
        log.info("Monthly Girvi interest scheduler completed. Created {} pending entries.", created);
    }
}
