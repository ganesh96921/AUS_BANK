package com.ausbank.repository;

import com.ausbank.model.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, String> {

    List<Transaction> findByCustomerIdOrderByDateDesc(String customerId);

    List<Transaction> findByAccountIdOrderByDateDesc(String accountId);

    List<Transaction> findAllByOrderByDateDesc();

    List<Transaction> findByTypeAndAmountGreaterThanEqualOrderByDateDesc(String type, double amount);
}
