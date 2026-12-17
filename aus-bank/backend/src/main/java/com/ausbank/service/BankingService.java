package com.ausbank.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ausbank.dto.BeneficiaryRequest;
import com.ausbank.dto.KycRequest;
import com.ausbank.dto.LoanRequest;
import com.ausbank.dto.TransferRequest;
import com.ausbank.exception.ApiException;
import com.ausbank.model.Account;
import com.ausbank.model.AppUser;
import com.ausbank.model.Beneficiary;
import com.ausbank.model.KycDocument;
import com.ausbank.model.Loan;
import com.ausbank.model.Notification;
import com.ausbank.model.Transaction;
import com.ausbank.repository.AccountRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.BeneficiaryRepository;
import com.ausbank.repository.KycDocumentRepository;
import com.ausbank.repository.LoanRepository;
import com.ausbank.repository.NotificationRepository;
import com.ausbank.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/** Customer-facing banking operations: accounts, transactions, transfers, beneficiaries, loans, notifications, KYC. */
@Service
@RequiredArgsConstructor
public class BankingService {

    private static final Set<String> ACTIVE_LOAN_STATUSES = Set.of("DISBURSED", "APPROVED");
    private static final Set<String> PENDING_LOAN_STATUSES = Set.of("APPLIED", "UNDER_REVIEW");

    private final AccountRepository accountRepository;
    private final AppUserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final BeneficiaryRepository beneficiaryRepository;
    private final LoanRepository loanRepository;
    private final NotificationRepository notificationRepository;
    private final KycDocumentRepository kycDocumentRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    /* ------------------------------- accounts ------------------------------- */

    public Map<String, Object> getAccounts(String customerId) {
        List<Account> accounts = accountRepository.findByCustomerId(customerId);
        double totalBalance = accounts.stream().mapToDouble(Account::getBalance).sum();
        double availableBalance = accounts.stream().mapToDouble(Account::getAvailableBalance).sum();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalBalance", round2(totalBalance));
        summary.put("availableBalance", round2(availableBalance));
        summary.put("monthlySavings", round2(computeMonthlySavings(customerId)));
        summary.put("accountCount", accounts.size());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("accounts", accounts);
        response.put("summary", summary);
        return response;
    }

    /* ----------------------------- transactions ----------------------------- */

    public Map<String, Object> getTransactions(String customerId, String search, String type, String accountId) {
        List<Transaction> all = transactionRepository.findByCustomerIdOrderByDateDesc(customerId);
        List<Transaction> items = all;

        if (isFilter(accountId, "ALL")) {
            items = items.stream().filter(t -> accountId.equals(t.getAccountId())).toList();
        }
        if (isFilter(type, "ALL")) {
            items = items.stream().filter(t -> type.equalsIgnoreCase(t.getType())).toList();
        }
        if (search != null && !search.isBlank()) {
            String query = search.toLowerCase();
            items = items.stream()
                    .filter(t -> contains(t.getDescription(), query) || contains(t.getCategory(), query))
                    .toList();
        }

        // Totals reflect the customer's whole ledger (frontend contract).
        double credits = all.stream().filter(t -> "Credit".equals(t.getType())).mapToDouble(Transaction::getAmount).sum();
        double debits = all.stream().filter(t -> "Debit".equals(t.getType())).mapToDouble(Transaction::getAmount).sum();

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("credits", round2(credits));
        totals.put("debits", round2(debits));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", items);
        response.put("totals", totals);
        return response;
    }

