package com.nexora.core.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;

public interface UserSessionRepository extends JpaRepository<UserSession, String> {

    void deleteByExpiresAtBefore(LocalDateTime time);
}
