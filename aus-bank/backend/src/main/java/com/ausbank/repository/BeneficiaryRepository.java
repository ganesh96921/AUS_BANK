package com.ausbank.repository;

import com.ausbank.model.Beneficiary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BeneficiaryRepository extends JpaRepository<Beneficiary, String> {

    List<Beneficiary> findByCustomerId(String customerId);

    boolean existsByCustomerIdAndAccountNumber(String customerId, String accountNumber);
}
