package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Administrator request to set an employee's department and designation.
 * The service validates that the designation actually belongs to the department.
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class EmployeeAssignmentRequest {

    @NotBlank(message = "Select a department.")
    private String departmentId;

    @NotBlank(message = "Select a designation.")
    private String designationId;
}
