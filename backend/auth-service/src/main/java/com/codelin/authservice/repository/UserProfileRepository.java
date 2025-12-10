package com.codelin.authservice.repository;

import com.codelin.authservice.entity.UserProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserProfileRepository extends JpaRepository<UserProfile, Long> {
    Optional<UserProfile> findByAccountId(Long accountId);
    Optional<UserProfile> findByUsername(String username);

    boolean existsByUsername(String username);

    Optional<UserProfile> findByEmail(String email);
}