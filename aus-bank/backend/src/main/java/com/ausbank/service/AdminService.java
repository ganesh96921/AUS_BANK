package com.ausbank.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ausbank.dto.CreateEmployeeRequest;
import com.ausbank.dto.DepartmentDto;
import com.ausbank.dto.DesignationDto;
import com.ausbank.dto.EmployeeAssignmentRequest;
import com.ausbank.dto.SettingsPatchRequest;
import com.ausbank.dto.UserDto;
import com.ausbank.exception.ApiException;
import com.ausbank.model.Account;
import com.ausbank.model.AppUser;
import com.ausbank.model.AuditLog;
import com.ausbank.model.Department;
import com.ausbank.model.Designation;
import com.ausbank.model.FraudAlert;
import com.ausbank.model.KycDocument;
import com.ausbank.model.Loan;
import com.ausbank.model.SystemSettings;
import com.ausbank.model.Transaction;
import com.ausbank.repository.AccountRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.AuditLogRepository;
import com.ausbank.repository.DepartmentRepository;
import com.ausbank.repository.DesignationRepository;
import com.ausbank.repository.FraudAlertRepository;
import com.ausbank.repository.KycDocumentRepository;
import com.ausbank.repository.LoanRepository;
import com.ausbank.repository.SystemSettingsRepository;
import com.ausbank.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/** Administrative workspace operations. */
@Service
@RequiredArgsConstructor
public class AdminService {

    private static final String SETTINGS_ID = "GLOBAL";
    private static final Set<String> PENDING_LOAN_STATUSES = Set.of("APPLIED", "UNDER_REVIEW");
    private static final DateTimeFormatter MONTH_FORMAT = DateTimeFormatter.ofPattern("MMM", Locale.ENGLISH);
    private static final String DEFAULT_STAFF_PASSWORD = "Employee@123";
    private static final String STAFF_BRANCH = "Corporate Branch, Bengaluru";
    private static final String STAFF_IFSC = "AUSB0000001";

    private final AppUserRepository userRepository;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final LoanRepository loanRepository;
    private final KycDocumentRepository kycDocumentRepository;
    private final FraudAlertRepository fraudAlertRepository;
    private final AuditLogRepository auditLogRepository;
    private final SystemSettingsRepository systemSettingsRepository;
    private final DepartmentRepository departmentRepository;
    private final DesignationRepository designationRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final PasswordEncoder passwordEncoder;

    public Map<String, Object> overview() {
        List<Account> accounts = accountRepository.findAll();
        List<Transaction> transactions = transactionRepository.findAll();

        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("totalCustomers", userRepository.countByRole("CUSTOMER"));
        metrics.put("totalEmployees", userRepository.countByRole("EMPLOYEE"));
        metrics.put("totalAccounts", accounts.size());
        metrics.put("totalDeposits", round2(accounts.stream().mapToDouble(Account::getBalance).sum()));
        metrics.put("openFraudAlerts", fraudAlertRepository.countByStatusNot("CLEARED"));
        metrics.put("pendingKyc", kycDocumentRepository.countByStatus("PENDING"));
        metrics.put("pendingLoans", loanRepository.findByStatusInOrderByAppliedAtDesc(PENDING_LOAN_STATUSES).size());
        metrics.put("blockedAccounts", accountRepository.countByStatusNot("ACTIVE"));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("metrics", metrics);
        response.put("series", buildSeries(transactions));
        response.put("byCategory", buildByCategory(transactions));
        response.put("fraudAlerts", fraudAlertRepository.findAllByOrderByCreatedAtDesc());
        response.put("auditLogs", auditLogRepository.findAllByOrderByTimestampDesc().stream().limit(6).toList());
        return response;
    }

