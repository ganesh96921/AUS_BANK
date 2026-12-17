package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Rejection of a pending Sub Administrator registration. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class RejectAdminRequest {

    private String reason;
}
