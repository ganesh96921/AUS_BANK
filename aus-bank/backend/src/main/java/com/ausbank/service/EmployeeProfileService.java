package com.ausbank.service;

import com.ausbank.dto.EmployeeProfileDto;
import com.ausbank.dto.EmployeeProfileUpdateRequest;
import com.ausbank.dto.LoginActivityDto;
import com.ausbank.dto.PasswordChangeRequest;
import com.ausbank.dto.SecuritySettingsRequest;
import com.ausbank.dto.SensitiveChangeConfirmRequest;
import com.ausbank.dto.SensitiveChangeRequest;
import com.ausbank.exception.ApiException;
import com.ausbank.model.AppUser;
import com.ausbank.model.LoginActivity;
import com.ausbank.model.OtpToken;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.LoginActivityRepository;
import com.ausbank.repository.OtpTokenRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * The staff member's own profile: personal details they may edit, employment
 * details they may only view, verified changes for sensitive fields, password and
 * security preferences, plus the login activity that backs the security views.
 * <p>
 * Every read and write is scoped to the JWT identity — a member of staff can only
 * ever see and change their own record.
 */
@Service
@RequiredArgsConstructor
public class EmployeeProfileService {

    private static final String PURPOSE_PROFILE_CHANGE = "PROFILE_CHANGE";
    private static final Set<String> GENDERS = Set.of("MALE", "FEMALE", "OTHER");
    private static final long SESSION_WINDOW_HOURS = 24;
    /** Guard rail for the profile photo data URL (roughly a 300 KB image). */
    private static final int MAX_PHOTO_CHARS = 500_000;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository userRepository;
    private final OtpTokenRepository otpTokenRepository;
    private final LoginActivityRepository loginActivityRepository;
    private final PasswordEncoder passwordEncoder;
    private final MailService mailService;
    private final AuditService auditService;

    @Value("${app.otp.expiration-seconds:300}")
    private long otpExpirationSeconds;

    @Value("${app.otp.max-attempts:5}")
    private int otpMaxAttempts;

    @Value("${app.otp.resend-cooldown-seconds:60}")
    private long resendCooldownSeconds;

    /* --------------------------------- read ---------------------------------- */

    public EmployeeProfileDto getProfile(String userId) {
        return EmployeeProfileDto.from(requireEmployee(userId));
    }

