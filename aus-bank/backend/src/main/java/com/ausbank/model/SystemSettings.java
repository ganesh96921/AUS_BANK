package com.ausbank.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "system_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SystemSettings {

    @Id
    @JsonIgnore
    private String id;

    private double dailyImpsLimit;

    private double dailyNeftLimit;

    private double otpRequiredAbove;

    private boolean twoFactorEnabled;

    private boolean maintenanceMode;

    private int fraudAutoHoldScore;
}
