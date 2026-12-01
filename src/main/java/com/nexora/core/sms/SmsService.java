package com.nexora.core.sms;

import com.nexora.core.common.BizException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

/**
 * 短信验证码服务（第二轮验证，六位数字）。
 *
 * <p>同一手机号+场景允许多次发送，校验时取最新一条未使用的记录；
 * 校验成功即标记 used，防止重放。</p>
 */
@Service
public class SmsService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final SmsCodeRepository repository;
    private final int ttlSeconds;

    public SmsService(SmsCodeRepository repository,
                      @Value("${nexora.sms.ttl-seconds:300}") int ttlSeconds) {
        this.repository = repository;
        this.ttlSeconds = ttlSeconds;
    }

    /** 生成并“发送”六位验证码（演示环境直接返回给前端弹窗） */
    @Transactional
    public SmsResult send(String phone, String purpose) {
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));

        SmsCode entity = new SmsCode();
        entity.setPhone(phone);
        entity.setCode(code);
        entity.setPurpose(purpose);
        entity.setCreatedAt(LocalDateTime.now());
        entity.setExpiresAt(LocalDateTime.now().plusSeconds(ttlSeconds));
        repository.save(entity);

        return new SmsResult(code, ttlSeconds,
                "【寰序核心】您的验证码是 " + code + "，" + (ttlSeconds / 60) + " 分钟内有效。");
    }

    /** 校验并消费验证码；错误/过期抛业务异常 */
    @Transactional
    public void verify(String phone, String purpose, String input) {
        SmsCode latest = requireValid(phone, purpose, input);
        latest.setUsed(true);
        repository.save(latest);
    }

    /**
     * 只校验不消费：注册向导的“第二步 → 第三步”用它提前拦截错误验证码，
     * 真正提交注册时再由 {@link #verify} 消费，避免用户来回重发短信。
     */
    @Transactional(readOnly = true)
    public void check(String phone, String purpose, String input) {
        requireValid(phone, purpose, input);
    }

    private SmsCode requireValid(String phone, String purpose, String input) {
        if (input == null || !input.matches("\\d{6}")) {
            throw new BizException("请输入 6 位数字短信验证码");
        }
        SmsCode latest = repository.findFirstByPhoneAndPurposeAndUsedFalseOrderByIdDesc(phone, purpose)
                .orElseThrow(() -> new BizException("请先获取短信验证码"));
        if (latest.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BizException("短信验证码已过期，请重新获取");
        }
        if (!latest.getCode().equals(input)) {
            throw new BizException("短信验证码错误");
        }
        return latest;
    }

    public record SmsResult(String code, int expiresIn, String message) {
    }
}
