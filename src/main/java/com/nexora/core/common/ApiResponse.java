package com.nexora.core.common;

/**
 * 统一响应包装。
 *
 * <p>约定：HTTP 状态码恒为 200，业务结果由 {@code code} 表达：</p>
 * <ul>
 *   <li>{@code 0}   成功</li>
 *   <li>{@code 400} 参数/业务校验失败（前端直接 toast {@code message}）</li>
 *   <li>{@code 401} 未登录或登录已失效（前端跳转登录页）</li>
 *   <li>{@code 409} 状态冲突（如重复注册）</li>
 *   <li>{@code 500} 服务端异常</li>
 * </ul>
 *
 * @param code    业务状态码
 * @param message 人类可读的提示信息
 * @param data    业务数据
 */
public record ApiResponse<T>(int code, String message, T data) {

    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(0, "ok", data);
    }

    public static ApiResponse<Void> ok() {
        return new ApiResponse<>(0, "ok", null);
    }

    public static <T> ApiResponse<T> fail(int code, String message) {
        return new ApiResponse<>(code, message, null);
    }
}
