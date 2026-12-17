package com.ausbank.controller;

import com.ausbank.dto.AdminDto;
import com.ausbank.dto.ApproveAdminRequest;
import com.ausbank.dto.BlockAdminRequest;
import com.ausbank.dto.CreateReferralCodeRequest;
import com.ausbank.dto.ReferralCodeDto;
import com.ausbank.dto.RejectAdminRequest;
import com.ausbank.service.AdminManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Main-Administrator workspace endpoints for managing other administrators:
 * the directory, individual profiles, per-admin history, approval decisions,
 * block/unblock with session revocation, and referral-code issuance.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminManagementController {

    private final AdminManagementService adminManagementService;

    @GetMapping("/administrators")
    public List<AdminDto> administrators() {
        return adminManagementService.administrators();
    }

    @GetMapping("/administrators/{id}")
    public AdminDto administrator(@PathVariable String id) {
        return adminManagementService.administrator(id);
    }

    @GetMapping("/administrators/{id}/history")
    public List<Map<String, Object>> history(@PathVariable String id) {
        return adminManagementService.history(id);
    }

    @PostMapping("/administrators/{id}/approve")
    public AdminDto approve(@PathVariable String id, @RequestBody(required = false) ApproveAdminRequest request) {
        return adminManagementService.approve(id, request);
    }

    @PostMapping("/administrators/{id}/reject")
    public AdminDto reject(@PathVariable String id, @RequestBody(required = false) RejectAdminRequest request) {
        return adminManagementService.reject(id, request);
    }

    @PostMapping("/administrators/{id}/block")
    public AdminDto block(@PathVariable String id, @RequestBody(required = false) BlockAdminRequest request) {
        return adminManagementService.block(id, request);
    }

    @PostMapping("/administrators/{id}/unblock")
    public AdminDto unblock(@PathVariable String id) {
        return adminManagementService.unblock(id);
    }

    @GetMapping("/referral-codes")
    public List<ReferralCodeDto> referralCodes() {
        return adminManagementService.referralCodes();
    }

    @PostMapping("/referral-codes")
    public ReferralCodeDto createReferralCode(@RequestBody(required = false) CreateReferralCodeRequest request) {
        return adminManagementService.createReferralCode(request);
    }
}
