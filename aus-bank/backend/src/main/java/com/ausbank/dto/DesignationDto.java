package com.ausbank.dto;

import com.ausbank.model.Designation;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Designation option belonging to a single department. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DesignationDto {

    private String id;
    private String title;
    private String departmentId;

    public static DesignationDto from(Designation designation) {
        return DesignationDto.builder()
                .id(designation.getId())
                .title(designation.getTitle())
                .departmentId(designation.getDepartmentId())
                .build();
    }
}
