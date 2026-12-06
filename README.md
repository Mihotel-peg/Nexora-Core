# 寰序核心 · Nexora Core Banking

> 🔗 **在线演示**：https://conventions-authentic-historical-understanding.trycloudflare.com
> 🔗 **项目主页**：https://mihotel-peg.github.io/Nexora-Core/
> 📦 **源码仓库**：https://github.com/Mihotel-peg/Nexora-Core
>
> 演示账号：`13900001111` / `Nexora2026` / 交易密码 `135790`

> **寰序核心，只做属于您的私人金库。**

一个可运行的**网页版模拟银行系统**：注册开户（图形验证码 + 短信验证码两轮验证）、双模式登录、
密码找回、交易密码、存取款、四档期限理财、阶梯定价贷款、招聘入口，全部数据实时写入本机 MySQL。

- 后端：Java 17 + Spring Boot 3.2（Spring MVC / Spring Data JPA / Validation）
- 数据库：MySQL 8.4（本机 `127.0.0.1:3307`，库 `nexora_core`）
- 前端：原生 HTML5 + CSS3（液态玻璃 / 视差 / 阻尼动效）+ ES Module JavaScript，无构建步骤
- IDE：VS Code（后端与整体）、HBuilder X（前端可直改）
- 数据库工具：SQLyog / 命令行均可连 `127.0.0.1:3307`

---

## 1. 目录结构

```
nexora-core/
├─ pom.xml                          Maven 构建（Spring Boot 3.2.5）
├─ src/main/java/com/nexora/core/
│  ├─ NexoraCoreApplication.java    启动类
│  ├─ common/                       ApiResponse / BizException / 全局异常
│  ├─ config/                       拦截器、MVC 配置、种子数据
│  ├─ security/PasswordCrypto.java  BCrypt 散列 + AES-GCM 可逆密文
│  ├─ captcha/                      4 字母图形验证码（Java2D 生成 PNG）
│  ├─ sms/                          6 位短信验证码（演示返回明文）
│  ├─ user/                         用户、会话令牌
│  ├─ account/                      账户、存款、提现、交易密码校验
│  ├─ txn/                          交易流水
│  ├─ wealth/                       理财产品、持仓、购买、赎回
│  ├─ loan/                         贷款试算、放款、还款
│  ├─ recruit/                      加入我们（校园 / 社会招聘）
│  └─ auth/                         注册、登录、找回密码
├─ src/main/resources/
│  ├─ application.yml               端口、数据源、业务参数
│  └─ static/                       前端（index.html / css / js）
├─ docs/                            开发文档、接口文档、数据库设计、环境说明
└─ scripts/                         启停脚本（MySQL / 应用 / 一键重启 / 冒烟测试）
```

---

## 2. 本机环境（已配置好）

| 组件 | 位置 / 版本 | 说明 |
| --- | --- | --- |
| JDK | `E:\tools\jdk17`（Microsoft OpenJDK 17.0.21） | 系统原有 JDK 8 不满足 Spring Boot 3，已另装 17 |
| Maven | `E:\tools\maven`（3.9.9） | 负责依赖与打包 |
| MySQL | `E:\tools\mysql`（8.4.9，端口 **3307**） | 数据目录 `E:\tools\mysql\data`，避开本机 3306 旧实例 |
| 数据库 | `nexora_core`，账号 `nexora` / `Nexora@2025` | `utf8mb4_0900_ai_ci` |
| 应用端口 | `8080` | http://127.0.0.1:8080 |

> **连接数据库**：SQLyog 填 `127.0.0.1 / 3307 / nexora / Nexora@2025 / nexora_core`。
> 本机 SQLyog 版本较旧，遇到「错误码 1251」是 MySQL 8 默认认证插件不兼容，
> 已在服务端开启 `mysql_native_password` 并把该账号切过去，详见
> [`docs/数据库连接说明.md`](docs/数据库连接说明.md)。
> 命令行可用 `scripts\db-query.ps1 -Sql "SELECT ..."`。

> 换机器时：安装 JDK 17 + Maven + MySQL 8，创建同名库与账号，再改 `application.yml` 的
> `spring.datasource.url/username/password` 即可。详见 `docs/环境搭建与运行.md`。

---

## 3. 启动