    @Transactional
    public Map<String, Object> transfer(TransferRequest request) {
        Account account = accountRepository.findById(request.getFromAccountId())
                .orElseThrow(() -> new ApiException("Source account not found."));
        Beneficiary beneficiary = beneficiaryRepository.findById(request.getBeneficiaryId())
                .orElseThrow(() -> new ApiException("Beneficiary not found."));
        if (!beneficiary.isVerified()) {
            throw new ApiException("This beneficiary is not verified yet.");
        }
        double value = request.getAmount();
        if (value <= 0) {
            throw new ApiException("Enter a valid transfer amount.");
        }
        if (value > account.getAvailableBalance()) {
            throw new ApiException("Insufficient funds in the selected account.");
        }

        account.setBalance(round2(account.getBalance() - value));
        account.setAvailableBalance(round2(account.getAvailableBalance() - value));
        accountRepository.save(account);

        Instant now = Instant.now();
        String reference = "HB" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyMMdd"))
                + (1000 + ThreadLocalRandom.current().nextInt(9000));

        Transaction txn = Transaction.builder()
                .id(UUID.randomUUID().toString())
                .accountId(account.getId())
                .customerId(request.getCustomerId())
                .date(now)
                .description("Transfer to " + beneficiary.getName() + " (" + request.getMode() + ")")
                .category("Transfer")
                .type("Debit")
                .amount(value)
                .balanceAfter(round2(account.getBalance()))
                .status("SUCCESS")
                .channel(request.getMode())
                .reference(reference)
                .beneficiary(beneficiary.getName())
                .remarks(request.getRemarks() == null ? "" : request.getRemarks())
                .build();
        transactionRepository.save(txn);

        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(request.getCustomerId())
                .title("Transfer successful")
                .message(String.format("INR %,.2f sent to %s via %s. Ref %s.",
                        value, beneficiary.getName(), request.getMode(), reference))
                .severity("SUCCESS")
                .category("PAYMENT")
                .read(false)
                .createdAt(now)
                .build());

        auditService.record(customerName(request.getCustomerId()), "CUSTOMER", "TRANSFER_INITIATED",
                request.getMode() + " -> " + beneficiary.getName(), value > 100000 ? "MEDIUM" : "LOW");

