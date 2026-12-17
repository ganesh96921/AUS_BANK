package com.ausbank.controller;

import com.ausbank.dto.ProfileDto;
import com.ausbank.dto.ProfileUpdateRequest;
import com.ausbank.service.ProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's own profile, available to every role. */
@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {

    private final ProfileService profileService;

    @GetMapping
    public ProfileDto getProfile(@AuthenticationPrincipal String userId) {
        return profileService.getProfile(userId);
    }

    @PutMapping
    public ProfileDto updateProfile(@AuthenticationPrincipal String userId,
                                    @RequestBody ProfileUpdateRequest request) {
        return profileService.updateProfile(userId, request);
    }
}
