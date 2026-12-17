package com.ausbank.repository;

import com.ausbank.model.Loan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface LoanRepository extends JpaRepository<Loan, String> {

    List<Loan> findByCustomerIdOrderByAppliedAtDesc(String customerId);

    List<Loan> findByStatusInOrderByAppliedAtDesc(Collection<String> statuses);

    List<Loan> findAllByOrderByAppliedAtDesc();
}
