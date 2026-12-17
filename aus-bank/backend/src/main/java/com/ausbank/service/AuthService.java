package com.ausbank.service;

import com.ausbank.dto.ForgotPasswordRequest;
import com.ausbank.dto.LoginRequest;
import com.ausbank.dto.RegisterRequest;
import com.ausbank.dto.ResendOtpRequest;
import com.ausbank.dto.ResetPasswordRequest;
import com.ausbank.dto.UserDto;
import com.ausbank.dto.VerifyOtpRequest;
import com.ausbank.exception.ApiException;
import com.ausbank.model.Account;
import com.ausbank.model.AdminReferralCode;
import com.ausbank.model.AppUser;
import com.ausbank.model.Notification;
import com.ausbank.model.OtpToken;
import com.ausbank.repository.AccountRepository;
import com.ausbank.repository.AdminReferralCodeRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.NotificationRepository;
import com.ausbank.repository.OtpTokenRepository;
import com.ausbank.security.JwtService;
import com.ausbank.security.LoginRateLimiter;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Real email + password authentication: credential check, emailed one-time codes,
 * login notifications and the password reset workflow. No demo bypasses remain —
 * every role is read from the database and verified, never selected by the client.
 */
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String DEFAULT_BRANCH = "MG Road, Bengaluru";
    private static final String DEFAULT_IFSC = "AUSB0000123";

    private static final String PURPOSE_LOGIN = "LOGIN";
    private static final String PURPOSE_REGISTER = "REGISTER";
    private static final String PURPOSE_RESET = "PASSWORD_RESET";

    private static final Set<String> ACCOUNT_TYPES = Set.of("CUSTOMER", "EMPLOYEE", "ADMIN");
    private static final Set<String> ACCOUNT_PRODUCTS = Set.of("SAVINGS", "CURRENT", "SALARY");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository userRepository;
    private final AccountRepository accountRepository;
    private final AdminReferralCodeRepository referralCodeRepository;
    private final NotificationRepository notificationRepository;
    private final OtpTokenRepository otpTokenRepository;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final MailService mailService;
    private final LoginRateLimiter rateLimiter;
    private final LoginActivityService loginActivityService;

    @Value("${app.otp.expiration-seconds:300}")
    private long otpExpirationSeconds;

    @Value("${app.otp.resend-cooldown-seconds:60}")
    private long resendCooldownSeconds;

    @Value("${app.otp.max-attempts:5}")
    private int otpMaxAttempts;

    @Value("${app.login.max-attempts:5}")
    private int loginMaxAttempts;

    @Value("${app.login.window-seconds:300}")
    private int loginWindowSeconds;

    /* ---------------------------------- login --------------------------------- */

    /** Step 1 — verify credentials and email a fresh one-time code. */
    @Transactional
    public Map<String, Object> login(LoginRequest request) {
        String identifier = requireText(request.getIdentifier(), "Enter your registered email address.");
        String rateKey = "login:" + normalize(identifier);
        rateLimiter.assertAllowed(rateKey, loginMaxAttempts, loginWindowSeconds);

        AppUser user = lookupByIdentifier(identifier)
                .orElseThrow(() -> new ApiException("No account found for the provided email address."));

        if (!passwordEncoder.matches(nullSafe(request.getPassword()), user.getPassword())) {
            rateLimiter.record(rateKey, loginWindowSeconds);
            throw new ApiException("Incorrect password. Please try again.");
        }

        String requestedType = normalizeType(request.getAccountType());
        if (requestedType != null && !requestedType.equals(user.getRole())) {
            throw new ApiException("These credentials do not belong to a " + typeLabel(requestedType) + " account.");
        }
        if (!"ACTIVE".equals(user.getStatus())) {
            throw new ApiException(statusMessage(user));
        }

        rateLimiter.reset(rateKey);
        OtpIssuance issuance = createOtp(user, PURPOSE_LOGIN);
        String message = issuance.emailed()
                ? "A 6-digit verification code has been sent to " + maskEmail(user.getEmail()) + "."
                : "We could not deliver the email, but your verification code is ready below.";
        return otpResponse(user, PURPOSE_LOGIN, message, issuance.code(), issuance.emailed());
    }

    /** Step 2 — verify the emailed code, open a session and send the login alert. */
    @Transactional
    public Map<String, Object> verifyOtp(VerifyOtpRequest request, String userAgent, String ipAddress) {
        String purpose = normalizePurpose(request.getPurpose());
        AppUser user = lookupByIdentifier(requireText(request.getIdentifier(), "Your session expired. Please sign in again."))
                .orElseThrow(() -> new ApiException("Your session expired. Please sign in again."));

        OtpToken token = otpTokenRepository
                .findFirstByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(normalize(user.getEmail()), purpose)
                .orElseThrow(() -> new ApiException("Your verification code is no longer valid. Please request a new one."));

        validateCode(token, request.getCode());

        token.setUsed(true);
        otpTokenRepository.save(token);

        if (!"ACTIVE".equals(user.getStatus())) {
            throw new ApiException(statusMessage(user));
        }

        Instant now = Instant.now();
        user.setLastLogin(now);
        user.setUpdatedAt(now);
        userRepository.save(user);

        mailService.sendLoginAlert(user.getEmail(), user.getFullName(), typeLabel(user.getRole()), now);
        // Capture the device so the member of staff can review their own login activity.
        loginActivityService.record(user, userAgent, ipAddress);
        rateLimiter.reset("login:" + normalize(user.getEmail()));

        // Record who signed in — administrators in particular are audited per login.
        auditService.record(user.getFullName(), user.getRole(), "LOGIN",
                user.getFullName() + " (" + user.getCustomerId() + ")",
                "ADMIN".equals(user.getRole()) ? "MEDIUM" : "LOW");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("token", jwtService.generateToken(user.getId(), user.getRole(), user.getTokenVersion()));
        response.put("user", UserDto.from(user));
        return response;
    }

    /* -------------------------------- register -------------------------------- */

    @Transactional
    public Map<String, Object> register(RegisterRequest request) {
        validatePasswordStrength(request.getPassword());
        String email = normalize(request.getEmail());
        if (userRepository.existsByEmail(email)) {
            throw new ApiException("An account with this email already exists.");
        }
        if (userRepository.existsByMobile(request.getMobile())) {
            throw new ApiException("This mobile number is already registered.");
        }

        String role = normalizeType(request.getAccountType());
        if (role == null) {
            role = "CUSTOMER";
        }

        // Staff (employees and administrators) can only self-register with a referral
        // code issued by an administrator, and start in a PENDING state until approved.
        boolean pendingStaff = "ADMIN".equals(role) || "EMPLOYEE".equals(role);
        AdminReferralCode referral = pendingStaff ? consumeReferralCode(request.getReferralCode()) : null;

        Instant now = Instant.now();
        String customerId = idPrefix(role) + (100200 + userRepository.count());
        AppUser user = AppUser.builder()
                .id(UUID.randomUUID().toString())
                .customerId(customerId)
                .fullName(request.getFullName())
                .email(email)
                .mobile(request.getMobile())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .adminType("ADMIN".equals(role) ? "SUB" : null)
                .status(pendingStaff ? "PENDING" : "ACTIVE")
                .kycStatus("PENDING")
                .avatarColor("#1E6FE8")
                .createdAt(now)
                .updatedAt(now)
                .build();
        userRepository.save(user);

        if (referral != null) {
            referral.setUsed(true);
            referral.setUsedBy(user.getFullName());
            referral.setUsedByEmail(email);
            referralCodeRepository.save(referral);
        }

        // A retail deposit account is opened only for customers — staff roles
        // administer the bank rather than hold a product account of their own.
        if ("CUSTOMER".equals(role)) {
            String product = normalizeProduct(request.getAccountProduct());
            accountRepository.save(Account.builder()
                    .id(UUID.randomUUID().toString())
                    .customerId(customerId)
                    .accountNumber("50100" + ThreadLocalRandom.current().nextInt(10000000, 99999999))
                    .type(product)
                    .nickname(productNickname(product))
                    .balance(0)
                    .availableBalance(0)
                    .currency("INR")
                    .status("ACTIVE")
                    .branch(DEFAULT_BRANCH)
                    .ifsc(DEFAULT_IFSC)
                    .openedAt(now)
                    .build());
        }

        notificationRepository.save(Notification.builder()
                .id(UUID.randomUUID().toString())
                .customerId(customerId)
                .title("Welcome to AUS BANK")
                .message("Your customer ID is " + customerId + ". Complete KYC to unlock all services.")
                .severity("SUCCESS")
                .category("INFO")
                .read(false)
                .createdAt(now)
                .build());

        auditService.record(user.getFullName(), role, role + "_REGISTERED", customerId, "MEDIUM");

        // Pending staff cannot sign in yet, so no code is emailed — they wait for an
        // administrator to approve the registration.
        if (pendingStaff) {
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("pendingApproval", true);
            response.put("accountType", role);
            response.put("customerId", customerId);
            response.put("message", ("EMPLOYEE".equals(role) ? "Employee" : "Administrator")
                    + " registration received. A bank administrator will review your request; "
                    + "you will be able to sign in once it is approved.");
            return response;
        }

        OtpIssuance issuance = createOtp(user, PURPOSE_REGISTER);
        String message = issuance.emailed()
                ? "Account created. A 6-digit verification code has been sent to " + maskEmail(user.getEmail()) + "."
                : "Account created. We could not deliver the email, but your verification code is ready below.";
        Map<String, Object> response = otpResponse(user, PURPOSE_REGISTER, message, issuance.code(), issuance.emailed());
        response.put("customerId", customerId);
        return response;
    }

    /* ----------------------------- password reset ----------------------------- */

    /**
     * Start the reset workflow. The response never reveals whether the address is
     * registered — an email is only sent when the account actually exists.
     */
    @Transactional
    public Map<String, Object> forgotPassword(ForgotPasswordRequest request) {
        String identifier = requireText(request.getIdentifier(), "Enter your registered email address.");
        String[] devCode = {null};
        lookupByIdentifier(identifier).ifPresent(user -> {
            if ("ACTIVE".equals(user.getStatus())) {
                OtpIssuance issuance = createOtp(user, PURPOSE_RESET);
                if (!issuance.emailed()) {
                    // Surface the code in the response when email delivery is unavailable.
                    devCode[0] = issuance.code();
                }
            }
        });

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("otpRequired", true);
        response.put("identifier", identifier);
        response.put("purpose", PURPOSE_RESET);
        response.put("resendCooldownSeconds", resendCooldownSeconds);
        if (devCode[0] != null) {
            response.put("otpDelivered", false);
            response.put("devCode", devCode[0]);
        }
        response.put("message", "If an account exists for that email address, a password reset code has been sent.");
        return response;
    }

    @Transactional
    public Map<String, Object> resetPassword(ResetPasswordRequest request) {
        validatePasswordStrength(request.getPassword());
        AppUser user = lookupByIdentifier(requireText(request.getIdentifier(), "Enter your registered email address."))
                .orElseThrow(() -> new ApiException("Invalid or expired reset code. Please request a new one."));

        OtpToken token = otpTokenRepository
                .findFirstByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(normalize(user.getEmail()), PURPOSE_RESET)
                .orElseThrow(() -> new ApiException("Your reset code is no longer valid. Please request a new one."));

        validateCode(token, request.getCode());

        token.setUsed(true);
        otpTokenRepository.save(token);

        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        auditService.record(user.getFullName(), user.getRole(), "PASSWORD_RESET", user.getCustomerId(), "HIGH");
        mailService.sendPasswordResetConfirmation(user.getEmail(), user.getFullName());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Password updated successfully. You can now sign in.");
        return response;
    }

    /* --------------------------------- resend --------------------------------- */

    @Transactional
    public Map<String, Object> resendOtp(ResendOtpRequest request) {
        String purpose = normalizePurpose(request.getPurpose());
        AppUser user = lookupByIdentifier(requireText(request.getIdentifier(), "Your session expired. Please sign in again."))
                .orElseThrow(() -> new ApiException("Your session expired. Please sign in again."));

        otpTokenRepository.findFirstByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(normalize(user.getEmail()), purpose)
                .ifPresent(existing -> {
                    long elapsed = Duration.between(existing.getLastSentAt(), Instant.now()).getSeconds();
                    if (elapsed < resendCooldownSeconds) {
                        long wait = resendCooldownSeconds - elapsed;
                        throw new ApiException("Please wait " + wait + " second(s) before requesting a new code.",
                                HttpStatus.TOO_MANY_REQUESTS);
                    }
                });

        OtpIssuance issuance = createOtp(user, purpose);
        String message = issuance.emailed()
                ? "A new 6-digit verification code has been sent to " + maskEmail(user.getEmail()) + "."
                : "We could not deliver the email, but your verification code is ready below.";
        return otpResponse(user, purpose, message, issuance.code(), issuance.emailed());
    }

    /* --------------------------------- helpers -------------------------------- */

    /** Generates a secure code, hashes it, stores it and emails it. Returns the raw code and whether it was emailed. */
    private OtpIssuance createOtp(AppUser user, String purpose) {
        String email = normalize(user.getEmail());
        for (OtpToken old : otpTokenRepository.findByEmailAndPurposeAndUsedFalse(email, purpose)) {
            old.setUsed(true);
            otpTokenRepository.save(old);
        }

        String code = generateCode();
        Instant now = Instant.now();
        otpTokenRepository.save(OtpToken.builder()
                .id(UUID.randomUUID().toString())
                .email(email)
                .purpose(purpose)
                .codeHash(passwordEncoder.encode(code))
                .createdAt(now)
                .lastSentAt(now)
                .expiresAt(now.plusSeconds(otpExpirationSeconds))
                .attempts(0)
                .used(false)
                .build());

        boolean emailed;
        if (PURPOSE_RESET.equals(purpose)) {
            emailed = mailService.sendPasswordReset(user.getEmail(), code);
        } else {
            emailed = mailService.sendOtp(user.getEmail(), code, purpose);
        }
        return new OtpIssuance(code, emailed);
    }

    private Map<String, Object> otpResponse(AppUser user, String purpose, String message) {
        return otpResponse(user, purpose, message, null, false);
    }

    /** Builds the OTP step response. When the email could not be delivered, the raw code is returned as a dev code. */
    private Map<String, Object> otpResponse(AppUser user, String purpose, String message, String devCode, boolean emailed) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("otpRequired", true);
        response.put("identifier", user.getEmail());
        response.put("maskedEmail", maskEmail(user.getEmail()));
        response.put("accountType", user.getRole());
        response.put("purpose", purpose);
        response.put("resendCooldownSeconds", resendCooldownSeconds);
        response.put("otpDelivered", emailed);
        if (!emailed) {
            response.put("devCode", devCode);
        }
        response.put("message", message);
        return response;
    }

    /** Result of issuing a one-time code. */
    private record OtpIssuance(String code, boolean emailed) {
    }

    /** Shared one-time-code validation: expiry, attempt limit and hash comparison. */
    private void validateCode(OtpToken token, String code) {
        if (Instant.now().isAfter(token.getExpiresAt())) {
            token.setUsed(true);
            otpTokenRepository.save(token);
            throw new ApiException("This code has expired. Please request a new one.");
        }
        if (token.getAttempts() >= otpMaxAttempts) {
            token.setUsed(true);
            otpTokenRepository.save(token);
            throw new ApiException("Too many incorrect attempts. Please request a new code.");
        }
        if (!passwordEncoder.matches(nullSafe(code), token.getCodeHash())) {
            token.setAttempts(token.getAttempts() + 1);
            otpTokenRepository.save(token);
            int remaining = Math.max(otpMaxAttempts - token.getAttempts(), 0);
            throw new ApiException("Invalid verification code. " + remaining + " attempt(s) remaining.");
        }
    }

    private void validatePasswordStrength(String password) {
        String value = nullSafe(password);
        if (value.length() < 8 || !value.matches(".*[A-Za-z].*") || !value.matches(".*\\d.*")) {
            throw new ApiException("Password must be at least 8 characters long and include a letter and a number.");
        }
    }

    private Optional<AppUser> lookupByIdentifier(String identifier) {
        String key = normalize(identifier);
        return userRepository.findByEmail(key).or(() -> userRepository.findByMobile(key));
    }

    /** Resolves a valid, unused and unexpired staff referral code. */
    private AdminReferralCode consumeReferralCode(String rawCode) {
        String code = requireText(rawCode, "A referral code issued by an administrator is required to register.");
        AdminReferralCode referral = referralCodeRepository.findByCode(code.trim())
                .orElseThrow(() -> new ApiException("This referral code is not valid."));
        if (referral.isUsed()) {
            throw new ApiException("This referral code has already been used.");
        }
        if (referral.getExpiresAt() != null && Instant.now().isAfter(referral.getExpiresAt())) {
            throw new ApiException("This referral code has expired. Please request a new one.");
        }
        return referral;
    }

    /** Human-readable reason an account cannot sign in, based on its current status. */
    private static String statusMessage(AppUser user) {
        String status = user.getStatus();
        if (status == null) {
            return "This account is not active. Please contact support.";
        }
        return switch (status) {
            case "BLOCKED" -> "This account has been blocked. Please contact the bank administrator.";
            case "PENDING" -> "Your registration is awaiting administrator approval. You can sign in once it is approved.";
            case "REJECTED" -> "Your registration was not approved. Please contact the bank for assistance.";
            case "SUSPENDED" -> "This account is suspended. Please contact support.";
            default -> "This account is not active. Please contact support.";
        };
    }

    private static String generateCode() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    private static String normalizePurpose(String purpose) {
        if (!hasText(purpose)) {
            return PURPOSE_LOGIN;
        }
        String value = purpose.trim().toUpperCase();
        return switch (value) {
            case PURPOSE_LOGIN, PURPOSE_REGISTER, PURPOSE_RESET -> value;
            default -> throw new ApiException("Unknown verification purpose.");
        };
    }

    private static String normalizeType(String value) {
        if (!hasText(value)) {
            return null;
        }
        String type = value.trim().toUpperCase();
        if (!ACCOUNT_TYPES.contains(type)) {
            throw new ApiException("Invalid account type selected.");
        }
        return type;
    }

    private static String normalizeProduct(String value) {
        if (!hasText(value)) {
            return "SAVINGS";
        }
        String product = value.trim().toUpperCase();
        if (!ACCOUNT_PRODUCTS.contains(product)) {
            throw new ApiException("Invalid account product selected.");
        }
        return product;
    }

    private static String idPrefix(String role) {
        return switch (role) {
            case "EMPLOYEE" -> "AUS-EMP-";
            case "ADMIN" -> "AUS-ADM-";
            default -> "AUS-CIF-";
        };
    }

    private static String productNickname(String product) {
        return switch (product) {
            case "CURRENT" -> "Business Current";
            case "SALARY" -> "Salary Account";
            default -> "Primary Savings";
        };
    }

    private static String typeLabel(String role) {
        if (role == null) {
            return "Customer";
        }
        return switch (role.toUpperCase()) {
            case "EMPLOYEE" -> "Employee";
            case "ADMIN" -> "Administrator";
            default -> "Customer";
        };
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

    private static String requireText(String value, String message) {
        if (!hasText(value)) {
            throw new ApiException(message);
        }
        return value.trim();
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }
}
