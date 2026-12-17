package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

/** Partial settings patch; boxed types allow omitted fields to stay untouched. */
@Getter
@Setter
public class SettingsPatchRequest {

    private Double dailyImpsLimit;

    private Double dailyNeftLimit;

    private Double otpRequiredAbove;

    private Boolean twoFactorEnabled;

    private Boolean maintenanceMode;

    private Integer fraudAutoHoldScore;
}
