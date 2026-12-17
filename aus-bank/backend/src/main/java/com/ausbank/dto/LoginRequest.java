package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoginRequest {

    /** Registered email address (mobile is also accepted for legacy accounts). */
    private String identifier;

    private String password;

    /**
     * The account type the user selected (CUSTOMER / EMPLOYEE / ADMIN). The granted
     * role always comes from the database — this is only cross-checked, never trusted.
     */
    private String accountType;
}
