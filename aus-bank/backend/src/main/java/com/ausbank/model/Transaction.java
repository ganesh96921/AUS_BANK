package com.ausbank.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * A ledger entry. The table is named "transactions" because "transaction" is a
 * reserved SQL keyword.
 */
@Entity
@Table(name = "transactions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transaction {

    @Id
    private String id;

    private String accountId;

    private String customerId;

    private Instant date;

    private String description;

    private String category;

    /** Debit / Credit */
    private String type;

    private double amount;

    private double balanceAfter;

    /** SUCCESS / PENDING_APPROVAL */
    private String status;

    private String channel;

    private String reference;

    private String beneficiary;

    private String remarks;
}
