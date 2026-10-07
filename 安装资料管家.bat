@echo off
chcp 65001 >nul
title 安装 资料管家 MediaHub
cd /d "%~dp0"

echo ============================================================
echo   资料管家 MediaHub   一键安装
echo   下载 Gitee 最新发布分卷 - 合并 - 校验 - 运行安装程序
echo ============================================================
echo.
echo 说明：Gitee 单个附件上限 100MB，安装程序被切成两个分卷；
echo       这两个 *.partN.rar 不是真正的 RAR，用 WinRAR 打不开，
echo       本脚本会按 MHPART 格式正确合并还原。
echo.

set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%PS%" set "PS=powershell"

"%PS%" -NoProfile -ExecutionPolicy Bypass -File "%~dp0MediaHub-Setup-merge.ps1" %*
set "RC=%ERRORLEVEL%"

echo.
if "%RC%"=="0" (
  echo [完成] 安装程序已启动，按向导完成安装即可。
) else (
  echo [失败] 退出码 %RC%。请把上面的输出截图反馈给作者。
  echo        也可参考 README 的「常见问题」手动处理。
)
echo.
pause

rem 把失败码透传出去，方便脚本/批处理调用时判断结果
exit /b %RC%
