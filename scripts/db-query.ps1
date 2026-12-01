# 数据库查询辅助脚本
#   带 -Sql 参数：执行一条语句并打印结果
#   不带参数   ：进入 mysql 交互式会话（exit 退出）
# 用法：
#   powershell -ExecutionPolicy Bypass -File scripts\db-query.ps1 -Sql "SELECT * FROM users"
#   powershell -ExecutionPolicy Bypass -File scripts\db-query.ps1
param(
    [string]$Sql = ''
)

$mysql = 'E:\tools\mysql\bin\mysql.exe'
$db = 'nexora_core'
$user = 'nexora'
$pass = 'Nexora@2025'
$port = '3307'

if (-not (Test-Path $mysql)) {
    Write-Host "未找到 $mysql" -ForegroundColor Red
    exit 1
}

if ($Sql.Trim() -ne '') {
    & $mysql -u $user "-p$pass" --port $port --protocol=TCP --default-character-set=utf8mb4 -e $Sql $db
} else {
    Write-Host "进入 MySQL 会话（数据库 $db，端口 $port），输入 exit 退出。" -ForegroundColor Cyan
    & $mysql -u $user "-p$pass" --port $port --protocol=TCP --default-character-set=utf8mb4 $db
}
