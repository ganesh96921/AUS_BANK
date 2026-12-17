package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * The personal details a staff member is permitted to change themselves.
 * Employee ID, role, department, designation, permissions, email and mobile are
 * deliberately absent — email and mobile go through a verified change flow.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class EmployeeProfileUpdateRequest {

    private String fullName;
    private String gender;
    private String dateOfBirth;
    private String address;
    private String city;
    private String state;
    private String pinCode;
    private String emergencyContactName;
    private String emergencyContactPhone;
    private String emergencyContactRelation;
    private String profilePhotoUrl;
}
