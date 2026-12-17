package com.ausbank.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.Instant;

/** Canonical response describing a completed (or fetched) fund transfer. */
@Getter
@Builder
public class TransferResponse {

    private String id;

    private String reference;

    /** SUCCESS / PENDING / FAILED / REVERSED */
    private String status;

    private String transferType;

    private double amount;

    private double fee;

    private double totalDebit;

    private String currency;

    private String remark;

    private String channel;

    private String sourceAccountNumber;

    private String sourceHolderName;

    private String sourceHolderType;

    private String beneficiaryAccountNumber;

    private String beneficiaryName;

    private String beneficiaryType;

    private String initiatedByRole;

    private Instant createdAt;

    private Instant completedAt;

    private String message;

    /** Always false for server-confirmed transfers; the UI sets this for demo simulations. */
    private boolean demo;
}
