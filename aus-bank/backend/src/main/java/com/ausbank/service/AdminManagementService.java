package com.ausbank.service;

import com.ausbank.dto.AdminDto;
import com.ausbank.dto.ApproveAdminRequest;
import com.ausbank.dto.BlockAdminRequest;
import com.ausbank.dto.CreateReferralCodeRequest;
import com.ausbank.dto.ReferralCodeDto;
import com.ausbank.dto.RejectAdminRequest;
import com.ausbank.exception.ApiException;
import com.ausbank.model.AdminReferralCode;
import com.ausbank.model.AppUser;
import com.ausbank.model.AuditLog;
import com.ausbank.repository.AdminReferralCodeRepository;
import com.ausbank.repository.AppUserRepository;
import com.ausbank.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Administrator lifecycle management performed by the Main (SUPER) Administrator:
 * reviewing registration requests, approving or rejecting them, blocking and
 * unblocking Sub Administrators (with live-session revocation) and issuing the
 * single-use referral codes that authorise a Sub Administrator to register.
 */
@Service
@RequiredArgsConstructor
public class AdminManagementService {

    private static final String ADMIN = "ADMIN";
    private static final String SUPER = "SUPER";
    private static final String SUB = "SUB";
    private static final String PENDING = "PENDING";
    private static final String ACTIVE = "ACTIVE";
    private static final String BLOCKED = "BLOCKED";
    private static final String REJECTED = "REJECTED";
    private static final int DEFAULT_EXPIRY_DAYS = 7;

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository userRepository;
    private final AdminReferralCodeRepository referralCodeRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;

    /* --------------------------------- lists --------------------------------- */

    public List<AdminDto> administrators() {
        return userRepository.findByRoleOrderByCreatedAtAsc(ADMIN).stream()
                .map(AdminDto::from)
                .toList();
    }

    public AdminDto administrator(String id) {
        return AdminDto.from(requireAdmin(id));
    }

