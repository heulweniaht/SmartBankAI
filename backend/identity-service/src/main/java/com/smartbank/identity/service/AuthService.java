package com.smartbank.identity.service;

import com.smartbank.identity.dto.LoginRequest;
import com.smartbank.identity.dto.LoginResponse;
import com.smartbank.identity.dto.RegisterRequest;
import com.smartbank.identity.dto.UserDetailsResponse;
import com.smartbank.identity.entity.RefreshToken;
import com.smartbank.identity.entity.Role;
import com.smartbank.identity.entity.User;
import com.smartbank.identity.mapper.UserMapper;
import com.smartbank.identity.repository.RefreshTokenRepository;
import com.smartbank.identity.repository.RoleRepository;
import com.smartbank.identity.repository.UserRepository;
import com.smartbank.shared.exception.BusinessException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserMapper userMapper;

    @Transactional
    public UserDetailsResponse register(RegisterRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new BusinessException("Email is already registered", HttpStatus.CONFLICT);
        }
        if (request.getPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BusinessException("Password must not exceed 72 UTF-8 bytes", HttpStatus.BAD_REQUEST);
        }

        Role customerRole = roleRepository.findByName("CUSTOMER")
            .orElseThrow(() -> new IllegalStateException("Default CUSTOMER role is missing"));
        Instant now = Instant.now();
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setFullName(fullName(request));
        user.setStatus("ACTIVE");
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        user.getRoles().add(customerRole);
        return userMapper.toDetails(userRepository.save(user));
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailForUpdate(email)
            .orElseThrow(() -> new BusinessException("Invalid email or password", HttpStatus.UNAUTHORIZED));
        if (request.getPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BusinessException("Invalid email or password", HttpStatus.UNAUTHORIZED);
        }
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BusinessException("Invalid email or password", HttpStatus.UNAUTHORIZED);
        }
        ensureActive(user);
        return issueTokens(user);
    }

    @Transactional
    public LoginResponse refresh(String rawToken) {
        UUID userId = refreshTokenSubject(rawToken);
        User user = userRepository.findByIdForUpdate(userId)
            .orElseThrow(() -> new BusinessException("Refresh token is invalid or revoked", HttpStatus.UNAUTHORIZED));
        ensureActive(user);
        RefreshToken storedToken = refreshTokenRepository
            .findActiveForUpdate(hashToken(rawToken), Instant.now())
            .orElseThrow(() -> new BusinessException("Refresh token is invalid or revoked", HttpStatus.UNAUTHORIZED));
        if (!userId.equals(storedToken.getUser().getId())) {
            throw new BusinessException("Refresh token is invalid or revoked", HttpStatus.UNAUTHORIZED);
        }
        storedToken.setRevoked(true);
        return issueTokens(user);
    }

    @Transactional
    public void logout(String rawToken) {
        UUID userId = refreshTokenSubject(rawToken);
        userRepository.findByIdForUpdate(userId)
            .orElseThrow(() -> new BusinessException("Refresh token is invalid or revoked", HttpStatus.UNAUTHORIZED));
        refreshTokenRepository.findByToken(hashToken(rawToken))
            .filter(token -> !token.isRevoked())
            .ifPresent(token -> token.setRevoked(true));
    }

    @Transactional(readOnly = true)
    public UserDetailsResponse getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UUID userId)) {
            throw new BusinessException("Authentication is required", HttpStatus.UNAUTHORIZED);
        }
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new BusinessException("User not found", HttpStatus.UNAUTHORIZED));
        ensureActive(user);
        return userMapper.toDetails(user);
    }

    private LoginResponse issueTokens(User user) {
        String accessToken = tokenProvider.createAccessToken(user);
        String refreshTokenValue = tokenProvider.createRefreshToken(user);
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setId(UUID.randomUUID());
        refreshToken.setUser(user);
        refreshToken.setToken(hashToken(refreshTokenValue));
        refreshToken.setRevoked(false);
        refreshToken.setExpiresAt(tokenProvider.getRefreshExpiration(refreshTokenValue));
        refreshToken.setCreatedAt(Instant.now());
        refreshTokenRepository.save(refreshToken);
        return LoginResponse.builder()
            .accessToken(accessToken)
            .refreshToken(refreshTokenValue)
            .tokenType("Bearer")
            .build();
    }

    private void ensureActive(User user) {
        if (!"ACTIVE".equals(user.getStatus())) {
            throw new BusinessException("User account is not active", HttpStatus.FORBIDDEN);
        }
    }

    private String fullName(RegisterRequest request) {
        String firstName = request.getFirstName() == null ? "" : request.getFirstName().trim();
        String lastName = request.getLastName() == null ? "" : request.getLastName().trim();
        String name = (firstName + " " + lastName).trim();
        return name.isEmpty() ? request.getEmail().trim().split("@", 2)[0] : name;
    }

    private String hashToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private UUID refreshTokenSubject(String rawToken) {
        try {
            Claims claims = tokenProvider.parseRefreshToken(rawToken);
            return UUID.fromString(claims.getSubject());
        } catch (JwtException | IllegalArgumentException exception) {
            throw new BusinessException("Refresh token is invalid or expired", HttpStatus.UNAUTHORIZED);
        }
    }
}