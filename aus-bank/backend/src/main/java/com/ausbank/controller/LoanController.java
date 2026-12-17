package com.ausbank.controller;

import com.ausbank.dto.LoanRequest;
import com.ausbank.model.Loan;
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
@RequestMapping("/api/loans")
@RequiredArgsConstructor
public class LoanController {

    private final BankingService bankingService;

    @GetMapping
    public Map<String, Object> getLoans(@RequestParam String customerId) {
        return bankingService.getLoans(customerId);
    }

    @PostMapping
    public Loan applyLoan(@Valid @RequestBody LoanRequest request) {
        return bankingService.applyLoan(request);
    }
}
