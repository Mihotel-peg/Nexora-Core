package com.nexora.core.loan;

import com.nexora.core.common.ApiResponse;
import com.nexora.core.config.AuthInterceptor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

/**
 * 贷款接口（均需登录；申请与还款需要 6 位交易密码）。
 *
 * <pre>
 * POST /api/loan/quote     额度/利息试算（不需要交易密码）
 * POST /api/loan/apply     申请放款
 * GET  /api/loan/list      我的借据
 * POST /api/loan/{id}/repay 一次性结清
 * </pre>
 */
@RestController
@RequestMapping("/api/loan")
public class LoanController {

    private final LoanService loanService;

    public LoanController(LoanService loanService) {
        this.loanService = loanService;
    }

    @PostMapping("/quote")
    public ApiResponse<LoanService.Quote> quote(@Valid @RequestBody QuoteRequest request) {
        return ApiResponse.ok(loanService.quote(request.amount(), request.termMonths()));
    }

    @PostMapping("/apply")
    public ApiResponse<Loan> apply(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
                                   @Valid @RequestBody ApplyRequest request) {
        return ApiResponse.ok(loanService.apply(userId, request.amount(), request.termMonths(),
                request.purpose(), request.payPassword()));
    }

    @GetMapping("/list")
    public ApiResponse<List<Loan>> list(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId) {
        return ApiResponse.ok(loanService.myLoans(userId));
    }

    @PostMapping("/{id}/repay")
    public ApiResponse<LoanService.RepayResult> repay(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
                                                      @PathVariable Long id,
                                                      @Valid @RequestBody RepayRequest request) {
        return ApiResponse.ok(loanService.repay(userId, id, request.payPassword()));
    }

    public record QuoteRequest(
            @NotNull(message = "请输入借款金额") BigDecimal amount,
            @Min(value = 3, message = "期限至少 3 个月") @Max(value = 60, message = "期限最长 60 个月")
            int termMonths
    ) {
    }

    public record ApplyRequest(
            @NotNull(message = "请输入借款金额") BigDecimal amount,
            @Min(value = 3, message = "期限至少 3 个月") @Max(value = 60, message = "期限最长 60 个月")
            int termMonths,
            String purpose,
            @NotNull(message = "请输入交易密码") String payPassword
    ) {
    }

    public record RepayRequest(@NotNull(message = "请输入交易密码") String payPassword) {
    }
}
