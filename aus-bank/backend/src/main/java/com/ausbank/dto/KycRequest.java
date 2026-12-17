package com.ausbank.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class KycRequest {

    @NotBlank(message = "Customer is required.")
    private String customerId;

    @NotBlank(message = "Document type is required.")
    private String docType;

    private String docNumber;

    private String fileName;
}
