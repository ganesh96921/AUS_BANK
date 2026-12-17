package com.ausbank.repository;

import com.ausbank.model.FraudAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FraudAlertRepository extends JpaRepository<FraudAlert, String> {

    List<FraudAlert> findAllByOrderByCreatedAtDesc();

    long countByStatusNot(String status);
}
