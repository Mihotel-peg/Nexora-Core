# =============================================================================
# 开发模式启动：静态资源直接读源码目录（改 CSS/JS 无需重新打包）
# 用法：powershell -ExecutionPolicy Bypass -File scripts\dev.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = 'E:\tools\jdk17'
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$jar = Join-Path $root 'target\nexora-core-1.0.0.jar'
$static = (Join-Path $root 'src\main\resources\static').Replace('\', '/')

& (Join-Path $PSScriptRoot 'start-mysql.ps1') | Out-Null

$running = Get-CimInstance Win32_Process -Filter "Name='java.exe'" |
    Where-Object { $_.CommandLine -like '*nexora-core*' }
foreach ($proc in $running) {
    Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 2

Write-Host '以开发模式启动（静态资源读取 src/main/resources/static）...' -ForegroundColor Cyan
Set-Location $root
& $java -jar $jar --spring.web.resources.static-locations="file:$static/,classpath:/static/"
