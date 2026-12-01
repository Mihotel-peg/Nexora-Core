# =============================================================================
# push-to-github.ps1 —— 用 GitHub REST API 把本项目源码推到仓库（无需安装 git）
#
#   用法：
#     powershell -ExecutionPolicy Bypass -File scripts\push-to-github.ps1 `
#         -Token "<PAT>" -Owner "<GitHub 用户名>" -Repo "Nexora-Core"
#
#   Token 需要 repo 权限（classic: 勾选 repo；fine-grained: Contents 读写 + Administration 读写）
#   行为：仓库不存在则创建（public）；已存在则把所有源码作为一次新提交推送到 main。
# =============================================================================
param(
    [Parameter(Mandatory = $true)][string]$Token,
    [Parameter(Mandatory = $true)][string]$Owner,
    [string]$Repo = 'Nexora-Core',
    [string]$Message = 'feat: 寰序核心 Nexora Core Banking 1.0.0',
    [string]$Branch = 'main'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$api = 'https://api.github.com'
$headers = @{
    Authorization          = "Bearer $Token"
    Accept                 = 'application/vnd.github+json'
    'X-GitHub-Api-Version' = '2022-11-28'
    'User-Agent'           = 'nexora-core-deploy'
}

function Invoke-Api {
    param([string]$Method, [string]$Path, $Body)
    $uri = "$api$Path"
    if ($null -eq $Body) {
        return Invoke-RestMethod -Uri $uri -Method $Method -Headers $headers
    }
    $json = $Body | ConvertTo-Json -Depth 12 -Compress
    return Invoke-RestMethod -Uri $uri -Method $Method -Headers $headers `
        -ContentType 'application/json; charset=utf-8' `
        -Body ([Text.Encoding]::UTF8.GetBytes($json))
}

# --------------------------------------------------------------- 0. 校验令牌
Write-Host '[0/5] 校验令牌 ...' -ForegroundColor Cyan
$me = Invoke-Api 'GET' '/user' $null
Write-Host "      已登录：$($me.login)"

# --------------------------------------------------------------- 1. 建仓库
Write-Host "[1/5] 确认仓库 $Owner/$Repo ..." -ForegroundColor Cyan
$repoExists = $true
try {
    $repoInfo = Invoke-Api 'GET' "/repos/$Owner/$Repo" $null
} catch {
    $repoExists = $false
}
if (-not $repoExists) {
    $created = Invoke-Api 'POST' '/user/repos' @{
        name        = $Repo
        description = '寰序核心 Nexora Core Banking —— 网页版模拟银行系统（Spring Boot + MySQL）'
        private     = $false
        auto_init   = $false
        has_issues  = $true
    }
    Write-Host "      已创建：$($created.html_url)"
} else {
    Write-Host "      仓库已存在：$($repoInfo.html_url)"
}

# --------------------------------------------------------------- 2. 收集文件
Write-Host '[2/5] 收集源码文件 ...' -ForegroundColor Cyan
$excludePattern = '(^|\\)(\.git|target|build|node_modules|logs)\\'
$excludeExt = @('.log', '.jar', '.class', '.hprof')
$files = Get-ChildItem $projectRoot -Recurse -File | Where-Object {
    $rel = $_.FullName.Substring($projectRoot.Length + 1)
    ($rel -notmatch $excludePattern) -and ($excludeExt -notcontains $_.Extension)
}
Write-Host "      共 $($files.Count) 个文件"

# --------------------------------------------------------------- 3. 上传 blob
Write-Host '[3/5] 上传文件内容 ...' -ForegroundColor Cyan
$tree = @()
$i = 0
foreach ($f in $files) {
    $i++
    $rel = $f.FullName.Substring($projectRoot.Length + 1).Replace('\', '/')
    $bytes = [IO.File]::ReadAllBytes($f.FullName)
    $content = [Convert]::ToBase64String($bytes)
    $blob = Invoke-Api 'POST' "/repos/$Owner/$Repo/git/blobs" @{ content = $content; encoding = 'base64' }
    $tree += @{ path = $rel; mode = '100644'; type = 'blob'; sha = $blob.sha }
    if ($i % 10 -eq 0 -or $i -eq $files.Count) {
        Write-Host "      $i / $($files.Count)"
    }
}

# --------------------------------------------------------------- 4. 建提交
Write-Host '[4/5] 生成提交 ...' -ForegroundColor Cyan
$parentSha = $null
$baseTree = $null
try {
    $ref = Invoke-Api 'GET' "/repos/$Owner/$Repo/git/ref/heads/$Branch" $null
    $parentSha = $ref.object.sha
    $parentCommit = Invoke-Api 'GET' "/repos/$Owner/$Repo/git/commits/$parentSha" $null
    $baseTree = $parentCommit.tree.sha
} catch {
    Write-Host '      当前为空仓库，将创建首个提交'
}

$treeBody = @{ tree = $tree }
if ($baseTree) { $treeBody.base_tree = $baseTree }
$newTree = Invoke-Api 'POST' "/repos/$Owner/$Repo/git/trees" $treeBody

$commitBody = @{ message = $Message; tree = $newTree.sha }
if ($parentSha) { $commitBody.parents = @($parentSha) }
$commit = Invoke-Api 'POST' "/repos/$Owner/$Repo/git/commits" $commitBody

# --------------------------------------------------------------- 5. 更新分支
Write-Host "[5/5] 更新分支 $Branch ..." -ForegroundColor Cyan
if ($parentSha) {
    Invoke-Api 'PATCH' "/repos/$Owner/$Repo/git/refs/heads/$Branch" @{ sha = $commit.sha; force = $false } | Out-Null
} else {
    Invoke-Api 'POST' "/repos/$Owner/$Repo/git/refs" @{ ref = "refs/heads/$Branch"; sha = $commit.sha } | Out-Null
}

Write-Host ''
Write-Host "完成：https://github.com/$Owner/$Repo" -ForegroundColor Green
Write-Host "提交：$($commit.sha.Substring(0,7))  文件数：$($files.Count)" -ForegroundColor Green
