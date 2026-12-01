package com.nexora.core.account;

import com.nexora.core.auth.AuthService;
import com.nexora.core.auth.dto.AuthDtos;
import com.nexora.core.common.ApiResponse;
import com.nexora.core.config.AuthInterceptor;
import com.nexora.core.txn.TransactionRecord;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

/**
 * 账户接口（全部要求登录，令牌由 {@link AuthInterceptor} 校验）。
 *
 * <pre>
 * GET  /api/account/profile        个人资料 + 账号 + 余额
 * GET  /api/account/balance        查看余额
 * POST /api/account/deposit        存款（需交易密码）
 * POST /api/account/withdraw       提现（需交易密码）
 * POST /api/account/pay-password   设置 6 位交易密码
 * POST /api/account/logout         退出登录
 * GET  /api/account/transactions   交易流水
 * </pre>
 */
@RestController
@RequestMapping("/api/account")
public class AccountController {

    private final AccountService accountService;
    private final AuthService authService;

    public AccountController(AccountService accountService, AuthService authService) {
        this.accountService = accountService;
        this.authService = authService;
    }

    @GetMapping("/profile")
    public ApiResponse<AuthService.ProfileView> profile(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId) {
        return ApiResponse.ok(authService.profile(userId));
    }

    @GetMapping("/balance")
    public ApiResponse<AccountService.BalanceView> balance(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId) {
        return ApiResponse.ok(accountService.balance(userId));
    }

    @PostMapping("/deposit")
    public ApiResponse<AccountService.BalanceView> deposit(
            @RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
            @Valid @RequestBody MoneyRequest request) {
        return ApiResponse.ok(accountService.deposit(userId, request.amount(), request.channel(), request.payPassword()));
    }

    @PostMapping("/withdraw")
    public ApiResponse<AccountService.BalanceView> withdraw(
            @RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
            @Valid @RequestBody MoneyRequest request) {
        return ApiResponse.ok(accountService.withdraw(userId, request.amount(), request.channel(), request.payPassword()));
    }

    /** 注册成功后引导设置交易密码（也可在“我的”里重设） */
    @PostMapping("/pay-password")
    public ApiResponse<Void> setPayPassword(
            @RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
            @Valid @RequestBody AuthDtos.PayPasswordRequest request) {
        authService.setPayPassword(userId, request.payPassword(), request.confirmPayPassword());
        return ApiResponse.ok();
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            authService.logout(header.substring(7).trim());
        }
        return ApiResponse.ok();
    }

    @GetMapping("/transactions")
    public ApiResponse<List<TransactionRecord>> transactions(
            @RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
            @RequestParam(defaultValue = "30") int limit) {
        return ApiResponse.ok(accountService.recentTransactions(userId, limit));
    }

    /** 存款/提现请求体 */
    public record MoneyRequest(
            @NotNull(message = "请输入金额") BigDecimal amount,
            @NotNull(message = "请选择渠道") String channel,
            @NotNull(message = "请输入交易密码") String payPassword
    ) {
    }
}
