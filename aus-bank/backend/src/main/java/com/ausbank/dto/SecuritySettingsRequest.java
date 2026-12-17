package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Security preferences a staff member can toggle from their own profile. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class SecuritySettingsRequest {

    private Boolean twoFactorEnabled;
    private Boolean loginAlertsEnabled;
}
