package com.ausbank.config;

import com.ausbank.model.Account;
import com.ausbank.model.AppUser;
import com.ausbank.model.AuditLog;
import com.ausbank.model.Beneficiary;
import com.ausbank.model.Department;
import com.ausbank.model.Designation;
import com.ausbank.model.FraudAlert;
import com.ausbank.model.KycDocument;
import com.ausbank.model.Loan;
import com.ausbank.model.Notification;
import com.ausbank.model.SystemSettings;
import com.ausbank.model.Transaction;
import com.ausbank.repository.AccountRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.AuditLogRepository;
import com.ausbank.repository.BeneficiaryRepository;
import com.ausbank.repository.DepartmentRepository;
import com.ausbank.repository.DesignationRepository;
import com.ausbank.repository.FraudAlertRepository;
import com.ausbank.repository.KycDocumentRepository;
import com.ausbank.repository.LoanRepository;
import com.ausbank.repository.NotificationRepository;
import com.ausbank.repository.SystemSettingsRepository;
import com.ausbank.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Seeds the initial AUS BANK dataset on first start. Runs only when the users table is empty.
 * The data mirrors the frontend mock so both stay consistent.
 * <p>
 * Seeded sign-in accounts (listed for reference; all stored BCrypt-hashed):
 * <ul>
 *   <li>Rahul Sharma  / rahul.sharma@example.com  / Customer@123  (CUSTOMER)</li>
 *   <li>Priya Nair    / priya.nair@ausbank.in   / Employee@123  (EMPLOYEE)</li>
 *   <li>Arun Verma    / arun.verma@ausbank.in   / Admin@123     (ADMIN)</li>
 *   <li>+ 5 more accounts, all "Customer@123" / "Employee@123"</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final AppUserRepository userRepository;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final BeneficiaryRepository beneficiaryRepository;
    private final LoanRepository loanRepository;
    private final NotificationRepository notificationRepository;
    private final KycDocumentRepository kycDocumentRepository;
    private final FraudAlertRepository fraudAlertRepository;
    private final AuditLogRepository auditLogRepository;
    private final SystemSettingsRepository systemSettingsRepository;
    private final DepartmentRepository departmentRepository;
    private final DesignationRepository designationRepository;
    private final PasswordEncoder passwordEncoder;

    private static final Instant NOW = Instant.now();

    @Override
    @Transactional
    public void run(String... args) {
        seedDepartmentsAndDesignations();
        if (userRepository.count() > 0) {
            ensureEmployeeAccounts();
            ensureAdminTypes();
            return;
        }
        seedUsers();
        seedAccounts();
        seedTransactions();
        seedBeneficiaries();
        seedLoans();
        seedNotifications();
        seedKyc();
        seedFraudAlerts();
        seedAuditLogs();
        seedSettings();
        ensureEmployeeAccounts();
        ensureAdminTypes();
    }

    /**
     * Seeds the department / designation master data used by the administrator's
     * employee-assignment dropdowns. Idempotent: skipped once any department exists.
     */
    private void seedDepartmentsAndDesignations() {
        if (departmentRepository.count() > 0) {
            return;
        }
        department(0, "CS", "Customer Service",
                "Customer Service Executive", "Senior Customer Service Executive");
        department(1, "OPS", "Banking Operations",
                "Teller", "Banking Officer", "Senior Banking Officer");
        department(2, "LNC", "Loans & Credit",
                "Loan Officer", "Credit Analyst", "Loan Manager");
        department(3, "FTP", "Fund Transfer & Payments",
                "Payment Officer", "Payment Operations Manager");
        department(4, "FIN", "Finance & Accounts",
                "Accountant", "Finance Manager");
        department(5, "IT", "IT & Technical Support",
                "IT Support Executive", "System Administrator");
        department(6, "RISK", "Risk Management",
                "Risk Analyst", "Risk Manager");
        department(7, "CMP", "Compliance & Audit",
                "Compliance Officer", "Internal Auditor");
    }

    private void department(int order, String code, String name, String... designations) {
        String departmentId = "DEPT-" + code;
        departmentRepository.save(Department.builder()
                .id(departmentId)
                .name(name)
                .code(code)
                .sortOrder(order)
                .build());
        for (int index = 0; index < designations.length; index++) {
            designationRepository.save(Designation.builder()
                    .id("DESIG-" + code + "-" + (index + 1))
                    .title(designations[index])
                    .departmentId(departmentId)
                    .sortOrder(index)
                    .build());
        }
    }

    /**
     * Backfills administrator metadata for accounts created before administrator
     * management existed. The earliest administrator becomes the Main (SUPER)
     * Administrator; any remaining administrators without a type become Sub
     * (SUB) Administrators. Idempotent.
     */
    private void ensureAdminTypes() {
        List<AppUser> admins = userRepository.findByRoleOrderByCreatedAtAsc("ADMIN");
        if (admins.isEmpty()) {
            return;
        }
        boolean hasSuper = admins.stream().anyMatch(admin -> "SUPER".equals(admin.getAdminType()));
        for (int index = 0; index < admins.size(); index++) {
            AppUser admin = admins.get(index);
            boolean changed = false;
            if (admin.getAdminType() == null) {
                admin.setAdminType(!hasSuper && index == 0 ? "SUPER" : "SUB");
                changed = true;
            }
            if (admin.getStatus() == null) {
                admin.setStatus("ACTIVE");
                changed = true;
            }
            if (changed) {
                userRepository.save(admin);
            }
        }
    }

    /**
     * Guarantees every EMPLOYEE owns a personal savings account so staff can
     * perform authorised account-to-account transfers. Idempotent: accounts that
     * already exist are left untouched, so this is safe on fresh and
     * already-seeded databases alike.
     */
    private void ensureEmployeeAccounts() {
        for (AppUser employee : userRepository.findByRole("EMPLOYEE")) {
            if (!accountRepository.findByCustomerId(employee.getCustomerId()).isEmpty()) {
                continue;
            }
            String digits = String.format("%08d", Math.abs(employee.getCustomerId().hashCode()) % 100_000_000);
            accountRepository.save(account(
                    "A-EMP-" + employee.getId(),
                    employee.getCustomerId(),
                    "70100" + digits,
                    "SAVINGS",
                    "Staff Savings",
                    125000.00,
                    125000.00,
                    "ACTIVE",
                    "Corporate Branch, Bengaluru",
                    "AUSB0000001",
                    employee.getCreatedAt()));
        }
    }

    /* --------------------------------- users -------------------------------- */

    private void seedUsers() {
        List<AppUser> users = List.of(
                user("U-1001", "AUS-CIF-100234", "Rahul Sharma", "rahul.sharma@example.com", "9692126239",
                        "Customer@123", "CUSTOMER", "ACTIVE", "VERIFIED", "#1E6FE8", daysAgo(420), hoursAgo(2)),
                user("U-2001", "AUS-EMP-004512", "Priya Nair", "priya.nair@ausbank.in", "9845012233",
                        "Employee@123", "EMPLOYEE", "ACTIVE", "VERIFIED", "#0E9F6E", daysAgo(900), hoursAgo(4)),
                user("U-3001", "AUS-ADM-000001", "Arun Verma", "arun.verma@ausbank.in", "9900112233",
                        "Admin@123", "ADMIN", "ACTIVE", "VERIFIED", "#F5A623", daysAgo(1200), hoursAgo(1)),
                user("U-1002", "AUS-CIF-100235", "Ananya Iyer", "ananya.iyer@example.com", "9811122233",
                        "Customer@123", "CUSTOMER", "ACTIVE", "VERIFIED", "#8E63E8", daysAgo(300), daysAgo(1).plus(3, ChronoUnit.HOURS)),
                user("U-1003", "AUS-CIF-100236", "Mohammed Farhan", "mohammed.farhan@example.com", "9722233344",
                        "Customer@123", "CUSTOMER", "ACTIVE", "PENDING", "#E8636A", daysAgo(120), daysAgo(2)),
                user("U-1004", "AUS-CIF-100237", "Sneha Kulkarni", "sneha.kulkarni@example.com", "9633344455",
                        "Customer@123", "CUSTOMER", "SUSPENDED", "REJECTED", "#E8A33D", daysAgo(90), daysAgo(6)),
                user("U-1005", "AUS-CIF-100238", "David Fernandes", "david.fernandes@example.com", "9544455566",
                        "Customer@123", "CUSTOMER", "ACTIVE", "VERIFIED", "#2E90FA", daysAgo(60), hoursAgo(8)),
                user("U-2002", "AUS-EMP-004513", "Vikram Desai", "vikram.desai@ausbank.in", "9876500011",
                        "Employee@123", "EMPLOYEE", "ACTIVE", "VERIFIED", "#0E9F6E", daysAgo(700), hoursAgo(6))
        );
        userRepository.saveAll(users);
    }

    private AppUser user(String id, String customerId, String fullName, String email, String mobile,
                         String plainPassword, String role, String status, String kycStatus,
                         String avatarColor, Instant createdAt, Instant lastLogin) {
        return AppUser.builder()
                .id(id)
                .customerId(customerId)
                .fullName(fullName)
                .email(email)
                .mobile(mobile)
                .password(passwordEncoder.encode(plainPassword))
                .role(role)
                .status(status)
                .kycStatus(kycStatus)
                .avatarColor(avatarColor)
                .createdAt(createdAt)
                .updatedAt(createdAt)
                .lastLogin(lastLogin)
                .build();
    }

    /* ------------------------------- accounts ------------------------------- */

    private void seedAccounts() {
        accountRepository.saveAll(List.of(
                account("A-5001", "AUS-CIF-100234", "5010023454521", "SAVINGS", "Primary Savings",
                        186300.50, 183800.50, "ACTIVE", "MG Road, Bengaluru", "AUSB0000123", daysAgo(420)),
                account("A-5002", "AUS-CIF-100234", "6010099887788", "CURRENT", "Business Current",
                        59499.50, 59499.50, "ACTIVE", "MG Road, Bengaluru", "AUSB0000123", daysAgo(200)),
                account("A-5003", "AUS-CIF-100235", "5010077661122", "SAVINGS", "Primary Savings",
                        98240.00, 98240.00, "ACTIVE", "Andheri West, Mumbai", "AUSB0000456", daysAgo(300)),
                account("A-5004", "AUS-CIF-100236", "5010033224455", "SAVINGS", "Primary Savings",
                        21400.00, 20900.00, "ACTIVE", "Banjara Hills, Hyderabad", "AUSB0000789", daysAgo(120)),
                account("A-5005", "AUS-CIF-100237", "5010055667788", "SAVINGS", "Primary Savings",
                        8750.25, 8750.25, "FROZEN", "Kothrud, Pune", "AUSB0000321", daysAgo(90))
        ));
    }

    private Account account(String id, String customerId, String accountNumber, String type, String nickname,
                            double balance, double availableBalance, String status, String branch,
                            String ifsc, Instant openedAt) {
        return Account.builder()
                .id(id)
                .customerId(customerId)
                .accountNumber(accountNumber)
                .type(type)
                .nickname(nickname)
                .balance(balance)
                .availableBalance(availableBalance)
                .currency("INR")
                .status(status)
                .branch(branch)
                .ifsc(ifsc)
                .openedAt(openedAt)
                .build();
    }

    /* ----------------------------- transactions ----------------------------- */

    /** Transaction blueprint, newest first: (daysAgo, description, category, type, amount, channel). */
    private static final List<TxnSeed> TXN_BLUEPRINT = List.of(
            new TxnSeed(0, "UPI / Swiggy Instamart", "Food & Dining", "Debit", 1284.0, "UPI"),
            new TxnSeed(0, "Salary Credit - November", "Income", "Credit", 96000.0, "NEFT"),
            new TxnSeed(1, "Amazon.in Order #4821", "Shopping", "Debit", 3499.0, "UPI"),
            new TxnSeed(1, "Electricity Bill - BESCOM", "Bills & Utilities", "Debit", 2140.0, "BillPay"),
            new TxnSeed(2, "Transfer to Ananya Iyer", "Transfer", "Debit", 15000.0, "IMPS"),
            new TxnSeed(2, "Interest Credit", "Income", "Credit", 412.5, "Internal"),
            new TxnSeed(3, "Petrol - HP Fuel Station", "Fuel", "Debit", 3200.0, "Card"),
            new TxnSeed(4, "SIP - Axis Bluechip Fund", "Investments", "Debit", 10000.0, "AutoDebit"),
            new TxnSeed(4, "Mobile Recharge - Airtel", "Bills & Utilities", "Debit", 799.0, "BillPay"),
            new TxnSeed(5, "Transfer from David Fernandes", "Transfer", "Credit", 5500.0, "IMPS"),
            new TxnSeed(6, "Zomato Order", "Food & Dining", "Debit", 648.0, "UPI"),
            new TxnSeed(6, "Home Loan EMI", "Loan", "Debit", 38540.0, "AutoDebit"),
            new TxnSeed(7, "Netflix Subscription", "Entertainment", "Debit", 649.0, "AutoDebit"),
            new TxnSeed(8, "BigBasket Groceries", "Groceries", "Debit", 2870.0, "UPI"),
            new TxnSeed(9, "ATM Withdrawal - Indiranagar", "Cash", "Debit", 5000.0, "ATM"),
            new TxnSeed(10, "Freelance Payment", "Income", "Credit", 24000.0, "RTGS"),
            new TxnSeed(11, "Cult.fit Membership", "Health", "Debit", 1999.0, "Card"),
            new TxnSeed(12, "Water Bill - BWSSB", "Bills & Utilities", "Debit", 560.0, "BillPay"),
            new TxnSeed(13, "Transfer to Mohammed Farhan", "Transfer", "Debit", 8000.0, "NEFT"),
            new TxnSeed(14, "Google One Storage", "Subscriptions", "Debit", 210.0, "AutoDebit"),
            new TxnSeed(15, "Mutual Fund Redemption", "Investments", "Credit", 18500.0, "Internal"),
            new TxnSeed(16, "Apollo Pharmacy", "Health", "Debit", 1240.0, "Card"),
            new TxnSeed(18, "Term Insurance Premium", "Insurance", "Debit", 3200.0, "AutoDebit"),
            new TxnSeed(20, "Transfer from Ananya Iyer", "Transfer", "Credit", 12000.0, "IMPS"),
            new TxnSeed(22, "Myntra Order", "Shopping", "Debit", 4299.0, "UPI"),
            new TxnSeed(25, "Salary Credit - October", "Income", "Credit", 96000.0, "NEFT"),
            new TxnSeed(28, "Car Service - Maruti", "Transport", "Debit", 8600.0, "Card"),
            new TxnSeed(30, "Home Loan EMI", "Loan", "Debit", 38540.0, "AutoDebit"),
            new TxnSeed(32, "Quarterly Dividend", "Income", "Credit", 6700.0, "Internal"),
            new TxnSeed(35, "DTH Recharge - Tata Play", "Entertainment", "Debit", 590.0, "BillPay")
    );

    private void seedTransactions() {
        // Build chronologically (oldest first) from the opening balance so balanceAfter is consistent.
        double openingBalance = 152000;
        List<TxnSeed> chronological = new ArrayList<>(TXN_BLUEPRINT);
        Collections.reverse(chronological);

        List<Transaction> rows = new ArrayList<>();
        double running = openingBalance;
        DateTimeFormatter refFormat = DateTimeFormatter.ofPattern("yyMMdd");

        for (int index = 0; index < chronological.size(); index++) {
            TxnSeed seed = chronological.get(index);
            running = "Credit".equals(seed.type()) ? running + seed.amount() : running - seed.amount();
            LocalDate date = LocalDate.now().minusDays(seed.daysAgo());

            rows.add(Transaction.builder()
                    .id("T-" + (9000 + index))
                    .accountId("A-5001")
                    .customerId("AUS-CIF-100234")
                    .date(NOW.minus(seed.daysAgo(), ChronoUnit.DAYS).minus((index % 7) + 1, ChronoUnit.HOURS))
                    .description(seed.description())
                    .category(seed.category())
                    .type(seed.type())
                    .amount(seed.amount())
                    .balanceAfter(round2(running))
                    .status("SUCCESS")
                    .channel(seed.channel())
                    .reference("AUS" + date.format(refFormat) + (1000 + index))
                    .build());
        }
        transactionRepository.saveAll(rows);
    }

    private record TxnSeed(int daysAgo, String description, String category, String type, double amount, String channel) {
    }

    /* ----------------------------- beneficiaries ---------------------------- */

    private void seedBeneficiaries() {
        beneficiaryRepository.saveAll(List.of(
                beneficiary("B-7001", "AUS-CIF-100234", "Ananya Iyer", "5010077661122", "AUSB0000456",
                        "AUS BANK", "Sister", true, 200000, daysAgo(180)),
                beneficiary("B-7002", "AUS-CIF-100234", "David Fernandes", "6010011224466", "AUSB0000123",
                        "AUS BANK", "Landlord", true, 100000, daysAgo(96)),
                beneficiary("B-7003", "AUS-CIF-100234", "Sunrise Interiors LLP", "918020045566778", "HDFC0000240",
                        "HDFC Bank", "Vendor", false, 50000, daysAgo(12))
        ));
    }

    private Beneficiary beneficiary(String id, String customerId, String name, String accountNumber, String ifsc,
                                    String bankName, String nickname, boolean verified, double limit, Instant addedAt) {
        return Beneficiary.builder()
                .id(id)
                .customerId(customerId)
                .name(name)
                .accountNumber(accountNumber)
                .ifsc(ifsc)
                .bankName(bankName)
                .nickname(nickname)
                .verified(verified)
                .limit(limit)
                .addedAt(addedAt)
                .build();
    }

    /* --------------------------------- loans -------------------------------- */

    private void seedLoans() {
        loanRepository.saveAll(List.of(
                loan("L-4001", "AUS-CIF-100234", "HOME", 4500000, 8.6, 240, 38540, 3985000, 24,
                        "DISBURSED", "Purchase of 2BHK apartment, Bengaluru", daysAgo(420), daysAgo(400)),
                loan("L-4002", "AUS-CIF-100234", "PERSONAL", 300000, 11.5, 36, 9891, 0, 36,
                        "CLOSED", "Home renovation", daysAgo(1000), daysAgo(980)),
                loan("L-4003", "AUS-CIF-100235", "VEHICLE", 850000, 9.2, 60, 17737, 620000, 14,
                        "UNDER_REVIEW", "New car purchase", daysAgo(6), null),
                loan("L-4004", "AUS-CIF-100238", "BUSINESS", 2000000, 12.4, 84, 36750, 0, 0,
                        "APPLIED", "Working capital for retail expansion", daysAgo(2), null)
        ));
    }

    private Loan loan(String id, String customerId, String type, double principal, double interestRate,
                      int tenureMonths, double emi, double outstanding, int paidInstallments, String status,
                      String purpose, Instant appliedAt, Instant disbursedAt) {
        return Loan.builder()
                .id(id)
                .customerId(customerId)
                .type(type)
                .principal(principal)
                .interestRate(interestRate)
                .tenureMonths(tenureMonths)
                .emi(emi)
                .outstanding(outstanding)
                .paidInstallments(paidInstallments)
                .status(status)
                .purpose(purpose)
                .appliedAt(appliedAt)
                .disbursedAt(disbursedAt)
                .build();
    }

    /* ----------------------------- notifications ---------------------------- */

    private void seedNotifications() {
        notificationRepository.saveAll(List.of(
                notification("N-3001", "AUS-CIF-100234", "Credit alert",
                        "INR 96,000.00 credited to A/C ••••4521 via NEFT (Salary Credit).",
                        "SUCCESS", "PAYMENT", false, hoursAgo(1)),
                notification("N-3002", "AUS-CIF-100234", "Security alert",
                        "New login detected from Chrome on Windows (Bengaluru). Was this you?",
                        "WARNING", "SECURITY", false, hoursAgo(3)),
                notification("N-3003", "AUS-CIF-100234", "Debit alert",
                        "INR 3,499.00 debited via UPI towards Amazon.in Order #4821.",
                        "INFO", "PAYMENT", true, daysAgo(1)),
                notification("N-3004", "AUS-CIF-100234", "Loan EMI reminder",
                        "Home Loan EMI of INR 38,540.00 is due on 5th. Ensure sufficient balance.",
                        "WARNING", "LOAN", false, daysAgo(2)),
                notification("N-3005", "AUS-CIF-100234", "Beneficiary pending verification",
                        "Sunrise Interiors LLP is pending verification. Approve to enable transfers.",
                        "INFO", "INFO", true, daysAgo(12))
        ));
    }

    private Notification notification(String id, String customerId, String title, String message,
                                      String severity, String category, boolean read, Instant createdAt) {
        return Notification.builder()
                .id(id)
                .customerId(customerId)
                .title(title)
                .message(message)
                .severity(severity)
                .category(category)
                .read(read)
                .createdAt(createdAt)
                .build();
    }

    /* ---------------------------------- kyc --------------------------------- */

    private void seedKyc() {
        kycDocumentRepository.saveAll(List.of(
                kyc("K-6001", "AUS-CIF-100234", "PAN Card", "ABCDE1234F", "VERIFIED", daysAgo(420), daysAgo(418),
                        "Priya Nair", "Name and DOB matched with application."),
                kyc("K-6002", "AUS-CIF-100234", "Aadhaar", "XXXX XXXX 4521", "VERIFIED", daysAgo(420), daysAgo(417),
                        "Priya Nair", "Address proof verified."),
                kyc("K-6003", "AUS-CIF-100234", "Passport", "M1234567", "PENDING", daysAgo(3), null,
                        null, "Awaiting officer review."),
                kyc("K-6004", "AUS-CIF-100236", "PAN Card", "PQRSX6789L", "PENDING", daysAgo(2), null,
                        null, "Blurred image, re-upload requested."),
                kyc("K-6005", "AUS-CIF-100237", "Aadhaar", "XXXX XXXX 7788", "REJECTED", daysAgo(40), daysAgo(38),
                        "Vikram Desai", "Document mismatch with registered name.")
        ));
    }

    private KycDocument kyc(String id, String customerId, String docType, String docNumber, String status,
                            Instant uploadedAt, Instant verifiedAt, String verifiedBy, String remarks) {
        String fileName = docType.replaceAll("\\s+", "_").toLowerCase() + ".pdf";
        return KycDocument.builder()
                .id(id)
                .customerId(customerId)
                .docType(docType)
                .docNumber(docNumber)
                .fileName(fileName)
                .status(status)
                .uploadedAt(uploadedAt)
                .verifiedAt(verifiedAt)
                .verifiedBy(verifiedBy)
                .remarks(remarks)
                .build();
    }

    /* ------------------------------ fraud alerts ---------------------------- */

    private void seedFraudAlerts() {
        fraudAlertRepository.saveAll(List.of(
                fraud("F-8001", "AUS2612051004", "Sneha Kulkarni", "5010055667788", 189000, 92,
                        "Multiple high-value IMPS transfers within 10 minutes to a new beneficiary.",
                        "OPEN", hoursAgo(5)),
                fraud("F-8002", "AUS2612051032", "Mohammed Farhan", "5010033224455", 47000, 74,
                        "Login from a new device in a different city followed by immediate transfer.",
                        "REVIEWING", hoursAgo(9)),
                fraud("F-8003", "AUS2612041188", "David Fernandes", "6010011224466", 12000, 38,
                        "Velocity slightly above the customer baseline. Verified as genuine.",
                        "CLEARED", daysAgo(1).plus(2, ChronoUnit.HOURS))
        ));
    }

    private FraudAlert fraud(String id, String txnRef, String customerName, String accountNumber, double amount,
                             int riskScore, String reason, String status, Instant createdAt) {
        return FraudAlert.builder()
                .id(id)
                .txnRef(txnRef)
                .customerName(customerName)
                .accountNumber(accountNumber)
                .amount(amount)
                .riskScore(riskScore)
                .reason(reason)
                .status(status)
                .createdAt(createdAt)
                .build();
    }

    /* ------------------------------- audit logs ----------------------------- */

    private void seedAuditLogs() {
        auditLogRepository.saveAll(List.of(
                audit("AU-9001", "Arun Verma", "ADMIN", "SUSPENDED_ACCOUNT", "A-5005 (Sneha Kulkarni)",
                        "10.12.4.88", "HIGH", hoursAgo(6)),
                audit("AU-9002", "Priya Nair", "EMPLOYEE", "VERIFIED_KYC", "K-6002 (Rahul Sharma / Aadhaar)",
                        "10.12.7.21", "MEDIUM", hoursAgo(10)),
                audit("AU-9003", "System", "SYSTEM", "FRAUD_ALERT_RAISED", "F-8001 (Txn AUS2612051004)",
                        "127.0.0.1", "CRITICAL", hoursAgo(5)),
                audit("AU-9004", "Vikram Desai", "EMPLOYEE", "APPROVED_LOAN", "L-4003 (Ananya Iyer / Vehicle Loan)",
                        "10.12.7.34", "MEDIUM", hoursAgo(28)),
                audit("AU-9005", "Rahul Sharma", "CUSTOMER", "TRANSFER_INITIATED", "IMPS ₹15,000 -> Ananya Iyer",
                        "49.207.12.9", "LOW", hoursAgo(51)),
                audit("AU-9006", "Arun Verma", "ADMIN", "UPDATED_SYSTEM_SETTINGS", "Daily IMPS limit -> ₹2,00,000",
                        "10.12.4.88", "HIGH", hoursAgo(80))
        ));
    }

    private AuditLog audit(String id, String actor, String role, String action, String target,
                           String ip, String severity, Instant timestamp) {
        return AuditLog.builder()
                .id(id)
                .actor(actor)
                .role(role)
                .action(action)
                .target(target)
                .ip(ip)
                .severity(severity)
                .timestamp(timestamp)
                .build();
    }

    /* --------------------------------- settings ----------------------------- */

    private void seedSettings() {
        systemSettingsRepository.save(SystemSettings.builder()
                .id("GLOBAL")
                .dailyImpsLimit(200000)
                .dailyNeftLimit(1000000)
                .otpRequiredAbove(10000)
                .twoFactorEnabled(true)
                .maintenanceMode(false)
                .fraudAutoHoldScore(85)
                .build());
    }

    /* --------------------------------- helpers ------------------------------ */

    private static Instant daysAgo(long days) {
        return NOW.minus(days, ChronoUnit.DAYS);
    }

    private static Instant hoursAgo(long hours) {
        return NOW.minus(hours, ChronoUnit.HOURS);
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