    public List<Map<String, Object>> users(String search) {
        String query = search == null ? "" : search.toLowerCase();
        return userRepository.findByRole("CUSTOMER").stream()
                .filter(user -> query.isBlank()
                        || (user.getFullName() != null && user.getFullName().toLowerCase().contains(query))
                        || (user.getEmail() != null && user.getEmail().toLowerCase().contains(query)))
                .map(user -> {
                    Map<String, Object> row = toMap(UserDto.from(user));
                    row.put("accountCount", accountRepository.findByCustomerId(user.getCustomerId()).size());
                    return row;
                })
                .toList();
    }

    public List<UserDto> employees() {
        return userRepository.findByRoleOrderByFullNameAsc("EMPLOYEE").stream()
                .map(UserDto::from)
                .toList();
    }

    /** Department master data for the administrator's assignment dropdowns. */
    public List<DepartmentDto> departments() {
        return departmentRepository.findAllByOrderBySortOrderAsc().stream()
                .map(DepartmentDto::from)
                .toList();
    }

    /** Designations that belong to the given department, for the dependent dropdown. */
    public List<DesignationDto> designations(String departmentId) {
        String id = departmentId == null ? "" : departmentId.trim();
        if (!departmentRepository.existsById(id)) {
            throw new ApiException("Department not found.");
        }
        return designationRepository.findByDepartmentIdOrderBySortOrderAsc(id).stream()
                .map(DesignationDto::from)
                .toList();
    }

    /** A single employee, including their assigned department and designation. */
    public UserDto employee(String employeeId) {
        return UserDto.from(requireEmployee(employeeId));
    }

    /**
     * Assigns (or updates) an employee's department and designation. The pair is
     * validated against the master data before it is persisted and audited.
     */
    @Transactional
    public UserDto assignAssignment(String employeeId, EmployeeAssignmentRequest request) {
        AppUser employee = requireEmployee(employeeId);
        Assignment assignment = resolveAssignment(request.getDepartmentId(), request.getDesignationId());
        employee.setDepartment(assignment.departmentName());
        employee.setDesignation(assignment.designationName());
        employee.setUpdatedAt(Instant.now());
        userRepository.save(employee);
        auditService.record(currentName(), "ADMIN", "EMPLOYEE_ASSIGNMENT_UPDATED",
                employee.getFullName() + " (" + employee.getCustomerId() + ") → "
                        + assignment.departmentName() + " / " + assignment.designationName(), "MEDIUM");
        return UserDto.from(employee);
    }

    /**
     * Resolves a department + designation id pair into the display names stored on
     * the employee, rejecting anything that is not a valid combination.
     */
    private Assignment resolveAssignment(String departmentId, String designationId) {
        String deptId = departmentId == null ? "" : departmentId.trim();
        String desigId = designationId == null ? "" : designationId.trim();
        if (deptId.isEmpty() || desigId.isEmpty()) {
            throw new ApiException("Select both a department and a designation.");
        }
        Department department = departmentRepository.findById(deptId)
                .orElseThrow(() -> new ApiException("Select a valid department."));
        Designation designation = designationRepository.findById(desigId)
                .orElseThrow(() -> new ApiException("Select a valid designation."));
        if (!department.getId().equals(designation.getDepartmentId())) {
            throw new ApiException("The selected designation does not belong to the selected department.");
        }
        return new Assignment(department.getName(), designation.getTitle());
    }

    /** Resolved employment details persisted on the employee record. */
    private record Assignment(String departmentName, String designationName) {
    }

    /**
     * Creates a bank-staff login and a personal staff account so the new employee
     * appears in the directory and can transact immediately. Returns the created
     * employee plus the temporary password the admin shares with them.
     */
    @Transactional
    public Map<String, Object> createEmployee(CreateEmployeeRequest request) {
        String fullName = request.getFullName() == null ? "" : request.getFullName().trim();
        if (fullName.isEmpty()) {
            throw new ApiException("Full name is required.");
        }
        String email = request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase();
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ApiException("Enter a valid email address.");
        }
        if (userRepository.existsByEmail(email)) {
            throw new ApiException("An employee with this email already exists.");
        }
        String mobile = request.getMobile() == null ? "" : request.getMobile().trim();
        if (mobile.replaceAll("\\D", "").length() < 10) {
            throw new ApiException("Enter a valid mobile number.");
        }
        if (userRepository.existsByMobile(mobile)) {
            throw new ApiException("This mobile number is already registered.");
        }

