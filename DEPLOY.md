# 部署说明（GitHub / 公网访问）

本项目是 **Spring Boot 3 + MySQL 8** 的动态应用，不是纯静态站点。请先理解这条边界：

| 方案 | 能托管什么 | 是否适合本项目 |
| --- | --- | --- |
| **GitHub 仓库** | 源代码、文档 | ✅ 适合（本文件后半段的推送步骤） |
| **GitHub Pages** | 纯静态 HTML/CSS/JS | ❌ 不能运行 Java 后端，登录/存取/理财全部不可用 |
| **云 PaaS（Render / Railway / Fly.io）** | 容器化 Java 应用 | ✅ 需要注册账号，MySQL 另配（Aiven / Railway MySQL 等） |
| **Cloudflare Tunnel（本机）** | 转发本机 8080 | ✅ 最快拿到公网地址，但电脑关机即失效 |

---

## 一、把代码推到 GitHub

### 1. 准备（本机缺少 git，可选用 GitHub API 方式则不需要）

```powershell
# 安装便携版 git 后可执行；没有 git 时可用下面的 API 方式
git init
git add .
git commit -m "feat: Nexora Core Banking 1.0.0"
git branch -M main
git remote add origin https://github.com/<你的账号>/Nexora-Core.git
git push -u origin main
```

### 2. 认证说明（重要）

GitHub 已**停用密码认证**：

- `git push` 使用 HTTPS 时必须用 **Personal Access Token（PAT）**，不能填账号密码；
- REST API 也必须带 `Authorization: Bearer <PAT>`；
- 账号开启了两步验证（2FA）时，网页登录还需要邮箱/验证器动态码。

PAT 生成：GitHub → 右上角头像 → Settings → Developer settings →
Personal access tokens → **Tokens (classic)** → Generate new token (classic) →
勾选 `repo` → 生成后复制（只显示一次）。

### 3. 用 API 推送（无需安装 git）

```powershell
$token = "<粘贴 PAT>"
$owner = "<你的 GitHub 用户名>"
$repo  = "Nexora-Core"
# 见 scripts/push-to-github.ps1：自动建仓 + 逐文件提交
powershell -ExecutionPolicy Bypass -File scripts\push-to-github.ps1 -Token $token -Owner $owner -Repo $repo
```

---

## 二、拿到公网可访问地址

### 方案 A：临时公网地址（已在本机验证）

```powershell
E:\tools\cloudflared.exe tunnel --url http://localhost:8080
```

输出形如 `https://xxxx-xxxx.trycloudflare.com`，任何人可访问；
**电脑关机 / 进程退出后失效**，且每次地址会变。

### 方案 B：云平台永久部署（推荐正式上线）

1. 注册 Render（或 Railway / Fly.io）；
2. 新建 **Web Service**，连接本仓库，构建命令 `mvn -DskipTests package`，启动命令
   `java -jar target/nexora-core-1.0.0.jar`；
3. 数据库：在 Aiven / Railway 建一个 MySQL 8，把连接信息填到环境变量：
   `SPRING_DATASOURCE_URL`、`SPRING_DATASOURCE_USERNAME`、`SPRING_DATASOURCE_PASSWORD`；
4. 平台会分配 `https://<服务名>.onrender.com` 之类域名，可绑定自定义域名。

> 免费实例通常会休眠，首次访问需等待数十秒。

---

## 三、上线前必须处理的安全项

- [ ] `application.yml` 里的数据库口令、`nexora.crypto.aes-key` 改为环境变量注入；
- [ ] 「忘记密码回显明文」仅保留给演示环境，正式上线应改为一次性重置令牌；
- [ ] 演示短信验证码不再随接口返回；
- [ ] 开启 HTTPS（云平台默认提供）；
- [ ] 增加限流、操作审计与单日限额。
