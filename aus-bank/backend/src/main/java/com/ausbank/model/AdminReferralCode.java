package com.ausbank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * A single-use invitation code issued by the Main Administrator so that a new
 * Sub Administrator can register. Codes expire after a fixed window.
 */
@Entity
@Table(name = "admin_referral_codes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminReferralCode {

    @Id
    private String id;

    @Column(unique = true)
    private String code;

    private String createdBy;
    private String createdById;
    private Instant createdAt;
    private Instant expiresAt;

    private boolean used;
    private String usedBy;
    private String usedByEmail;
}
