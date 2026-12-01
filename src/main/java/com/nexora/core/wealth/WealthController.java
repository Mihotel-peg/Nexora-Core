package com.nexora.core.wealth;

import com.nexora.core.common.ApiResponse;
import com.nexora.core.config.AuthInterceptor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

/**
 * 理财接口（均需登录；购买/赎回额外需要 6 位交易密码）。
 *
 * <pre>
 * GET  /api/wealth/products      产品列表（含月利率、年化、万元到期收益）
 * POST /api/wealth/buy           购买
 * GET  /api/wealth/holdings      我的持仓
 * POST /api/wealth/{id}/redeem   到期赎回
 * </pre>
 */
@RestController
@RequestMapping("/api/wealth")
public class WealthController {

    private final WealthService wealthService;

    public WealthController(WealthService wealthService) {
        this.wealthService = wealthService;
    }

    @GetMapping("/products")
    public ApiResponse<List<WealthService.ProductView>> products() {
        return ApiResponse.ok(wealthService.listProducts());
    }

    @PostMapping("/buy")
    public ApiResponse<Investment> buy(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
                                       @Valid @RequestBody BuyRequest request) {
        return ApiResponse.ok(wealthService.buy(userId, request.productCode(), request.amount(), request.payPassword()));
    }

    @GetMapping("/holdings")
    public ApiResponse<List<WealthService.HoldingView>> holdings(
            @RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId) {
        return ApiResponse.ok(wealthService.myHoldings(userId));
    }

    @PostMapping("/{id}/redeem")
    public ApiResponse<RedeemResult> redeem(@RequestAttribute(AuthInterceptor.ATTR_USER_ID) Long userId,
                                            @PathVariable Long id,
                                            @Valid @RequestBody RedeemRequest request) {
        BigDecimal credited = wealthService.redeem(userId, id, request.payPassword());
        return ApiResponse.ok(new RedeemResult(credited));
    }

    public record BuyRequest(
            @NotBlank(message = "请选择理财产品") String productCode,
            @NotNull(message = "请输入购买金额") BigDecimal amount,
            @NotNull(message = "请输入交易密码") String payPassword
    ) {
    }

    public record RedeemRequest(@NotNull(message = "请输入交易密码") String payPassword) {
    }

    public record RedeemResult(BigDecimal credited) {
    }
}
