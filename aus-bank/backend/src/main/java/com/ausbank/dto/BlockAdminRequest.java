package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Blocking request raised by the Main Administrator against a Sub Administrator. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BlockAdminRequest {

    /** Security Concern / Policy Violation / Suspicious Activity / Administrative Decision. */
    private String reason;
    private String remarks;
}
