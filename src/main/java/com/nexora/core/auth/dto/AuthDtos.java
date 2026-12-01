package com.nexora.core.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * 认证相关请求体（Java 17 record + Jakarta Validation）。
 *
 * <p>集中在一个文件里便于对照前端 {@code api.js} 的入参结构。</p>
 */
public final class AuthDtos {

    private AuthDtos() {
    }

    /** 发送短信验证码：purpose = REGISTER | LOGIN | RESET */
    public record SendSmsRequest(
            @NotBlank(message = "请输入手机号")
            @Pattern(regexp = "^1\\d{10}$", message = "请输入 11 位、以 1 开头的手机号")
            String phone,

            @NotBlank(message = "缺少验证场景")
            String purpose,

            /** 图形验证码 token（注册/重置必填，登录可空） */
            String captchaToken,

            /** 用户输入的 4 位图形验证码 */
            String captchaCode
    ) {
    }

    /** 注册 / 重置密码共用：mode = REGISTER | RESET */
    public record RegisterRequest(
            @NotBlank(message = "请输入手机号")
            @Pattern(regexp = "^1\\d{10}$", message = "请输入 11 位、以 1 开头的手机号")
            String phone,

            @NotBlank(message = "请输入短信验证码")
            @Pattern(regexp = "^\\d{6}$", message = "短信验证码为 6 位数字")
            String smsCode,

            @NotBlank(message = "请设置登录密码")
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d)[A-Za-z\\d]{8,16}$",
                    message = "密码需为 8-16 位，且同时包含字母和数字")
            String password,

            @NotBlank(message = "请再次输入密码")
            String confirmPassword,

            /** REGISTER（默认）或 RESET */
            String mode
    ) {
    }

    /** 注册向导：仅校验短信验证码（不消费） */
    public record CheckSmsRequest(
            @NotBlank(message = "请输入手机号")
            @Pattern(regexp = "^1\\d{10}$", message = "请输入 11 位、以 1 开头的手机号")
            String phone,

            @NotBlank(message = "缺少验证场景")
            String purpose,

            @NotBlank(message = "请输入短信验证码")
            @Pattern(regexp = "^\\d{6}$", message = "短信验证码为 6 位数字")
            String smsCode
    ) {
    }

    /** 手机号 + 密码登录 */
    public record LoginPasswordRequest(
            @NotBlank(message = "请输入手机号")
            @Pattern(regexp = "^1\\d{10}$", message = "请输入 11 位、以 1 开头的手机号")
            String phone,

            @NotBlank(message = "请输入密码")
            String password
    ) {
    }

    /** 手机号 + 短信验证码登录 */
    public record LoginSmsRequest(
            @NotBlank(message = "请输入手机号")
            @Pattern(regexp = "^1\\d{10}$", message = "请输入 11 位、以 1 开头的手机号")
            String phone,

            @NotBlank(message = "请输入短信验证码")
            @Pattern(regexp = "^\\d{6}$", message = "短信验证码为 6 位数字")
            String smsCode
    ) {
    }

    /** 忘记密码：只需手机号 */
    public record ForgotRequest(
            @NotBlank(message = "请输入手机号")
            @Pattern(regexp = "^1\\d{10}$", message = "请输入 11 位、以 1 开头的手机号")
            String phone
    ) {
    }

    /** 设置 6 位数字交易密码（输入两遍） */
    public record PayPasswordRequest(
            @NotBlank(message = "请输入交易密码")
            @Pattern(regexp = "^\\d{6}$", message = "交易密码必须是 6 位数字")
            String payPassword,

            @NotBlank(message = "请再次输入交易密码")
            String confirmPayPassword
    ) {
    }
}
