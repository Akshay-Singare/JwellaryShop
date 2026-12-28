package com.MJ.demo.config;

import com.MJ.demo.entity.AppUser;
import com.MJ.demo.entity.UserRole;
import com.MJ.demo.repositorys.AppUserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Seeds the initial ADMIN account on startup if it does not already exist.
 * Password is always stored as a BCrypt hash.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminUserInitializer implements ApplicationRunner {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    @Value("${app.admin.password:Admin@123}")
    private String adminPassword;

    @Value("${app.admin.full-name:MJ Admin}")
    private String adminFullName;

    @Override
    public void run(ApplicationArguments args) {
        String normalized = adminUsername.trim().toLowerCase(Locale.ROOT);
        if (!appUserRepository.existsByUsername(normalized)) {
            String passwordHash = isBcryptHash(adminPassword)
                    ? adminPassword
                    : passwordEncoder.encode(adminPassword);
            AppUser admin = AppUser.builder()
                    .username(normalized)
                    .fullName(adminFullName.trim())
                    .passwordHash(passwordHash)
                    .role(UserRole.ADMIN)
                    .active(true)
                    .build();
            appUserRepository.save(admin);
            log.info("Seeded initial ADMIN account '{}'.", normalized);
        } else {
            log.info("ADMIN account '{}' already exists.", normalized);
        }
    }

    private boolean isBcryptHash(String value) {
        return value != null
                && value.length() == 60
                && (value.startsWith("$2a$") || value.startsWith("$2b$") || value.startsWith("$2y$"));
    }
}
