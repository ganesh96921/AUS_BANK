package com.ausbank.controller;

import com.ausbank.service.BankingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
public class TransactionController {

    private final BankingService bankingService;

    @GetMapping
    public Map<String, Object> getTransactions(
            @RequestParam String customerId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "ALL") String type,
            @RequestParam(required = false, defaultValue = "ALL") String accountId) {
        return bankingService.getTransactions(customerId, search, type, accountId);
    }
}
