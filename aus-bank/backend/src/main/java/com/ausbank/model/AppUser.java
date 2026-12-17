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

@Entity
@Table(name = "app_users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AppUser {

    @Id
    private String id;

    @Column(unique = true)
    private String customerId;

    private String fullName;

    @Column(unique = true)
    private String email;

    private String mobile;

    /** Date of birth, stored as an ISO date string (yyyy-MM-dd). */
    private String dateOfBirth;

    private String address;

    private String city;

    private String state;

    private String pinCode;

    /** BCrypt hash. Never serialise this field. */
    @JsonIgnore
    private String password;

    /** CUSTOMER / EMPLOYEE / ADMIN */
    private String role;

    /** Administrators only: SUPER (Main Administrator) or SUB (Sub Administrator). */
    private String adminType;

    /** Sub-administrators only: comma-separated module keys assigned by the Main Administrator. */
    private String permissions;

    /** ACTIVE / SUSPENDED / PENDING / BLOCKED / REJECTED */
    private String status;

    /** VERIFIED / PENDING / REJECTED */
    private String kycStatus;

    private String avatarColor;

    private Instant createdAt;

    private Instant updatedAt;

    private Instant lastLogin;

    /** Who blocked this administrator (name + ID), when and why. */
    private String blockedBy;
    private Instant blockedAt;
    private String blockingReason;
    private String blockingRemarks;

    /** Who unblocked this administrator and when. */
    private String unblockedBy;
    private Instant unblockedAt;

    /* ------------------------- employee profile (self-service) ------------------------- */

    /** MALE / FEMALE / OTHER. */
    private String gender;

    /** Profile photo, stored as a compact data URL. */
    @Column(columnDefinition = "text")
    private String profilePhotoUrl;

    private String emergencyContactName;
    private String emergencyContactPhone;
    private String emergencyContactRelation;

    /** Employment details — set by administrators, read-only for the employee. */
    private String department;
    private String designation;

    /** Security preferences. Null is treated as "disabled". */
    private Boolean twoFactorEnabled;
    private Boolean loginAlertsEnabled;

    /** Bumped to invalidate every previously issued JWT for this account. */
    private int tokenVersion;
}
