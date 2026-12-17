package com.smartbank.identity.service;

import com.smartbank.identity.entity.Role;
import com.smartbank.identity.entity.User;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtTokenProviderTest {
    private final JwtTokenProvider provider =
        new JwtTokenProvider("test-secret-key-with-at-least-32-bytes", 60_000, 120_000);

    @Test
    void accessTokenUsesUuidSubjectAndStringRolesAndRejectsRefreshTokens() {
        User user = new User();
        user.setId(UUID.randomUUID());
        Role role = new Role();
        role.setName("CUSTOMER");
        user.setRoles(Set.of(role));

        String accessToken = provider.createAccessToken(user);
        var claims = provider.parseAccessToken(accessToken);

        assertEquals(user.getId().toString(), claims.getSubject());
        assertEquals(Set.of("CUSTOMER"), Set.copyOf(claims.get("roles", java.util.List.class)));
        assertThrows(JwtException.class, () -> provider.parseRefreshToken(accessToken));
    }

    @Test
    void refreshTokenCannotBeUsedAsAccessToken() {
        User user = new User();
        user.setId(UUID.randomUUID());
        String refreshToken = provider.createRefreshToken(user);

        assertEquals(user.getId().toString(), provider.parseRefreshToken(refreshToken).getSubject());
        assertThrows(JwtException.class, () -> provider.parseAccessToken(refreshToken));
    }
}
