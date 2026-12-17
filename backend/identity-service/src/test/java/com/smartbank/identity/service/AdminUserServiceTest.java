package com.smartbank.identity.service;

import com.smartbank.identity.entity.User;
import com.smartbank.identity.mapper.UserMapper;
import com.smartbank.identity.repository.RefreshTokenRepository;
import com.smartbank.identity.repository.UserRepository;
import com.smartbank.identity.repository.UserStatusAuditRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {
    @Mock UserRepository userRepository;
    @Mock RefreshTokenRepository refreshTokenRepository;
    @Mock UserStatusAuditRepository auditRepository;
    @Mock UserMapper userMapper;
    @InjectMocks AdminUserService adminUserService;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void suspendingUserRevokesRefreshTokensAndRecordsActorAudit() {
        UUID actorId = UUID.randomUUID();
        UUID targetId = UUID.randomUUID();
        User user = new User();
        user.setId(targetId);
        user.setStatus("ACTIVE");
        user.setCreatedAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        SecurityContextHolder.getContext().setAuthentication(
            new UsernamePasswordAuthenticationToken(actorId, null)
        );
        when(userRepository.findByIdForUpdate(targetId)).thenReturn(Optional.of(user));

        adminUserService.updateStatus(targetId, "SUSPENDED");

        assertEquals("SUSPENDED", user.getStatus());
        verify(refreshTokenRepository).revokeAllForUser(targetId);
        ArgumentCaptor<com.smartbank.identity.entity.UserStatusAudit> auditCaptor =
            ArgumentCaptor.forClass(com.smartbank.identity.entity.UserStatusAudit.class);
        verify(auditRepository).save(auditCaptor.capture());
        assertEquals(actorId, auditCaptor.getValue().getActorUserId());
        assertEquals(targetId, auditCaptor.getValue().getTargetUserId());
        assertEquals("ACTIVE", auditCaptor.getValue().getPreviousStatus());
        assertEquals("SUSPENDED", auditCaptor.getValue().getNewStatus());
    }
}
