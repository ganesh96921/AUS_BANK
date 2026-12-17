package com.ausbank.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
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
 * A single-use email verification code.
 * <p>
 * The code itself is never persisted: only a BCrypt hash of it is stored. A token
 * is bound to an email address and a purpose (LOGIN / REGISTER / PASSWORD_RESET),
 * expires after a short window, tracks the number of failed attempts and is marked
 * {@code used} once verified so it can never be replayed.
 */
@Entity
@Table(name = "otp_tokens")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OtpToken {

    @Id
    private String id;

    /** Normalised (lower-case) email the code was sent to. */
    @Column(nullable = false)
    private String email;

    /** LOGIN / REGISTER / PASSWORD_RESET */
    @Column(nullable = false)
    private String purpose;

    /** BCrypt hash of the six-digit code. Never serialised. */
    @JsonIgnore
    @Column(nullable = false)
    private String codeHash;

    private Instant createdAt;

    private Instant expiresAt;

    /** When the code was last issued — used to enforce the resend cooldown. */
    private Instant lastSentAt;

    /** Number of incorrect verification attempts so far. */
    private int attempts;

    /** True once the code has been successfully used or invalidated. */
    private boolean used;
}
