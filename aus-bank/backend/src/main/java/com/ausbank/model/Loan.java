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

@Entity
@Table(name = "loans")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Loan {

    @Id
    private String id;

    private String customerId;

    /** PERSONAL / HOME / VEHICLE / BUSINESS */
    private String type;

    private double principal;

    private double interestRate;

    private int tenureMonths;

    private double emi;

    private double outstanding;

    private int paidInstallments;

    /** APPLIED / UNDER_REVIEW / APPROVED / DISBURSED / REJECTED / CLOSED */
    private String status;

    private String purpose;

    private Instant appliedAt;

    private Instant disbursedAt;
}
