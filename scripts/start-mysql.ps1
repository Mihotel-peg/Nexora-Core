# =============================================================================
# 启动本机 MySQL 8.4（端口 3307）—— 首次使用或重启电脑后执行
# 说明：数据目录 E:\tools\mysql\data，配置文件 E:\tools\mysql\my.ini
# =============================================================================
$ErrorActionPreference = 'Stop'

$mysqld = 'E:\tools\mysql\bin\mysqld.exe'
$ini = 'E:\tools\mysql\my.ini'

if (-not (Test-Path $mysqld)) {
    Write-Host "未找到 $mysqld，请确认 MySQL 已解压到 E:\tools\mysql" -ForegroundColor Red
    exit 1
}

$listening = Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue
if ($listening) {
    Write-Host "MySQL 已在 3307 端口运行（PID $($listening[0].OwningProcess)）" -ForegroundColor Green
    exit 0
}

Start-Process -FilePath $mysqld -ArgumentList "--defaults-file=$ini" -WindowStyle Hidden
Start-Sleep -Seconds 6

$listening = Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue
if ($listening) {
    Write-Host "MySQL 已启动：127.0.0.1:3307" -ForegroundColor Green
} else {
    Write-Host "MySQL 启动失败，请查看 E:\tools\mysql\data\mysql-error.log" -ForegroundColor Red
}
