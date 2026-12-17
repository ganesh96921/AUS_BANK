package com.ausbank.repository;

import com.ausbank.model.LoginActivity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LoginActivityRepository extends JpaRepository<LoginActivity, String> {

    List<LoginActivity> findByUserIdOrderByLoginAtDesc(String userId);
}
