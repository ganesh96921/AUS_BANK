package com.ausbank.controller;

import com.ausbank.dto.DecisionRequest;
import com.ausbank.model.KycDocument;
import com.ausbank.model.Loan;
import com.ausbank.service.EmployeeService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/employee")
@RequiredArgsConstructor
public class EmployeeController {

    private final EmployeeService employeeService;

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        return employeeService.overview();
    }

    @GetMapping("/customers")
    public List<Map<String, Object>> customers() {
        return employeeService.customers();
    }

    @GetMapping("/approvals")
    public List<Map<String, Object>> approvals() {
        return employeeService.approvals();
    }

    @GetMapping("/kyc-queue")
    public List<Map<String, Object>> kycQueue() {
        return employeeService.kycQueue();
    }

    @PatchMapping("/kyc/{id}/decision")
    public KycDocument decideKyc(@PathVariable String id, @RequestBody DecisionRequest request) {
        return employeeService.decideKyc(id, request);
    }

    @PatchMapping("/loans/{id}/decision")
    public Loan decideLoan(@PathVariable String id, @RequestBody DecisionRequest request) {
        return employeeService.decideLoan(id, request);
    }
}
