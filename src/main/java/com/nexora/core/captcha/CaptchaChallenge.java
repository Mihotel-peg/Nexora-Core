package com.nexora.core.captcha;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * 图形验证码挑战表 {@code captcha_challenges}（第一轮验证）。
 *
 * <p>验证码本身不放在前端 Cookie 或内存里，而是以随机 token 为键落库，
 * 这样即使服务重启也能继续校验，且天然支持多实例。</p>
 */
@Entity
@Table(name = "captcha_challenges")
@Getter
@Setter
public class CaptchaChallenge {

    /** 随机挑战 ID（32 位十六进制） */
    @Id
    @Column(length = 64)
    private String token;

    /** 4 位大写字母答案 */
    @Column(nullable = false, length = 8)
    private String answer;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(nullable = false)
    private boolean used = false;
}
