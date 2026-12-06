# =============================================================================
# 一键启动：MySQL(3307) + 寰序核心应用(8080) + Cloudflare 公网隧道
#   · 已在运行则跳过，不会重复启动
#   · 隧道地址会打印出来，并写入 logs\tunnel-url.txt
#   · 启动完成后自动打开浏览器（可用 -NoBrowser 关闭）
# 用法： powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1
# =============================================================================
param(
    [switch]$NoBrowser,
    [switch]$NoTunnel
)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$jar = Join-Path $root 'target\nexora-core-1.0.0.jar'
$log = Join-Path $root 'target\app.log'
$errLog = Join-Path $root 'target\app.err.log'
$java = 'E:\tools\jdk17\bin\java.exe'
$mysqld = 'E:\tools\mysql\bin\mysqld.exe'
$ini = 'E:\tools\mysql\my.ini'
$cloudflared = 'E:\tools\cloudflared.exe'
$logsDir = Join-Path $root 'logs'
$cfLog = Join-Path $logsDir 'cloudflared.log'
$urlFile = Join-Path $logsDir 'tunnel-url.txt'
New-Item -ItemType Directory -Force -Path $logsDir | Out-Null

function Test-Port($port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

# ---------------------------------------------------------------- 1) MySQL
if (Test-Port 3307) {
    Write-Host '[1/4] MySQL 已在运行（127.0.0.1:3307）' -ForegroundColor Green
} else {
    Write-Host '[1/4] 启动 MySQL ...' -ForegroundColor Cyan
    if (-not (Test-Path $mysqld)) { Write-Host "      找不到 $mysqld" -ForegroundColor Red; exit 1 }
    Start-Process -FilePath $mysqld -ArgumentList "--defaults-file=$ini" -WindowStyle Hidden
    for ($i = 0; $i -lt 45; $i++) { Start-Sleep -Seconds 1; if (Test-Port 3307) { break } }
    if (Test-Port 3307) { Write-Host '      MySQL 已就绪' -ForegroundColor Green }
    else { Write-Host '      MySQL 启动失败，请查看 E:\tools\mysql\data\mysql-error.log' -ForegroundColor Red; exit 1 }
}

# ---------------------------------------------------------------- 2) 应用
if (Test-Port 8080) {
    Write-Host '[2/4] 应用已在运行（http://127.0.0.1:8080）' -ForegroundColor Green
} else {
    Write-Host '[2/4] 启动寰序核心应用 ...' -ForegroundColor Cyan
    if (-not (Test-Path $jar)) {
        Write-Host "      缺少 $jar，请先执行：" -ForegroundColor Red
        Write-Host '      $env:JAVA_HOME="E:\tools\jdk17"; E:\tools\maven\bin\mvn.cmd -DskipTests package' -ForegroundColor Yellow
        exit 1
    }
    Remove-Item $log -Force -ErrorAction SilentlyContinue
    Start-Process -FilePath $java -ArgumentList @('-jar', "`"$jar`"") -WorkingDirectory $root -WindowStyle Hidden `
        -RedirectStandardOutput $log -RedirectStandardError $errLog

    $ok = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 2
        if (Test-Port 8080) { $ok = $true; break }
    }
    if ($ok) { Write-Host '      应用已就绪' -ForegroundColor Green }
    else { Write-Host '      启动超时，请查看 target\app.log' -ForegroundColor Red; exit 1 }
}

# ---------------------------------------------------------------- 3) 公网隧道
$publicUrl = ''
if ($NoTunnel) {
    Write-Host '[3/4] 已跳过公网隧道（-NoTunnel）' -ForegroundColor DarkGray
} elseif (-not (Test-Path $cloudflared)) {
    Write-Host '[3/4] 未安装 cloudflared，跳过公网隧道' -ForegroundColor Yellow
} else {
    $existing = Get-Process cloudflared -ErrorAction SilentlyContinue
    if ($existing -and (Test-Path $urlFile)) {
        $publicUrl = (Get-Content $urlFile -Raw).Trim()
        Write-Host "[3/4] 隧道已在运行：$publicUrl" -ForegroundColor Green
    } else {
        Write-Host '[3/4] 建立 Cloudflare 公网隧道 ...' -ForegroundColor Cyan
        Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
        Remove-Item $cfLog, $urlFile -Force -ErrorAction SilentlyContinue
        Start-Process -FilePath $cloudflared -ArgumentList @(
            'tunnel', '--url', 'http://localhost:8080', '--no-autoupdate',
            '--protocol', 'http2', '--logfile', $cfLog, '--loglevel', 'info'
        ) -WindowStyle Hidden

        for ($i = 0; $i -lt 45; $i++) {
            Start-Sleep -Seconds 2
            if (Test-Path $cfLog) {
                $m = Select-String -Path $cfLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($m) { $publicUrl = $m.Matches[0].Value; break }
            }
        }
        if ($publicUrl) {
            Set-Content -Path $urlFile -Value $publicUrl -Encoding ASCII
            Write-Host "      公网地址：$publicUrl" -ForegroundColor Green
        } else {
            Write-Host '      隧道建立失败，可稍后重试或查看 logs\cloudflared.log' -ForegroundColor Yellow
        }
    }
}

# ---------------------------------------------------------------- 4) 打开
Write-Host '[4/4] 打开浏览器 ...' -ForegroundColor Cyan
$target = if ($publicUrl) { $publicUrl } else { 'http://127.0.0.1:8080' }
if (-not $NoBrowser) { Start-Process $target }
Write-Host ''
Write-Host "本地：http://127.0.0.1:8080" -ForegroundColor White
if ($publicUrl) { Write-Host "公网：$publicUrl" -ForegroundColor Green }
Write-Host '演示账号：13900001111 / Nexora2026 / 交易密码 135790' -ForegroundColor Yellow
Write-Host '注意：公网地址依赖本机开机与 cloudflared 进程，重启后地址会变。' -ForegroundColor DarkGray
