package com.nexora.core.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * 登录会话表 {@code user_sessions}：令牌即主键。
 *
 * <p>会话落库（而不是放内存）有两个好处：服务重启后登录态不丢；多实例部署时可共享。</p>
 */
@Entity
@Table(name = "user_sessions", indexes = {
        @Index(name = "idx_sessions_user", columnList = "user_id")
})
@Getter
@Setter
public class UserSession {

    /** 随机令牌（64 位十六进制） */
    @Id
    @Column(length = 64)
    private String token;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "user_agent", length = 255)
    private String userAgent;
}
