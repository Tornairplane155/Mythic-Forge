@echo off
setlocal
title Mythic Forge - D&D 5e Companion
cd /d "%~dp0"

echo ========================================================
echo   Launching Mythic Forge - D&D 5e Character Companion
echo ========================================================
echo.

rem Prefer a normal Node.js install...
where node >nul 2>nul
if %errorlevel% equ 0 (
  echo Starting local server with Node.js...
  start "" "http://localhost:3000"
  call node server.js
  goto :finished
)

rem ...fall back to the Antigravity-bundled Node if present.
if exist "%APPDATA%\Antigravity\bin\agy-node.cmd" (
  echo Starting local server with Antigravity Node...
  start "" "http://localhost:3000"
  call "%APPDATA%\Antigravity\bin\agy-node.cmd" server.js
  goto :finished
)

echo [!] Node.js was not found on this computer.
echo.
echo     Mythic Forge needs Node.js to run its little local server.
echo.
echo     1. Install Node.js (free) from:  https://nodejs.org
echo        - on the download page, pick the "LTS" version
echo        - after installing, no other setup is needed
echo     2. Double-click start.bat again.
echo.
echo     This is a one-time install. The app itself runs fully offline.
echo.
pause
exit /b 1

:finished
echo.
echo Server stopped. You can close this window.
pause
