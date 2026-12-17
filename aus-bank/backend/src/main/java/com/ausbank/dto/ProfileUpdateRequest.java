package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Editable personal details submitted from the profile screen. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ProfileUpdateRequest {

    private String fullName;
    private String email;
    private String mobile;
    private String dateOfBirth;
    private String address;
    private String city;
    private String state;
    private String pinCode;
}
