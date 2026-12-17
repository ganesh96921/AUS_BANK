package com.ausbank.repository;

import com.ausbank.model.AppUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AppUserRepository extends JpaRepository<AppUser, String> {

    Optional<AppUser> findByEmail(String email);

    Optional<AppUser> findByMobile(String mobile);

    Optional<AppUser> findByCustomerId(String customerId);

    List<AppUser> findByRole(String role);

    List<AppUser> findByRoleOrderByFullNameAsc(String role);

    List<AppUser> findByRoleOrderByCreatedAtAsc(String role);

    Optional<AppUser> findFirstByRoleOrderByCreatedAtAsc(String role);

    boolean existsByEmail(String email);

    boolean existsByMobile(String mobile);

    long countByRole(String role);

    long countByRoleAndStatus(String role, String status);
}
