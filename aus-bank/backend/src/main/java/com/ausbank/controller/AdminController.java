package com.ausbank.controller;

import com.ausbank.dto.CreateEmployeeRequest;
import com.ausbank.dto.DepartmentDto;
import com.ausbank.dto.DesignationDto;
import com.ausbank.dto.EmployeeAssignmentRequest;
import com.ausbank.dto.RejectAdminRequest;
import com.ausbank.dto.SettingsPatchRequest;
import com.ausbank.dto.StatusRequest;
import com.ausbank.dto.UserDto;
import com.ausbank.model.Account;
import com.ausbank.model.AuditLog;
import com.ausbank.model.FraudAlert;
import com.ausbank.model.Loan;
import com.ausbank.model.SystemSettings;
import com.ausbank.service.AdminService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        return adminService.overview();
    }

    @GetMapping("/users")
    public List<Map<String, Object>> users(@RequestParam(required = false) String search) {
        return adminService.users(search);
    }

    @GetMapping("/employees")
    public List<UserDto> employees() {
        return adminService.employees();
    }

    @PostMapping("/employees")
    public Map<String, Object> createEmployee(@Valid @RequestBody CreateEmployeeRequest request) {
        return adminService.createEmployee(request);
    }

    @GetMapping("/employees/{employeeId}")
    public UserDto employee(@PathVariable String employeeId) {
        return adminService.employee(employeeId);
    }

    @PutMapping("/employees/{employeeId}/assignment")
    public UserDto assignEmployee(@PathVariable String employeeId,
                                  @Valid @RequestBody EmployeeAssignmentRequest request) {
        return adminService.assignAssignment(employeeId, request);
    }

    @GetMapping("/departments")
    public List<DepartmentDto> departments() {
        return adminService.departments();
    }

    @GetMapping("/departments/{departmentId}/designations")
    public List<DesignationDto> designations(@PathVariable String departmentId) {
        return adminService.designations(departmentId);
    }

    @PostMapping("/employees/{id}/approve")
    public UserDto approveEmployee(@PathVariable String id) {
        return adminService.approveEmployee(id);
    }

    @PostMapping("/employees/{id}/reject")
    public UserDto rejectEmployee(@PathVariable String id,
                                  @RequestBody(required = false) RejectAdminRequest request) {
        return adminService.rejectEmployee(id, request == null ? null : request.getReason());
    }

    @GetMapping("/accounts")
    public List<Map<String, Object>> accounts() {
        return adminService.accounts();
    }

    @PatchMapping("/users/{id}/status")
    public UserDto setUserStatus(@PathVariable String id, @RequestBody StatusRequest request) {
        return adminService.setUserStatus(id, request.getStatus());
    }

    @PatchMapping("/accounts/{id}/status")
    public Account setAccountStatus(@PathVariable String id, @RequestBody StatusRequest request) {
        return adminService.setAccountStatus(id, request.getStatus());
    }

    @GetMapping("/fraud-alerts")
    public List<FraudAlert> fraudAlerts() {
        return adminService.fraudAlerts();
    }

    @PatchMapping("/fraud-alerts/{id}/status")
    public FraudAlert setFraudStatus(@PathVariable String id, @RequestBody StatusRequest request) {
        return adminService.setFraudStatus(id, request.getStatus());
    }

    @GetMapping("/kyc")
    public List<Map<String, Object>> kyc() {
        return adminService.kyc();
    }

    @GetMapping("/transactions")
    public List<Map<String, Object>> transactions(
            @RequestParam(required = false, defaultValue = "ALL") String channel,
            @RequestParam(required = false, defaultValue = "ALL") String type) {
        return adminService.transactions(channel, type);
    }

    @GetMapping("/loans")
    public List<Map<String, Object>> loans() {
        return adminService.loans();
    }

    @GetMapping("/reports")
    public Map<String, Object> reports() {
        return adminService.reports();
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> auditLogs() {
        return adminService.auditLogs();
    }

    @GetMapping("/settings")
    public SystemSettings settings() {
        return adminService.getSettings();
    }

    @PatchMapping("/settings")
    public SystemSettings updateSettings(@RequestBody SettingsPatchRequest patch) {
        return adminService.updateSettings(patch);
    }
}
