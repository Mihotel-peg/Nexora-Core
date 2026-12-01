package com.nexora.core.user;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

/**
 * 会话服务：签发 / 校验 / 注销登录令牌。
 *
 * <p>令牌为 32 字节安全随机数的十六进制串，不使用可预测的自增 ID。</p>
 */
@Service
public class SessionService {

    private final UserSessionRepository sessionRepository;
    private final SecureRandom random = new SecureRandom();
    private final int ttlHours;

    public SessionService(UserSessionRepository sessionRepository,
                          @Value("${nexora.session.ttl-hours:12}") int ttlHours) {
        this.sessionRepository = sessionRepository;
        this.ttlHours = ttlHours;
    }

    /** 为用户签发新令牌，并顺带清理过期会话 */
    @Transactional
    public String issue(Long userId) {
        sessionRepository.deleteByExpiresAtBefore(LocalDateTime.now());
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = toHex(bytes);

        UserSession session = new UserSession();
        session.setToken(token);
        session.setUserId(userId);
        session.setCreatedAt(LocalDateTime.now());
        session.setExpiresAt(LocalDateTime.now().plusHours(ttlHours));
        sessionRepository.save(session);
        return token;
    }

    /** 令牌 → userId；无效或过期返回 null */
    @Transactional(readOnly = true)
    public Long resolveUserId(String token) {
        if (token == null || token.isBlank()) {
            return null;
        }
        return sessionRepository.findById(token)
                .filter(s -> s.getExpiresAt().isAfter(LocalDateTime.now()))
                .map(UserSession::getUserId)
                .orElse(null);
    }

    @Transactional
    public void revoke(String token) {
        if (token != null && !token.isBlank()) {
            sessionRepository.deleteById(token);
        }
    }

    private String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
