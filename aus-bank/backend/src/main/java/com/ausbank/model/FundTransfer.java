package com.ausbank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * The header record for a single account-to-account fund transfer. It captures
 * both parties, the computed transfer type, fees, the lifecycle status and the
 * idempotency key used to make the confirm call safe to retry. The two money
 * movements are stored separately as {@link Transaction} legs and, for the
 * General Ledger, as balanced {@link LedgerEntry} journals.
 */
@Entity
@Table(name = "fund_transfers", indexes = {
        @Index(name = "idx_ft_source_customer", columnList = "sourceCustomerId"),
        @Index(name = "idx_ft_beneficiary_customer", columnList = "beneficiaryCustomerId"),
        @Index(name = "idx_ft_status", columnList = "status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FundTransfer {

    @Id
    private String id;

    /** Unique, printable transaction reference (e.g. FT261210-8K3M1Q). */
    @Column(unique = true)
    private String reference;

    /** Client-supplied key that guarantees a confirm request is only processed once. */
    @Column(unique = true)
    private String idempotencyKey;

    /** CUSTOMER_TO_CUSTOMER / EMPLOYEE_TO_CUSTOMER / CUSTOMER_TO_EMPLOYEE / OWN_ACCOUNT. */
    private String transferType;

    private String sourceAccountId;

    private String sourceAccountNumber;

    private String sourceCustomerId;

    private String sourceHolderName;

    /** CUSTOMER / EMPLOYEE */
    private String sourceHolderType;

    private String beneficiaryAccountId;

    private String beneficiaryAccountNumber;

    private String beneficiaryCustomerId;

    private String beneficiaryName;

    /** CUSTOMER / EMPLOYEE */
    private String beneficiaryType;

    private double amount;

    private double fee;

    private double totalDebit;

    private String currency;

    private String remark;

    /** IMPS / NEFT / RTGS / INTERNAL */
    private String channel;

    /** SUCCESS / PENDING / FAILED / REVERSED */
    private String status;

    private String initiatedById;

    private String initiatedByName;

    private String initiatedByRole;

    private String failureReason;

    private Instant createdAt;

    private Instant completedAt;
}
