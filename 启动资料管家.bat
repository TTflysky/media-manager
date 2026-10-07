@echo off
chcp 65001 >nul
title 资料管家 MediaHub
cd /d "%~dp0"

rem ---- 找一个可用的 Python：优先 py 启动器，其次 PATH 里的 python ----
set "PY="
for %%I in (py.exe) do if not defined PY if exist "%%~$PATH:I" set "PY=py"
for %%I in (python.exe) do if not defined PY if exist "%%~$PATH:I" set "PY=python"

if not defined PY (
  echo ============================================
  echo   没找到 Python
  echo ============================================
  echo   源码方式运行需要 Python 3.10 或更高版本。
  echo   安装时请勾选 "Add python.exe to PATH"，装好后重新运行本脚本。
  echo.
  echo   如果你只是想用打包好的版本，请运行同目录下的：安装资料管家.bat
  echo.
  pause
  exit /b 1
)

echo ============================================
echo   资料管家 MediaHub   ^(源码运行^)
echo   Python: %PY%
echo   首次运行会自动安装依赖并开始扫描所有磁盘
echo ============================================

"%PY%" -c "import flask" 2>nul || "%PY%" -m pip install -r requirements.txt
"%PY%" app.py
pause