        Assignment assignment = resolveAssignment(request.getDepartmentId(), request.getDesignationId());

        Instant now = Instant.now();
        String customerId = "AUS-EMP-" + (100200 + userRepository.count());
        AppUser employee = AppUser.builder()
                .id(UUID.randomUUID().toString())
                .customerId(customerId)
                .fullName(fullName)
                .email(email)
                .mobile(mobile)
                .password(passwordEncoder.encode(DEFAULT_STAFF_PASSWORD))
                .role("EMPLOYEE")
                .status("ACTIVE")
                .kycStatus("PENDING")
                .avatarColor("#1E6FE8")
                // Employment details are administrator-managed and read-only on the profile.
                .department(assignment.departmentName())
                .designation(assignment.designationName())
                .createdAt(now)
                .updatedAt(now)
                .build();
        userRepository.save(employee);

        accountRepository.save(Account.builder()
                .id("A-EMP-" + employee.getId())
                .customerId(customerId)
                .accountNumber("70100" + ThreadLocalRandom.current().nextInt(10000000, 100000000))
                .type("SAVINGS")
                .nickname("Staff Savings")
                .balance(125000.00)
                .availableBalance(125000.00)
                .currency("INR")
                .status("ACTIVE")
                .branch(STAFF_BRANCH)
                .ifsc(STAFF_IFSC)
                .openedAt(now)
                .build());

