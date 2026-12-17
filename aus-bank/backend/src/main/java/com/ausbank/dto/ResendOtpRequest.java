package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ResendOtpRequest {

    private String identifier;

    /** LOGIN (default) / REGISTER / PASSWORD_RESET. */
    private String purpose;
}
