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
@Table(name = "notifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Notification {

    @Id
    private String id;

    private String customerId;

    private String title;

    private String message;

    /** SUCCESS / WARNING / ERROR / INFO */
    private String severity;

    /** PAYMENT / SECURITY / LOAN / INFO */
    private String category;

    /** "read" is reserved, so the column is named is_read. */
    @Column(name = "is_read")
    private boolean read;

    private Instant createdAt;
}
