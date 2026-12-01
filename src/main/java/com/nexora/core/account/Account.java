package com.nexora.core.account;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 账户表 {@code accounts}：一个用户一个人民币活期账户。
 *
 * <p>{@code @Version} 提供乐观锁：并发存取时若版本号冲突会抛异常，
 * 由服务层提示“操作过于频繁”，避免余额被覆盖。</p>
 */
@Entity
@Table(name = "accounts", indexes = {
        @Index(name = "uk_accounts_user", columnList = "user_id", unique = true),
        @Index(name = "uk_accounts_no", columnList = "account_no", unique = true)
})
@Getter
@Setter
public class Account {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    /** 展示用账号：NX + 14 位数字 */
    @Column(name = "account_no", nullable = false, length = 32, unique = true)
    private String accountNo;

    /** 余额，精度 18,2（分） */
    @Column(nullable = false, precision = 18, scale = 2)
    private BigDecimal balance = BigDecimal.ZERO;

    @Column(nullable = false, length = 8)
    private String currency = "CNY";

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
