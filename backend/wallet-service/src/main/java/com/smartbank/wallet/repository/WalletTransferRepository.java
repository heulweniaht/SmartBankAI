package com.smartbank.wallet.repository;

import com.smartbank.wallet.entity.WalletTransfer;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WalletTransferRepository extends JpaRepository<WalletTransfer, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from WalletTransfer t where t.transferReference = :reference")
    Optional<WalletTransfer> findByReferenceForUpdate(@Param("reference") String reference);

    Optional<WalletTransfer> findByTransferReference(String reference);
}
