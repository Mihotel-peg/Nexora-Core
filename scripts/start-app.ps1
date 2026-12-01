# =============================================================================
# 启动「寰序核心」后端（Spring Boot，内嵌 Tomcat，端口 8080）
# 用法：powershell -ExecutionPolicy Bypass -File scripts\start-app.ps1
# =============================================================================
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = 'E:\tools\jdk17'
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$jar = Join-Path $root 'target\nexora-core-1.0.0.jar'

if (-not (Test-Path $jar)) {
    Write-Host "未找到 $jar，请先执行：`n  `$env:JAVA_HOME='E:\tools\jdk17'`n  E:\tools\maven\bin\mvn.cmd -DskipTests package" -ForegroundColor Red
    exit 1
}

# 确保数据库在线
& (Join-Path $PSScriptRoot 'start-mysql.ps1')

Write-Host "启动 Nexora Core Banking → http://127.0.0.1:8080" -ForegroundColor Cyan
Set-Location $root
& $java -jar $jar
