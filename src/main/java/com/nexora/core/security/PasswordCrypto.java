package com.nexora.core.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 口令与敏感字段的密码学工具。
 *
 * <h3>为什么同时保存“散列”和“密文”？</h3>
 * <ul>
 *   <li><b>登录校验</b>用 BCrypt 散列（不可逆，抗彩虹表），这是行业标准做法；</li>
 *   <li><b>忘记密码</b>按需求需要“把数据库中的密码以短信形式反馈给用户”，
 *       散列无法还原，因此额外保存一份 AES-GCM 加密的可逆密文，仅用于找回。</li>
 * </ul>
 * <p>两份数据都落 MySQL；真实银行系统不应具备“取回明文密码”的能力，
 * 此处是演示需求下的折中实现，已在开发文档中标注风险。</p>
 */
@Component
public class PasswordCrypto {

    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_BITS = 128;

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(10);
    private final SecureRandom random = new SecureRandom();
    private final SecretKeySpec aesKey;

    public PasswordCrypto(@Value("${nexora.crypto.aes-key}") String configuredKey) {
        // 任意长度的配置串经 SHA-256 派生为 32 字节 AES-256 密钥
        this.aesKey = new SecretKeySpec(sha256(configuredKey), "AES");
    }

    // ------------------------------------------------------------------ BCrypt

    /** 生成 BCrypt 散列（登录密码、支付密码共用） */
    public String hash(String raw) {
        return encoder.encode(raw);
    }

    /** 校验明文与散列是否匹配 */
    public boolean matches(String raw, String hash) {
        if (raw == null || hash == null) {
            return false;
        }
        return encoder.matches(raw, hash);
    }

    // --------------------------------------------------------------- AES-GCM

    /** 加密：输出 Base64(IV || 密文 || 认证标签) */
    public String encrypt(String plainText) {
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, aesKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            byte[] out = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(encrypted, 0, out, iv.length, encrypted.length);
            return Base64.getEncoder().encodeToString(out);
        } catch (Exception e) {
            throw new IllegalStateException("敏感字段加密失败", e);
        }
    }

    /** 解密：用于“忘记密码”把原密码读回 */
    public String decrypt(String cipherText) {
        try {
            byte[] all = Base64.getDecoder().decode(cipherText);
            byte[] iv = new byte[GCM_IV_LENGTH];
            System.arraycopy(all, 0, iv, 0, GCM_IV_LENGTH);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, aesKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plain = cipher.doFinal(all, GCM_IV_LENGTH, all.length - GCM_IV_LENGTH);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("敏感字段解密失败", e);
        }
    }

    private byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
