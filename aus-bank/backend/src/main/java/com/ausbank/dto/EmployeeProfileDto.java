package com.ausbank.dto;

import com.ausbank.model.AppUser;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.List;

/**
 * A staff member's own profile. Employment fields (employee ID, department,
 * designation, role and permissions) are included for display only — they are
 * managed by administrators and are never editable from the self-service screen.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmployeeProfileDto {

    private String id;
    private String employeeId;
    private String fullName;
    private String gender;
    private String dateOfBirth;
    private String mobile;
    private String email;
    private String address;
    private String city;
    private String state;
    private String pinCode;

    private String emergencyContactName;
    private String emergencyContactPhone;
    private String emergencyContactRelation;

    private String profilePhotoUrl;
    private String avatarColor;

    // Read-only employment / access details (administrator managed).
    private String role;
    private String department;
    private String designation;
    private List<String> permissions;

    private String status;
    private String kycStatus;
    private boolean twoFactorEnabled;
    private boolean loginAlertsEnabled;
    private Instant memberSince;
    private Instant lastLogin;

    public static EmployeeProfileDto from(AppUser user) {
        return EmployeeProfileDto.builder()
                .id(user.getId())
                .employeeId(user.getCustomerId())
                .fullName(user.getFullName())
                .gender(user.getGender())
                .dateOfBirth(user.getDateOfBirth())
                .mobile(user.getMobile())
                .email(user.getEmail())
                .address(user.getAddress())
                .city(user.getCity())
                .state(user.getState())
                .pinCode(user.getPinCode())
                .emergencyContactName(user.getEmergencyContactName())
                .emergencyContactPhone(user.getEmergencyContactPhone())
                .emergencyContactRelation(user.getEmergencyContactRelation())
                .profilePhotoUrl(user.getProfilePhotoUrl())
                .avatarColor(user.getAvatarColor())
                .role(user.getRole())
                .department(user.getDepartment())
                .designation(user.getDesignation())
                .permissions(AdminDto.parsePermissions(user.getPermissions()))
                .status(user.getStatus())
                .kycStatus(user.getKycStatus())
                .twoFactorEnabled(Boolean.TRUE.equals(user.getTwoFactorEnabled()))
                .loginAlertsEnabled(Boolean.TRUE.equals(user.getLoginAlertsEnabled()))
                .memberSince(user.getCreatedAt())
                .lastLogin(user.getLastLogin())
                .build();
    }
}
