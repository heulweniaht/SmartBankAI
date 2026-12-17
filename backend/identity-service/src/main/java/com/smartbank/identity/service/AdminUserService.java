package com.smartbank.identity.service;

import com.smartbank.identity.dto.AdminUserResponse;
import com.smartbank.identity.dto.UserStatusAuditResponse;
import com.smartbank.identity.entity.User;
import com.smartbank.identity.entity.UserStatusAudit;
import com.smartbank.identity.mapper.UserMapper;
import com.smartbank.identity.repository.RefreshTokenRepository;
import com.smartbank.identity.repository.UserRepository;
import com.smartbank.identity.repository.UserStatusAuditRepository;
import com.smartbank.shared.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminUserService {
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserStatusAuditRepository auditRepository;
    private final UserMapper userMapper;

    @Transactional(readOnly = true)
    public Page<AdminUserResponse> listUsers(Pageable pageable) {
        return userRepository.findAll(pageable).map(this::toAdminResponse);
    }

    @Transactional(readOnly = true)
    public AdminUserResponse getUser(UUID id) {
        return toAdminResponse(findUser(id));
    }

    @Transactional
    public AdminUserResponse updateStatus(UUID targetId, String newStatus) {
        User user = userRepository.findByIdForUpdate(targetId)
            .orElseThrow(() -> new BusinessException("User not found", HttpStatus.NOT_FOUND));
        String oldStatus = user.getStatus();
        if (!oldStatus.equals(newStatus)) {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !(authentication.getPrincipal() instanceof UUID actorId)) {
                throw new BusinessException("Authentication is required", HttpStatus.UNAUTHORIZED);
            }
            Instant now = Instant.now();
            user.setStatus(newStatus);
            user.setUpdatedAt(now);
            UserStatusAudit audit = new UserStatusAudit();
            audit.setId(UUID.randomUUID());
            audit.setActorUserId(actorId);
            audit.setTargetUserId(user.getId());
            audit.setPreviousStatus(oldStatus);
            audit.setNewStatus(newStatus);
            audit.setChangedAt(now);
            auditRepository.save(audit);
            if (!"ACTIVE".equals(newStatus)) {
                refreshTokenRepository.revokeAllForUser(user.getId());
            }
        }
        return toAdminResponse(user);
    }

    @Transactional(readOnly = true)
    public List<UserStatusAuditResponse> getStatusHistory(UUID targetId) {
        findUser(targetId);
        return auditRepository.findByTargetUserIdOrderByChangedAtDesc(targetId).stream()
            .map(audit -> UserStatusAuditResponse.builder()
                .actorUserId(audit.getActorUserId())
                .targetUserId(audit.getTargetUserId())
                .previousStatus(audit.getPreviousStatus())
                .newStatus(audit.getNewStatus())
                .changedAt(audit.getChangedAt())
                .build())
            .toList();
    }

    private User findUser(UUID id) {
        return userRepository.findById(id)
            .orElseThrow(() -> new BusinessException("User not found", HttpStatus.NOT_FOUND));
    }

    private AdminUserResponse toAdminResponse(User user) {
        return AdminUserResponse.builder()
            .id(user.getId())
            .email(user.getEmail())
            .fullName(user.getFullName())
            .status(user.getStatus())
            .roles(user.getRoles().stream().map(role -> role.getName()).collect(java.util.stream.Collectors.toUnmodifiableSet()))
            .createdAt(user.getCreatedAt())
            .updatedAt(user.getUpdatedAt())
            .build();
    }
}
