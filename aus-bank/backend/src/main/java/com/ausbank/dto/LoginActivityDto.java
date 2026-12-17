package com.ausbank.dto;

import com.ausbank.model.LoginActivity;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** One recorded sign-in, shown in the login-history / session views. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LoginActivityDto {

    private String id;
    private String device;
    private String browser;
    private String os;
    private String ipAddress;
    private Instant loginAt;

    public static LoginActivityDto from(LoginActivity activity) {
        return LoginActivityDto.builder()
                .id(activity.getId())
                .device(activity.getDeviceLabel())
                .browser(activity.getBrowser())
                .os(activity.getOs())
                .ipAddress(activity.getIpAddress())
                .loginAt(activity.getLoginAt())
                .build();
    }
}