    /** Login history, active sessions and registered devices derived from real sign-ins. */
    public Map<String, Object> securityOverview(String userId) {
        requireEmployee(userId);
        List<LoginActivity> recent = loginActivityRepository.findByUserIdOrderByLoginAtDesc(userId);

        List<LoginActivityDto> history = recent.stream().limit(50).map(LoginActivityDto::from).toList();

        Instant cutoff = Instant.now().minus(SESSION_WINDOW_HOURS, ChronoUnit.HOURS);
        List<Map<String, Object>> activeSessions = new ArrayList<>();
        boolean mostRecent = true;
        for (LoginActivity activity : recent) {
            // The newest sign-in is this session; earlier signs-ins in the window are still live.
            boolean withinWindow = activity.getLoginAt() != null && !activity.getLoginAt().isBefore(cutoff);
            if (!withinWindow && !mostRecent) {
                continue;
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", activity.getId());
            row.put("device", activity.getDeviceLabel());
            row.put("ipAddress", activity.getIpAddress());
            row.put("loginAt", activity.getLoginAt());
            row.put("current", mostRecent);
            activeSessions.add(row);
            mostRecent = false;
        }

        // Registered devices: one entry per distinct device, most recently seen first.
        Map<String, Map<String, Object>> devices = new LinkedHashMap<>();
        for (LoginActivity activity : recent) {
            String key = activity.getDeviceLabel() == null ? "Unknown device" : activity.getDeviceLabel();
            Map<String, Object> device = devices.get(key);
            if (device == null) {
                device = new LinkedHashMap<>();
                device.put("device", key);
                device.put("browser", activity.getBrowser());
                device.put("os", activity.getOs());
                device.put("ipAddress", activity.getIpAddress());
                device.put("lastSeen", activity.getLoginAt());
                device.put("count", 1);
                devices.put(key, device);
            } else {
                device.put("count", ((Integer) device.get("count")) + 1);
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("loginHistory", history);
        response.put("activeSessions", activeSessions);
        response.put("registeredDevices", new ArrayList<>(devices.values()));
        return response;
    }

    /* -------------------------------- update --------------------------------- */

    @Transactional
    public EmployeeProfileDto updateProfile(String userId, EmployeeProfileUpdateRequest request) {
        AppUser user = requireEmployee(userId);

        String fullName = trim(request.getFullName());
        if (fullName.isEmpty()) {
            throw new ApiException("Full name is required.");
        }

        String gender = normalizeGender(request.getGender());

        String dob = trim(request.getDateOfBirth());
        if (!dob.isEmpty() && !dob.matches("\\d{4}-\\d{2}-\\d{2}")) {
            throw new ApiException("Enter the date of birth as yyyy-MM-dd.");
        }

        String pin = trim(request.getPinCode());
        if (!pin.isEmpty() && !pin.matches("\\d{4,6}")) {
            throw new ApiException("Enter a valid postal code.");
        }

        String emergencyPhone = trim(request.getEmergencyContactPhone());
        if (!emergencyPhone.isEmpty() && emergencyPhone.replaceAll("\\D", "").length() < 10) {
            throw new ApiException("Enter a valid emergency contact number.");
        }

        // A null photo means "leave unchanged"; an empty string intentionally clears it.
        if (request.getProfilePhotoUrl() != null) {
            String photo = trim(request.getProfilePhotoUrl());
            if (photo.length() > MAX_PHOTO_CHARS) {
                throw new ApiException("The selected photo is too large. Please choose an image under 300 KB.");
            }
            user.setProfilePhotoUrl(photo.isEmpty() ? null : photo);
        }

        user.setFullName(fullName);
        user.setGender(gender);
        user.setDateOfBirth(dob);
        user.setAddress(trim(request.getAddress()));
        user.setCity(trim(request.getCity()));
        user.setState(trim(request.getState()));
        user.setPinCode(pin);
        user.setEmergencyContactName(trim(request.getEmergencyContactName()));
        user.setEmergencyContactPhone(emergencyPhone);
        user.setEmergencyContactRelation(trim(request.getEmergencyContactRelation()));
        user.setUpdatedAt(Instant.now());

        AppUser saved = userRepository.save(user);
        auditService.record(saved.getFullName(), saved.getRole(),
                "EMPLOYEE_PROFILE_UPDATED", saved.getCustomerId(), "LOW");
        return EmployeeProfileDto.from(saved);
    }

    /* -------------------------- sensitive field changes ----------------------- */

    /** Sends a one-time code to the employee's registered email to authorise a change. */
    @Transactional
    public Map<String, Object> requestContactChange(String userId, SensitiveChangeRequest request) {
        AppUser user = requireEmployee(userId);
        String field = normalizeField(request.getField());
        String value = validateNewValue(field, request.getValue(), user);

        OtpIssuance issuance = issueCode(user);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("otpRequired", true);
        response.put("field", field);
        response.put("value", value);
        response.put("maskedEmail", maskEmail(user.getEmail()));
        response.put("purpose", PURPOSE_PROFILE_CHANGE);
        response.put("resendCooldownSeconds", resendCooldownSeconds);
        response.put("otpDelivered", issuance.emailed());
        if (!issuance.emailed()) {
            response.put("devCode", issuance.code());
        }
        response.put("message", issuance.emailed()
                ? "A 6-digit confirmation code has been sent to " + maskEmail(user.getEmail()) + "."
                : "We could not deliver the email, but your confirmation code is ready below.");
        return response;
    }

    /** Applies a sensitive change once the emailed code is verified. */
    @Transactional
    public EmployeeProfileDto confirmContactChange(String userId, SensitiveChangeConfirmRequest request) {
        AppUser user = requireEmployee(userId);
        String field = normalizeField(request.getField());
        String value = validateNewValue(field, request.getValue(), user);

        OtpToken token = otpTokenRepository
                .findFirstByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(normalize(user.getEmail()), PURPOSE_PROFILE_CHANGE)
                .orElseThrow(() -> new ApiException("Your confirmation code is no longer valid. Please start again."));

        validateCode(token, request.getCode());
        token.setUsed(true);
        otpTokenRepository.save(token);

        if ("EMAIL".equals(field)) {
            user.setEmail(value);
        } else {
            user.setMobile(value);
        }
        user.setUpdatedAt(Instant.now());
        AppUser saved = userRepository.save(user);

        auditService.record(saved.getFullName(), saved.getRole(),
                "EMPLOYEE_" + field + "_CHANGED", saved.getCustomerId(), "HIGH");
        return EmployeeProfileDto.from(saved);
    }

    /* ------------------------------- security -------------------------------- */

    @Transactional
    public Map<String, Object> changePassword(String userId, PasswordChangeRequest request) {
        AppUser user = requireEmployee(userId);

        String current = request.getCurrentPassword() == null ? "" : request.getCurrentPassword();
        if (!passwordEncoder.matches(current, user.getPassword())) {
            throw new ApiException("Your current password is incorrect.");
        }

        String next = request.getNewPassword() == null ? "" : request.getNewPassword();
        if (next.length() < 8 || !next.matches(".*[A-Za-z].*") || !next.matches(".*\\d.*")) {
            throw new ApiException("Password must be at least 8 characters long and include a letter and a number.");
        }
        if (passwordEncoder.matches(next, user.getPassword())) {
            throw new ApiException("Choose a password you have not used before.");
        }

        user.setPassword(passwordEncoder.encode(next));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        auditService.record(user.getFullName(), user.getRole(),
                "EMPLOYEE_PASSWORD_CHANGED", user.getCustomerId(), "HIGH");
        mailService.sendPasswordResetConfirmation(user.getEmail(), user.getFullName());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", "Password changed successfully.");
        return response;
    }

    @Transactional
    public EmployeeProfileDto updateSecuritySettings(String userId, SecuritySettingsRequest request) {
        AppUser user = requireEmployee(userId);
        if (request.getTwoFactorEnabled() != null) {
            user.setTwoFactorEnabled(request.getTwoFactorEnabled());
        }
        if (request.getLoginAlertsEnabled() != null) {
            user.setLoginAlertsEnabled(request.getLoginAlertsEnabled());
        }
        user.setUpdatedAt(Instant.now());

        AppUser saved = userRepository.save(user);
        auditService.record(saved.getFullName(), saved.getRole(),
                "EMPLOYEE_SECURITY_SETTINGS_UPDATED", saved.getCustomerId(), "MEDIUM");
        return EmployeeProfileDto.from(saved);
    }

    /* -------------------------------- helpers -------------------------------- */

    private AppUser requireEmployee(String userId) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException("Your session expired. Please sign in again."));
        if (!"EMPLOYEE".equals(user.getRole())) {
            throw new ApiException("This profile is only available to bank staff.");
        }
        return user;
    }

    private String validateNewValue(String field, String raw, AppUser user) {
        String value = trim(raw);
        if (value.isEmpty()) {
            throw new ApiException("EMAIL".equals(field)
                    ? "Enter the new email address."
                    : "Enter the new mobile number.");
        }
        if ("EMAIL".equals(field)) {
            String email = value.toLowerCase();
            if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ApiException("Enter a valid email address.");
            }
            if (email.equalsIgnoreCase(user.getEmail())) {
                throw new ApiException("This is already your registered email address.");
            }
            userRepository.findByEmail(email).ifPresent(other -> {
                throw new ApiException("This email address is already in use.");
            });
            return email;
        }
        if (value.replaceAll("\\D", "").length() < 10) {
            throw new ApiException("Enter a valid mobile number.");
        }
        if (value.equals(user.getMobile())) {
            throw new ApiException("This is already your registered mobile number.");
        }
        userRepository.findByMobile(value).ifPresent(other -> {
            throw new ApiException("This mobile number is already in use.");
        });
        return value;
    }

