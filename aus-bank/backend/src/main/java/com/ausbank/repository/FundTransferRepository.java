package com.ausbank.repository;

import com.ausbank.model.FundTransfer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FundTransferRepository extends JpaRepository<FundTransfer, String> {

    Optional<FundTransfer> findByIdempotencyKey(String idempotencyKey);

    List<FundTransfer> findBySourceCustomerIdOrBeneficiaryCustomerIdOrderByCreatedAtDesc(
            String sourceCustomerId, String beneficiaryCustomerId);

    List<FundTransfer> findAllByOrderByCreatedAtDesc();
}
