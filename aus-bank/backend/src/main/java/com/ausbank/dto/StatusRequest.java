package com.ausbank.dto;

import lombok.Getter;
import lombok.Setter;

/** Generic status mutation payload. */
@Getter
@Setter
public class StatusRequest {

    private String status;
}
