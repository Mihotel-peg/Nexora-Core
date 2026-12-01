package com.nexora.core.loan;

import com.nexora.core.account.AccountService;
import com.nexora.core.common.BizException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 贷款服务：额度试算、申请放款、还款、查询。
 *
 * <p>利率分档与利息口径见 {@link Loan} 的类注释；放款即刻入账到活期账户，
 * 还款需一次性结清本息。</p>
 */
@Service
public class LoanService {

    private static final BigDecimal TIER_1_LIMIT = new BigDecimal("100000");
    private static final BigDecimal TIER_2_LIMIT = new BigDecimal("1000000");
    private static final BigDecimal RATE_TIER_1 = new BigDecimal("0.060");
    private static final BigDecimal RATE_TIER_2 = new BigDecimal("0.040");
    private static final BigDecimal RATE_TIER_3 = new BigDecimal("0.030");
    private static final int MIN_TERM = 3;
    private static final int MAX_TERM = 60;

    private final LoanRepository loanRepository;
    private final AccountService accountService;

    public LoanService(LoanRepository loanRepository, AccountService accountService) {
        this.loanRepository = loanRepository;
        this.accountService = accountService;
    }

    /** 按金额匹配年利率：10 万及以下 6%，100 万及以下 4%，超过 100 万 3% */
    public BigDecimal annualRateFor(BigDecimal amount) {
        if (amount.compareTo(TIER_1_LIMIT) <= 0) {
            return RATE_TIER_1;
        }
        if (amount.compareTo(TIER_2_LIMIT) <= 0) {
            return RATE_TIER_2;
        }
        return RATE_TIER_3;
    }

    /** 试算：前端在提交前展示利率、利息、到期应还 */
    public Quote quote(BigDecimal amount, int termMonths) {
        BigDecimal principal = normalizeAmount(amount);
        int term = normalizeTerm(termMonths);
        BigDecimal rate = annualRateFor(principal);
        BigDecimal interest = interestOf(principal, rate, term);
        return new Quote(principal, rate, term, interest, principal.add(interest));
    }

    /** 申请贷款：校验交易密码 → 放款入账 → 生成借据 */
    @Transactional
    public Loan apply(Long userId, BigDecimal amount, int termMonths, String purpose, String payPassword) {
        accountService.requirePayPassword(userId, payPassword);

        Quote quote = quote(amount, termMonths);
        LocalDateTime now = LocalDateTime.now();

        Loan loan = new Loan();
        loan.setUserId(userId);
        loan.setAccountId(accountService.requireByUserId(userId).getId());
        loan.setAmount(quote.principal());
        loan.setAnnualRate(quote.annualRate());
        loan.setTermMonths(quote.termMonths());
        loan.setTotalInterest(quote.interest());
        loan.setTotalRepayment(quote.totalRepayment());
        loan.setRepaidAmount(BigDecimal.ZERO);
        loan.setPurpose(purpose == null || purpose.isBlank() ? "综合消费" : purpose.trim());
        loan.setStatus("ACTIVE");
        loan.setDisbursedAt(now);
        loan.setDueAt(now.plusMonths(quote.termMonths()));
        Loan saved = loanRepository.save(loan);

        // 放款：资金进入活期账户
        accountService.applyDelta(userId, quote.principal(), "LOAN_DISBURSE", "贷款放款 #" + saved.getId());
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Loan> myLoans(Long userId) {
        return loanRepository.findByUserIdOrderByIdDesc(userId);
    }

    /** 一次性结清剩余本息 */
    @Transactional
    public RepayResult repay(Long userId, Long loanId, String payPassword) {
        accountService.requirePayPassword(userId, payPassword);

        Loan loan = loanRepository.findById(loanId)
                .filter(l -> l.getUserId().equals(userId))
                .orElseThrow(() -> new BizException(404, "借据不存在"));
        if ("REPAID".equals(loan.getStatus())) {
            throw new BizException("该笔贷款已结清");
        }
        BigDecimal remaining = loan.getTotalRepayment().subtract(loan.getRepaidAmount())
                .setScale(2, RoundingMode.HALF_UP);

        accountService.applyDelta(userId, remaining.negate(), "LOAN_REPAY", "贷款还款 #" + loan.getId());
        loan.setRepaidAmount(loan.getTotalRepayment());
        loan.setStatus("REPAID");
        loan.setRepaidAt(LocalDateTime.now());
        loanRepository.save(loan);

        return new RepayResult(remaining, loan.getTotalInterest());
    }

    // ---------------------------------------------------------------- 内部方法

    private BigDecimal interestOf(BigDecimal principal, BigDecimal annualRate, int termMonths) {
        return principal.multiply(annualRate)
                .multiply(BigDecimal.valueOf(termMonths))
                .divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
    }

    private BigDecimal normalizeAmount(BigDecimal amount) {
        if (amount == null) {
            throw new BizException("请输入借款金额");
        }
        BigDecimal value = amount.setScale(2, RoundingMode.HALF_UP);
        if (value.compareTo(new BigDecimal("1000")) < 0) {
            throw new BizException("最低借款金额为 1,000 元");
        }
        if (value.compareTo(new BigDecimal("5000000")) > 0) {
            throw new BizException("最高借款金额为 500 万元");
        }
        return value;
    }

    private int normalizeTerm(int termMonths) {
        if (termMonths < MIN_TERM || termMonths > MAX_TERM) {
            throw new BizException("借款期限需在 3-60 个月之间");
        }
        return termMonths;
    }

    // ------------------------------------------------------------------ 视图

    public record Quote(BigDecimal principal, BigDecimal annualRate, int termMonths,
                        BigDecimal interest, BigDecimal totalRepayment) {
    }

    public record RepayResult(BigDecimal repaid, BigDecimal interest) {
    }
}