        auditService.record(currentName(), "ADMIN", "EMPLOYEE_CREATED", customerId, "MEDIUM");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("employee", UserDto.from(employee));
        response.put("temporaryPassword", DEFAULT_STAFF_PASSWORD);
        return response;
    }

    /** Approves a staff member who self-registered with a referral code. Any administrator may do this. */
    @Transactional
    public UserDto approveEmployee(String id) {
        AppUser employee = requireEmployee(id);
        if (!"PENDING".equals(employee.getStatus())) {
            throw new ApiException("Only a registration that is awaiting approval can be approved.");
        }
        employee.setStatus("ACTIVE");
        employee.setUpdatedAt(Instant.now());
        userRepository.save(employee);
        auditService.record(currentName(), "ADMIN", "EMPLOYEE_APPROVED",
                employee.getFullName() + " (" + employee.getCustomerId() + ")", "HIGH");
        return UserDto.from(employee);
    }

    /** Rejects a staff member's self-registration. Any administrator may do this. */
    @Transactional
    public UserDto rejectEmployee(String id, String reason) {
        AppUser employee = requireEmployee(id);
        if (!"PENDING".equals(employee.getStatus())) {
            throw new ApiException("Only a registration that is awaiting approval can be rejected.");
        }
        employee.setStatus("REJECTED");
        employee.setUpdatedAt(Instant.now());
        userRepository.save(employee);
        String trimmed = reason == null ? null : reason.trim();
        auditService.record(currentName(), "ADMIN", "EMPLOYEE_REJECTED",
                employee.getFullName() + " (" + employee.getCustomerId() + ")"
                        + (trimmed == null || trimmed.isEmpty() ? "" : " / " + trimmed), "HIGH");
        return UserDto.from(employee);
    }

    private AppUser requireEmployee(String id) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException("Employee not found."));
        if (!"EMPLOYEE".equals(user.getRole())) {
            throw new ApiException("Employee not found.");
        }
        return user;
    }

    public List<Map<String, Object>> accounts() {
        return accountRepository.findAll().stream()
                .map(account -> {
                    Map<String, Object> row = toMap(account);
                    row.put("customerName", customerName(account.getCustomerId()));
                    return row;
                })
                .toList();
    }

    public UserDto setUserStatus(String id, String status) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException("User not found."));
        user.setStatus(status);
        userRepository.save(user);
        auditService.record(currentName(), "ADMIN", "USER_" + status,
                user.getFullName() + " (" + user.getCustomerId() + ")", "HIGH");
        return UserDto.from(user);
    }

    public Account setAccountStatus(String id, String status) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new ApiException("Account not found."));
        account.setStatus(status);
        Account saved = accountRepository.save(account);
        auditService.record(currentName(), "ADMIN", "ACCOUNT_" + status, account.getAccountNumber(), "HIGH");
        return saved;
    }

    public List<FraudAlert> fraudAlerts() {
        return fraudAlertRepository.findAllByOrderByCreatedAtDesc();
    }

    public FraudAlert setFraudStatus(String id, String status) {
        FraudAlert alert = fraudAlertRepository.findById(id)
                .orElseThrow(() -> new ApiException("Alert not found."));
        alert.setStatus(status);
        FraudAlert saved = fraudAlertRepository.save(alert);
        auditService.record(currentName(), "ADMIN", "FRAUD_" + status, alert.getTxnRef(), "HIGH");
        return saved;
    }

    public List<Map<String, Object>> kyc() {
        return kycDocumentRepository.findAllByOrderByUploadedAtDesc().stream()
                .map(document -> {
                    Map<String, Object> row = toMap(document);
                    row.put("customerName", customerName(document.getCustomerId()));
                    return row;
                })
                .toList();
    }

    public List<Map<String, Object>> transactions(String channel, String type) {
        return transactionRepository.findAllByOrderByDateDesc().stream()
                .filter(txn -> isFilter(channel, "ALL") ? channel.equals(txn.getChannel()) : true)
                .filter(txn -> isFilter(type, "ALL") ? type.equalsIgnoreCase(txn.getType()) : true)
                .limit(60)
                .map(txn -> {
                    Map<String, Object> row = toMap(txn);
                    row.put("customerName", customerName(txn.getCustomerId()));
                    return row;
                })
                .toList();
    }

    public List<Map<String, Object>> loans() {
        return loanRepository.findAllByOrderByAppliedAtDesc().stream()
                .map(loan -> {
                    Map<String, Object> row = toMap(loan);
                    row.put("customerName", customerName(loan.getCustomerId()));
                    return row;
                })
                .toList();
    }

    public Map<String, Object> reports() {
        List<Transaction> transactions = transactionRepository.findAll();
        List<Loan> loans = loanRepository.findAll();
        List<Account> accounts = accountRepository.findAll();

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("transactionCount", transactions.size());
        totals.put("totalValue", round2(transactions.stream().mapToDouble(Transaction::getAmount).sum()));
        totals.put("loanBook", round2(loans.stream().mapToDouble(Loan::getPrincipal).sum()));
        totals.put("deposits", round2(accounts.stream().mapToDouble(Account::getBalance).sum()));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("byChannel", groupBy(transactions, Transaction::getChannel, false));
        response.put("byCategory", groupBy(transactions, Transaction::getCategory, true));
        response.put("totals", totals);
        return response;
    }

    public List<AuditLog> auditLogs() {
        return auditLogRepository.findAllByOrderByTimestampDesc();
    }

    public SystemSettings getSettings() {
        return systemSettingsRepository.findById(SETTINGS_ID).orElseGet(this::defaultSettings);
    }

    @Transactional
    public SystemSettings updateSettings(SettingsPatchRequest patch) {
        SystemSettings settings = systemSettingsRepository.findById(SETTINGS_ID).orElseGet(this::defaultSettings);
        settings.setId(SETTINGS_ID);
        if (patch.getDailyImpsLimit() != null) {
            settings.setDailyImpsLimit(patch.getDailyImpsLimit());
        }
        if (patch.getDailyNeftLimit() != null) {
            settings.setDailyNeftLimit(patch.getDailyNeftLimit());
        }
        if (patch.getOtpRequiredAbove() != null) {
            settings.setOtpRequiredAbove(patch.getOtpRequiredAbove());
        }
        if (patch.getTwoFactorEnabled() != null) {
            settings.setTwoFactorEnabled(patch.getTwoFactorEnabled());
        }
        if (patch.getMaintenanceMode() != null) {
            settings.setMaintenanceMode(patch.getMaintenanceMode());
        }
        if (patch.getFraudAutoHoldScore() != null) {
            settings.setFraudAutoHoldScore(patch.getFraudAutoHoldScore());
        }
        SystemSettings saved = systemSettingsRepository.save(settings);
        auditService.record(currentName(), "ADMIN", "UPDATED_SYSTEM_SETTINGS", "GLOBAL", "HIGH");
        return saved;
    }

    /* -------------------------------- helpers ------------------------------- */

    private List<Map<String, Object>> buildSeries(List<Transaction> transactions) {
        YearMonth current = YearMonth.now();
        List<Map<String, Object>> series = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth month = current.minusMonths(i);
            double credits = transactions.stream()
                    .filter(t -> t.getDate() != null && YearMonth.from(t.getDate().atZone(ZoneId.systemDefault())).equals(month))
                    .filter(t -> "Credit".equals(t.getType()))
                    .mapToDouble(Transaction::getAmount).sum();
            double debits = transactions.stream()
                    .filter(t -> t.getDate() != null && YearMonth.from(t.getDate().atZone(ZoneId.systemDefault())).equals(month))
                    .filter(t -> "Debit".equals(t.getType()))
                    .mapToDouble(Transaction::getAmount).sum();

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("month", month.atDay(1).format(MONTH_FORMAT));
            row.put("credits", round2(credits));
            row.put("debits", round2(debits));
            series.add(row);
        }
        return series;
    }

    private List<Map<String, Object>> buildByCategory(List<Transaction> transactions) {
        return groupBy(transactions, Transaction::getCategory, true);
    }

    private List<Map<String, Object>> groupBy(List<Transaction> transactions,
                                              java.util.function.Function<Transaction, String> classifier,
                                              boolean debitsOnly) {
        Map<String, Double> grouped = new LinkedHashMap<>();
        for (Transaction txn : transactions) {
            if (debitsOnly && !"Debit".equals(txn.getType())) {
                continue;
            }
            String key = classifier.apply(txn);
            if (key == null) {
                continue;
            }
            grouped.merge(key, txn.getAmount(), Double::sum);
        }
        List<Map<String, Object>> result = new ArrayList<>();
        grouped.forEach((name, value) -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("name", name);
            row.put("value", round2(value));
            result.add(row);
        });
        return result;
    }

    private SystemSettings defaultSettings() {
        return SystemSettings.builder()
                .id(SETTINGS_ID)
                .dailyImpsLimit(200000)
                .dailyNeftLimit(1000000)
                .otpRequiredAbove(10000)
                .twoFactorEnabled(true)
                .maintenanceMode(false)
                .fraudAutoHoldScore(85)
                .build();
    }

    private String customerName(String customerId) {
        return userRepository.findByCustomerId(customerId)
                .map(AppUser::getFullName)
                .orElse(customerId);
    }

    private String currentName() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof String userId) {
            return userRepository.findById(userId).map(AppUser::getFullName).orElse("Arun Verma");
        }
        return "Arun Verma";
    }

    private Map<String, Object> toMap(Object value) {
        return objectMapper.convertValue(value, new TypeReference<LinkedHashMap<String, Object>>() {
        });
    }

    /** True when a filter value is meaningful (not blank and not the "all" sentinel). */
    private static boolean isFilter(String value, String all) {
        return value != null && !value.isBlank() && !all.equalsIgnoreCase(value);
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
