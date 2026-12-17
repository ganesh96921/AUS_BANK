package com.ausbank.dto;

import com.ausbank.model.AppUser;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.List;

/** Public view of a user; intentionally excludes the password. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserDto {

    private String id;
    private String customerId;
    private String fullName;
    private String email;
    private String mobile;
    private String role;
    /** Administrators only: SUPER (Main Administrator) or SUB (Sub Administrator). */
    private String adminType;
    /** Sub-administrators only: the modules they are allowed to access. */
    private List<String> permissions;
    private String status;
    private String kycStatus;
    private String avatarColor;
    private Instant createdAt;
    private Instant lastLogin;
    /** Employees only: administrator-assigned employment details (read-only for the employee). */
    private String department;
    private String designation;

    public static UserDto from(AppUser user) {
        return UserDto.builder()
                .id(user.getId())
                .customerId(user.getCustomerId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .mobile(user.getMobile())
                .role(user.getRole())
                .adminType(user.getAdminType())
                .permissions(AdminDto.parsePermissions(user.getPermissions()))
                .status(user.getStatus())
                .kycStatus(user.getKycStatus())
                .avatarColor(user.getAvatarColor())
                .createdAt(user.getCreatedAt())
                .lastLogin(user.getLastLogin())
                .department(user.getDepartment())
                .designation(user.getDesignation())
                .build();
    }
}
