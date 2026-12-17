package com.ausbank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "audit_logs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditLog {

    @Id
    private String id;

    private String actor;

    private String role;

    private String action;

    private String target;

    private String ip;

    /** LOW / MEDIUM / HIGH / CRITICAL */
    private String severity;

    /** "timestamp" is a SQL type name, so the column is stored under a safe name. */
    @Column(name = "event_ts")
    private Instant timestamp;
}
