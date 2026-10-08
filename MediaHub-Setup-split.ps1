#requires -version 5.1
<#
  资料管家 MediaHub —— 把安装包切成发布用的 MHPART 分卷

  为什么需要它？
    Gitee 单个 Release 附件上限 100MB，所以 158MB 左右的安装包必须切分。
    这里切出来的 *.partN.rar **不是真正的 RAR 压缩包**，而是项目自定义的
    MHPART 分卷格式，用 WinRAR / 7-Zip 打不开是正常的 —— 必须用配套的
    MediaHub-Setup-merge.ps1（或安装资料管家.bat）合并还原。

  分卷格式（MHPART v1，与合并脚本一致）：
    "MHPART" + 01 00 00 00        6+4  字节魔数与格式版本
    uint32  分卷总数                    小端
    uint32  文件名长度                  小端（UTF-8 字节数）
    bytes   文件名                      UTF-8，例如 资料管家-Setup-1.3.8.exe
    bytes   保留 8 字节
    bytes   负载                       各分卷负载按顺序拼接即为完整文件

  用法示例：
    # 默认每卷上限 90MB（留出 Gitee 100MB 的余量）
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-split.ps1 -File .\资料管家-Setup-1.3.8.exe

    # 指定每卷上限
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-split.ps1 -File .\x.exe -ChunkMB 45

    # 指定卷数（自动均分）
    powershell -ExecutionPolicy Bypass -File MediaHub-Setup-split.ps1 -File .\x.exe -Parts 2

  切完会打印每个分卷的大小与 SHA256，并做一次"负载长度之和 == 原文件长度"的自检。

  ⚠ 本文件必须以「UTF-8 with BOM」保存：Windows PowerShell 5.1 对没有 BOM 的 UTF-8
    脚本会按系统 ANSI 码页解码，中文会变成乱码并连带解析失败。校验：前 3 字节 EF BB BF。
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$File,
    [int]$ChunkMB = 90,
    [int]$Parts = 0,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'

function Write-Ok { param([string]$M) Write-Host "[资料管家] $M" -ForegroundColor Green }
function Write-Info { param([string]$M) Write-Host "[资料管家] $M" }
function Write-Bad { param([string]$M) Write-Host "[资料管家] $M" -ForegroundColor Red }

$Magic = [byte[]](0x4D, 0x48, 0x50, 0x41, 0x52, 0x54, 0x01, 0x00, 0x00, 0x00)  # "MHPART" + v1
$NameReserve = 8

if (-not (Test-Path -LiteralPath $File)) { Write-Bad "找不到文件：$File"; exit 1 }
$src = (Resolve-Path -LiteralPath $File).Path
$srcName = Split-Path -Leaf $src
$bytes = [System.IO.File]::ReadAllBytes($src)
$total = $bytes.Length

# 卷数：给了 -Parts 就均分，否则按每卷上限切
if ($Parts -gt 0) {
    $count = $Parts
} else {
    $per = [int64]$ChunkMB * 1MB
    $count = [int][Math]::Ceiling($total / $per)
    if ($count -lt 1) { $count = 1 }
}
# 分卷文件名默认用 ASCII（MediaHub-Setup-<版本>）。安装包本体叫「资料管家-Setup-<版本>.exe」，
# 但分卷名会出现在 Gitee 返回的下载 URL 里，而应用内更新器用 urllib 直接请求该 URL ——
# URL 里出现非 ASCII 字符会直接抛错。原始文件名依然写在 MHPART 头里，合并后会还原成中文名。
$base = $Base
if (-not $base) {
    $v = [regex]::Match($srcName, '\d+(\.\d+)+').Value
    if ($v) { $base = "MediaHub-Setup-$v" } else { $base = [System.IO.Path]::GetFileNameWithoutExtension($src) }
}
$outDir = Split-Path -Parent $src

Write-Info "源文件：$src"
Write-Info ("大小：{0} 字节（{1} MB）" -f $total, [Math]::Round($total / 1MB, 1))
Write-Info ("分卷数：{0}（每卷上限 {1} MB）" -f $count, $ChunkMB)

$nameBytes = [System.Text.Encoding]::UTF8.GetBytes($srcName)
$chunk = [int64][Math]::Ceiling($total / [double]$count)

$results = @()
for ($i = 0; $i -lt $count; $i++) {
    $start = [int64]$i * $chunk
    if ($start -ge $total) { break }
    $len = [int64][Math]::Min($chunk, $total - $start)

    $out = Join-Path $outDir ("{0}.part{1}.rar" -f $base, ($i + 1))
    if ((Test-Path -LiteralPath $out) -and -not $Force) { Remove-Item -LiteralPath $out -Force }

    $fs = [System.IO.File]::Create($out)
    try {
        $fs.Write($Magic, 0, $Magic.Length)
        $fs.Write([BitConverter]::GetBytes([uint32]$count), 0, 4)
        $fs.Write([BitConverter]::GetBytes([uint32]$nameBytes.Length), 0, 4)
        $fs.Write($nameBytes, 0, $nameBytes.Length)
        $fs.Write((New-Object byte[] $NameReserve), 0, $NameReserve)
        $fs.Write($bytes, [int]$start, [int]$len)
    } finally { $fs.Close() }

    $info = Get-Item -LiteralPath $out
    $hash = (Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash
    $results += [pscustomobject]@{ 分卷 = $info.Name; 字节 = $info.Length; 负载 = $len; SHA256 = $hash }
    Write-Ok ("  part{0}: {1}  {2} 字节（负载 {3}）" -f ($i + 1), $info.Name, $info.Length, $len)
}

# 自检：负载之和必须等于原文件长度
$sumPayload = ($results | Measure-Object -Property 负载 -Sum).Sum
if ($sumPayload -ne $total) {
    Write-Bad ("自检失败：负载合计 {0} != 源文件 {1}" -f $sumPayload, $total)
    exit 1
}
Write-Ok ("自检通过：负载合计 {0} == 源文件长度" -f $total)

$srcHash = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash
Write-Info ""
Write-Info "源文件 SHA256：$srcHash"
$results | Format-Table -AutoSize
Write-Info "发布时把这些 partN.rar 一起传到 Release 附件即可（不要只传其中一个）。"