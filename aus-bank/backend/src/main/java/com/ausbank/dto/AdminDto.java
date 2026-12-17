package com.ausbank.dto;

import com.ausbank.model.AppUser;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/** Administrator view, including registration, permission and blocking metadata. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminDto {

    private String id;
    private String customerId;
    private String fullName;
    private String email;
    private String mobile;
    private String adminType;
    private String status;
    private String kycStatus;
    private String avatarColor;
    private List<String> permissions;
    private Instant createdAt;
    private Instant lastLogin;

    private String blockedBy;
    private Instant blockedAt;
    private String blockingReason;
    private String blockingRemarks;
    private String unblockedBy;
    private Instant unblockedAt;

    public static AdminDto from(AppUser user) {
        return AdminDto.builder()
                .id(user.getId())
                .customerId(user.getCustomerId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .mobile(user.getMobile())
                .adminType(user.getAdminType())
                .status(user.getStatus())
                .kycStatus(user.getKycStatus())
                .avatarColor(user.getAvatarColor())
                .permissions(parsePermissions(user.getPermissions()))
                .createdAt(user.getCreatedAt())
                .lastLogin(user.getLastLogin())
                .blockedBy(user.getBlockedBy())
                .blockedAt(user.getBlockedAt())
                .blockingReason(user.getBlockingReason())
                .blockingRemarks(user.getBlockingRemarks())
                .unblockedBy(user.getUnblockedBy())
                .unblockedAt(user.getUnblockedAt())
                .build();
    }

    /** Splits the stored comma-separated permission list into a clean list. */
    public static List<String> parsePermissions(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .toList();
    }
}
