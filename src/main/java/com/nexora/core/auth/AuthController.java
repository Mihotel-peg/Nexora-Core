package com.nexora.core.auth;

import com.nexora.core.auth.dto.AuthDtos;
import com.nexora.core.captcha.CaptchaService;
import com.nexora.core.common.ApiResponse;
import com.nexora.core.sms.SmsService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 公开认证接口（不要求登录）。
 *
 * <pre>
 * POST /api/auth/captcha        获取图形验证码（第一轮）
 * POST /api/auth/sms            发送短信验证码（第二轮；登录场景可不带图形验证码）
 * POST /api/auth/register       注册 / 重置密码（mode=REGISTER|RESET）
 * POST /api/auth/login/password 手机号 + 密码登录
 * POST /api/auth/login/sms      手机号 + 短信验证码登录
 * POST /api/auth/forgot         忘记密码（短信回传原密码，演示用）
 * </pre>
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /** 第一轮验证：返回 token 与 4 字母图片 */
    @PostMapping("/captcha")
    public ApiResponse<CaptchaService.CaptchaPayload> captcha() {
        return ApiResponse.ok(authService.newCaptcha());
    }

    /** 第二轮验证：发送六位短信验证码（演示环境直接返回明文用于弹窗展示） */
    @PostMapping("/sms")
    public ApiResponse<SmsService.SmsResult> sendSms(@Valid @RequestBody AuthDtos.SendSmsRequest request) {
        return ApiResponse.ok(authService.sendSms(
                request.phone(), request.purpose(), request.captchaToken(), request.captchaCode()));
    }

    /** 注册向导第二步：仅校验短信验证码是否正确（不消费） */
    @PostMapping("/sms/check")
    public ApiResponse<Void> checkSms(@Valid @RequestBody AuthDtos.CheckSmsRequest request) {
        authService.checkSms(request.phone(), request.purpose(), request.smsCode());
        return ApiResponse.ok();
    }

    /** 注册 / 重新设置密码 */
    @PostMapping("/register")
    public ApiResponse<AuthService.AuthResult> register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        return ApiResponse.ok(authService.registerOrReset(
                request.phone(), request.smsCode(), request.password(),
                request.confirmPassword(), request.mode()));
    }

    @PostMapping("/login/password")
    public ApiResponse<AuthService.AuthResult> loginByPassword(
            @Valid @RequestBody AuthDtos.LoginPasswordRequest request) {
        return ApiResponse.ok(authService.loginByPassword(request.phone(), request.password()));
    }

    @PostMapping("/login/sms")
    public ApiResponse<AuthService.AuthResult> loginBySms(@Valid @RequestBody AuthDtos.LoginSmsRequest request) {
        return ApiResponse.ok(authService.loginBySms(request.phone(), request.smsCode()));
    }

    /** 忘记密码：读取 MySQL 中的密码密文并以“短信”形式反馈 */
    @PostMapping("/forgot")
    public ApiResponse<AuthService.ForgotResult> forgot(@Valid @RequestBody AuthDtos.ForgotRequest request) {
        return ApiResponse.ok(authService.forgotPassword(request.phone()));
    }
}
