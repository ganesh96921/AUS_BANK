package com.ausbank.repository;

import com.ausbank.model.KycDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface KycDocumentRepository extends JpaRepository<KycDocument, String> {

    List<KycDocument> findByCustomerIdOrderByUploadedAtDesc(String customerId);

    List<KycDocument> findByStatusOrderByUploadedAtDesc(String status);

    List<KycDocument> findAllByOrderByUploadedAtDesc();

    long countByStatus(String status);
}
