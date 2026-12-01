package com.nexora.core.loan;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 贷款表 {@code loans}。
 *
 * <p>年利率按金额分档（需求口径）：</p>
 * <ul>
 *   <li>≤ 100,000 元：6.0%</li>
 *   <li>≤ 1,000,000 元：4.0%</li>
 *   <li>&gt; 1,000,000 元：3.0%</li>
 * </ul>
 * <p>利息按单利计：{@code 本金 × 年利率 × 期限(月)/12}。</p>
 */
@Entity
@Table(name = "loans", indexes = {
        @Index(name = "idx_loan_user", columnList = "user_id,disbursed_at")
})
@Getter
@Setter
public class Loan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "account_id", nullable = false)
    private Long accountId;

    /** 借款本金 */
    @Column(nullable = false, precision = 18, scale = 2)
    private BigDecimal amount;

    /** 年利率，0.06 表示 6% */
    @Column(name = "annual_rate", nullable = false, precision = 8, scale = 6)
    private BigDecimal annualRate;

    /** 期限（月） */
    @Column(name = "term_months", nullable = false)
    private int termMonths;

    /** 利息总额 */
    @Column(name = "total_interest", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalInterest;

    /** 应还总额 = 本金 + 利息 */
    @Column(name = "total_repayment", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalRepayment;

    /** 已还金额 */
    @Column(name = "repaid_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal repaidAmount = BigDecimal.ZERO;

    /** 借款用途 */
    @Column(length = 120)
    private String purpose;

    /** ACTIVE 还款中 / REPAID 已结清 */
    @Column(nullable = false, length = 16)
    private String status = "ACTIVE";

    @Column(name = "disbursed_at", nullable = false)
    private LocalDateTime disbursedAt = LocalDateTime.now();

    @Column(name = "due_at", nullable = false)
    private LocalDateTime dueAt;

    @Column(name = "repaid_at")
    private LocalDateTime repaidAt;
}