```powershell
# 0) 首次或重启电脑后，先起数据库（3307）
powershell -ExecutionPolicy Bypass -File scripts\start-mysql.ps1

# 1) 打包（首次会下载依赖）
$env:JAVA_HOME = "E:\tools\jdk17"
E:\tools\maven\bin\mvn.cmd -DskipTests package

# 2) 启动
powershell -ExecutionPolicy Bypass -File scripts\start-app.ps1
```

然后浏览器打开 **http://127.0.0.1:8080**。

开发时如果只改前端（`src/main/resources/static`），用 `scripts\dev.ps1` 启动，
静态资源直接读源码目录，刷新浏览器即可生效，无需重新打包。

---

## 4. 演示账号

| 手机号 | 登录密码 | 交易密码 | 余额 |
| --- | --- | --- | --- |
| `13900001111` | `Nexora2026` | `135790` | 注册时存了 5 万，并买了 1 万理财、贷了 20 万 |

也可以自己注册：首页 →「立即开户」→ 手机号 + 图形验证码 → 短信验证码（弹窗给出）→ 设置密码 → 设置交易密码。

> 演示环境**不接真实短信网关**：短信验证码会直接弹窗展示；「忘记密码」也会把数据库中的密码
> 以“短信”形式回显，方便验收。

---

## 5. 功能一览

| 模块 | 功能 | 关键规则 |
| --- | --- | --- |
| 注册开户 | 11 位手机号（1 开头）→ 4 字母图形验证码 → 6 位短信验证码 → 8-16 位字母+数字密码 | 图形码错误提示「验证码错误」；两轮都过才写库 |
| 登录 | 手机号 + 密码 / 手机号 + 短信验证码 | 令牌存 `user_sessions`，12 小时有效 |
| 找回密码 | 输入注册手机号 → 短信回传数据库中的密码 | 密码以 AES-GCM 密文保存，可解密回显 |
| 重新设置 | 走注册流程（`mode=RESET`）重设密码 | 手机号必须已注册 |
| 交易密码 | 注册成功后强制设置 6 位数字密码，两遍一致 | 所有资金操作服务端二次校验 |
| 存款 | 银行卡 / 微信 / 支付宝 三通道 | 实时入账、写流水 |
| 提现 | 提现至三通道 | 余额不足拒绝 |
| 理财产品 | 3/6/12/36 个月，月利率 0.86% / 1.05% / 1.12% / 1.30% | 单利：本金 × 月利率 × 月数；到期可赎回 |
| 贷款 | ≤10 万 6%、≤100 万 4%、>100 万 3% | 单利：本金 × 年利率 × 月数/12；放款即时到账 |
| 加入我们 | 校园招聘 / 社会招聘 | 均提示「暂未开启，敬请期待」 |
| 我们为您提供服务 | 首页新增板块：9 项服务全景 + 两个子模块 | 「技术提供服务商」列出全部技术栈；「合作服务对象」提示「您权限不足，无法查看」 |

---

## 6. 文档

- [`docs/启动与公网访问说明书.md`](docs/启动与公网访问说明书.md) —— **每次怎么启动**、公网地址怎么来、排错与固定域名方案
- [`docs/开发文档.md`](docs/开发文档.md) —— 架构、**每个功能用到的技术**、接口、算法、安全设计、代码标注索引
- [`docs/接口文档.md`](docs/接口文档.md) —— 全部 REST 接口与示例
- [`docs/数据库设计.md`](docs/数据库设计.md) —— 9 张表的字段与关系
- [`docs/schema.sql`](docs/schema.sql) —— 可直接在 SQLyog / 命令行执行的建表脚本
- [`docs/环境搭建与运行.md`](docs/环境搭建与运行.md) —— 本机环境如何一步步搭起来
- [`docs/数据库连接说明.md`](docs/数据库连接说明.md) —— SQLyog / 命令行 / 应用的连接方式与 1251 修复
- [`docs/测试记录.md`](docs/测试记录.md) —— 接口冒烟测试与界面验收结果

---

## 7. 注意

- 本项目是**教学 / 演示系统**，不是真实金融机构，不接支付通道、不产生真实资金流。
- 「忘记密码可回显明文」是为满足作业要求的折中：真实系统应只做一次性重置令牌，
  绝不可保存可逆密码。该风险已在开发文档中标注。
- 生产部署必须替换 `application.yml` 中的 AES 密钥与数据库口令，并开启 HTTPS。
