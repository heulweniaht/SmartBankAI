package com.smartbank.wallet.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockFilterChain;

class WalletAuthenticationFilterTest {
    private static final String SECRET = "wallet-test-secret";

    @Test
    void acceptsLocallyVerifiedJwtAndExposesSubjectAndRoles() throws Exception {
        UUID userId = UUID.randomUUID();
        WalletAuthenticationFilter filter =
                new WalletAuthenticationFilter(new ObjectMapper(), SECRET, "internal-secret");
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + jwt(userId));
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertEquals(200, response.getStatus());
        assertEquals(userId, request.getAttribute("authenticatedUserId"));
        assertTrue(((java.util.Set<?>) request.getAttribute("authenticatedRoles")).contains("ROLE_ADMIN"));
    }

    @Test
    void internalRequestsRequireConfiguredServiceToken() throws Exception {
        WalletAuthenticationFilter filter =
                new WalletAuthenticationFilter(new ObjectMapper(), SECRET, "internal-secret");
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/internal/wallets/by-number/123");
        request.addHeader("X-Internal-Token", "wrong-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        filter.doFilter(request, response, chain);

        assertEquals(401, response.getStatus());
        assertNull(chain.getRequest());
    }

    private String jwt(UUID subject) throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        String header = encode(mapper.writeValueAsBytes(java.util.Map.of("alg", "HS256", "typ", "JWT")));
        String payload = encode(mapper.writeValueAsBytes(java.util.Map.of(
                "sub",
                subject.toString(),
                "roles",
                java.util.List.of("ROLE_ADMIN"),
                "exp",
                System.currentTimeMillis() / 1000 + 3600)));
        String content = header + "." + payload;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return content + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(
                mac.doFinal(content.getBytes(StandardCharsets.US_ASCII)));
    }

    private String encode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
