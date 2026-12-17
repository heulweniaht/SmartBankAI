package com.smartbank.identity.dto;

import lombok.Builder;
import lombok.Value;

import java.time.Instant;
import java.util.UUID;

@Value
@Builder
public class UserStatusAuditResponse {
    UUID actorUserId;
    UUID targetUserId;
    String previousStatus;
    String newStatus;
    Instant changedAt;
}
