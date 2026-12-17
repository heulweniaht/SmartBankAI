package com.smartbank.identity.repository;

import com.smartbank.identity.entity.UserStatusAudit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface UserStatusAuditRepository extends JpaRepository<UserStatusAudit, UUID> {
    List<UserStatusAudit> findByTargetUserIdOrderByChangedAtDesc(UUID targetUserId);
}
