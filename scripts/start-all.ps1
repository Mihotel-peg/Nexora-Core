# =============================================================================
# 一键启动：MySQL(3307) + 寰序核心应用(8080)
#   · 已在运行则跳过，不会重复启动
#   · 启动完成后自动打开浏览器（可用 -NoBrowser 关闭）
# 用法： powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1
# =============================================================================
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$jar = Join-Path $root 'target\nexora-core-1.0.0.jar'
$log = Join-Path $root 'target\app.log'
$java = 'E:\tools\jdk17\bin\java.exe'
$mysqld = 'E:\tools\mysql\bin\mysqld.exe'
$ini = 'E:\tools\mysql\my.ini'

function Test-Port($port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

# ---------------------------------------------------------------- 1) MySQL
if (Test-Port 3307) {
    Write-Host "[1/3] MySQL 已在运行（127.0.0.1:3307）" -ForegroundColor Green
} else {
    Write-Host "[1/3] 启动 MySQL ..." -ForegroundColor Cyan
    if (-not (Test-Path $mysqld)) { Write-Host "找不到 $mysqld" -ForegroundColor Red; exit 1 }
    Start-Process -FilePath $mysqld -ArgumentList "--defaults-file=$ini" -WindowStyle Hidden
    for ($i = 0; $i -lt 45; $i++) {
        Start-Sleep -Seconds 1
        if (Test-Port 3307) { break }
    }
    if (Test-Port 3307) { Write-Host "      MySQL 已就绪" -ForegroundColor Green }
    else { Write-Host "      MySQL 启动失败，请查看 E:\tools\mysql\data\mysql-error.log" -ForegroundColor Red; exit 1 }
}

# ---------------------------------------------------------------- 2) 应用
if (Test-Port 8080) {
    Write-Host "[2/3] 应用已在运行（http://127.0.0.1:8080）" -ForegroundColor Green
} else {
    Write-Host "[2/3] 启动寰序核心应用 ..." -ForegroundColor Cyan
    if (-not (Test-Path $jar)) {
        Write-Host "      缺少 $jar，请先执行：" -ForegroundColor Red
        Write-Host '      $env:JAVA_HOME="E:\tools\jdk17"; E:\tools\maven\bin\mvn.cmd -DskipTests package' -ForegroundColor Yellow
        exit 1
    }
    Remove-Item $log -Force -ErrorAction SilentlyContinue
    $startup = ([wmiclass]'Win32_ProcessStartup').CreateInstance()
$startup.ShowWindow = 0
$wmiCmd = "cmd.exe /c `"`"$java`" -jar `"$jar`" > `"$log`" 2>&1`""
$null = ([wmiclass]'Win32_Process').Create($wmiCmd, $root, $startup)
        -RedirectStandardOutput $log -RedirectStandardError (Join-Path $root 'target\app.err.log')

    $ok = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 2
        if (Select-String -Path $log -Pattern 'Started NexoraCoreApplication' -ErrorAction SilentlyContinue) { $ok = $true; break }
    }
    if ($ok) { Write-Host "      应用已就绪" -ForegroundColor Green }
    else { Write-Host "      启动超时，请查看 target\app.log" -ForegroundColor Red; exit 1 }
}

# ---------------------------------------------------------------- 3) 打开
Write-Host "[3/3] 打开 http://127.0.0.1:8080" -ForegroundColor Cyan
if (-not $NoBrowser) { Start-Process 'http://127.0.0.1:8080' }
Write-Host ''
Write-Host '完成。演示账号：13900001111 / Nexora2026 / 交易密码 135790' -ForegroundColor Yellow
