package com.ausbank.controller;

import com.ausbank.dto.BeneficiaryRequest;
import com.ausbank.model.Beneficiary;
import com.ausbank.service.BankingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/beneficiaries")
@RequiredArgsConstructor
public class BeneficiaryController {

    private final BankingService bankingService;

    @GetMapping
    public List<Beneficiary> getBeneficiaries(@RequestParam String customerId) {
        return bankingService.getBeneficiaries(customerId);
    }

    @PostMapping
    public Beneficiary addBeneficiary(@Valid @RequestBody BeneficiaryRequest request) {
        return bankingService.addBeneficiary(request);
    }

    @PatchMapping("/{id}/verify")
    public Beneficiary verifyBeneficiary(@PathVariable String id) {
        return bankingService.verifyBeneficiary(id);
    }

    @DeleteMapping("/{id}")
    public void deleteBeneficiary(@PathVariable String id) {
        bankingService.deleteBeneficiary(id);
    }
}
