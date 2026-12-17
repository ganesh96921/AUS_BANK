package com.ausbank.controller;

import com.ausbank.dto.KycRequest;
import com.ausbank.model.KycDocument;
import com.ausbank.service.BankingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/kyc")
@RequiredArgsConstructor
public class KycController {

    private final BankingService bankingService;

    @GetMapping
    public Map<String, Object> getKyc(@RequestParam String customerId) {
        return bankingService.getKyc(customerId);
    }

    @PostMapping
    public KycDocument uploadKyc(@Valid @RequestBody KycRequest request) {
        return bankingService.uploadKyc(request);
    }
}
