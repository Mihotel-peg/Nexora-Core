# 端到端 API 冒烟测试：注册 → 交易密码 → 存款 → 理财 → 贷款 → 忘记密码
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$base = 'http://127.0.0.1:8080'
$mysql = 'E:\tools\mysql\bin\mysql.exe'
$phone = '138' + (Get-Random -Minimum 10000000 -Maximum 99999999)
$pwd = 'Nexora2026'
$pay = '246810'

function Post-Json($path, $body, $token) {
    $json = $body | ConvertTo-Json -Depth 6 -Compress
    $headers = @{}
    if ($token) { $headers['Authorization'] = "Bearer $token" }
    $resp = Invoke-RestMethod -Uri "$base$path" -Method Post -Headers $headers `
        -ContentType 'application/json; charset=utf-8' `
        -Body ([System.Text.Encoding]::UTF8.GetBytes($json))
    return $resp
}

function Get-Json($path, $token) {
    $headers = @{}
    if ($token) { $headers['Authorization'] = "Bearer $token" }
    return Invoke-RestMethod -Uri "$base$path" -Headers $headers
}

Write-Host "=== 1. 图形验证码 ===" -ForegroundColor Cyan
$cap = Post-Json '/api/auth/captcha' @{}
Write-Host "token=$($cap.data.token)  imageLen=$($cap.data.image.Length)"
$answer = (cmd /c "`"$mysql`" -u nexora -pNexora@2025 --port 3307 --protocol=TCP -N -B -e `"SELECT answer FROM captcha_challenges WHERE token='$($cap.data.token)'`" nexora_core 2>nul")
Write-Host "数据库中的答案: $answer"

Write-Host "=== 2. 发送短信验证码（故意先用错误图形码） ===" -ForegroundColor Cyan
$bad = Post-Json '/api/auth/sms' @{ phone = $phone; purpose = 'REGISTER'; captchaToken = $cap.data.token; captchaCode = 'ZZZZ' }
Write-Host "错误图形码返回: code=$($bad.code) message=$($bad.message)"

Write-Host "=== 3. 重新取图形码并正确发送短信 ===" -ForegroundColor Cyan
$cap2 = Post-Json '/api/auth/captcha' @{}
$answer2 = (cmd /c "`"$mysql`" -u nexora -pNexora@2025 --port 3307 --protocol=TCP -N -B -e `"SELECT answer FROM captcha_challenges WHERE token='$($cap2.data.token)'`" nexora_core 2>nul")
Write-Host "新答案: $answer2"
$sms = Post-Json '/api/auth/sms' @{ phone = $phone; purpose = 'REGISTER'; captchaToken = $cap2.data.token; captchaCode = $answer2 }
Write-Host "短信接口: code=$($sms.code) 验证码=$($sms.data.code)"

Write-Host "=== 4. 注册（8-16 位字母数字） ===" -ForegroundColor Cyan
$reg = Post-Json '/api/auth/register' @{ phone = $phone; smsCode = $sms.data.code; password = $pwd; confirmPassword = $pwd; mode = 'REGISTER' }
Write-Host "注册: code=$($reg.code) userId=$($reg.data.user.id) payPasswordSet=$($reg.data.user.payPasswordSet)"
$token = $reg.data.token

Write-Host "=== 5. 设置 6 位交易密码 ===" -ForegroundColor Cyan
$pp = Post-Json '/api/account/pay-password' @{ payPassword = $pay; confirmPayPassword = $pay } $token
Write-Host "设置交易密码: code=$($pp.code) $($pp.message)"

Write-Host "=== 6. 存款 50,000（银行卡） ===" -ForegroundColor Cyan
$dep = Post-Json '/api/account/deposit' @{ amount = 50000; channel = 'BANK_CARD'; payPassword = $pay } $token
Write-Host "存款后余额: $($dep.data.balance)"

Write-Host "=== 7. 错误交易密码应被拒绝 ===" -ForegroundColor Cyan
$badPay = Post-Json '/api/account/withdraw' @{ amount = 100; channel = 'WECHAT'; payPassword = '000000' } $token
Write-Host "错误交易密码: code=$($badPay.code) message=$($badPay.message)"

Write-Host "=== 8. 提现 1,000（微信） ===" -ForegroundColor Cyan
$wd = Post-Json '/api/account/withdraw' @{ amount = 1000; channel = 'WECHAT'; payPassword = $pay } $token
Write-Host "提现后余额: $($wd.data.balance)"

Write-Host "=== 9. 理财产品列表 ===" -ForegroundColor Cyan
$products = Get-Json '/api/wealth/products' $token
$products.data | ForEach-Object { Write-Host ("  {0} {1} {2}个月 月利率{3} 年化{4} 万元收益{5}" -f $_.code, $_.name, $_.termMonths, $_.monthlyRate, $_.annualRate, $_.interestPer10k) }

Write-Host "=== 10. 购买 NX-W12 10,000 元 ===" -ForegroundColor Cyan
$buy = Post-Json '/api/wealth/buy' @{ productCode = 'NX-W12'; amount = 10000; payPassword = $pay } $token
Write-Host "购买: 本金=$($buy.data.principal) 期限=$($buy.data.termMonths) 预计利息=$($buy.data.expectedInterest) 到期=$($buy.data.maturityAt)"

Write-Host "=== 11. 贷款试算（20 万 / 12 个月） ===" -ForegroundColor Cyan
$quote = Post-Json '/api/loan/quote' @{ amount = 200000; termMonths = 12 } $token
Write-Host "年利率=$($quote.data.annualRate) 利息=$($quote.data.interest) 应还=$($quote.data.totalRepayment)"

Write-Host "=== 12. 申请贷款 200,000 ===" -ForegroundColor Cyan
$loan = Post-Json '/api/loan/apply' @{ amount = 200000; termMonths = 12; purpose = '资金周转'; payPassword = $pay } $token
Write-Host "放款: id=$($loan.data.id) 年利率=$($loan.data.annualRate) 应还=$($loan.data.totalRepayment)"

Write-Host "=== 13. 余额与流水 ===" -ForegroundColor Cyan
$bal = Get-Json '/api/account/balance' $token
Write-Host "当前余额: $($bal.data.balance)"
$txns = Get-Json '/api/account/transactions?limit=10' $token
$txns.data | ForEach-Object { Write-Host ("  {0} {1} {2} 余额{3}" -f $_.type, $_.channel, $_.amount, $_.balanceAfter) }

Write-Host "=== 14. 忘记密码（短信回传密码） ===" -ForegroundColor Cyan
$forgot = Post-Json '/api/auth/forgot' @{ phone = $phone }
Write-Host "$($forgot.data.message)"

Write-Host "=== 15. 手机号+密码登录 ===" -ForegroundColor Cyan
$login = Post-Json '/api/auth/login/password' @{ phone = $phone; password = $pwd }
Write-Host "登录: code=$($login.code) 用户=$($login.data.user.nickname) paySet=$($login.data.user.payPasswordSet)"

Write-Host "=== 16. 数据库落库检查 ===" -ForegroundColor Cyan
cmd /c "`"$mysql`" -u nexora -pNexora@2025 --port 3307 --protocol=TCP -e `"SELECT id,phone,nickname,LEFT(password_hash,12) AS hash_prefix,LEFT(password_cipher,16) AS cipher_prefix,pay_password_set FROM users; SELECT user_id,account_no,balance FROM accounts; SELECT COUNT(*) AS txn_count FROM transactions; SELECT COUNT(*) AS invest_count FROM investments; SELECT COUNT(*) AS loan_count FROM loans;" nexora_core 2>$null

Write-Host "`n测试账号: $phone / $pwd / 交易密码 $pay" -ForegroundColor Yellow

