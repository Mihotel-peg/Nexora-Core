package com.nexora.core;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 寰序核心 Nexora Core Banking —— 应用入口。
 *
 * <p>技术栈：Java 17 + Spring Boot 3.2 + Spring MVC + Spring Data JPA + MySQL 8。</p>
 * <p>本项目为演示性质的“模拟银行”，短信验证码、图形验证码均在同进程内生成，
 * 其中短信验证码会随接口响应返回给前端弹窗展示（真实项目应接入短信网关）。</p>
 */
@SpringBootApplication
public class NexoraCoreApplication {

    public static void main(String[] args) {
        SpringApplication.run(NexoraCoreApplication.class, args);
    }
}