    /** Login, approval, blocking and unblocking history for a single administrator. */
    public List<Map<String, Object>> history(String id) {
        AppUser admin = requireAdmin(id);
        String key = admin.getCustomerId();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (AuditLog log : auditLogRepository.findAllByOrderByTimestampDesc()) {
            if (key != null && log.getTarget() != null && log.getTarget().contains(key)) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("id", log.getId());
                row.put("action", log.getAction());
                row.put("target", log.getTarget());
                row.put("severity", log.getSeverity());
                row.put("ip", log.getIp());
                row.put("timestamp", log.getTimestamp());
                rows.add(row);
            }
        }
        return rows;
    }

    /* ------------------------------- decisions ------------------------------- */

    @Transactional
    public AdminDto approve(String id, ApproveAdminRequest request) {
        AppUser actor = requireSuperAdmin();
        AppUser admin = requireAdmin(id);
        if (!PENDING.equals(admin.getStatus())) {
            throw new ApiException("Only a registration that is awaiting approval can be approved.");
        }
        List<String> permissions = request == null ? List.of() : nullSafePermissions(request.getPermissions());
        admin.setAdminType(SUB);
        admin.setStatus(ACTIVE);
        admin.setPermissions(String.join(",", permissions));
        admin.setUpdatedAt(Instant.now());
        userRepository.save(admin);

        auditService.record(actor.getFullName(), ADMIN, "ADMIN_APPROVED",
                label(admin) + (permissions.isEmpty() ? "" : " / " + String.join(", ", permissions)), "HIGH");
        return AdminDto.from(admin);
    }

    @Transactional
    public AdminDto reject(String id, RejectAdminRequest request) {
        AppUser actor = requireSuperAdmin();
        AppUser admin = requireAdmin(id);
        if (!PENDING.equals(admin.getStatus())) {
            throw new ApiException("Only a registration that is awaiting approval can be rejected.");
        }
        admin.setStatus(REJECTED);
        admin.setUpdatedAt(Instant.now());
        userRepository.save(admin);

        String reason = request == null ? null : trimToNull(request.getReason());
        auditService.record(actor.getFullName(), ADMIN, "ADMIN_REJECTED",
                label(admin) + (reason == null ? "" : " / " + reason), "HIGH");
        return AdminDto.from(admin);
    }

    @Transactional
    public AdminDto block(String id, BlockAdminRequest request) {
        AppUser actor = requireSuperAdmin();
        AppUser admin = requireAdmin(id);
        if (SUPER.equals(admin.getAdminType())) {
            throw new ApiException("The Main Administrator cannot be blocked.", HttpStatus.FORBIDDEN);
        }
        if (admin.getId().equals(actor.getId())) {
            throw new ApiException("You cannot block your own account.", HttpStatus.FORBIDDEN);
        }
        if (BLOCKED.equals(admin.getStatus())) {
            throw new ApiException("This administrator is already blocked.");
        }
        Instant now = Instant.now();
        admin.setStatus(BLOCKED);
        admin.setBlockedBy(label(actor));
        admin.setBlockedAt(now);
        admin.setBlockingReason(request == null ? null : trimToNull(request.getReason()));
        admin.setBlockingRemarks(request == null ? null : trimToNull(request.getRemarks()));
        // Bump the token version so every live session is revoked immediately.
        admin.setTokenVersion(admin.getTokenVersion() + 1);
        admin.setUpdatedAt(now);
        userRepository.save(admin);

        auditService.record(actor.getFullName(), ADMIN, "ADMIN_BLOCKED",
                label(admin) + (admin.getBlockingReason() == null ? "" : " / " + admin.getBlockingReason()), "CRITICAL");
        return AdminDto.from(admin);
    }

    @Transactional
    public AdminDto unblock(String id) {
        AppUser actor = requireSuperAdmin();
        AppUser admin = requireAdmin(id);
        if (!BLOCKED.equals(admin.getStatus())) {
            throw new ApiException("This administrator is not currently blocked.");
        }
        Instant now = Instant.now();
        admin.setStatus(ACTIVE);
        admin.setUnblockedBy(label(actor));
        admin.setUnblockedAt(now);
        admin.setUpdatedAt(now);
        userRepository.save(admin);

        auditService.record(actor.getFullName(), ADMIN, "ADMIN_UNBLOCKED", label(admin), "HIGH");
        return AdminDto.from(admin);
    }

    /* ----------------------------- referral codes ---------------------------- */

    public List<ReferralCodeDto> referralCodes() {
        return referralCodeRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(ReferralCodeDto::from)
                .toList();
    }

    @Transactional
    public ReferralCodeDto createReferralCode(CreateReferralCodeRequest request) {
        AppUser actor = requireSuperAdmin();
        int days = request == null || request.getExpiryDays() == null ? DEFAULT_EXPIRY_DAYS : request.getExpiryDays();
        if (days <= 0 || days > 90) {
            throw new ApiException("Expiry must be between 1 and 90 days.");
        }
        Instant now = Instant.now();
        AdminReferralCode code = AdminReferralCode.builder()
                .id(UUID.randomUUID().toString())
                .code(generateUniqueCode())
                .createdBy(actor.getFullName())
                .createdById(actor.getCustomerId())
                .createdAt(now)
                .expiresAt(now.plus(days, ChronoUnit.DAYS))
                .used(false)
                .build();
        referralCodeRepository.save(code);

        auditService.record(actor.getFullName(), ADMIN, "REFERRAL_CODE_ISSUED", code.getCode(), "MEDIUM");
        return ReferralCodeDto.from(code);
    }

    /* -------------------------------- helpers -------------------------------- */

    private AppUser requireAdmin(String id) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException("Administrator not found.", HttpStatus.NOT_FOUND));
        if (!ADMIN.equals(user.getRole())) {
            throw new ApiException("Administrator not found.", HttpStatus.NOT_FOUND);
        }
        return user;
    }

    private AppUser requireSuperAdmin() {
        AppUser actor = currentUser();
        if (actor == null || !SUPER.equals(actor.getAdminType())) {
            throw new ApiException("Only the Main Administrator can perform this action.", HttpStatus.FORBIDDEN);
        }
        return actor;
    }

    private AppUser currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof String userId) {
            return userRepository.findById(userId).orElse(null);
        }
        return null;
    }

    private String generateUniqueCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            String code = "AUS-ADM-" + String.format("%06d", RANDOM.nextInt(1_000_000));
            if (!referralCodeRepository.existsByCode(code)) {
                return code;
            }
        }
        throw new ApiException("Could not issue a referral code right now. Please try again.");
    }

    private static List<String> nullSafePermissions(List<String> permissions) {
        if (permissions == null) {
            return List.of();
        }
        return permissions.stream()
                .filter(value -> value != null && !value.isBlank())
                .map(String::trim)
                .toList();
    }

    private static String label(AppUser user) {
        return user.getFullName() + " (" + user.getCustomerId() + ")";
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
