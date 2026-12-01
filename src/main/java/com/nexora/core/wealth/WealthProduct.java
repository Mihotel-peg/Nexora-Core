package com.nexora.core.wealth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * 理财产品表 {@code wealth_products}。
 *
 * <p>利率规则（月利率，按需求固定）：</p>
 * <ul>
 *   <li>3 个月：0.86% / 月</li>
 *   <li>6 个月：1.05% / 月</li>
 *   <li>12 个月：1.12% / 月</li>
 *   <li>36 个月及以上：1.30% / 月</li>
 * </ul>
 */
@Entity
@Table(name = "wealth_products", indexes = {
        @Index(name = "uk_product_code", columnList = "code", unique = true)
})
@Getter
@Setter
public class WealthProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 产品代码，例如 NX-W3 */
    @Column(nullable = false, length = 32, unique = true)
    private String code;

    /** 产品名称 */
    @Column(nullable = false, length = 64)
    private String name;

    /** 期限（月） */
    @Column(name = "term_months", nullable = false)
    private int termMonths;

    /** 月利率，0.0086 表示 0.86% */
    @Column(name = "monthly_rate", nullable = false, precision = 8, scale = 6)
    private BigDecimal monthlyRate;

    /** 起投金额 */
    @Column(name = "min_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal minAmount;

    /** 风险等级：R1 谨慎型 / R2 稳健型 / R3 平衡型 */
    @Column(name = "risk_level", nullable = false, length = 8)
    private String riskLevel;

    /** 一句话卖点 */
    @Column(length = 120)
    private String tagline;

    @Column(nullable = false)
    private boolean active = true;

    /** 排序权重（越小越靠前） */
    @Column(name = "sort_no", nullable = false)
    private int sortNo = 0;
}
