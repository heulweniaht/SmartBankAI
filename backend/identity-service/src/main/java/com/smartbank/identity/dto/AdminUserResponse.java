package com.smartbank.identity.dto;

import lombok.Builder;
import lombok.Value;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

@Value
@Builder
public class AdminUserResponse {
    UUID id;
    String email;
    String fullName;
    String status;
    Set<String> roles;
    Instant createdAt;
    Instant updatedAt;
}
