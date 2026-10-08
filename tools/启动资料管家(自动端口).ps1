<#
  启动「资料管家」并自动分配调试端口 —— 不用记端口号。
  实际端口写进 %APPDATA%\MediaHub\ports.json（backend / debug / ui）。
  用法：
      .\启动资料管家(自动端口).ps1              # 自动挑一个空闲调试端口
      .\启动资料管家(自动端口).ps1 -Restart      # 先关掉正在跑的实例
      .\启动资料管家(自动端口).ps1 -NoDebug      # 不开调试端口
#>
param(
  [switch]$Restart,
  [switch]$NoDebug,
  [int]$From = 9222,
  [int]$To = 9299
)
$ErrorActionPreference = 'Continue'
$exe = 'D:\图片视频文件管理\mediahub\资料管家.exe'
if (-not (Test-Path -LiteralPath $exe)) { Write-Host "找不到 $exe" -ForegroundColor Red; exit 1 }

if ($Restart) {
  Get-Process -ErrorAction SilentlyContinue |
    Where-Object { $_.ProcessName -match '资料管家|MediaHubServer' } |
    ForEach-Object { try { $_.Kill() } catch {} }
  Start-Sleep -Seconds 3
}

function Test-Free([int]$p) {
  $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
  return (-not $c)
}

$args = @()
$dbg = 0
if (-not $NoDebug) {
  for ($p = $From; $p -le $To; $p++) {
    if (Test-Free $p) { $dbg = $p; break }
  }
  if ($dbg -eq 0) { Write-Host "没有找到空闲调试端口（$From-$To）" -ForegroundColor Yellow }
  else { $args += "--remote-debugging-port=$dbg" }
}

Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
Start-Process -FilePath $exe -ArgumentList $args | Out-Null

$portsFile = Join-Path $env:APPDATA 'MediaHub\ports.json'
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 700
  if (Test-Path $portsFile) {
    $o = Get-Content $portsFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($o.backend) { break }
  }
}

Write-Host ""
if (Test-Path $portsFile) {
  $o = Get-Content $portsFile -Raw -Encoding UTF8 | ConvertFrom-Json
  Write-Host "资料管家已启动" -ForegroundColor Green
  Write-Host ("  后端端口 : {0}   （接口 http://127.0.0.1:{0}/）" -f $o.backend)
  if ($o.debug) {
    Write-Host ("  调试端口 : {0}   （CDP http://127.0.0.1:{0}/json）" -f $o.debug)
    Write-Host ("  界面调试 : 直接把这个地址给 AI 即可 http://127.0.0.1:{0}/json" -f $o.debug)
  } else {
    Write-Host "  调试端口 : 未开启（加 -NoDebug 之外都是开的）"
  }
  Write-Host ("  端口文件 : {0}" -f $portsFile)
} else {
  Write-Host "已启动，但还没等到 ports.json —— 应用可能仍在初始化" -ForegroundColor Yellow
}