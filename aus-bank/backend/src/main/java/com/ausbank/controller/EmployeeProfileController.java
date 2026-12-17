package com.ausbank.controller;

import com.ausbank.dto.EmployeeProfileDto;
import com.ausbank.dto.EmployeeProfileUpdateRequest;
import com.ausbank.dto.PasswordChangeRequest;
import com.ausbank.dto.SecuritySettingsRequest;
import com.ausbank.dto.SensitiveChangeConfirmRequest;
import com.ausbank.dto.SensitiveChangeRequest;
import com.ausbank.service.EmployeeProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * The signed-in employee's own profile. Every endpoint resolves the employee from
 * the JWT identity, so a member of staff can only ever reach their own record.
 * Access is restricted to the EMPLOYEE role by the security configuration.
 */
@RestController
@RequestMapping("/api/employee/profile")
@RequiredArgsConstructor
public class EmployeeProfileController {

    private final EmployeeProfileService employeeProfileService;

    @GetMapping
    public EmployeeProfileDto getProfile(@AuthenticationPrincipal String userId) {
        return employeeProfileService.getProfile(userId);
    }

    @PutMapping
    public EmployeeProfileDto updateProfile(@AuthenticationPrincipal String userId,
                                            @RequestBody EmployeeProfileUpdateRequest request) {
        return employeeProfileService.updateProfile(userId, request);
    }

    @PostMapping("/contact-change")
    public Map<String, Object> requestContactChange(@AuthenticationPrincipal String userId,
                                                    @RequestBody SensitiveChangeRequest request) {
        return employeeProfileService.requestContactChange(userId, request);
    }

    @PostMapping("/contact-change/confirm")
    public EmployeeProfileDto confirmContactChange(@AuthenticationPrincipal String userId,
                                                   @RequestBody SensitiveChangeConfirmRequest request) {
        return employeeProfileService.confirmContactChange(userId, request);
    }

    @PostMapping("/password")
    public Map<String, Object> changePassword(@AuthenticationPrincipal String userId,
                                              @RequestBody PasswordChangeRequest request) {
        return employeeProfileService.changePassword(userId, request);
    }

    @PatchMapping("/security-settings")
    public EmployeeProfileDto updateSecuritySettings(@AuthenticationPrincipal String userId,
                                                     @RequestBody SecuritySettingsRequest request) {
        return employeeProfileService.updateSecuritySettings(userId, request);
    }

    @GetMapping("/security")
    public Map<String, Object> securityOverview(@AuthenticationPrincipal String userId) {
        return employeeProfileService.securityOverview(userId);
    }
}
