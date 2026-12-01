package com.nexora.core.wealth;

import com.nexora.core.account.AccountService;
import com.nexora.core.common.BizException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 理财服务：产品目录、购买、赎回、持仓查询。
 *
 * <p>计息公式（单利）：</p>
 * <pre>利息 = 本金 × 月利率 × 期限(月)</pre>
 * <p>购买时把利率与期限快照进持仓，保证产品调价不影响已购订单。</p>
 */
@Service
public class WealthService {

    private final WealthProductRepository productRepository;
    private final InvestmentRepository investmentRepository;
    private final AccountService accountService;

    public WealthService(WealthProductRepository productRepository,
                         InvestmentRepository investmentRepository,
                         AccountService accountService) {
        this.productRepository = productRepository;
        this.investmentRepository = investmentRepository;
        this.accountService = accountService;
    }

    /** 产品列表：附年化利率与“万元到期收益”方便前端直接展示 */
    @Transactional(readOnly = true)
    public List<ProductView> listProducts() {
        return productRepository.findByActiveTrueOrderBySortNoAsc().stream()
                .map(p -> new ProductView(
                        p.getId(), p.getCode(), p.getName(), p.getTermMonths(),
                        p.getMonthlyRate(), p.getMonthlyRate().multiply(BigDecimal.valueOf(12)),
                        p.getMinAmount(), p.getRiskLevel(), p.getTagline(),
                        // 每 1 万元到期利息 = 10000 × 月利率 × 期限
                        p.getMonthlyRate().multiply(BigDecimal.valueOf(10000)).multiply(BigDecimal.valueOf(p.getTermMonths()))
                                .setScale(2, RoundingMode.HALF_UP)))
                .toList();
    }

    /** 购买：校验交易密码 → 校验起投金额 → 扣款 → 生成持仓 */
    @Transactional
    public Investment buy(Long userId, String productCode, BigDecimal amount, String payPassword) {
        accountService.requirePayPassword(userId, payPassword);

        WealthProduct product = productRepository.findByCode(productCode)
                .filter(WealthProduct::isActive)
                .orElseThrow(() -> new BizException(404, "理财产品不存在或已下架"));

        BigDecimal principal = amount == null ? BigDecimal.ZERO : amount.setScale(2, RoundingMode.HALF_UP);
        if (principal.compareTo(product.getMinAmount()) < 0) {
            throw new BizException("起投金额为 " + product.getMinAmount().stripTrailingZeros().toPlainString() + " 元");
        }

        // 余额校验在 applyDelta 内完成
        accountService.applyDelta(userId, principal.negate(), "INVEST",
                "购买理财 " + product.getName());

        BigDecimal interest = principal.multiply(product.getMonthlyRate())
                .multiply(BigDecimal.valueOf(product.getTermMonths()))
                .setScale(2, RoundingMode.HALF_UP);

        LocalDateTime now = LocalDateTime.now();
        Investment investment = new Investment();
        investment.setUserId(userId);
        investment.setAccountId(accountService.requireByUserId(userId).getId());
        investment.setProductId(product.getId());
        investment.setProductName(product.getName());
        investment.setPrincipal(principal);
        investment.setTermMonths(product.getTermMonths());
        investment.setMonthlyRate(product.getMonthlyRate());
        investment.setExpectedInterest(interest);
        investment.setStartAt(now);
        investment.setMaturityAt(now.plusMonths(product.getTermMonths()));
        investment.setStatus("ACTIVE");
        return investmentRepository.save(investment);
    }

    /** 持仓列表：补充“已持有天数 / 预计到期本息 / 是否已到期” */
    @Transactional(readOnly = true)
    public List<HoldingView> myHoldings(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        return investmentRepository.findByUserIdOrderByIdDesc(userId).stream()
                .map(i -> new HoldingView(
                        i.getId(), i.getProductName(), i.getPrincipal(), i.getTermMonths(),
                        i.getMonthlyRate(), i.getExpectedInterest(),
                        i.getPrincipal().add(i.getExpectedInterest()),
                        i.getStartAt(), i.getMaturityAt(), i.getStatus(),
                        !now.isBefore(i.getMaturityAt())))
                .toList();
    }

    /** 到期赎回：本金 + 利息回补账户余额 */
    @Transactional
    public BigDecimal redeem(Long userId, Long investmentId, String payPassword) {
        accountService.requirePayPassword(userId, payPassword);
        Investment investment = investmentRepository.findById(investmentId)
                .filter(i -> i.getUserId().equals(userId))
                .orElseThrow(() -> new BizException(404, "持仓不存在"));
        if ("REDEEMED".equals(investment.getStatus())) {
            throw new BizException("该笔理财已赎回");
        }
        if (LocalDateTime.now().isBefore(investment.getMaturityAt())) {
            throw new BizException("尚未到期，暂不可赎回");
        }

        BigDecimal total = investment.getPrincipal().add(investment.getExpectedInterest());
        accountService.applyDelta(userId, total, "REDEEM", "理财到期赎回 " + investment.getProductName());
        investment.setStatus("REDEEMED");
        investment.setRedeemedAt(LocalDateTime.now());
        investmentRepository.save(investment);
        return total;
    }

    // ------------------------------------------------------------------ 视图

    public record ProductView(Long id, String code, String name, int termMonths,
                              BigDecimal monthlyRate, BigDecimal annualRate,
                              BigDecimal minAmount, String riskLevel, String tagline,
                              BigDecimal interestPer10k) {
    }

    public record HoldingView(Long id, String productName, BigDecimal principal, int termMonths,
                              BigDecimal monthlyRate, BigDecimal expectedInterest, BigDecimal maturityAmount,
                              LocalDateTime startAt, LocalDateTime maturityAt, String status, boolean matured) {
    }
}