    private OtpIssuance issueCode(AppUser user) {
        String email = normalize(user.getEmail());
        for (OtpToken old : otpTokenRepository.findByEmailAndPurposeAndUsedFalse(email, PURPOSE_PROFILE_CHANGE)) {
            old.setUsed(true);
            otpTokenRepository.save(old);
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        Instant now = Instant.now();
        otpTokenRepository.save(OtpToken.builder()
                .id(UUID.randomUUID().toString())
                .email(email)
                .purpose(PURPOSE_PROFILE_CHANGE)
                .codeHash(passwordEncoder.encode(code))
                .createdAt(now)
                .lastSentAt(now)
                .expiresAt(now.plusSeconds(otpExpirationSeconds))
                .attempts(0)
                .used(false)
                .build());

        boolean emailed = mailService.sendOtp(user.getEmail(), code, PURPOSE_PROFILE_CHANGE);
        return new OtpIssuance(code, emailed);
    }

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
        if (!passwordEncoder.matches(code == null ? "" : code, token.getCodeHash())) {
            token.setAttempts(token.getAttempts() + 1);
            otpTokenRepository.save(token);
            int remaining = Math.max(otpMaxAttempts - token.getAttempts(), 0);
            throw new ApiException("Invalid verification code. " + remaining + " attempt(s) remaining.");
        }
    }

    private static String normalizeField(String raw) {
        String field = raw == null ? "" : raw.trim().toUpperCase();
        if (!"MOBILE".equals(field) && !"EMAIL".equals(field)) {
            throw new ApiException("Unsupported change request.");
        }
        return field;
    }

    private static String normalizeGender(String raw) {
        String value = trim(raw);
        if (value.isEmpty()) {
            return null;
        }
        String gender = value.toUpperCase();
        if (!GENDERS.contains(gender)) {
            throw new ApiException("Select a valid gender.");
        }
        return gender;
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

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    /** Result of issuing a one-time code. */
    private record OtpIssuance(String code, boolean emailed) {
    }
}
