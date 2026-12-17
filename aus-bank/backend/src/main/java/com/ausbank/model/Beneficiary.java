package com.ausbank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "beneficiaries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Beneficiary {

    @Id
    private String id;

    private String customerId;

    private String name;

    private String accountNumber;

    private String ifsc;

    private String bankName;

    private String nickname;

    private boolean verified;

    /** Per-transfer ceiling. Stored under a non-reserved column name ("limit" is reserved). */
    @Column(name = "txn_limit")
    private double limit;

    private Instant addedAt;
}
