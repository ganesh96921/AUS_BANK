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
@Table(name = "accounts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Account {

    @Id
    private String id;

    private String customerId;

    private String accountNumber;

    /** SAVINGS / CURRENT */
    private String type;

    private String nickname;

    private double balance;

    private double availableBalance;

    private String currency;

    /** ACTIVE / FROZEN */
    private String status;

    private String branch;

    private String ifsc;

    private Instant openedAt;
}
