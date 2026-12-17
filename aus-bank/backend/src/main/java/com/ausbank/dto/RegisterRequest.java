package com.ausbank.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RegisterRequest {

    @NotBlank(message = "Full name is required.")
    private String fullName;

    @NotBlank(message = "Email is required.")
    @Email(message = "Enter a valid email address.")
    private String email;

    @NotBlank(message = "Mobile number is required.")
    private String mobile;

    @NotBlank(message = "Password is required.")
    @Size(min = 6, message = "Password must be at least 6 characters.")
    private String password;

    /** CUSTOMER, EMPLOYEE or ADMIN. Defaults to CUSTOMER when omitted. */
    private String accountType;

    /** SAVINGS, CURRENT or SALARY. Defaults to SAVINGS when omitted. */
    private String accountProduct;

    /** Required when registering an ADMIN — the referral code issued by the Main Administrator. */
    private String referralCode;
}
