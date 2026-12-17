package com.ausbank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A bank department an employee can be assigned to. Departments are master data
 * managed by administrators; each department owns a fixed set of designations.
 */
@Entity
@Table(name = "departments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Department {

    @Id
    private String id;

    @Column(unique = true)
    private String name;

    /** Short code, e.g. CS. */
    private String code;

    /** Display order in administrator dropdowns. */
    private int sortOrder;
}
