#requires -version 5.1
<#
  资料管家 MediaHub —— 发布分卷合并 / 一键安装（Windows，零依赖）

  为什么需要这个脚本？
    Gitee 单个 Release 附件上限 100MB，所以发布包被切成 part1 / part2 两个分卷。
    这两个 *.partN.rar **不是真正的 RAR 压缩包**，而是项目自定义的 MHPART 分卷格式，
    用 WinRAR / 7-Zip 双击打开会报错 —— 必须用本脚本合并还原。

  分卷格式（MHPART v1）：
    "MHPART" + 01 00 00 00        6+4  字节魔数与格式版本
    uint32  分卷总数                    小端
    uint32  文件名长度                  小端（UTF-8 字节数）
    bytes   文件名                      UTF-8，例如 资料管家-Setup-1.3.8.exe
    bytes   保留 8 字节
    bytes   负载                       各分卷负载按顺序拼接即为完整文件

  用法示例：
    # 一键：下载最新 Release 的两个分卷 -> 合并 -> 校验 -> 运行安装程序
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1

    # 用本地已经下好的分卷合并
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1 -Parts .\a.part1.rar,.\a.part2.rar

    # 指定安装目录（安装器支持 /D 覆盖默认的 %LOCALAPPDATA%\Programs）
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1 -InstallDir D:\资料管家

    # 只合并、不运行安装器
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-merge.ps1 -NoRun

  可选：设 GITEE_TOKEN 环境变量可提高 Gitee API 的调用额度（匿名也可用）。

  ⚠ 本文件必须以「UTF-8 with BOM」保存：
    Windows PowerShell 5.1 对没有 BOM 的 UTF-8 脚本会按系统 ANSI 码页解码，
    中文会变成乱码并连带解析失败（报一堆莫名其妙的语法错误）。改完记得别把 BOM 去掉。
    校验：文件前 3 个字节应为 EF BB BF。
#>
[CmdletBinding()]
param(
    [string]   $Tag        = 'latest',  # 版本标签（如 v1.3.8）；默认取最新 Release
    [string]   $Dir        = '',        # 分卷下载 / 合并输出目录，默认脚本所在目录
    [string[]] $Parts      = @(),       # 本地已有的分卷路径；给了就不再联网下载
    [string]   $Sha256     = '',        # 期望的 SHA256，用于校验合并结果
    [string]   $InstallDir = '',        # 传给安装器的 /D= 安装目录
    [switch]   $NoRun,                  # 只合并，不运行安装器
    [switch]   $NoProxy,                # 强制直连（不走系统代理）
    [switch]   $Force,                  # 已存在的分卷也重新下载
    [switch]   $KeepParts                # 合并后保留分卷
)

$ErrorActionPreference = 'Stop'

# 兼容从 cmd / 批处理传入的 "-Parts a.rar,b.rar" 形式：
# powershell -File 会把带逗号的整体当成单个字符串，这里主动拆开。
if ($Parts.Count -gt 0) {
    $Parts = @($Parts | ForEach-Object { $_ -split ',' } |
                      ForEach-Object { $_.Trim().Trim('"') } |
                      Where-Object { $_ })
}

$Repo        = 'tang-changxu/media-manager'
$ApiRoot     = "https://gitee.com/api/v5/repos/$Repo"
$Magic       = [byte[]](0x4D, 0x48, 0x50, 0x41, 0x52, 0x54, 0x01, 0x00, 0x00, 0x00)  # "MHPART" + v1
$MagicLen    = 10
$NameReserve = 8      # 文件名之后保留的字节数

# 用 Latin1(28591) 做字节 <-> 字符 1:1 映射，方便用 .NET 的 IndexOf 找魔数
$Latin1 = [System.Text.Encoding]::GetEncoding(28591)

function Write-Info { param([string]$M) Write-Host "[资料管家] $M" }
function Write-Warn { param([string]$M) Write-Host "[资料管家] $M" -ForegroundColor Yellow }
function Write-Bad  { param([string]$M) Write-Host "[资料管家] $M" -ForegroundColor Red }
function Write-Ok   { param([string]$M) Write-Host "[资料管家] $M" -ForegroundColor Green }

function New-WebRequest {
    param([string]$Url, [int]$TimeoutSec = 60)
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.UserAgent = 'Mozilla/5.0 (MediaHub-Setup-merge)'
    $req.Timeout = $TimeoutSec * 1000
    $req.ReadWriteTimeout = $TimeoutSec * 1000
    if ($NoProxy) { $req.Proxy = $null }
    return $req
}

