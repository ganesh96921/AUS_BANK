package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

/** Decision payload for KYC and loan reviews. */
@Getter
@Setter
public class DecisionRequest {

    /** VERIFIED/REJECTED for KYC, APPROVED/REJECTED for loans. */
    private String decision;

    private String remarks;
}
