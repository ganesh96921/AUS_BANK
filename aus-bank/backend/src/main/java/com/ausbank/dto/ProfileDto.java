package com.ausbank.dto;

import com.ausbank.model.AppUser;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** Full profile view of the signed-in user; never exposes the password. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProfileDto {

    private String id;
    private String customerId;
    private String fullName;
    private String email;
    private String mobile;
    private String dateOfBirth;
    private String address;
    private String city;
    private String state;
    private String pinCode;
    private String role;
    private String status;
    private String kycStatus;
    private String avatarColor;
    private Instant createdAt;
    private Instant lastLogin;

    public static ProfileDto from(AppUser user) {
        return ProfileDto.builder()
                .id(user.getId())
                .customerId(user.getCustomerId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .mobile(user.getMobile())
                .dateOfBirth(user.getDateOfBirth())
                .address(user.getAddress())
                .city(user.getCity())
                .state(user.getState())
                .pinCode(user.getPinCode())
                .role(user.getRole())
                .status(user.getStatus())
                .kycStatus(user.getKycStatus())
                .avatarColor(user.getAvatarColor())
                .createdAt(user.getCreatedAt())
                .lastLogin(user.getLastLogin())
                .build();
    }
}
