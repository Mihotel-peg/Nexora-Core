package com.nexora.core.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * 用户表 {@code users}。
 *
 * <p>一个用户对应一个人民币账户（{@code accounts} 表由 Account 实体维护）。</p>
 */
@Entity
@Table(name = "users", indexes = {
        @Index(name = "uk_users_phone", columnList = "phone", unique = true)
})
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 登录手机号：11 位、以 1 开头，全局唯一 */
    @Column(nullable = false, length = 11, unique = true)
    private String phone;

    /** 展示用昵称，默认取手机号后四位 */
    @Column(nullable = false, length = 32)
    private String nickname;

    /** 登录密码的 BCrypt 散列（8-16 位字母+数字） */
    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    /** 登录密码的 AES-GCM 密文，仅用于“忘记密码”找回 */
    @Column(name = "password_cipher", nullable = false, length = 255)
    private String passwordCipher;

    /** 6 位数字交易密码的 BCrypt 散列，未设置时为 null */
    @Column(name = "pay_password_hash", length = 100)
    private String payPasswordHash;

    /** 是否已完成交易密码设置（注册后强制引导设置） */
    @Column(name = "pay_password_set", nullable = false)
    private boolean payPasswordSet = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "last_login_at")
    private LocalDateTime lastLoginAt;

    /** ACTIVE / FROZEN */
    @Column(nullable = false, length = 16)
    private String status = "ACTIVE";
}
