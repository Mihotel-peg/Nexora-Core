package com.nexora.core.sms;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SmsCodeRepository extends JpaRepository<SmsCode, Long> {

    /** 取该手机号+场景下最新一条未使用的验证码 */
    Optional<SmsCode> findFirstByPhoneAndPurposeAndUsedFalseOrderByIdDesc(String phone, String purpose);
}
