package com.ausbank.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ausbank.dto.DecisionRequest;
import com.ausbank.dto.UserDto;
import com.ausbank.exception.ApiException;
import com.ausbank.model.Account;
import com.ausbank.model.AppUser;
import com.ausbank.model.AuditLog;
import com.ausbank.model.KycDocument;
import com.ausbank.model.Loan;
import com.ausbank.model.Notification;
import com.ausbank.model.Transaction;
import com.ausbank.repository.AccountRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.AuditLogRepository;
import com.ausbank.repository.KycDocumentRepository;
import com.ausbank.repository.LoanRepository;
import com.ausbank.repository.NotificationRepository;
import com.ausbank.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Employee (bank officer) workspace operations. */
@Service
@RequiredArgsConstructor
public class EmployeeService {

    private static final Set<String> PENDING_LOAN_STATUSES = Set.of("APPLIED", "UNDER_REVIEW");
    private static final double APPROVAL_THRESHOLD = 15000.0;

    private final AppUserRepository userRepository;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final LoanRepository loanRepository;
    private final KycDocumentRepository kycDocumentRepository;
    private final NotificationRepository notificationRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public Map<String, Object> overview() {
        List<AppUser> customers = userRepository.findByRole("CUSTOMER");

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalCustomers", customers.size());
        metrics.put("activeCustomers", customers.stream().filter(u -> "ACTIVE".equals(u.getStatus())).count());
        metrics.put("pendingKyc", kycDocumentRepository.countByStatus("PENDING"));
        metrics.put("pendingApprovals", loanRepository.findByStatusInOrderByAppliedAtDesc(PENDING_LOAN_STATUSES).size());
        metrics.put("totalDeposits", round2(accountRepository.findAll().stream().mapToDouble(Account::getBalance).sum()));

        List<AuditLog> recentActivity = auditLogRepository.findAllByOrderByTimestampDesc();
        List<Map<String, Object>> kycQueue = kycDocumentRepository.findByStatusOrderByUploadedAtDesc("PENDING")
                .stream().limit(5).map(this::kycWithCustomerName).toList();
        List<Loan> loanQueue = loanRepository.findByStatusInOrderByAppliedAtDesc(PENDING_LOAN_STATUSES);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("metrics", metrics);
        response.put("recentActivity", recentActivity.stream().limit(6).toList());
        response.put("kycQueue", kycQueue);
        response.put("loanQueue", loanQueue);
        return response;
    }

    public List<Map<String, Object>> customers() {
        return userRepository.findByRoleOrderByFullNameAsc("CUSTOMER").stream()
                .map(user -> {
                    List<Account> accounts = accountRepository.findByCustomerId(user.getCustomerId());
                    Map<String, Object> row = toMap(UserDto.from(user));
                    row.put("accountCount", accounts.size());
                    row.put("totalBalance", round2(accounts.stream().mapToDouble(Account::getBalance).sum()));
                    return row;
                })
                .toList();
    }

    public List<Map<String, Object>> approvals() {
        List<Map<String, Object>> result = new ArrayList<>();

        loanRepository.findByStatusInOrderByAppliedAtDesc(PENDING_LOAN_STATUSES).forEach(loan -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", loan.getId());
            row.put("kind", "LOAN");
            row.put("title", loan.getType() + " Loan application");
            row.put("party", customerName(loan.getCustomerId()));
            row.put("amount", loan.getPrincipal());
            row.put("channel", "Loan");
            row.put("createdAt", loan.getAppliedAt());
            row.put("status", "PENDING");
            result.add(row);
        });

        transactionRepository.findByTypeAndAmountGreaterThanEqualOrderByDateDesc("Debit", APPROVAL_THRESHOLD).stream()
                .limit(5)
                .forEach(txn -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", txn.getId());
                    row.put("kind", "TRANSACTION");
                    row.put("title", txn.getDescription());
                    row.put("party", customerName(txn.getCustomerId()));
                    row.put("amount", txn.getAmount());
                    row.put("channel", txn.getChannel());
                    row.put("createdAt", txn.getDate());
                    row.put("status", "PENDING");
                    result.add(row);
                });

        return result;
    }

    public List<Map<String, Object>> kycQueue() {
        return kycDocumentRepository.findByStatusOrderByUploadedAtDesc("PENDING").stream()
                .map(this::kycWithCustomerName)
                .toList();
    }

    @Transactional
    public KycDocument decideKyc(String id, DecisionRequest request) {
        KycDocument document = kycDocumentRepository.findById(id)
                .orElseThrow(() -> new ApiException("KYC record not found."));
        String decision = request.getDecision();
        String actor = currentUserName();

        document.setStatus(decision);
        document.setVerifiedAt(Instant.now());
        document.setVerifiedBy(actor);
        if (request.getRemarks() != null && !request.getRemarks().isBlank()) {
            document.setRemarks(request.getRemarks());
        }
        kycDocumentRepository.save(document);

        userRepository.findByCustomerId(document.getCustomerId()).ifPresent(user -> {
            user.setKycStatus(decision);
            userRepository.save(user);
        });

        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(document.getCustomerId())
                .title("KYC " + decision.toLowerCase())
                .message("Your " + document.getDocType() + " document has been " + decision.toLowerCase() + ".")
                .severity("VERIFIED".equals(decision) ? "SUCCESS" : "ERROR")
                .category("INFO")
                .read(false)
                .createdAt(Instant.now())
                .build());

        auditService.record(actor, "EMPLOYEE", "KYC_" + decision,
                document.getId() + " (" + document.getDocType() + ")", "MEDIUM");
        return document;
    }

    @Transactional
    public Loan decideLoan(String id, DecisionRequest request) {
        Loan loan = loanRepository.findById(id)
                .orElseThrow(() -> new ApiException("Loan not found."));
        String decision = request.getDecision();
        String actor = currentUserName();

        loan.setStatus(decision);
        if ("APPROVED".equals(decision)) {
            loan.setOutstanding(loan.getPrincipal());
        }
        loanRepository.save(loan);

        String remarksText = (request.getRemarks() != null && !request.getRemarks().isBlank())
                ? " Remarks: " + request.getRemarks() : "";
        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(loan.getCustomerId())
                .title("Loan " + decision.toLowerCase())
                .message("Your " + loan.getType() + " loan application has been " + decision.toLowerCase() + "." + remarksText)
                .severity("APPROVED".equals(decision) ? "SUCCESS" : "ERROR")
                .category("LOAN")
                .read(false)
                .createdAt(Instant.now())
                .build());

        auditService.record(actor, "EMPLOYEE", "LOAN_" + decision, loan.getId(), "MEDIUM");
        return loan;
    }

    /* -------------------------------- helpers ------------------------------- */

    private Map<String, Object> kycWithCustomerName(KycDocument document) {
        Map<String, Object> row = toMap(document);
        row.put("customerName", customerName(document.getCustomerId()));
        return row;
    }

    private String customerName(String customerId) {
        return userRepository.findByCustomerId(customerId)
                .map(AppUser::getFullName)
                .orElse(customerId);
    }

    private String currentUserName() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof String userId) {
            return userRepository.findById(userId).map(AppUser::getFullName).orElse("Priya Nair");
        }
        return "Priya Nair";
    }

    private Map<String, Object> toMap(Object value) {
        return objectMapper.convertValue(value, new TypeReference<LinkedHashMap<String, Object>>() {
        });
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
