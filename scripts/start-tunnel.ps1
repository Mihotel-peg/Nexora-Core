# =============================================================================
# start-tunnel.ps1 —— 用 Cloudflare 快速隧道把本机 8080 暴露到公网（无需账号）
#   · 输出形如 https://xxxx.trycloudflare.com 的地址
#   · 地址会写入 logs/tunnel-url.txt，便于复制
#   · 电脑关机 / 该进程退出后链接失效；每次重启地址都会变
# 用法： powershell -ExecutionPolicy Bypass -File scripts\start-tunnel.ps1
# =============================================================================
param(
    [int]$Port = 8080,
    [string]$Cloudflared = 'E:\tools\cloudflared.exe'
)

$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$urlFile = Join-Path $logDir 'tunnel-url.txt'
$log = Join-Path $logDir 'cloudflared.log'

if (-not (Test-Path $Cloudflared)) {
    Write-Host "未找到 cloudflared：$Cloudflared" -ForegroundColor Red
    Write-Host "下载： https://github.com/cloudflare/cloudflared/releases/latest（windows-amd64.exe）" -ForegroundColor Yellow
    exit 1
}

if (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
    Write-Host "本地 $Port 端口未监听，请先启动网站（scripts\start-all.ps1）" -ForegroundColor Red
    exit 1
}

Remove-Item $log -Force -ErrorAction SilentlyContinue
Start-Process -FilePath $Cloudflared -ArgumentList @(
    'tunnel', '--url', "http://localhost:$Port", '--no-autoupdate',
    '--logfile', $log, '--loglevel', 'info'
) -WindowStyle Hidden

Write-Host '正在建立隧道 ...' -ForegroundColor Cyan
for ($i = 0; $i -lt 45; $i++) {
    Start-Sleep -Seconds 2
    if (Test-Path $log) {
        $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($m) {
            $url = $m.Matches[0].Value
            Set-Content -Path $urlFile -Value $url -Encoding ASCII
            Write-Host ''
            Write-Host "公网地址： $url" -ForegroundColor Green
            Write-Host "已写入： $urlFile" -ForegroundColor DarkGray
            Write-Host '提示：电脑关机或进程退出后失效，重启会生成新地址。' -ForegroundColor Yellow
            exit 0
        }
    }
}
Write-Host '隧道建立超时，请查看 logs\cloudflared.log' -ForegroundColor Red
exit 1
