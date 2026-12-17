package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Starts a verified change of a sensitive profile detail (mobile / email). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class SensitiveChangeRequest {

    /** MOBILE or EMAIL. */
    private String field;

    /** The new value the employee wants on their profile. */
    private String value;
}
