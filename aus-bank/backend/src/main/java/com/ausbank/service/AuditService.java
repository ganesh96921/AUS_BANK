package com.ausbank.service;

import com.ausbank.model.AuditLog;
import com.ausbank.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

/** Central helper for appending audit-log entries. */
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public void record(String actor, String role, String action, String target, String severity) {
        AuditLog log = AuditLog.builder()
                .id(UUID.randomUUID().toString())
                .actor(actor)
                .role(role)
                .action(action)
                .target(target)
                .ip("10.12.4.88")
                .severity(severity)
                .timestamp(Instant.now())
                .build();
        auditLogRepository.save(log);
    }
}
