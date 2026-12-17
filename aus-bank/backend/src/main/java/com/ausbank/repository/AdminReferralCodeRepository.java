package com.ausbank.repository;

import com.ausbank.model.AdminReferralCode;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AdminReferralCodeRepository extends JpaRepository<AdminReferralCode, String> {

    Optional<AdminReferralCode> findByCode(String code);

    boolean existsByCode(String code);

    List<AdminReferralCode> findAllByOrderByCreatedAtDesc();
}
