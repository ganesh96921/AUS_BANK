package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Confirms a sensitive profile change with the one-time code sent to the employee. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class SensitiveChangeConfirmRequest {

    /** MOBILE or EMAIL. */
    private String field;

    /** The new value — repeated so the request stays stateless. */
    private String value;

    /** The six-digit verification code. */
    private String code;
}
