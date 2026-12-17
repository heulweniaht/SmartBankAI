package com.smartbank.wallet.service;

import com.smartbank.wallet.dto.request.CreateBeneficiaryRequest;
import com.smartbank.wallet.dto.request.TransferReserveRequest;
import com.smartbank.wallet.dto.response.BalanceResponse;
import com.smartbank.wallet.dto.response.BeneficiaryResponse;
import com.smartbank.wallet.dto.response.InternalWalletResponse;
import com.smartbank.wallet.dto.response.TransferOperationResponse;
import com.smartbank.wallet.dto.response.WalletResponse;
import com.smartbank.wallet.entity.Beneficiary;
import com.smartbank.wallet.entity.Wallet;
import com.smartbank.wallet.entity.WalletState;
import com.smartbank.wallet.entity.WalletStateAudit;
import com.smartbank.wallet.entity.WalletTransfer;
import com.smartbank.wallet.entity.WalletTransferState;
import com.smartbank.wallet.repository.BeneficiaryRepository;
import com.smartbank.wallet.repository.WalletRepository;
import com.smartbank.wallet.repository.WalletStateAuditRepository;
import com.smartbank.wallet.repository.WalletTransferRepository;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class WalletService {
    private static final BigDecimal MAX_VND = new BigDecimal("999999999999999999");
    private final WalletRepository walletRepository;
    private final BeneficiaryRepository beneficiaryRepository;
    private final WalletTransferRepository transferRepository;
    private final WalletStateAuditRepository walletStateAuditRepository;
    private final SecureRandom secureRandom = new SecureRandom();

    public WalletService(
            WalletRepository walletRepository,
            BeneficiaryRepository beneficiaryRepository,
            WalletTransferRepository transferRepository,
            WalletStateAuditRepository walletStateAuditRepository) {
        this.walletRepository = walletRepository;
        this.beneficiaryRepository = beneficiaryRepository;
        this.transferRepository = transferRepository;
        this.walletStateAuditRepository = walletStateAuditRepository;
    }

    @Transactional
    public WalletResponse createWallet(UUID userId) {
        if (walletRepository.findByUserId(userId).isPresent()) {
            throw conflict("User already has a wallet");
        }
        Wallet wallet = walletRepository.save(new Wallet(userId, generateWalletNumber()));
        return WalletResponse.from(wallet);
    }

    @Transactional(readOnly = true)
    public WalletResponse getWallet(UUID userId) {
        return WalletResponse.from(walletForUser(userId));
    }

    @Transactional(readOnly = true)
    public BalanceResponse getBalance(UUID userId) {
        return BalanceResponse.from(walletForUser(userId));
    }

    @Transactional(readOnly = true)
    public List<BeneficiaryResponse> getBeneficiaries(UUID userId) {
        return beneficiaryRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(BeneficiaryResponse::from)
                .toList();
    }

    @Transactional
    public BeneficiaryResponse addBeneficiary(UUID userId, CreateBeneficiaryRequest request) {
        Wallet wallet = walletForUser(userId);
        requireActive(wallet);
        Beneficiary beneficiary = new Beneficiary(
                userId,
                wallet.getId(),
                request.name().trim(),
                request.accountNumber().trim(),
                request.bankName() == null ? null : request.bankName().trim());
        return BeneficiaryResponse.from(beneficiaryRepository.save(beneficiary));
    }

    @Transactional
    public void deleteBeneficiary(UUID userId, UUID beneficiaryId) {
        Beneficiary beneficiary = beneficiaryRepository.findByIdAndUserId(beneficiaryId, userId)
                .orElseThrow(() -> notFound("Beneficiary not found"));
        beneficiaryRepository.delete(beneficiary);
    }

    @Transactional
    public WalletResponse lockWallet(UUID adminUserId, UUID walletId, String reason) {
        return changeWalletState(adminUserId, walletId, reason, WalletState.ACTIVE, WalletState.LOCKED);
    }

    @Transactional
    public WalletResponse unlockWallet(UUID adminUserId, UUID walletId, String reason) {
        return changeWalletState(adminUserId, walletId, reason, WalletState.LOCKED, WalletState.ACTIVE);
    }

    @Transactional(readOnly = true)
    public InternalWalletResponse findInternalWallet(String walletNumber) {
        Wallet wallet = walletRepository.findByWalletNumber(walletNumber)
                .orElseThrow(() -> notFound("Wallet not found"));
        return InternalWalletResponse.from(wallet);
    }

    @Transactional
    public TransferOperationResponse reserve(UUID senderWalletId, TransferReserveRequest request) {
        validateAmount(request.amount());
        if (senderWalletId.equals(request.receiverWalletId())) {
            throw badRequest("Sender and receiver wallets must differ");
        }

        WalletTransfer previous = transferRepository.findByTransferReference(request.transferReference())
                .orElse(null);
        if (previous != null) {
            previous = transferForUpdate(request.transferReference());
            validateReservationMatch(previous, senderWalletId, request);
            return transferResponse(previous);
        }

        List<Wallet> lockedWallets = lockWalletPair(senderWalletId, request.receiverWalletId());
        Wallet sender = findLockedWallet(lockedWallets, senderWalletId);
        Wallet receiver = findLockedWallet(lockedWallets, request.receiverWalletId());
        requireActive(sender);
        requireActive(receiver);

        previous = transferRepository.findByTransferReference(request.transferReference()).orElse(null);
        if (previous != null) {
            validateReservationMatch(previous, senderWalletId, request);
            return transferResponse(previous, sender, receiver);
        }

        if (sender.getAvailableBalance().compareTo(request.amount()) < 0) {
            throw conflict("Insufficient wallet balance");
        }
        sender.reserve(request.amount());
        WalletTransfer transfer = new WalletTransfer(
                request.transferReference(), senderWalletId, request.receiverWalletId(), request.amount());
        return transferResponse(transferRepository.save(transfer), sender, receiver);
    }

    @Transactional
    public TransferOperationResponse commit(UUID senderWalletId, String transferReference) {
        WalletTransfer transfer = transferForUpdate(transferReference);
        if (!transfer.getSenderWalletId().equals(senderWalletId)) {
            throw conflict("Wallet is not the sender for this transfer");
        }
        if (transfer.getStatus() == WalletTransferState.COMMITTED) {
            return transferResponse(transfer);
        }
        if (transfer.getStatus() != WalletTransferState.RESERVED) {
            throw conflict("Released transfer cannot be committed");
        }

        List<Wallet> lockedWallets = lockWalletPair(transfer.getSenderWalletId(), transfer.getReceiverWalletId());
        Wallet sender = findLockedWallet(lockedWallets, transfer.getSenderWalletId());
        Wallet receiver = findLockedWallet(lockedWallets, transfer.getReceiverWalletId());
        requireActive(sender);
        requireActive(receiver);
        sender.commitReservation(transfer.getAmount());
        if (receiver.getBalance().add(transfer.getAmount()).compareTo(MAX_VND) > 0) {
            throw conflict("Receiver balance limit exceeded");
        }
        receiver.credit(transfer.getAmount());
        transfer.setStatus(WalletTransferState.COMMITTED);
        return transferResponse(transfer, sender, receiver);
    }

    @Transactional
    public TransferOperationResponse release(UUID senderWalletId, String transferReference) {
        WalletTransfer transfer = transferForUpdate(transferReference);
        if (!transfer.getSenderWalletId().equals(senderWalletId)) {
            throw conflict("Wallet is not the sender for this transfer");
        }
        if (transfer.getStatus() == WalletTransferState.RELEASED) {
            return transferResponse(transfer);
        }
        if (transfer.getStatus() != WalletTransferState.RESERVED) {
            throw conflict("Committed transfer cannot be released");
        }

        Wallet sender = walletForUpdate(senderWalletId);
        sender.releaseReservation(transfer.getAmount());
        transfer.setStatus(WalletTransferState.RELEASED);
        return transferResponse(transfer, sender, walletById(transfer.getReceiverWalletId()));
    }

    private Wallet walletForUser(UUID userId) {
        return walletRepository.findByUserId(userId)
                .orElseThrow(() -> notFound("Wallet not found"));
    }

    private Wallet walletForUpdate(UUID walletId) {
        return walletRepository.findByIdForUpdate(walletId)
                .orElseThrow(() -> notFound("Wallet not found"));
    }

    private WalletTransfer transferForUpdate(String transferReference) {
        return transferRepository.findByReferenceForUpdate(transferReference)
                .orElseThrow(() -> notFound("Transfer reference not found"));
    }

    private List<Wallet> lockWalletPair(UUID firstWalletId, UUID secondWalletId) {
        return walletRepository.findAllByIdsForUpdate(List.of(firstWalletId, secondWalletId));
    }

    private Wallet findLockedWallet(List<Wallet> wallets, UUID walletId) {
        return wallets.stream()
                .filter(wallet -> wallet.getId().equals(walletId))
                .findFirst()
                .orElseThrow(() -> notFound("Wallet not found"));
    }

    private Wallet walletById(UUID walletId) {
        return walletRepository.findById(walletId)
                .orElseThrow(() -> notFound("Wallet not found"));
    }

    private void validateReservationMatch(
            WalletTransfer transfer, UUID senderWalletId, TransferReserveRequest request) {
        if (!transfer.getSenderWalletId().equals(senderWalletId)
                || !transfer.getReceiverWalletId().equals(request.receiverWalletId())
                || transfer.getAmount().compareTo(request.amount()) != 0) {
            throw conflict("Transfer reference is already used with different details");
        }
    }

    private TransferOperationResponse transferResponse(WalletTransfer transfer) {
        return transferResponse(
                transfer, walletById(transfer.getSenderWalletId()), walletById(transfer.getReceiverWalletId()));
    }

    private TransferOperationResponse transferResponse(
            WalletTransfer transfer, Wallet sender, Wallet receiver) {
        return TransferOperationResponse.from(
                transfer, sender.getWalletNumber(), receiver.getWalletNumber());
    }

    private void validateAmount(BigDecimal amount) {
        if (amount == null
                || amount.signum() <= 0
                || amount.stripTrailingZeros().scale() > 0
                || amount.compareTo(MAX_VND) > 0) {
            throw badRequest("Amount must be a positive whole number of VND");
        }
    }

    private void requireActive(Wallet wallet) {
        if (wallet.getStatus() != WalletState.ACTIVE) {
            throw conflict("Wallet is not active");
        }
    }

    private WalletResponse changeWalletState(
            UUID adminUserId,
            UUID walletId,
            String reason,
            WalletState expected,
            WalletState replacement) {
        Wallet wallet = walletForUpdate(walletId);
        if (wallet.getStatus() != expected) {
            throw conflict("Wallet must be " + expected.name() + " to perform this operation");
        }
        wallet.setStatus(replacement);
        walletStateAuditRepository.save(
                new WalletStateAudit(walletId, adminUserId, expected, replacement, reason.trim()));
        return WalletResponse.from(wallet);
    }

    private String generateWalletNumber() {
        long number = secureRandom.nextLong(1_000_000_000_000_000L, 10_000_000_000_000_000L);
        return Long.toString(number);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
