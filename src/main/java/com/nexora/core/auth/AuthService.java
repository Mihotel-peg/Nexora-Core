package com.nexora.core.auth;

import com.nexora.core.account.Account;
import com.nexora.core.account.AccountService;
import com.nexora.core.captcha.CaptchaService;
import com.nexora.core.common.BizException;
import com.nexora.core.security.PasswordCrypto;
import com.nexora.core.sms.SmsService;
import com.nexora.core.user.SessionService;
import com.nexora.core.user.User;
import com.nexora.core.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Locale;

/**
 * 认证与账户生命周期服务。
 *
 * <h3>注册链路（按需求实现的两轮验证）</h3>
 * <ol>
 *   <li>图形验证码：4 个随机大写字母，答错返回“验证码错误”；</li>
 *   <li>短信验证码：6 位随机数字，前端弹窗展示（模拟短信）；</li>
 *   <li>设置 8-16 位字母+数字登录密码，写入 MySQL；</li>
 *   <li>注册成功即自动登录，并引导设置 6 位数字交易密码。</li>
 * </ol>
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final AccountService accountService;
    private final CaptchaService captchaService;
    private final SmsService smsService;
    private final SessionService sessionService;
    private final PasswordCrypto crypto;

    public AuthService(UserRepository userRepository,
                       AccountService accountService,
                       CaptchaService captchaService,
                       SmsService smsService,
                       SessionService sessionService,
                       PasswordCrypto crypto) {
        this.userRepository = userRepository;
        this.accountService = accountService;
        this.captchaService = captchaService;
        this.smsService = smsService;
        this.sessionService = sessionService;
        this.crypto = crypto;
    }

    // -------------------------------------------------------------- 第一轮验证

    public CaptchaService.CaptchaPayload newCaptcha() {
        return captchaService.create();
    }

    // -------------------------------------------------------------- 第二轮验证

    /**
     * 发送短信验证码。
     *
     * @param purpose        REGISTER / LOGIN / RESET
     * @param captchaToken   图形验证码 token（REGISTER、RESET 必填）
     * @param captchaCode    用户输入的图形验证码
     */
    @Transactional
    public SmsService.SmsResult sendSms(String phone, String purpose, String captchaToken, String captchaCode) {
        String scene = normalizePurpose(purpose);

        // 注册与重置必须先过图形验证码；登录只要求手机号
        if (!"LOGIN".equals(scene)) {
            CaptchaService.Verdict verdict = captchaService.verify(captchaToken, captchaCode);
            if (verdict == CaptchaService.Verdict.MISMATCH) {
                throw new BizException("验证码错误");
            }
            if (verdict == CaptchaService.Verdict.EXPIRED) {
                throw new BizException("图形验证码已失效，请刷新后重试");
            }
        }

        boolean exists = userRepository.existsByPhone(phone);
        if ("REGISTER".equals(scene) && exists) {
            throw new BizException(409, "该手机号已注册，请直接登录或使用“忘记密码”");
        }
        if ("RESET".equals(scene) && !exists) {
            throw new BizException(404, "该手机号尚未注册");
        }

        return smsService.send(phone, scene);
    }

    // ------------------------------------------------------------ 注册 / 重置

    /** 注册向导第二步：只校验短信验证码，不消费（真正提交时再消费） */
    public void checkSms(String phone, String purpose, String smsCode) {
        smsService.check(phone, normalizePurpose(purpose), smsCode);
    }

    @Transactional
    public AuthResult registerOrReset(String phone, String smsCode, String password, String confirmPassword, String mode) {
        String scene = mode == null || mode.isBlank() ? "REGISTER" : normalizePurpose(mode);
        if (!password.equals(confirmPassword)) {
            throw new BizException("两次输入的密码不一致");
        }

        // 校验短信验证码（一次性消费）
        smsService.verify(phone, scene, smsCode);

        boolean exists = userRepository.existsByPhone(phone);
        User user;
        if ("RESET".equals(scene)) {
            user = userRepository.findByPhone(phone)
                    .orElseThrow(() -> new BizException(404, "该手机号尚未注册"));
            user.setPasswordHash(crypto.hash(password));
            user.setPasswordCipher(crypto.encrypt(password));
            userRepository.save(user);
            // 重置密码后签发新令牌，旧令牌由前端丢弃
            String token = sessionService.issue(user.getId());
            user.setLastLoginAt(LocalDateTime.now());
            userRepository.save(user);
            return buildResult(user, token);
        }

        if (exists) {
            throw new BizException(409, "该手机号已注册，请直接登录");
        }

        user = new User();
        user.setPhone(phone);
        user.setNickname("寰序用户" + phone.substring(7));
        user.setPasswordHash(crypto.hash(password));
        user.setPasswordCipher(crypto.encrypt(password));
        user.setPayPasswordSet(false);
        user.setCreatedAt(LocalDateTime.now());
        user.setLastLoginAt(LocalDateTime.now());
        user.setStatus("ACTIVE");
        userRepository.save(user);

        // 开户
        accountService.openFor(user);

        String token = sessionService.issue(user.getId());
        return buildResult(user, token);
    }

    // ------------------------------------------------------------------ 登录

    @Transactional
    public AuthResult loginByPassword(String phone, String password) {
        User user = userRepository.findByPhone(phone)
                .orElseThrow(() -> new BizException("手机号或密码错误"));
        if (!crypto.matches(password, user.getPasswordHash())) {
            throw new BizException("手机号或密码错误");
        }
        return afterLogin(user);
    }

    @Transactional
    public AuthResult loginBySms(String phone, String smsCode) {
        User user = userRepository.findByPhone(phone)
                .orElseThrow(() -> new BizException("该手机号尚未注册"));
        smsService.verify(phone, "LOGIN", smsCode);
        return afterLogin(user);
    }

    private AuthResult afterLogin(User user) {
        if (!"ACTIVE".equals(user.getStatus())) {
            throw new BizException(403, "账户已被冻结，请联系客服");
        }
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);
        String token = sessionService.issue(user.getId());
        return buildResult(user, token);
    }

    // -------------------------------------------------------------- 忘记密码

    /**
     * 忘记密码：读取数据库中的密码密文并“以短信形式”反馈。
     *
     * <p>演示环境把短信内容直接回传给前端弹窗；真实环境应仅下发短信。</p>
     */
    @Transactional(readOnly = true)
    public ForgotResult forgotPassword(String phone) {
        User user = userRepository.findByPhone(phone)
                .orElseThrow(() -> new BizException(404, "该手机号尚未注册"));
        String plain = crypto.decrypt(user.getPasswordCipher());
        String maskedPhone = phone.substring(0, 3) + "****" + phone.substring(7);
        String message = "【寰序核心】您尾号 " + phone.substring(7) + " 的账户登录密码为：" + plain
                + "，请妥善保管，切勿转发他人。";
        return new ForgotResult(maskedPhone, message, plain);
    }

    // ------------------------------------------------------------ 交易密码

    @Transactional
    public void setPayPassword(Long userId, String payPassword, String confirm) {
        if (!payPassword.equals(confirm)) {
            throw new BizException("两次输入的交易密码不一致");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BizException(404, "用户不存在"));
        user.setPayPasswordHash(crypto.hash(payPassword));
        user.setPayPasswordSet(true);
        userRepository.save(user);
    }

    // -------------------------------------------------------------- 个人资料

    @Transactional(readOnly = true)
    public ProfileView profile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BizException(404, "用户不存在"));
        BigDecimal balance = BigDecimal.ZERO;
        String accountNo = null;
        Account account = accountService.requireByUserId(userId);
        if (account != null) {
            balance = account.getBalance();
            accountNo = account.getAccountNo();
        }
        return new ProfileView(user.getId(), user.getPhone(), user.getNickname(),
                user.isPayPasswordSet(), accountNo, balance, user.getCreatedAt());
    }

    @Transactional
    public void logout(String token) {
        sessionService.revoke(token);
    }

    private AuthResult buildResult(User user, String token) {
        return new AuthResult(token, new UserView(user.getId(), user.getPhone(), user.getNickname(),
                user.isPayPasswordSet()));
    }

    private String normalizePurpose(String purpose) {
        String value = purpose == null ? "" : purpose.trim().toUpperCase(Locale.ROOT);
        if (!value.equals("REGISTER") && !value.equals("LOGIN") && !value.equals("RESET")) {
            throw new BizException("不支持的验证场景");
        }
        return value;
    }

    // ------------------------------------------------------------------ 视图

    public record UserView(Long id, String phone, String nickname, boolean payPasswordSet) {
    }

    public record AuthResult(String token, UserView user) {
    }

    public record ForgotResult(String maskedPhone, String message, String password) {
    }

    public record ProfileView(Long id, String phone, String nickname, boolean payPasswordSet,
                              String accountNo, BigDecimal balance, LocalDateTime createdAt) {
    }
}
