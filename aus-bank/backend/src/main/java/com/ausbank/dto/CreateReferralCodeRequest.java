package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Issuing a new single-use invitation code for a Sub Administrator. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CreateReferralCodeRequest {

    /** How many days the code stays valid. Defaults to 7 when omitted. */
    private Integer expiryDays;
}
