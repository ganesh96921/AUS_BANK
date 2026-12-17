package com.ausbank.controller;

import com.ausbank.dto.ForgotPasswordRequest;
import com.ausbank.dto.LoginRequest;
import com.ausbank.dto.RegisterRequest;
import com.ausbank.dto.ResendOtpRequest;
import com.ausbank.dto.ResetPasswordRequest;
import com.ausbank.dto.VerifyOtpRequest;
import com.ausbank.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/verify-otp")
    public Map<String, Object> verifyOtp(HttpServletRequest httpRequest, @RequestBody VerifyOtpRequest request) {
        return authService.verifyOtp(request, httpRequest.getHeader("User-Agent"), clientIp(httpRequest));
    }

    @PostMapping("/register")
    public Map<String, Object> register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@RequestBody ForgotPasswordRequest request) {
        return authService.forgotPassword(request);
    }

    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(@RequestBody ResetPasswordRequest request) {
        return authService.resetPassword(request);
    }

    @PostMapping("/resend-otp")
    public Map<String, Object> resendOtp(@RequestBody ResendOtpRequest request) {
        return authService.resendOtp(request);
    }

    /** Best-effort client IP, honouring a proxy's forwarding header when present. */
    private static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
