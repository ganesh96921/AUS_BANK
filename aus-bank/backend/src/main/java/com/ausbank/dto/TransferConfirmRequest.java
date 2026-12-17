package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/**
 * Confirms and executes a transfer. The {@code idempotencyKey} makes the call
 * safe to retry: a repeated key returns the original transfer instead of paying
 * twice. {@code otpCode} is required only when the amount crosses the configured
 * two-factor threshold.
 */
@Getter
@Setter
public class TransferConfirmRequest {

    @NotBlank(message = "Select a source account.")
    private String sourceAccountId;

    @NotBlank(message = "Enter the beneficiary account number.")
    private String beneficiaryAccountNumber;

    private double amount;

    private String remark;

    /** IMPS / NEFT / RTGS (optional, defaults to IMPS). */
    private String channel;

    /** Client-generated key that guarantees a single execution. */
    private String idempotencyKey;

    /** 6-digit one-time code, required when two-factor verification applies. */
    private String otpCode;
}
