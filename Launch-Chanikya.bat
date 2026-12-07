@echo off
setlocal
title Chanikya Browser Launcher
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\launch.ps1" %*
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [Chanikya] Launcher exited with code %ERRORLEVEL%.
  pause
)