        Map<String, Object> response = toMap(txn);
        response.put("fromAccount", account.getAccountNumber());
        response.put("beneficiaryName", beneficiary.getName());
        response.put("mode", request.getMode());
        response.put("completedAt", now);
        return response;
    }

    /* ----------------------------- beneficiaries ---------------------------- */

    public List<Beneficiary> getBeneficiaries(String customerId) {
        return beneficiaryRepository.findByCustomerId(customerId);
    }

    public Beneficiary addBeneficiary(BeneficiaryRequest request) {
        if (beneficiaryRepository.existsByCustomerIdAndAccountNumber(request.getCustomerId(), request.getAccountNumber())) {
            throw new ApiException("This account is already added as a beneficiary.");
        }
        Beneficiary beneficiary = Beneficiary.builder()
                .id(UUID.randomUUID().toString())
                .customerId(request.getCustomerId())
                .name(request.getName())
                .accountNumber(request.getAccountNumber())
                .ifsc(request.getIfsc())
                .bankName(request.getBankName())
                .nickname(request.getNickname() == null ? "" : request.getNickname())
                .verified(false)
                .limit(request.getLimit() > 0 ? request.getLimit() : 50000)
                .addedAt(Instant.now())
                .build();
        Beneficiary saved = beneficiaryRepository.save(beneficiary);
        auditService.record(customerName(request.getCustomerId()), "CUSTOMER", "BENEFICIARY_ADDED", saved.getName(), "LOW");
        return saved;
    }

    public Beneficiary verifyBeneficiary(String id) {
        Beneficiary beneficiary = beneficiaryRepository.findById(id)
                .orElseThrow(() -> new ApiException("Beneficiary not found."));
        beneficiary.setVerified(true);
        return beneficiaryRepository.save(beneficiary);
    }

    public void deleteBeneficiary(String id) {
        beneficiaryRepository.deleteById(id);
    }

    /* --------------------------------- loans -------------------------------- */

    public Map<String, Object> getLoans(String customerId) {
        List<Loan> items = loanRepository.findByCustomerIdOrderByAppliedAtDesc(customerId);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("activeLoans", items.stream().filter(l -> ACTIVE_LOAN_STATUSES.contains(l.getStatus())).count());
        summary.put("totalOutstanding", round2(items.stream().mapToDouble(Loan::getOutstanding).sum()));
        summary.put("monthlyEmi", round2(items.stream()
                .filter(l -> "DISBURSED".equals(l.getStatus()))
                .mapToDouble(Loan::getEmi).sum()));
        summary.put("applications", items.stream().filter(l -> PENDING_LOAN_STATUSES.contains(l.getStatus())).count());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", items);
        response.put("summary", summary);
        return response;
    }

    @Transactional
    public Loan applyLoan(LoanRequest request) {
        int tenure = request.getTenureMonths();
        if (tenure <= 0) {
            throw new ApiException("Enter a valid loan tenure.");
        }
        double principal = request.getPrincipal();
        double rate = request.getInterestRate();
        double monthlyRate = rate / 12.0 / 100.0;
        double power = Math.pow(1 + monthlyRate, tenure);
        double emi = monthlyRate == 0
                ? round2(principal / tenure)
                : round2(principal * monthlyRate * power / (power - 1));

        Loan loan = Loan.builder()
                .id(UUID.randomUUID().toString())
                .customerId(request.getCustomerId())
                .type(request.getType())
                .principal(principal)
                .interestRate(rate)
                .tenureMonths(tenure)
                .emi(emi)
                .outstanding(0)
                .paidInstallments(0)
                .status("APPLIED")
                .purpose(request.getPurpose())
                .appliedAt(Instant.now())
                .build();
        loanRepository.save(loan);

        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(request.getCustomerId())
                .title("Loan application received")
                .message("Your " + request.getType() + " loan application for ₹"
                        + String.format("%,.0f", principal) + " is under review.")
                .severity("INFO")
                .category("LOAN")
                .read(false)
                .createdAt(Instant.now())
                .build());

        auditService.record(customerName(request.getCustomerId()), "CUSTOMER", "LOAN_APPLIED",
                request.getType() + " loan", "MEDIUM");
        return loan;
    }

    /* ----------------------------- notifications ---------------------------- */

    public List<Notification> getNotifications(String customerId) {
        return notificationRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
    }

    public Notification markRead(String id) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ApiException("Notification not found."));
        notification.setRead(true);
        return notificationRepository.save(notification);
    }

    public Map<String, Object> markAllRead(String customerId) {
        List<Notification> notifications = notificationRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
        notifications.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(notifications);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("ok", true);
        return response;
    }

    /* ---------------------------------- kyc --------------------------------- */

    public Map<String, Object> getKyc(String customerId) {
        List<KycDocument> items = kycDocumentRepository.findByCustomerIdOrderByUploadedAtDesc(customerId);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("verified", items.stream().filter(k -> "VERIFIED".equals(k.getStatus())).count());
        summary.put("pending", items.stream().filter(k -> "PENDING".equals(k.getStatus())).count());
        summary.put("rejected", items.stream().filter(k -> "REJECTED".equals(k.getStatus())).count());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", items);
        response.put("summary", summary);
        return response;
    }

    public KycDocument uploadKyc(KycRequest request) {
        String fileName = (request.getFileName() != null && !request.getFileName().isBlank())
                ? request.getFileName()
                : request.getDocType().replaceAll("\\s+", "_").toLowerCase() + ".pdf";

        KycDocument document = KycDocument.builder()
                .id(UUID.randomUUID().toString())
                .customerId(request.getCustomerId())
                .docType(request.getDocType())
                .docNumber(request.getDocNumber() == null ? "—" : request.getDocNumber())
                .fileName(fileName)
                .status("PENDING")
                .uploadedAt(Instant.now())
                .remarks("Awaiting officer review.")
                .build();
        return kycDocumentRepository.save(document);
    }

    /* -------------------------------- helpers ------------------------------- */

    private double computeMonthlySavings(String customerId) {
        Instant monthStart = LocalDate.now().withDayOfMonth(1)
                .atStartOfDay(ZoneId.systemDefault()).toInstant();
        return transactionRepository.findByCustomerIdOrderByDateDesc(customerId).stream()
                .filter(t -> t.getDate() != null && t.getDate().isAfter(monthStart))
                .mapToDouble(t -> "Credit".equals(t.getType()) ? t.getAmount() : -t.getAmount())
                .sum();
    }

    private String customerName(String customerId) {
        return userRepository.findByCustomerId(customerId)
                .map(AppUser::getFullName)
                .orElse(customerId);
    }

    private Map<String, Object> toMap(Object value) {
        return objectMapper.convertValue(value, new TypeReference<LinkedHashMap<String, Object>>() {
        });
    }

    private static boolean isFilter(String value, String all) {
        return value != null && !value.isBlank() && !all.equalsIgnoreCase(value);
    }

    private static boolean contains(String source, String query) {
        return source != null && source.toLowerCase().contains(query);
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
