package com.ausbank.controller;

import com.ausbank.dto.BeneficiaryLookupRequest;
import com.ausbank.dto.TransferConfirmRequest;
import com.ausbank.dto.TransferPreviewRequest;
import com.ausbank.dto.TransferRequest;
import com.ausbank.dto.TransferResponse;
import com.ausbank.service.BankingService;
import com.ausbank.service.FundTransferService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Fund transfer APIs. The legacy {@code POST /api/transfers} endpoint is kept for
 * backward compatibility; the account-to-account flow uses the
 * validate / preview / confirm / history endpoints below.
 */
@RestController
@RequestMapping("/api/transfers")
@RequiredArgsConstructor
public class TransferController {

    private final BankingService bankingService;
    private final FundTransferService fundTransferService;

    /** Legacy beneficiary-list transfer (kept so existing screens keep working). */
    @PostMapping
    public Map<String, Object> createTransfer(@Valid @RequestBody TransferRequest request) {
        return bankingService.transfer(request);
    }

    /** Verify a beneficiary account number and return the holder name and account type. */
    @PostMapping("/validate")
    public Map<String, Object> validate(@Valid @RequestBody BeneficiaryLookupRequest request) {
        return fundTransferService.validateBeneficiary(request);
    }

    /** Build a non-mutating transfer preview (fees, total debit, type, OTP requirement). */
    @PostMapping("/preview")
    public Map<String, Object> preview(@Valid @RequestBody TransferPreviewRequest request) {
        return fundTransferService.preview(request);
    }

    /** Execute the transfer atomically and return the receipt-grade response. */
    @PostMapping("/confirm")
    public TransferResponse confirm(@Valid @RequestBody TransferConfirmRequest request) {
        return fundTransferService.confirm(request);
    }

    /** Issue a one-time code for high-value transfers. */
    @PostMapping("/otp")
    public Map<String, Object> issueOtp() {
        return fundTransferService.issueTransferOtp();
    }

    /** Transfer history for the signed-in user (all transfers for administrators). */
    @GetMapping("/history")
    public Map<String, Object> history(@RequestParam(required = false) String search,
                                       @RequestParam(required = false) String status) {
        return fundTransferService.history(search, status);
    }

    /** Fetch a single transfer. */
    @GetMapping("/{id}")
    public TransferResponse getTransfer(@PathVariable String id) {
        return fundTransferService.getTransfer(id);
    }

    /** Fetch a transfer receipt including its General Ledger journals. */
    @GetMapping("/{id}/receipt")
    public Map<String, Object> receipt(@PathVariable String id) {
        return fundTransferService.receipt(id);
    }
}
