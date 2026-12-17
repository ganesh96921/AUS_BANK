package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/**
 * Request to build a transfer preview (charges, total debit, resolved
 * beneficiary, computed transfer type and whether an OTP is required). A preview
 * never moves money.
 */
@Getter
@Setter
public class TransferPreviewRequest {

    @NotBlank(message = "Select a source account.")
    private String sourceAccountId;

    @NotBlank(message = "Enter the beneficiary account number.")
    private String beneficiaryAccountNumber;

    private double amount;

    /** IMPS / NEFT / RTGS (optional, defaults to IMPS). */
    private String channel;
}
