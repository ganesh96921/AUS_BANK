package com.ausbank.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A designation (job title) that belongs to exactly one {@link Department}.
 * The owning department id is what lets the administrator assignment be
 * validated: a designation may only be used within its own department.
 */
@Entity
@Table(name = "designations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Designation {

    @Id
    private String id;

    private String title;

    /** Owning department id. */
    private String departmentId;

    /** Display order in administrator dropdowns. */
    private int sortOrder;
}
