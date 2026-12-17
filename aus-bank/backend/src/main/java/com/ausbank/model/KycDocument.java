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
@Table(name = "kyc_documents")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class KycDocument {

    @Id
    private String id;

    private String customerId;

    private String docType;

    private String docNumber;

    private String fileName;

    /** PENDING / VERIFIED / REJECTED */
    private String status;

    private Instant uploadedAt;

    private Instant verifiedAt;

    private String verifiedBy;

    private String remarks;
}
