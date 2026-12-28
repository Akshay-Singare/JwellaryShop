package com.MJ.demo.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Ensures optional customer columns are nullable on existing MySQL databases,
 * since Hibernate ddl-auto=update does not drop NOT NULL constraints.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CustomerSchemaInitializer implements ApplicationRunner {

    private final JdbcTemplate jdbcTemplate;

    private static final Map<String, String> NULLABLE_COLUMNS = Map.of(
        "mobile_number", "VARCHAR(20) NULL",
        "address", "VARCHAR(500) NULL",
        "city", "VARCHAR(100) NULL"
    );

    @Override
    public void run(ApplicationArguments args) {
        try {
            List<String> notNullCols = jdbcTemplate.queryForList(
                """
                SELECT COLUMN_NAME
                FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = 'customers'
                  AND COLUMN_NAME IN ('mobile_number', 'address', 'city')
                  AND IS_NULLABLE = 'NO'
                """,
                String.class
            );

            for (String col : notNullCols) {
                String definition = NULLABLE_COLUMNS.get(col);
                if (definition != null) {
                    jdbcTemplate.execute("ALTER TABLE customers MODIFY " + col + " " + definition);
                    log.info("Updated customers.{} to allow NULL values.", col);
                }
            }
        } catch (Exception ex) {
            log.warn("Skipped automatic customers column nullability check: {}", ex.getMessage());
        }
    }
}
