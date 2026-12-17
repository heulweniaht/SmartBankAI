package com.smartbank.wallet.repository;

import com.smartbank.wallet.entity.WalletStateAudit;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WalletStateAuditRepository extends JpaRepository<WalletStateAudit, UUID> {}
