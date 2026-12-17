package com.ausbank.controller;

import com.ausbank.service.BankingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final BankingService bankingService;

    @GetMapping
    public Map<String, Object> getAccounts(@RequestParam String customerId) {
        return bankingService.getAccounts(customerId);
    }
}
