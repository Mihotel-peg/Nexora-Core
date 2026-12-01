package com.nexora.core.captcha;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

/**
 * 图形验证码服务（注册/重置的第一轮验证）。
 *
 * <p>规则：从 26 个大写字母中随机取 4 个组成答案，用 Java2D 绘制成 PNG：
 * 渐变底纹 + 干扰线 + 随机旋转/抖动，既能被肉眼识别，也不容易被简单 OCR。
 * 前端拿到 {@code data:image/png;base64,...} 直接放进 &lt;img&gt;。</p>
 */
@Service
public class CaptchaService {

    /** 题目要求：26 个字母中随机 4 个 */
    private static final char[] ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".toCharArray();
    private static final int WIDTH = 160;
    private static final int HEIGHT = 52;

    private final CaptchaChallengeRepository repository;
    private final SecureRandom random = new SecureRandom();
    private final int ttlSeconds;

    public CaptchaService(CaptchaChallengeRepository repository,
                          @Value("${nexora.captcha.ttl-seconds:120}") int ttlSeconds) {
        this.repository = repository;
        this.ttlSeconds = ttlSeconds;
    }

    /** 生成一个新的挑战，返回 token 与可直接展示的图片 */
    @Transactional
    public CaptchaPayload create() {
        String answer = randomLetters();
        String token = randomHex(16);

        CaptchaChallenge challenge = new CaptchaChallenge();
        challenge.setToken(token);
        challenge.setAnswer(answer);
        challenge.setExpiresAt(LocalDateTime.now().plusSeconds(ttlSeconds));
        repository.save(challenge);

        return new CaptchaPayload(token, "data:image/png;base64," + render(answer), ttlSeconds);
    }

    /**
     * 校验并消费挑战（一次性）。
     * @return 校验结果：OK / MISMATCH / EXPIRED
     */
    @Transactional
    public Verdict verify(String token, String input) {
        if (token == null || input == null) {
            return Verdict.EXPIRED;
        }
        CaptchaChallenge challenge = repository.findById(token).orElse(null);
        if (challenge == null || challenge.isUsed() || challenge.getExpiresAt().isBefore(LocalDateTime.now())) {
            return Verdict.EXPIRED;
        }
        // 无论对错都标记为已用，避免暴力尝试
        challenge.setUsed(true);
        repository.save(challenge);

        return challenge.getAnswer().equalsIgnoreCase(input.trim()) ? Verdict.OK : Verdict.MISMATCH;
    }

    public record CaptchaPayload(String token, String image, int expiresIn) {
    }

    public enum Verdict {
        OK, MISMATCH, EXPIRED
    }

    // ------------------------------------------------------------------ 绘制

    private String render(String answer) {
        BufferedImage image = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

            // 1. 深色科技感底 + 对角渐变
            GradientPaint bg = new GradientPaint(0, 0, new Color(12, 22, 40),
                    WIDTH, HEIGHT, new Color(28, 52, 92));
            g.setPaint(bg);
            g.fillRect(0, 0, WIDTH, HEIGHT);

            // 2. 干扰线
            for (int i = 0; i < 7; i++) {
                g.setColor(new Color(90, 170, 255, 60 + random.nextInt(60)));
                g.setStroke(new BasicStroke(1f + random.nextFloat()));
                g.drawLine(random.nextInt(WIDTH), random.nextInt(HEIGHT),
                        random.nextInt(WIDTH), random.nextInt(HEIGHT));
            }

            // 3. 干扰点
            for (int i = 0; i < 60; i++) {
                g.setColor(new Color(120, 200, 255, 40 + random.nextInt(80)));
                g.fillOval(random.nextInt(WIDTH), random.nextInt(HEIGHT), 2, 2);
            }

            // 4. 四个字母：随机字号、基线、旋转角度
            int slotWidth = WIDTH / 4;
            for (int i = 0; i < answer.length(); i++) {
                AffineTransform old = g.getTransform();
                double angle = (random.nextDouble() - 0.5) * 0.4;
                int fontSize = 22 + random.nextInt(5);
                g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, fontSize));
                g.setColor(new Color(190 + random.nextInt(50), 225 + random.nextInt(30), 255));

                int x = i * slotWidth + 10 + random.nextInt(5);
                int y = 34 + random.nextInt(5);
                g.rotate(angle, x, y);
                g.drawString(String.valueOf(answer.charAt(i)), x, y);
                g.setTransform(old);
            }

            // 5. 底部高光
            g.setPaint(new GradientPaint(0, HEIGHT - 12, new Color(90, 190, 255, 70),
                    0, HEIGHT, new Color(0, 0, 0, 0)));
            g.fillRect(0, HEIGHT - 12, WIDTH, 12);
        } finally {
            g.dispose();
        }

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            ImageIO.write(image, "png", out);
            return Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (Exception e) {
            throw new IllegalStateException("验证码图片生成失败", e);
        }
    }

    private String randomLetters() {
        StringBuilder sb = new StringBuilder(4);
        for (int i = 0; i < 4; i++) {
            sb.append(ALPHABET[random.nextInt(ALPHABET.length)]);
        }
        return sb.toString();
    }

    private String randomHex(int bytes) {
        byte[] buf = new byte[bytes];
        random.nextBytes(buf);
        StringBuilder sb = new StringBuilder(bytes * 2);
        for (byte b : buf) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
