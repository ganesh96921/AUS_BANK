package com.ausbank.service;

import com.ausbank.model.AppUser;
import com.ausbank.model.LoginActivity;
import com.ausbank.repository.LoginActivityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

/**
 * Records and reads sign-in activity. Every successful authentication produces one
 * {@link LoginActivity} row, which in turn powers the "login history", "active
 * sessions" and "registered devices" views on a staff member's own profile.
 */
@Service
@RequiredArgsConstructor
public class LoginActivityService {

    private final LoginActivityRepository loginActivityRepository;

    /** Captures a sign-in for the given user, deriving the device from the user agent. */
    public void record(AppUser user, String userAgent, String ipAddress) {
        String[] device = describe(userAgent);
        loginActivityRepository.save(LoginActivity.builder()
                .id(UUID.randomUUID().toString())
                .userId(user.getId())
                .fullName(user.getFullName())
                .role(user.getRole())
                .browser(device[0])
                .os(device[1])
                .deviceLabel(device[0] + " on " + device[1])
                .userAgent(userAgent)
                .ipAddress(ipAddress)
                .loginAt(Instant.now())
                .build());
    }

    /** [browser, os] derived from an HTTP User-Agent header. */
    private static String[] describe(String userAgent) {
        String agent = userAgent == null ? "" : userAgent;

        String browser = "Unknown browser";
        if (agent.contains("Edg/")) {
            browser = "Microsoft Edge";
        } else if (agent.contains("OPR/") || agent.contains("Opera")) {
            browser = "Opera";
        } else if (agent.contains("Chrome/") && !agent.contains("Chromium")) {
            browser = "Chrome";
        } else if (agent.contains("Firefox/")) {
            browser = "Firefox";
        } else if (agent.contains("Safari/") && agent.contains("Version/")) {
            browser = "Safari";
        } else if (!agent.isBlank()) {
            browser = "Browser";
        }

        String os = "Unknown OS";
        if (agent.contains("Windows")) {
            os = "Windows";
        } else if (agent.contains("iPhone") || agent.contains("iPad")) {
            os = "iOS";
        } else if (agent.contains("Android")) {
            os = "Android";
        } else if (agent.contains("Mac OS X") || agent.contains("Macintosh")) {
            os = "macOS";
        } else if (agent.contains("Linux")) {
            os = "Linux";
        }

        return new String[]{browser, os};
    }
}
