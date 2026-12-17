package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/** Verifies that a beneficiary account number belongs to a real AUS BANK account. */
@Getter
@Setter
public class BeneficiaryLookupRequest {

    @NotBlank(message = "Enter the beneficiary account number.")
    private String accountNumber;
}
