package com.nexora.core.wealth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 用户持仓表 {@code investments}。
 *
 * <p>利息采用单利：{@code principal × monthlyRate × termMonths}，
 * 到期日本息合计自动可赎回。</p>
 */
@Entity
@Table(name = "investments", indexes = {
        @Index(name = "idx_invest_user", columnList = "user_id,start_at")
})
@Getter
@Setter
public class Investment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "account_id", nullable = false)
    private Long accountId;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "product_name", nullable = false, length = 64)
    private String productName;

    /** 本金 */
    @Column(nullable = false, precision = 18, scale = 2)
    private BigDecimal principal;

    @Column(name = "term_months", nullable = false)
    private int termMonths;

    /** 购买时的月利率快照（避免产品后续调价影响存量） */
    @Column(name = "monthly_rate", nullable = false, precision = 8, scale = 6)
    private BigDecimal monthlyRate;

    /** 到期应得利息 */
    @Column(name = "expected_interest", nullable = false, precision = 18, scale = 2)
    private BigDecimal expectedInterest;

    @Column(name = "start_at", nullable = false)
    private LocalDateTime startAt;

    @Column(name = "maturity_at", nullable = false)
    private LocalDateTime maturityAt;

    /** ACTIVE 持有中 / REDEEMED 已赎回 */
    @Column(nullable = false, length = 16)
    private String status = "ACTIVE";

    @Column(name = "redeemed_at")
    private LocalDateTime redeemedAt;
}
