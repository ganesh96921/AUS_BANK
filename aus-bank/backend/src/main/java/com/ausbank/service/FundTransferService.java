package com.ausbank.service;

import com.ausbank.dto.BeneficiaryLookupRequest;
import com.ausbank.dto.TransferConfirmRequest;
import com.ausbank.dto.TransferPreviewRequest;
import com.ausbank.dto.TransferResponse;
import com.ausbank.exception.ApiException;
import com.ausbank.model.Account;
import com.ausbank.model.AppUser;
import com.ausbank.model.FundTransfer;
import com.ausbank.model.LedgerEntry;
import com.ausbank.model.Notification;
import com.ausbank.model.OtpToken;
import com.ausbank.model.SystemSettings;
import com.ausbank.model.Transaction;
import com.ausbank.repository.AccountRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.FundTransferRepository;
import com.ausbank.repository.LedgerEntryRepository;
import com.ausbank.repository.NotificationRepository;
import com.ausbank.repository.OtpTokenRepository;
import com.ausbank.repository.SystemSettingsRepository;
import com.ausbank.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Account-to-account Fund Transfer engine.
 *
 * <p>Guarantees:
 * <ul>
 *   <li>Every confirm runs inside a single {@code @Transactional} boundary so the
 *       debit, credit and ledger journals commit or roll back together.</li>
 *   <li>Both accounts are locked with a pessimistic write lock (in a stable order)
 *       before balances change, preventing concurrent overdrafts.</li>
 *   <li>An idempotency key makes a retried confirm return the original transfer
 *       instead of paying twice.</li>
 *   <li>Each transfer posts balanced double-entry General Ledger journals.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class FundTransferService {

    private static final String REFERENCE_PREFIX = "FT";
    private static final String PURPOSE_TRANSFER_OTP = "TRANSFER";
    private static final Set<String> CHANNELS = Set.of("IMPS", "NEFT", "RTGS", "INTERNAL");
    private static final double FEE = 0.0;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AccountRepository accountRepository;
    private final AppUserRepository userRepository;
    private final FundTransferRepository fundTransferRepository;
    private final LedgerEntryRepository ledgerEntryRepository;
    private final TransactionRepository transactionRepository;
    private final NotificationRepository notificationRepository;
    private final OtpTokenRepository otpTokenRepository;
    private final SystemSettingsRepository settingsRepository;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final MailService mailService;

    @Value("${app.otp.expiration-seconds:300}")
    private long otpExpirationSeconds;

    @Value("${app.otp.max-attempts:5}")
    private int otpMaxAttempts;

    /* --------------------------- beneficiary lookup --------------------------- */

    /** Resolves a beneficiary account number to the holder's name and account type. */
    public Map<String, Object> validateBeneficiary(BeneficiaryLookupRequest request) {
        Account account = accountRepository.findByAccountNumber(request.getAccountNumber().trim())
                .orElseThrow(() -> new ApiException(
                        "We couldn't find an AUS BANK account with that number.", HttpStatus.NOT_FOUND));
        AppUser owner = ownerOf(account);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("verified", true);
        response.put("accountNumber", account.getAccountNumber());
        response.put("name", owner.getFullName());
        response.put("accountType", account.getType());
        response.put("holderType", owner.getRole());
        response.put("bankName", "AUS BANK");
        response.put("branch", account.getBranch());
        response.put("ifsc", account.getIfsc());
        response.put("status", account.getStatus());
        return response;
    }

    /* -------------------------------- preview -------------------------------- */

    public Map<String, Object> preview(TransferPreviewRequest request) {
        AppUser user = currentUser();
        String channel = normalizeChannel(request.getChannel());
        Account source = ownedAccount(user, request.getSourceAccountId());
        Account beneficiary = accountRepository.findByAccountNumber(request.getBeneficiaryAccountNumber().trim())
                .orElseThrow(() -> new ApiException(
                        "We couldn't find an AUS BANK account with that number.", HttpStatus.NOT_FOUND));
        AppUser beneficiaryOwner = ownerOf(beneficiary);

        double amount = request.getAmount();
        double fee = FEE;
        double totalDebit = round2(amount + fee);
        String transferType = transferType(source, user, beneficiary, beneficiaryOwner);
        SystemSettings settings = settings();

        validateBusinessRules(source, beneficiary, amount, totalDebit, channel, settings, user);

        Map<String, Object> sourceMap = new LinkedHashMap<>();
        sourceMap.put("accountId", source.getId());
        sourceMap.put("accountNumber", source.getAccountNumber());
        sourceMap.put("holderName", user.getFullName());
        sourceMap.put("holderType", user.getRole());
        sourceMap.put("accountType", source.getType());
        sourceMap.put("availableBalance", round2(source.getAvailableBalance()));
        sourceMap.put("currency", source.getCurrency());

        Map<String, Object> beneficiaryMap = new LinkedHashMap<>();
        beneficiaryMap.put("accountNumber", beneficiary.getAccountNumber());
        beneficiaryMap.put("name", beneficiaryOwner.getFullName());
        beneficiaryMap.put("accountType", beneficiary.getType());
        beneficiaryMap.put("holderType", beneficiaryOwner.getRole());
        beneficiaryMap.put("bankName", "AUS BANK");
        beneficiaryMap.put("branch", beneficiary.getBranch());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("source", sourceMap);
        response.put("beneficiary", beneficiaryMap);
        response.put("amount", round2(amount));
        response.put("fee", fee);
        response.put("totalDebit", totalDebit);
        response.put("transferType", transferType);
        response.put("channel", channel);
        response.put("otpRequired", otpRequired(amount, settings));
        response.put("currency", source.getCurrency());
        return response;
    }

    /* -------------------------------- confirm -------------------------------- */

    @Transactional
    public TransferResponse confirm(TransferConfirmRequest request) {
        AppUser user = currentUser();
        if ("ADMIN".equals(user.getRole())) {
            throw new ApiException("Administrators monitor transfers and cannot initiate them.", HttpStatus.FORBIDDEN);
        }

        // Idempotency: a retried request returns the original transfer untouched.
        if (request.getIdempotencyKey() != null && !request.getIdempotencyKey().isBlank()) {
            var existing = fundTransferRepository.findByIdempotencyKey(request.getIdempotencyKey().trim());
            if (existing.isPresent()) {
                return toResponse(existing.get(), "This transfer was already processed.");
            }
        }

        String channel = normalizeChannel(request.getChannel());
        Account sourceRef = ownedAccount(user, request.getSourceAccountId());
        Account beneficiaryRef = accountRepository.findByAccountNumber(request.getBeneficiaryAccountNumber().trim())
                .orElseThrow(() -> new ApiException(
                        "We couldn't find an AUS BANK account with that number.", HttpStatus.NOT_FOUND));

        double amount = request.getAmount();
        double fee = FEE;
        double totalDebit = round2(amount + fee);
        SystemSettings settings = settings();

        validateBusinessRules(sourceRef, beneficiaryRef, amount, totalDebit, channel, settings, user);

        if (otpRequired(amount, settings)) {
            verifyTransferOtp(user, request.getOtpCode());
        }

        // Lock both accounts deterministically (lowest id first) to avoid deadlocks.
        String firstId = sourceRef.getId().compareTo(beneficiaryRef.getId()) <= 0 ? sourceRef.getId() : beneficiaryRef.getId();
        String secondId = firstId.equals(sourceRef.getId()) ? beneficiaryRef.getId() : sourceRef.getId();
        Account firstLocked = accountRepository.findByIdForUpdate(firstId)
                .orElseThrow(() -> new ApiException("Account no longer available."));
        Account secondLocked = accountRepository.findByIdForUpdate(secondId)
                .orElseThrow(() -> new ApiException("Account no longer available."));
        Account source = firstLocked.getId().equals(sourceRef.getId()) ? firstLocked : secondLocked;
        Account beneficiary = firstLocked.getId().equals(beneficiaryRef.getId()) ? firstLocked : secondLocked;

        // Re-check the balance now that the rows are locked.
        if (!"ACTIVE".equals(source.getStatus())) {
            throw new ApiException("The source account is not active. Transfers are blocked.");
        }
        if (totalDebit > source.getAvailableBalance()) {
            throw new ApiException("Insufficient funds. Available balance is ₹"
                    + String.format("%,.2f", round2(source.getAvailableBalance())) + ".");
        }

        AppUser beneficiaryOwner = ownerOf(beneficiary);
        String transferType = transferType(source, user, beneficiary, beneficiaryOwner);
        Instant now = Instant.now();
        String reference = generateReference();

        // --- atomic money movement ---
        source.setBalance(round2(source.getBalance() - totalDebit));
        source.setAvailableBalance(round2(source.getAvailableBalance() - totalDebit));
        beneficiary.setBalance(round2(beneficiary.getBalance() + amount));
        beneficiary.setAvailableBalance(round2(beneficiary.getAvailableBalance() + amount));
        accountRepository.save(source);
        accountRepository.save(beneficiary);

        FundTransfer transfer = FundTransfer.builder()
                .id(UUID.randomUUID().toString())
                .reference(reference)
                .idempotencyKey(request.getIdempotencyKey() == null ? null : request.getIdempotencyKey().trim())
                .transferType(transferType)
                .sourceAccountId(source.getId())
                .sourceAccountNumber(source.getAccountNumber())
                .sourceCustomerId(source.getCustomerId())
                .sourceHolderName(user.getFullName())
                .sourceHolderType(user.getRole())
                .beneficiaryAccountId(beneficiary.getId())
                .beneficiaryAccountNumber(beneficiary.getAccountNumber())
                .beneficiaryCustomerId(beneficiary.getCustomerId())
                .beneficiaryName(beneficiaryOwner.getFullName())
                .beneficiaryType(beneficiaryOwner.getRole())
                .amount(round2(amount))
                .fee(fee)
                .totalDebit(totalDebit)
                .currency(source.getCurrency())
                .remark(request.getRemark() == null ? "" : request.getRemark())
                .channel(channel)
                .status("SUCCESS")
                .initiatedById(user.getId())
                .initiatedByName(user.getFullName())
                .initiatedByRole(user.getRole())
                .createdAt(now)
                .completedAt(now)
                .build();
        fundTransferRepository.save(transfer);

        // --- customer transaction history (both legs) ---
        transactionRepository.save(Transaction.builder()
                .id(UUID.randomUUID().toString())
                .accountId(source.getId())
                .customerId(source.getCustomerId())
                .date(now)
                .description("Transfer to " + beneficiaryOwner.getFullName() + " (" + channel + ")")
                .category("Transfer")
                .type("Debit")
                .amount(round2(amount))
                .balanceAfter(round2(source.getBalance()))
                .status("SUCCESS")
                .channel(channel)
                .reference(reference)
                .beneficiary(beneficiaryOwner.getFullName())
                .remarks(request.getRemark() == null ? "" : request.getRemark())
                .build());
        transactionRepository.save(Transaction.builder()
                .id(UUID.randomUUID().toString())
                .accountId(beneficiary.getId())
                .customerId(beneficiary.getCustomerId())
                .date(now)
                .description("Transfer from " + user.getFullName() + " (" + channel + ")")
                .category("Transfer")
                .type("Credit")
                .amount(round2(amount))
                .balanceAfter(round2(beneficiary.getBalance()))
                .status("SUCCESS")
                .channel(channel)
                .reference(reference)
                .beneficiary(user.getFullName())
                .remarks(request.getRemark() == null ? "" : request.getRemark())
                .build());

        // --- General Ledger: balanced double-entry journals ---
        ledgerEntryRepository.save(LedgerEntry.builder()
                .id(UUID.randomUUID().toString())
                .journalId(reference)
                .reference(reference)
                .transferId(transfer.getId())
                .accountId(source.getId())
                .accountNumber(source.getAccountNumber())
                .customerId(source.getCustomerId())
                .entryType("DEBIT")
                .amount(totalDebit)
                .balanceAfter(round2(source.getBalance()))
                .currency(source.getCurrency())
                .description("A2A transfer debit - " + reference)
                .createdAt(now)
                .build());
        ledgerEntryRepository.save(LedgerEntry.builder()
                .id(UUID.randomUUID().toString())
                .journalId(reference)
                .reference(reference)
                .transferId(transfer.getId())
                .accountId(beneficiary.getId())
                .accountNumber(beneficiary.getAccountNumber())
                .customerId(beneficiary.getCustomerId())
                .entryType("CREDIT")
                .amount(round2(amount))
                .balanceAfter(round2(beneficiary.getBalance()))
                .currency(beneficiary.getCurrency())
                .description("A2A transfer credit - " + reference)
                .createdAt(now)
                .build());

        // --- notifications to both parties ---
        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(source.getCustomerId())
                .title("Transfer successful")
                .message(String.format("INR %,.2f sent to %s via %s. Ref %s.",
                        amount, beneficiaryOwner.getFullName(), channel, reference))
                .severity("SUCCESS")
                .category("PAYMENT")
                .read(false)
                .createdAt(now)
                .build());
        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(beneficiary.getCustomerId())
                .title("Amount received")
                .message(String.format("INR %,.2f received from %s via %s. Ref %s.",
                        amount, user.getFullName(), channel, reference))
                .severity("SUCCESS")
                .category("PAYMENT")
                .read(false)
                .createdAt(now)
                .build());

        auditService.record(user.getFullName(), user.getRole(), "FUND_TRANSFER",
                transferType + " " + transfer.getSourceAccountNumber() + " -> " + transfer.getBeneficiaryAccountNumber(),
                totalDebit >= 100000 ? "HIGH" : totalDebit >= 25000 ? "MEDIUM" : "LOW");

        return toResponse(transfer, "Transfer completed successfully.");
    }

    /* -------------------------------- queries -------------------------------- */

    public Map<String, Object> history(String search, String status) {
        AppUser user = currentUser();
        List<FundTransfer> all = "ADMIN".equals(user.getRole())
                ? fundTransferRepository.findAllByOrderByCreatedAtDesc()
                : fundTransferRepository.findBySourceCustomerIdOrBeneficiaryCustomerIdOrderByCreatedAtDesc(
                        user.getCustomerId(), user.getCustomerId());

        List<Map<String, Object>> items = all.stream()
                .filter(t -> matchesStatus(t, status))
                .filter(t -> matchesSearch(t, search))
                .map(t -> historyRow(t, user))
                .toList();

        long success = all.stream().filter(t -> "SUCCESS".equals(t.getStatus())).count();
        long pending = all.stream().filter(t -> "PENDING".equals(t.getStatus())).count();
        long failed = all.stream().filter(t -> "FAILED".equals(t.getStatus())).count();
        long reversed = all.stream().filter(t -> "REVERSED".equals(t.getStatus())).count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", all.size());
        summary.put("success", success);
        summary.put("pending", pending);
        summary.put("failed", failed);
        summary.put("reversed", reversed);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", items);
        response.put("summary", summary);
        return response;
    }

    public TransferResponse getTransfer(String id) {
        return toResponse(loadAuthorized(id), "Transfer details.");
    }

    public Map<String, Object> receipt(String id) {
        FundTransfer transfer = loadAuthorized(id);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("transfer", toResponse(transfer, "Transfer receipt."));
        response.put("ledger", ledgerEntryRepository.findByTransferIdOrderByEntryTypeAsc(transfer.getId()));
        response.put("generatedAt", Instant.now());
        return response;
    }

    /* ----------------------------- transfer OTP ------------------------------ */

    /** Issues a transfer one-time code to the signed-in user's email. */
    @Transactional
    public Map<String, Object> issueTransferOtp() {
        AppUser user = currentUser();
        String email = user.getEmail().toLowerCase(Locale.ROOT);
        for (OtpToken old : otpTokenRepository.findByEmailAndPurposeAndUsedFalse(email, PURPOSE_TRANSFER_OTP)) {
            old.setUsed(true);
            otpTokenRepository.save(old);
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        Instant now = Instant.now();
        otpTokenRepository.save(OtpToken.builder()
                .id(UUID.randomUUID().toString())
                .email(email)
                .purpose(PURPOSE_TRANSFER_OTP)
                .codeHash(passwordEncoder.encode(code))
                .createdAt(now)
                .lastSentAt(now)
                .expiresAt(now.plusSeconds(otpExpirationSeconds))
                .attempts(0)
                .used(false)
                .build());

        boolean emailed = mailService.sendOtp(user.getEmail(), code, PURPOSE_TRANSFER_OTP);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("otpRequired", true);
        response.put("maskedEmail", maskEmail(user.getEmail()));
        response.put("otpDelivered", emailed);
        if (!emailed) {
            response.put("devCode", code);
        }
        response.put("message", emailed
                ? "A 6-digit transfer code has been sent to " + maskEmail(user.getEmail()) + "."
                : "We could not deliver the email, but your transfer code is ready below.");
        return response;
    }

    /* -------------------------------- helpers -------------------------------- */

    private void validateBusinessRules(Account source, Account beneficiary, double amount, double totalDebit,
                                       String channel, SystemSettings settings, AppUser user) {
        if (amount <= 0 || Double.isNaN(amount) || Double.isInfinite(amount)) {
            throw new ApiException("Enter a valid transfer amount greater than zero.");
        }
        if (source.getAccountNumber().equals(beneficiary.getAccountNumber())) {
            throw new ApiException("You cannot transfer to the same account.");
        }
        if (!"ACTIVE".equals(source.getStatus())) {
            throw new ApiException("The source account is not active. Transfers are blocked.");
        }
        if (!"ACTIVE".equals(beneficiary.getStatus())) {
            throw new ApiException("The beneficiary account is not active and cannot receive funds.");
        }
        if (totalDebit > source.getAvailableBalance()) {
            throw new ApiException("Insufficient funds. Available balance is ₹"
                    + String.format("%,.2f", round2(source.getAvailableBalance())) + ".");
        }
        double perTxnLimit = perTransactionLimit(channel, settings);
        if (perTxnLimit > 0 && totalDebit > perTxnLimit) {
            throw new ApiException(String.format(
                    "%s transfer limit is ₹%,.2f per transaction.", channel, perTxnLimit));
        }
        double dailyLimit = dailyLimit(channel, settings);
        if (dailyLimit > 0) {
            double alreadyToday = todayOutgoing(source, user, channel);
            if (alreadyToday + totalDebit > dailyLimit) {
                throw new ApiException(String.format(
                        "This transfer exceeds your daily %s limit of ₹%,.2f.", channel, dailyLimit));
            }
        }
    }

    private double perTransactionLimit(String channel, SystemSettings settings) {
        if (settings == null) {
            return 0;
        }
        return switch (channel) {
            case "NEFT" -> settings.getDailyNeftLimit();
            case "IMPS" -> settings.getDailyImpsLimit();
            default -> 0; // RTGS / INTERNAL have no per-transaction cap here.
        };
    }

    private double dailyLimit(String channel, SystemSettings settings) {
        return perTransactionLimit(channel, settings);
    }

    private double todayOutgoing(Account source, AppUser user, String channel) {
        Instant dayStart = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant();
        return fundTransferRepository
                .findBySourceCustomerIdOrBeneficiaryCustomerIdOrderByCreatedAtDesc(user.getCustomerId(), user.getCustomerId())
                .stream()
                .filter(t -> "SUCCESS".equals(t.getStatus()))
                .filter(t -> channel.equals(t.getChannel()))
                .filter(t -> source.getId().equals(t.getSourceAccountId()))
                .filter(t -> t.getCreatedAt() != null && t.getCreatedAt().isAfter(dayStart))
                .mapToDouble(FundTransfer::getTotalDebit)
                .sum();
    }

    private boolean otpRequired(double amount, SystemSettings settings) {
        return settings != null && settings.isTwoFactorEnabled() && amount >= settings.getOtpRequiredAbove();
    }

    private void verifyTransferOtp(AppUser user, String code) {
        if (code == null || code.isBlank()) {
            throw new ApiException("This transfer needs a one-time code. Request one and try again.");
        }
        OtpToken token = otpTokenRepository
                .findFirstByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(user.getEmail().toLowerCase(Locale.ROOT), PURPOSE_TRANSFER_OTP)
                .orElseThrow(() -> new ApiException("Request a new transfer code to continue."));

        if (Instant.now().isAfter(token.getExpiresAt())) {
            token.setUsed(true);
            otpTokenRepository.save(token);
            throw new ApiException("Your transfer code has expired. Please request a new one.");
        }
        if (token.getAttempts() >= otpMaxAttempts) {
            token.setUsed(true);
            otpTokenRepository.save(token);
            throw new ApiException("Too many incorrect attempts. Please request a new code.");
        }
        if (!passwordEncoder.matches(code, token.getCodeHash())) {
            token.setAttempts(token.getAttempts() + 1);
            otpTokenRepository.save(token);
            throw new ApiException("Invalid transfer code. "
                    + Math.max(otpMaxAttempts - token.getAttempts(), 0) + " attempt(s) remaining.");
        }
        token.setUsed(true);
        otpTokenRepository.save(token);
    }

    private String transferType(Account source, AppUser sourceOwner, Account beneficiary, AppUser beneficiaryOwner) {
        if (source.getCustomerId().equals(beneficiary.getCustomerId())) {
            return "OWN_ACCOUNT";
        }
        String from = sourceOwner.getRole();
        String to = beneficiaryOwner.getRole();
        if ("EMPLOYEE".equals(from) && "CUSTOMER".equals(to)) {
            return "EMPLOYEE_TO_CUSTOMER";
        }
        if ("CUSTOMER".equals(from) && "EMPLOYEE".equals(to)) {
            return "CUSTOMER_TO_EMPLOYEE";
        }
        return "CUSTOMER_TO_CUSTOMER";
    }

    private Account ownedAccount(AppUser user, String accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new ApiException("Source account not found."));
        if (!user.getCustomerId().equals(account.getCustomerId())) {
            throw new ApiException("You can only transfer from an account you own.", HttpStatus.FORBIDDEN);
        }
        return account;
    }

    private AppUser ownerOf(Account account) {
        return userRepository.findByCustomerId(account.getCustomerId())
                .orElseThrow(() -> new ApiException("The account holder record is missing."));
    }

    private AppUser currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof String userId)) {
            throw new ApiException("You are not authorised to perform this action.", HttpStatus.UNAUTHORIZED);
        }
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException("Your session is invalid. Please sign in again.", HttpStatus.UNAUTHORIZED));
    }

    private FundTransfer loadAuthorized(String id) {
        FundTransfer transfer = fundTransferRepository.findById(id)
                .orElseThrow(() -> new ApiException("Transfer not found.", HttpStatus.NOT_FOUND));
        AppUser user = currentUser();
        if ("ADMIN".equals(user.getRole())) {
            return transfer;
        }
        boolean involved = user.getCustomerId().equals(transfer.getSourceCustomerId())
                || user.getCustomerId().equals(transfer.getBeneficiaryCustomerId());
        if (!involved) {
            throw new ApiException("You are not allowed to view this transfer.", HttpStatus.FORBIDDEN);
        }
        return transfer;
    }

    private SystemSettings settings() {
        return settingsRepository.findById("GLOBAL").orElseGet(() ->
                settingsRepository.findAll().stream().findFirst().orElse(null));
    }

    private TransferResponse toResponse(FundTransfer t, String message) {
        return TransferResponse.builder()
                .id(t.getId())
                .reference(t.getReference())
                .status(t.getStatus())
                .transferType(t.getTransferType())
                .amount(t.getAmount())
                .fee(t.getFee())
                .totalDebit(t.getTotalDebit())
                .currency(t.getCurrency())
                .remark(t.getRemark())
                .channel(t.getChannel())
                .sourceAccountNumber(t.getSourceAccountNumber())
                .sourceHolderName(t.getSourceHolderName())
                .sourceHolderType(t.getSourceHolderType())
                .beneficiaryAccountNumber(t.getBeneficiaryAccountNumber())
                .beneficiaryName(t.getBeneficiaryName())
                .beneficiaryType(t.getBeneficiaryType())
                .initiatedByRole(t.getInitiatedByRole())
                .createdAt(t.getCreatedAt())
                .completedAt(t.getCompletedAt())
                .message(message)
                .demo(false)
                .build();
    }

    private Map<String, Object> historyRow(FundTransfer t, AppUser user) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", t.getId());
        row.put("reference", t.getReference());
        row.put("status", t.getStatus());
        row.put("transferType", t.getTransferType());
        row.put("amount", t.getAmount());
        row.put("fee", t.getFee());
        row.put("totalDebit", t.getTotalDebit());
        row.put("currency", t.getCurrency());
        row.put("remark", t.getRemark());
        row.put("channel", t.getChannel());
        row.put("sourceAccountNumber", t.getSourceAccountNumber());
        row.put("sourceHolderName", t.getSourceHolderName());
        row.put("beneficiaryAccountNumber", t.getBeneficiaryAccountNumber());
        row.put("beneficiaryName", t.getBeneficiaryName());
        row.put("beneficiaryType", t.getBeneficiaryType());
        row.put("createdAt", t.getCreatedAt());
        row.put("completedAt", t.getCompletedAt());
        row.put("direction", user.getCustomerId().equals(t.getSourceCustomerId()) ? "OUT" : "IN");
        return row;
    }

    private boolean matchesStatus(FundTransfer t, String status) {
        return status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)
                || status.equalsIgnoreCase(t.getStatus());
    }

    private boolean matchesSearch(FundTransfer t, String search) {
        if (search == null || search.isBlank()) {
            return true;
        }
        String q = search.toLowerCase(Locale.ROOT);
        return contains(t.getReference(), q)
                || contains(t.getSourceAccountNumber(), q)
                || contains(t.getBeneficiaryAccountNumber(), q)
                || contains(t.getBeneficiaryName(), q)
                || contains(t.getSourceHolderName(), q)
                || contains(t.getRemark(), q);
    }

    private static boolean contains(String value, String query) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(query);
    }

    private static String normalizeChannel(String channel) {
        if (channel == null || channel.isBlank()) {
            return "IMPS";
        }
        String value = channel.trim().toUpperCase(Locale.ROOT);
        return CHANNELS.contains(value) ? value : "IMPS";
    }

    private static String generateReference() {
        String stamp = LocalDate.now().format(DateTimeFormatter.ofPattern("yyMMdd"));
        String suffix = Long.toString(System.nanoTime(), 36).toUpperCase(Locale.ROOT);
        return REFERENCE_PREFIX + stamp + "-" + suffix.substring(Math.max(0, suffix.length() - 6));
    }

    private static String maskEmail(String email) {
        if (email == null || !email.contains("@")) {
            return "your registered email";
        }
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String shown = local.length() <= 2
                ? local.charAt(0) + "***"
                : local.charAt(0) + "***" + local.charAt(local.length() - 1);
        return shown + "@" + parts[1];
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
