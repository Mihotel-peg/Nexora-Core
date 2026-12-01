package com.nexora.core.txn;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 交易流水表 {@code transactions}：所有资金变动都会写一条，便于对账与展示。
 *
 * <p>type 取值：DEPOSIT 存款 / WITHDRAW 提现 / INVEST 购买理财 / REDEEM 赎回
 * / LOAN_DISBURSE 放款 / LOAN_REPAY 还款。</p>
 * <p>channel 取值：BANK_CARD 银行卡 / WECHAT 微信 / ALIPAY 支付宝 / SYSTEM 系统内部。</p>
 */
@Entity
@Table(name = "transactions", indexes = {
        @Index(name = "idx_txn_user_time", columnList = "user_id,created_at")
})
@Getter
@Setter
public class TransactionRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "account_id", nullable = false)
    private Long accountId;

    @Column(nullable = false, length = 24)
    private String type;

    @Column(nullable = false, length = 24)
    private String channel;

    /** 正数=入账，负数=出账 */
    @Column(nullable = false, precision = 18, scale = 2)
    private BigDecimal amount;

    @Column(name = "balance_after", nullable = false, precision = 18, scale = 2)
    private BigDecimal balanceAfter;

    @Column(length = 120)
    private String memo;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
