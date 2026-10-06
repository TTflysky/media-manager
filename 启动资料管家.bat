@echo off
chcp 65001 >nul
title 资料管家 MediaHub
cd /d "%~dp0"
set PY=D:\Python312\python.exe
if not exist "%PY%" set PY=python
echo ============================================
echo   资料管家 MediaHub
echo   首次运行会自动安装依赖并开始扫描所有磁盘
echo ============================================
"%PY%" -c "import flask" 2>nul || "%PY%" -m pip install -r requirements.txt
"%PY%" app.py
pause
