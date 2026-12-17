package com.smartbank.wallet.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class WalletAuthenticationFilter extends OncePerRequestFilter {
    private final ObjectMapper objectMapper;
    private final String jwtSecret;
    private final String internalServiceToken;

    public WalletAuthenticationFilter(
            ObjectMapper objectMapper,
            @Value("${jwt.secret:}") String jwtSecret,
            @Value("${security.internal-service-token:}") String internalServiceToken) {
        this.objectMapper = objectMapper;
        this.jwtSecret = jwtSecret;
        this.internalServiceToken = internalServiceToken;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getRequestURI().startsWith("/actuator/health")
                || request.getRequestURI().equals("/actuator/info")) {
            chain.doFilter(request, response);
            return;
        }
        if (request.getRequestURI().startsWith("/internal/")) {
            if (!tokenMatches(request.getHeader("X-Internal-Token"), internalServiceToken)) {
                reject(response, HttpServletResponse.SC_UNAUTHORIZED, "Invalid internal service token");
                return;
            }
            chain.doFilter(request, response);
            return;
        }

        AuthenticatedClaims authenticatedClaims;
        try {
            authenticatedClaims = authenticate(request.getHeader("Authorization"));
        } catch (IllegalArgumentException ex) {
            reject(response, HttpServletResponse.SC_UNAUTHORIZED, "Invalid bearer token");
            return;
        }
        request.setAttribute("authenticatedUserId", authenticatedClaims.userId());
        request.setAttribute("authenticatedRoles", authenticatedClaims.roles());
        chain.doFilter(request, response);
    }

    private AuthenticatedClaims authenticate(String authorization) {
        if (jwtSecret.isBlank() || authorization == null || !authorization.startsWith("Bearer ")) {
            throw new IllegalArgumentException("Missing bearer token or JWT secret");
        }
        String token = authorization.substring("Bearer ".length());
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3) {
            throw new IllegalArgumentException("Malformed JWT");
        }

        try {
            JsonNode header = objectMapper.readTree(decode(parts[0]));
            if (!"HS256".equals(header.path("alg").asText())) {
                throw new IllegalArgumentException("Unsupported JWT algorithm");
            }
            byte[] expected = sign(parts[0] + "." + parts[1]);
            byte[] actual = Base64.getUrlDecoder().decode(parts[2]);
            if (!MessageDigest.isEqual(expected, actual)) {
                throw new IllegalArgumentException("Invalid JWT signature");
            }

            JsonNode claims = objectMapper.readTree(decode(parts[1]));
            String subject = claims.path("sub").asText();
            JsonNode roles = claims.path("roles");
            if (subject.isBlank()
                    || !(roles.isArray() && !roles.isEmpty()
                            || roles.isTextual() && !roles.asText().isBlank())) {
                throw new IllegalArgumentException("JWT requires subject and roles");
            }
            Set<String> roleNames = new HashSet<>();
            if (roles.isArray()) {
                for (JsonNode role : roles) {
                    if (!role.isTextual() || role.asText().isBlank()) {
                        throw new IllegalArgumentException("Invalid roles claim");
                    }
                    roleNames.add(role.asText());
                }
            } else {
                roleNames.add(roles.asText());
            }
            JsonNode expirationClaim = claims.path("exp");
            if (!expirationClaim.isIntegralNumber()
                    || expirationClaim.asLong() <= System.currentTimeMillis() / 1000) {
                throw new IllegalArgumentException("Expired JWT");
            }
            JsonNode notBeforeClaim = claims.path("nbf");
            if (!notBeforeClaim.isMissingNode()
                    && (!notBeforeClaim.isIntegralNumber()
                            || notBeforeClaim.asLong() > System.currentTimeMillis() / 1000)) {
                throw new IllegalArgumentException("JWT is not yet valid");
            }
            return new AuthenticatedClaims(UUID.fromString(subject), Set.copyOf(roleNames));
        } catch (IOException | java.security.GeneralSecurityException ex) {
            throw new IllegalArgumentException("Invalid JWT", ex);
        }
    }

    private byte[] sign(String content) throws java.security.GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return mac.doFinal(content.getBytes(StandardCharsets.US_ASCII));
    }

    private byte[] decode(String part) {
        return Base64.getUrlDecoder().decode(part);
    }

    private boolean tokenMatches(String provided, String expected) {
        return provided != null
                && !expected.isBlank()
                && MessageDigest.isEqual(
                        provided.getBytes(StandardCharsets.UTF_8), expected.getBytes(StandardCharsets.UTF_8));
    }

    private void reject(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), new AuthenticationError(message));
    }

    private record AuthenticationError(String error) {}
    private record AuthenticatedClaims(UUID userId, Set<String> roles) {}
}
