package com.ausbank.repository;

import com.ausbank.model.LedgerEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LedgerEntryRepository extends JpaRepository<LedgerEntry, String> {

    List<LedgerEntry> findByTransferIdOrderByEntryTypeAsc(String transferId);

    List<LedgerEntry> findByJournalId(String journalId);

    List<LedgerEntry> findByAccountIdOrderByCreatedAtDesc(String accountId);

    List<LedgerEntry> findAllByOrderByCreatedAtDesc();
}
