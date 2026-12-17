package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class VerifyOtpRequest {

    private String identifier;

    private String code;

    /** LOGIN (default) / REGISTER / PASSWORD_RESET. */
    private String purpose;

    /** Optional account type cross-check (CUSTOMER / EMPLOYEE / ADMIN). */
    private String accountType;
}
