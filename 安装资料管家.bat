@echo off
rem ---------------------------------------------------------------------------
rem  MediaHub one-click installer  --  intentionally ASCII only.
rem
rem  Why ASCII: if this file ends up with LF-only line endings (for example it
rem  was saved as a single "raw" file from the web UI), cmd.exe mis-parses
rem  non-ASCII lines and floods the screen with
rem  "is not recognized as an internal or external command".
rem  Keeping this launcher pure ASCII makes it work with either line ending.
rem  All Chinese messages are printed by MediaHub-Setup-merge.ps1.
rem
rem  Best practice: download the whole repo (Code / Download ZIP) or git clone,
rem  so both files keep their correct line endings.
rem ---------------------------------------------------------------------------
chcp 65001 >nul
title MediaHub Installer
cd /d "%~dp0"

set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%PS%" set "PS=powershell"

echo [MediaHub] downloading / merging / verifying the release package...
"%PS%" -NoProfile -ExecutionPolicy Bypass -File "%~dp0MediaHub-Setup-merge.ps1" %*
set "RC=%ERRORLEVEL%"

echo.
if not "%RC%"=="0" echo [MediaHub] FAILED - exit code %RC%.  See messages above.
if "%RC%"=="0" echo [MediaHub] installer launched. Follow the wizard to finish.
echo.
pause
exit /b %RC%