# 取 JSON：先用系统代理，失败则自动绕过代理重试一次
function Get-Json {
    param([string]$Url)
    $resp = $null
    try {
        $resp = (New-WebRequest $Url 30).GetResponse()
    } catch {
        if ($NoProxy) { throw }
        Write-Warn "连接失败（$($_.Exception.Message)），改用直连重试…"
        $req = New-WebRequest $Url 30
        $req.Proxy = $null
        $resp = $req.GetResponse()
    }
    $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
    try { $txt = $sr.ReadToEnd() } finally { $sr.Close(); $resp.Close() }
    return ($txt | ConvertFrom-Json)
}

function Get-RemoteFile {
    param([string]$Url, [string]$OutFile)
    $name = Split-Path -Leaf $OutFile
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        try {
            if (Test-Path $OutFile) { Remove-Item $OutFile -Force }
            $useProxy = -not ($NoProxy -or $attempt -ge 2)   # 第 2 次起绕过代理
            $req = New-WebRequest $Url 60
            if (-not $useProxy) { $req.Proxy = $null }
            $resp = $req.GetResponse()
            $total = $resp.ContentLength
            $rs = $resp.GetResponseStream()
            $fs = [System.IO.File]::Create($OutFile)
            $got = 0L
            try {
                $buf = New-Object byte[] (256 * 1024)
                while (($n = $rs.Read($buf, 0, $buf.Length)) -gt 0) {
                    $fs.Write($buf, 0, $n)
                    $got += $n
                    if ($total -gt 0) {
                        $pct = [int](100 * $got / $total)
                        Write-Progress -Activity "下载 $name" -Status ("{0}%  ({1} / {2} MB)" -f $pct, [math]::Round($got / 1MB, 1), [math]::Round($total / 1MB, 1)) -PercentComplete $pct
                    }
                }
            } finally {
                $fs.Close(); $rs.Close(); $resp.Close()
                Write-Progress -Activity "下载 $name" -Completed
            }
            if ($total -gt 0 -and $got -ne $total) { throw "下载不完整：$got / $total 字节" }
            Write-Ok "下载完成：$name  $([math]::Round($got / 1MB, 1)) MB"
            return
        } catch {
            if ($attempt -ge 3) { throw "下载 $name 失败：$($_.Exception.Message)" }
            Write-Warn "第 $attempt 次下载失败（$($_.Exception.Message)），重试…"
            Start-Sleep -Seconds (2 * $attempt)
        }
    }
}

function Resolve-Release {
    param([string]$Tag)
    $suffix = ''
    if ($env:GITEE_TOKEN) { $suffix = "?access_token=$($env:GITEE_TOKEN)" }

    if ($Tag -and $Tag -ne 'latest') {
        try { return Get-Json "$ApiRoot/releases/tags/$Tag$suffix" }
        catch { Write-Warn "按标签 $Tag 直查失败，回退到附件清单里筛选…" }
        $list = @(Get-Json "$ApiRoot/releases$suffix")
        $hit = $list | Where-Object { $_.tag_name -eq $Tag } | Select-Object -First 1
        if (-not $hit) { throw "远端找不到版本标签 $Tag" }
        return $hit
    }

    try { return Get-Json "$ApiRoot/releases/latest$suffix" }
    catch {
        Write-Warn "取最新 Release 失败（$($_.Exception.Message)），回退到清单第一条…"
        $list = @(Get-Json "$ApiRoot/releases$suffix")
        if ($list.Count -eq 0) { throw '远端没有任何 Release' }
        return $list[0]
    }
}

# 找魔数：绝大多数分卷魔数就在开头，先探前 4MB，未命中再全文搜
function Find-MagicOffset {
    param([byte[]]$Bytes)
    $needle = $Latin1.GetString($Magic)
    $probe = [Math]::Min($Bytes.Length, 4MB)
    $idx = $Latin1.GetString($Bytes, 0, $probe).IndexOf($needle)
    if ($idx -ge 0) { return $idx }
    return $Latin1.GetString($Bytes).IndexOf($needle)
}

function Read-Part {
    param([string]$Path)
    $leaf = Split-Path -Leaf $Path
    $bytes = [System.IO.File]::ReadAllBytes($Path)
    $off = Find-MagicOffset $bytes
    if ($off -lt 0) {
        throw "「$leaf」不是 MHPART 分卷（找不到 MHPART 头）。`n" +
              "        注意：*.partN.rar 不是真正的 RAR 压缩包，用 WinRAR / 7-Zip 打不开是正常的，请用本脚本合并。"
    }
    $count = [BitConverter]::ToUInt32($bytes, $off + $MagicLen)
    $nlen  = [BitConverter]::ToUInt32($bytes, $off + $MagicLen + 4)
    $start = $off + $MagicLen + 8 + $nlen + $NameReserve
    if ($nlen -eq 0 -or $nlen -gt 4096 -or $start -ge $bytes.Length) {
        throw "「$leaf」的 MHPART 头损坏（文件名长度 $nlen）"
    }
    return [pscustomobject]@{
        Path   = $Path
        Leaf   = $leaf
        Bytes  = $bytes
        Name   = [System.Text.Encoding]::UTF8.GetString($bytes, $off + $MagicLen + 8, $nlen)
        Count  = $count
        Start  = $start
        Length = $bytes.Length - $start
    }
}

