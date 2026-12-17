package com.ausbank.service;

import com.ausbank.dto.ProfileDto;
import com.ausbank.dto.ProfileUpdateRequest;
import com.ausbank.exception.ApiException;
import com.ausbank.model.AppUser;
import com.ausbank.repository.AppUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/** Reads and updates the signed-in user's own profile. */
@Service
@RequiredArgsConstructor
public class ProfileService {

    private final AppUserRepository userRepository;
    private final AuditService auditService;

    public ProfileDto getProfile(String userId) {
        return ProfileDto.from(requireUser(userId));
    }

    @Transactional
    public ProfileDto updateProfile(String userId, ProfileUpdateRequest request) {
        AppUser user = requireUser(userId);

        String fullName = trim(request.getFullName());
        if (fullName.isEmpty()) {
            throw new ApiException("Full name is required.");
        }

        String email = trim(request.getEmail()).toLowerCase();
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ApiException("Enter a valid email address.");
        }
        userRepository.findByEmail(email)
                .filter(other -> !other.getId().equals(user.getId()))
                .ifPresent(other -> {
                    throw new ApiException("This email address is already in use.");
                });

        String mobile = trim(request.getMobile());
        if (mobile.replaceAll("\\D", "").length() < 10) {
            throw new ApiException("Enter a valid mobile number.");
        }
        userRepository.findByMobile(mobile)
                .filter(other -> !other.getId().equals(user.getId()))
                .ifPresent(other -> {
                    throw new ApiException("This mobile number is already in use.");
                });

        user.setFullName(fullName);
        user.setEmail(email);
        user.setMobile(mobile);
        user.setDateOfBirth(trim(request.getDateOfBirth()));
        user.setAddress(trim(request.getAddress()));
        user.setCity(trim(request.getCity()));
        user.setState(trim(request.getState()));
        user.setPinCode(trim(request.getPinCode()));
        user.setUpdatedAt(Instant.now());

        AppUser saved = userRepository.save(user);
        auditService.record(saved.getFullName(), saved.getRole(), "PROFILE_UPDATED", saved.getCustomerId(), "LOW");
        return ProfileDto.from(saved);
    }

    private AppUser requireUser(String userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException("Your session expired. Please sign in again."));
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }
}
