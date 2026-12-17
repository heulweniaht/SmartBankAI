package com.smartbank.identity.service;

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
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtTokenProvider tokenProvider;
    @Mock UserRepository userRepository;
    @Mock RoleRepository roleRepository;
    @Mock RefreshTokenRepository refreshTokenRepository;
    @Mock UserMapper userMapper;
    @InjectMocks AuthService authService;

    @Test
    void registrationPersistsBcryptEncodedPasswordAndCustomerRole() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail(" New.User@example.com ");
        request.setPassword("strong-password");
        request.setFirstName("New");
        request.setLastName("User");

        Role customer = new Role();
        customer.setName("CUSTOMER");
        when(userRepository.existsByEmail("new.user@example.com")).thenReturn(false);
        when(roleRepository.findByName("CUSTOMER")).thenReturn(Optional.of(customer));
        when(passwordEncoder.encode("strong-password")).thenReturn("$2a$hash");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(userMapper.toDetails(any(User.class))).thenReturn(new UserDetailsResponse());

        authService.register(request);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User saved = userCaptor.getValue();
        assertEquals("new.user@example.com", saved.getEmail());
        assertEquals("$2a$hash", saved.getPasswordHash());
        assertEquals("New User", saved.getFullName());
        assertEquals("ACTIVE", saved.getStatus());
        assertEquals("CUSTOMER", saved.getRoles().iterator().next().getName());
    }

    @Test
    void registrationRejectsDuplicateEmail() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("taken@example.com");
        request.setPassword("strong-password");
        when(userRepository.existsByEmail("taken@example.com")).thenReturn(true);

        BusinessException exception = assertThrows(BusinessException.class, () -> authService.register(request));

        assertEquals(HttpStatus.CONFLICT, exception.getStatus());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void refreshRevokesOldTokenAndPersistsRotatedToken() {
        UUID userId = UUID.randomUUID();
        User user = new User();
        user.setId(userId);
        user.setStatus("ACTIVE");
        RefreshToken oldToken = new RefreshToken();
        oldToken.setUser(user);
        Claims claims = Jwts.claims().subject(userId.toString()).build();
        when(tokenProvider.parseRefreshToken("old-refresh")).thenReturn(claims);
        when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
        when(refreshTokenRepository.findActiveForUpdate(any(), any())).thenReturn(Optional.of(oldToken));
        when(tokenProvider.createAccessToken(user)).thenReturn("access");
        when(tokenProvider.createRefreshToken(user)).thenReturn("new-refresh");
        when(tokenProvider.getRefreshExpiration("new-refresh")).thenReturn(Instant.now().plusSeconds(3600));

        var response = authService.refresh("old-refresh");

        assertTrue(oldToken.isRevoked());
        assertEquals("new-refresh", response.getRefreshToken());
        verify(refreshTokenRepository).save(any(RefreshToken.class));
    }
}