# ============================================================ 主流程

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Dir) { $Dir = $ScriptDir }
if (-not (Test-Path $Dir)) { New-Item -ItemType Directory -Path $Dir -Force | Out-Null }
$Dir = (Resolve-Path $Dir).Path

$partPaths = @()
if ($Parts.Count -gt 0) {
    foreach ($p in $Parts) {
        if (-not (Test-Path $p)) { throw "找不到分卷文件：$p" }
        $partPaths += (Resolve-Path $p).Path
    }
    Write-Info "使用本地分卷 $($partPaths.Count) 份"
} else {
    Write-Info "Release 里的 *.partN.rar 不是真正的 RAR 压缩包（自定义 MHPART 分卷），用 WinRAR 打不开是正常的，本脚本会正确合并。"
    $rel = Resolve-Release $Tag
    Write-Info "版本：$($rel.tag_name)    $($rel.name)"
    $assets = @($rel.assets | Where-Object { $_.name -match '\.part\d+\.rar$' })
    if ($assets.Count -eq 0) { throw "Release $($rel.tag_name) 里没有 partN.rar 分卷附件" }
    $assets = $assets | Sort-Object { [int]([regex]::Match($_.name, '\.part(\d+)\.rar$').Groups[1].Value) }

    foreach ($a in $assets) {
        $dst = Join-Path $Dir $a.name
        # 提前把分卷下到脚本同目录的人，这里会自动跳过重复下载
        if ((Test-Path $dst) -and -not $Force) {
            Write-Info "已存在，跳过下载：$($a.name)"
        } else {
            Write-Info "下载 $($a.name)…"
            Get-RemoteFile $a.browser_download_url $dst
        }
        $partPaths += $dst
    }
}

$infos = @($partPaths | ForEach-Object { Read-Part $_ })
$outName = $infos[0].Name
$declared = $infos[0].Count
foreach ($i in $infos) {
    if ($i.Name -ne $outName) {
        throw "分卷来自不同版本：`n        $($infos[0].Leaf) -> $outName`n        $($i.Leaf) -> $($i.Name)"
    }
}
if ($infos.Count -ne $declared) {
    Write-Warn "分卷数量为 $($infos.Count)，但头部声明应有 $declared 份 —— 若合并结果无法运行，请检查是否漏下分卷"
}

$merged = Join-Path $Dir $outName
if (Test-Path $merged) { Remove-Item $merged -Force }
Write-Info "开始合并…"
$fs = [System.IO.File]::Create($merged)
try {
    foreach ($i in $infos) {
        $fs.Write($i.Bytes, $i.Start, $i.Length)
        Write-Info ("  + {0}  {1} MB" -f $i.Leaf, [math]::Round($i.Length / 1MB, 1))
    }
} finally { $fs.Close() }

$size = (Get-Item $merged).Length
$hash = (Get-FileHash $merged -Algorithm SHA256).Hash
Write-Ok "合并完成：$merged"
Write-Info "  大小：$size 字节"
Write-Info "  SHA256：$hash"

# 最低限度健全性检查：Windows 可执行文件必须以 MZ 开头
$sig = New-Object byte[] 2
$rs = [System.IO.File]::OpenRead($merged)
try { $rs.Read($sig, 0, 2) | Out-Null } finally { $rs.Close() }
if ($sig[0] -ne 0x4D -or $sig[1] -ne 0x5A) {
    throw "合并结果不是有效的 Windows 可执行文件（缺少 MZ 头），请确认分卷完整且来自同一版本"
}

if ($Sha256) {
    if ($hash -ne $Sha256.Replace(' ', '').ToUpper()) {
        throw "SHA256 不匹配：`n        期望：$($Sha256.ToUpper())`n        实际：$hash"
    }
    Write-Ok "SHA256 校验通过"
}

if (-not $KeepParts -and $Parts.Count -eq 0) {
    foreach ($p in $partPaths) { Remove-Item $p -Force -ErrorAction SilentlyContinue }
    Write-Info "已删除分卷（保留分卷请加 -KeepParts）"
}

if ($NoRun) {
    Write-Info "已跳过运行安装器（-NoRun）。安装程序：$merged"
    return
}

Write-Info "启动安装程序…（若被安全软件拦截，请在弹窗里允许，或参考 README 的「常见问题」）"
if ($InstallDir) {
    Write-Info "安装目录：$InstallDir"
    Start-Process -FilePath $merged -ArgumentList "/D=$InstallDir"
} else {
    Start-Process -FilePath $merged
}
Write-Ok "已移交安装程序，按向导完成即可"
