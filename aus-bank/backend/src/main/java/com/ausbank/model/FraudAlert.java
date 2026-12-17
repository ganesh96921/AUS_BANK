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
@Table(name = "fraud_alerts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FraudAlert {

    @Id
    private String id;

    private String txnRef;

    private String customerName;

    private String accountNumber;

    private double amount;

    private int riskScore;

    private String reason;

    /** OPEN / REVIEWING / CLEARED */
    private String status;

    private Instant createdAt;
}
