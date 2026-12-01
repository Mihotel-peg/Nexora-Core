package com.nexora.core.captcha;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CaptchaChallengeRepository extends JpaRepository<CaptchaChallenge, String> {
}
