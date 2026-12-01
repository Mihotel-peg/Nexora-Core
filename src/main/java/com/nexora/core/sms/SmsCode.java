package com.nexora.core.sms;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * 短信验证码表 {@code sms_codes}（第二轮验证）。
 *
 * <p>验证码为 0-9 的随机六位数。演示环境不接真实短信网关，
 * 发送接口会把验证码原样返回给前端弹窗展示；真实环境应改为仅下发短信。</p>
 */
@Entity
@Table(name = "sms_codes", indexes = {
        @Index(name = "idx_sms_phone_purpose", columnList = "phone,purpose,created_at")
})
@Getter
@Setter
public class SmsCode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 11)
    private String phone;

    /** 六位数字 */
    @Column(nullable = false, length = 6)
    private String code;

    /** REGISTER / LOGIN / RESET */
    @Column(nullable = false, length = 16)
    private String purpose;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(nullable = false)
    private boolean used = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
