package com.ausbank.dto;

import com.ausbank.model.AdminReferralCode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** Administrator-facing view of an invitation code. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReferralCodeDto {

    private String id;
    private String code;
    private String createdBy;
    private String createdById;
    private Instant createdAt;
    private Instant expiresAt;
    private boolean used;
    private String usedBy;
    private String usedByEmail;
    /** ACTIVE / USED / EXPIRED — derived from the flags and the expiry timestamp. */
    private String status;

    public static ReferralCodeDto from(AdminReferralCode entity) {
        return ReferralCodeDto.builder()
                .id(entity.getId())
                .code(entity.getCode())
                .createdBy(entity.getCreatedBy())
                .createdById(entity.getCreatedById())
                .createdAt(entity.getCreatedAt())
                .expiresAt(entity.getExpiresAt())
                .used(entity.isUsed())
                .usedBy(entity.getUsedBy())
                .usedByEmail(entity.getUsedByEmail())
                .status(entity.isUsed() ? "USED"
                        : entity.getExpiresAt() != null && Instant.now().isAfter(entity.getExpiresAt()) ? "EXPIRED" : "ACTIVE")
                .build();
    }
}
