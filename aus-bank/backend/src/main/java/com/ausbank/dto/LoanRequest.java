package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LoanRequest {

    @NotBlank(message = "Customer is required.")
    private String customerId;

    @NotBlank(message = "Loan type is required.")
    private String type;

    private double principal;

    private double interestRate;

    private int tenureMonths;

    private String purpose;
}
