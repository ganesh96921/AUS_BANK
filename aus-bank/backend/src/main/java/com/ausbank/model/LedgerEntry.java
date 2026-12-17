package com.ausbank.model;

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
 * A double-entry General Ledger journal line. Every fund transfer posts two
 * balanced lines that share the same {@code journalId}: a DEBIT on the source
 * account and a matching CREDIT on the beneficiary account. The sum of debits
 * always equals the sum of credits for a journal, so the ledger stays balanced.
 */
@Entity
@Table(name = "ledger_entries", indexes = {
        @Index(name = "idx_ledger_transfer", columnList = "transferId"),
        @Index(name = "idx_ledger_journal", columnList = "journalId")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LedgerEntry {

    @Id
    private String id;

    /** Groups the balanced legs of a single journal (equal to the transfer reference). */
    private String journalId;

    /** Human-readable transfer reference shared by both legs. */
    private String reference;

    /** The owning fund transfer record. */
    private String transferId;

    private String accountId;

    private String accountNumber;

    private String customerId;

    /** DEBIT / CREDIT */
    private String entryType;

    private double amount;

    private double balanceAfter;

    private String currency;

    private String description;

    private Instant createdAt;
}
