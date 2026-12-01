# =============================================================================
# 一键重建并重启（开发用）
#   1) 停掉正在运行的 nexora-core 进程（避免 jar 被占用）
#   2) Maven 打包
#   3) 后台启动并等待 “Started NexoraCoreApplication”
# =============================================================================
param(
    [switch]$SkipBuild
)

$root = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = 'E:\tools\jdk17'
$mvn = 'E:\tools\maven\bin\mvn.cmd'
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$jar = Join-Path $root 'target\nexora-core-1.0.0.jar'
$log = Join-Path $root 'target\app.log'

$running = Get-CimInstance Win32_Process -Filter "Name='java.exe'" |
    Where-Object { $_.CommandLine -like '*nexora-core*' }
foreach ($proc in $running) {
    Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
    Write-Host "已停止进程 $($proc.ProcessId)"
}
Start-Sleep -Seconds 2

if (-not $SkipBuild) {
    Push-Location $root
    & $mvn -B -DskipTests package -q
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) {
        Write-Host '构建失败' -ForegroundColor Red
        exit $code
    }
}

Remove-Item $log -Force -ErrorAction SilentlyContinue
$startup = ([wmiclass]'Win32_ProcessStartup').CreateInstance()
$startup.ShowWindow = 0
$wmiCmd = "cmd.exe /c `"`"$java`" -jar `"$jar`" > `"$log`" 2>&1`""
$null = ([wmiclass]'Win32_Process').Create($wmiCmd, $root, $startup)
    -RedirectStandardOutput $log -RedirectStandardError (Join-Path $root 'target\app.err.log')

for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 2
    $started = Select-String -Path $log -Pattern 'Started NexoraCoreApplication' -ErrorAction SilentlyContinue
    if ($started) {
        Write-Host '服务已就绪：http://127.0.0.1:8080' -ForegroundColor Green
        exit 0
    }
}
Write-Host '启动超时，请查看 target\app.log' -ForegroundColor Red
exit 1
