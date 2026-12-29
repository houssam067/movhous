@echo off
setlocal
title Start MOVhous
cd /d "%~dp0"
echo.
echo   Start MOVhous
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js is not installed. Get it from https://nodejs.org and try again.
  goto failed
)
node "scripts\windows.mjs" start
if errorlevel 1 goto failed
timeout /t 4 >nul 2>nul
exit /b 0

:failed
echo.
echo   Press a key to close this window.
pause >nul
exit /b 1
