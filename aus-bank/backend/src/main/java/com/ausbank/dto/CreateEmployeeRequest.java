package com.ausbank.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** New bank staff member submitted from the admin Employee Management screen. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CreateEmployeeRequest {

    private String fullName;
    private String email;
    private String mobile;

    /**
     * Employment details — chosen by the administrator from the department and
     * designation master data and read-only for the employee, who can never
     * change them.
     */
    private String departmentId;
    private String designationId;
}
