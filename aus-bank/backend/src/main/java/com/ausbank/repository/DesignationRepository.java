package com.ausbank.repository;

import com.ausbank.model.Designation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DesignationRepository extends JpaRepository<Designation, String> {

    List<Designation> findByDepartmentIdOrderBySortOrderAsc(String departmentId);
}
