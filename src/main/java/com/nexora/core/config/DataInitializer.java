package com.nexora.core.config;

import com.nexora.core.wealth.WealthProduct;
import com.nexora.core.wealth.WealthProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/**
 * 启动时初始化理财产品的种子数据（幂等：已存在则跳过）。
 *
 * <p>利率严格按需求配置：3 个月 0.86%、6 个月 1.05%、12 个月 1.12%、36 个月 1.30%（月利率）。</p>
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final WealthProductRepository productRepository;

    public DataInitializer(WealthProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Override
    public void run(String... args) {
        if (productRepository.count() > 0) {
            log.info("理财产品已存在 {} 条，跳过初始化", productRepository.count());
            return;
        }

        List<WealthProduct> products = List.of(
                product("NX-W3", "寰序 · 季盈", 3, "0.0086", "1000.00", "R1", "3 个月灵活周转，月月生息", 1),
                product("NX-W6", "寰序 · 半载", 6, "0.0105", "1000.00", "R1", "半年稳健增值，收益更进一步", 2),
                product("NX-W12", "寰序 · 周岁", 12, "0.0112", "5000.00", "R2", "一年期主力产品，攻守兼备", 3),
                product("NX-W36", "寰序 · 长青", 36, "0.0130", "10000.00", "R2", "三年期长期主义，复利心态", 4)
        );

        productRepository.saveAll(products);
        log.info("已初始化 {} 款理财产品", products.size());
    }

    private WealthProduct product(String code, String name, int termMonths, String monthlyRate,
                                  String minAmount, String risk, String tagline, int sortNo) {
        WealthProduct p = new WealthProduct();
        p.setCode(code);
        p.setName(name);
        p.setTermMonths(termMonths);
        p.setMonthlyRate(new BigDecimal(monthlyRate));
        p.setMinAmount(new BigDecimal(minAmount));
        p.setRiskLevel(risk);
        p.setTagline(tagline);
        p.setActive(true);
        p.setSortNo(sortNo);
        return p;
    }
}
