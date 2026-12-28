package com.MJ.demo.controller;

import com.MJ.demo.dto.AuthResponseDTO;
import com.MJ.demo.dto.LoginRequestDTO;
import com.MJ.demo.dto.UpdateProfileRequestDTO;
import com.MJ.demo.entity.AppUser;
import com.MJ.demo.entity.UserRole;
import com.MJ.demo.exception.BadRequestException;
import com.MJ.demo.exception.DuplicateResourceException;
import com.MJ.demo.repositorys.AppUserRepository;
import com.MJ.demo.security.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Value("${app.jwt.cookie-name:mj_auth_token}")
    private String cookieName;

    @Value("${app.jwt.cookie-secure:true}")
    private boolean cookieSecure;

    @Value("${app.jwt.cookie-same-site:None}")
    private String cookieSameSite;

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @Valid @RequestBody LoginRequestDTO request,
            HttpServletResponse response) {
        String username = request.getUsername().trim().toLowerCase(Locale.ROOT);
        AppUser user = appUserRepository.findByUsername(username).orElse(null);

        if (user == null
                || !user.isActive()
                || user.getRole() != UserRole.ADMIN
                || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "status", 401,
                            "error", "Unauthorized",
                            "message", "Invalid admin username or password."
                    ));
        }

        String token = jwtService.generateToken(user);
        setAuthCookie(response, token, Duration.ofMillis(jwtService.getExpirationMs()));
        return ResponseEntity.ok(toAuthResponse(user, token));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(HttpServletResponse response) {
        setAuthCookie(response, "", Duration.ZERO);
        return ResponseEntity.ok(Map.of("message", "Logged out successfully."));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof AppUser user)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                            "status", 401,
                            "error", "Unauthorized",
                            "message", "Not authenticated."
                    ));
        }
        return ResponseEntity.ok(AuthResponseDTO.builder()
                .username(user.getUsername())
                .fullName(user.getFullName())
                .role(user.getRole())
                .expiresInMs(jwtService.getExpirationMs())
                .build());
    }

    @PutMapping("/profile")
    public ResponseEntity<AuthResponseDTO> updateProfile(
            @Valid @RequestBody UpdateProfileRequestDTO request,
            Authentication authentication,
            HttpServletResponse response) {
        AppUser principal = (AppUser) authentication.getPrincipal();
        AppUser user = appUserRepository.findById(principal.getId())
                .orElseThrow(() -> new BadRequestException("Admin account not found."));

        String nextUsername = request.getUsername().trim().toLowerCase(Locale.ROOT);
        if (!nextUsername.equals(user.getUsername()) && appUserRepository.existsByUsername(nextUsername)) {
            throw new DuplicateResourceException("Username '" + nextUsername + "' is already taken.");
        }

        String newPassword = request.getNewPassword();
        boolean changingPassword = newPassword != null && !newPassword.isBlank();
        if (changingPassword) {
            if (request.getCurrentPassword() == null || request.getCurrentPassword().isBlank()) {
                throw new BadRequestException("Current password is required to set a new password.");
            }
            if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
                throw new BadRequestException("Current password is incorrect.");
            }
            if (newPassword.length() < 6) {
                throw new BadRequestException("New password must be at least 6 characters.");
            }
            user.setPasswordHash(passwordEncoder.encode(newPassword));
        }

        user.setFullName(request.getFullName().trim());
        user.setUsername(nextUsername);
        AppUser saved = appUserRepository.save(user);

        // Issue a fresh JWT cookie so changing username keeps the session alive
        String token = jwtService.generateToken(saved);
        setAuthCookie(response, token, Duration.ofMillis(jwtService.getExpirationMs()));
        return ResponseEntity.ok(toAuthResponse(saved, token));
    }

    private void setAuthCookie(HttpServletResponse response, String value, Duration maxAge) {
        String effectiveSameSite = cookieSecure ? cookieSameSite : "Lax";
        ResponseCookie cookie = ResponseCookie.from(cookieName, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(effectiveSameSite)
                .path("/")
                .maxAge(maxAge)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private AuthResponseDTO toAuthResponse(AppUser user, String token) {
        return AuthResponseDTO.builder()
                .token(token)
                .username(user.getUsername())
                .fullName(user.getFullName())
                .role(user.getRole())
                .expiresInMs(jwtService.getExpirationMs())
                .build();
    }
}
