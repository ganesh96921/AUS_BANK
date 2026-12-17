package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class BeneficiaryRequest {

    @NotBlank(message = "Customer is required.")
    private String customerId;

    @NotBlank(message = "Beneficiary name is required.")
    private String name;

    @NotBlank(message = "Account number is required.")
    private String accountNumber;

    private String ifsc;

    private String bankName;

    private String nickname;

    private double limit;
}
