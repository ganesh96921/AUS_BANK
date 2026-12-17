package com.ausbank.model;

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
 * One successful sign-in. Recorded for every role so a member of staff can review
 * their own login history, active sessions and registered devices. This is real
 * data captured at authentication time — nothing here is hard-coded.
 */
@Entity
@Table(name = "login_activity")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LoginActivity {

    @Id
    private String id;

    private String userId;

    private String fullName;

    /** CUSTOMER / EMPLOYEE / ADMIN */
    private String role;

    /** Human-readable device, e.g. "Chrome on Windows". */
    private String deviceLabel;

    private String browser;

    private String os;

    private String userAgent;

    private String ipAddress;

    private Instant loginAt;
}
