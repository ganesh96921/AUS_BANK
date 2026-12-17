package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TransferRequest {

    @NotBlank(message = "Customer is required.")
    private String customerId;

    @NotBlank(message = "Select a source account.")
    private String fromAccountId;

    @NotBlank(message = "Select a beneficiary.")
    private String beneficiaryId;

    private double amount;

    @NotBlank(message = "Select a transfer mode.")
    private String mode;

    private String remarks;
}
