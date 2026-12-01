package com.nexora.core.common;

/**
 * 业务异常：由 {@link GlobalExceptionHandler} 统一转换为 {@link ApiResponse}。
 *
 * <p>使用方式：在 Service 里直接 {@code throw new BizException("验证码错误");}，
 * 控制器无需 try/catch，也无需层层返回错误码。</p>
 */
public class BizException extends RuntimeException {

    /** 业务错误码，默认 400 */
    private final int code;

    public BizException(String message) {
        this(400, message);
    }

    public BizException(int code, String message) {
        super(message);
        this.code = code;
    }

    public int getCode() {
        return code;
    }

    /** 未登录 / 登录态失效 */
    public static BizException unauthorized() {
        return new BizException(401, "登录状态已失效，请重新登录");
    }
}
