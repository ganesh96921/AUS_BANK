package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ResetPasswordRequest {

    private String identifier;

    private String code;

    private String password;
}
