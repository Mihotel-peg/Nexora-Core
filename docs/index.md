---
title: 寰序核心 Nexora Core Banking
---

# 寰序核心 · Nexora Core Banking

> **寰序核心，只做属于您的私人金库。**

网页版模拟银行系统：两轮验证开户、双模式登录、6 位交易密码、存取款、四档期限理财、阶梯定价信贷，
全部数据实时写入 MySQL。后端 Java 17 + Spring Boot 3.2，前端原生 HTML/CSS/JS 打造液态玻璃交互。

[📦 源码仓库](https://github.com/Mihotel-peg/Nexora-Core) ·
[🚀 在线演示](https://today-speaking-joel-statements.trycloudflare.com) ·
[📄 开发文档](开发文档.html)

![首页](assets/landing.png)

## 功能一览

| 模块 | 能力 | 关键规则 |
| --- | --- | --- |
| 开户 | 手机号 + 4 字母图形验证码 + 6 位短信验证码 | 图形码错误提示「验证码错误」 |
| 登录 | 手机号 + 密码 / 手机号 + 短信 | 令牌 12 小时 |
| 找回 | 短信回显数据库中的密码；也可走注册流程重设 | 密码 AES-GCM 可逆密文 |
| 交易密码 | 6 位数字，两遍一致 | 所有资金操作服务端二次校验 |
| 存款 / 提现 | 银行卡、微信、支付宝 | 实时入账、余额校验、逐笔流水 |
| 理财 | 3 / 6 / 12 / 36 个月 | 月利率 0.86% / 1.05% / 1.12% / 1.30%，单利 |
| 信贷 | ≤10 万 / ≤100 万 / >100 万 | 年利率 6% / 4% / 3%，单利 |
| 招聘 | 校园招聘、社会招聘 | 「暂未开启，敬请期待」 |

![工作台](assets/dashboard.png)

## 技术栈

- **后端**：Java 17、Spring Boot 3.2.5、Spring MVC、Spring Data JPA / Hibernate 6
- **数据库**：MySQL 8.4（utf8mb4），9 张表
- **安全**：BCrypt 散列、AES-256-GCM 可逆密文、随机令牌
- **前端**：HTML5 / CSS3（`backdrop-filter` 液态玻璃、视差、阻尼动效）、原生 ES Modules、View Transitions API
- **构建/工具**：Maven 3.9、VS Code、HBuilder X、SQLyog Enterprise

![服务板块](assets/services.png)

## 快速开始

```bash
# 1. 准备 MySQL 8（建库 nexora_core 与账号，见 docs/数据库连接说明.md）
# 2. 构建
$env:JAVA_HOME = "C:\path\to\jdk17"
mvn -DskipTests package

# 3. 启动
java -jar target/nexora-core-1.0.0.jar
```

浏览器打开 <http://127.0.0.1:8080>。

演示账号：`13900001111` / `Nexora2026` / 交易密码 `135790`

## 文档导航

- [开发文档](开发文档.html) —— 架构、每个功能用到的技术、算法、安全设计
- [接口文档](接口文档.html) —— 全部 REST 接口与示例
- [数据库设计](数据库设计.html) —— 9 张表字段与关系
- [数据库连接说明](数据库连接说明.html) —— SQLyog / 命令行接入
- [环境搭建与运行](环境搭建与运行.html) —— 本机环境配置记录
- [测试记录](测试记录.html) —— 接口冒烟与界面验收
- [部署说明（GitHub）](https://github.com/Mihotel-peg/Nexora-Core/blob/main/DEPLOY.md) —— GitHub 推送与云平台部署
