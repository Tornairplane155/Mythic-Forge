@echo off
title Build standalone HTML - Mythic Forge
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% equ 0 (
  call node build-standalone.js
  goto :done
)

if exist "%APPDATA%\Antigravity\bin\agy-node.cmd" (
  call "%APPDATA%\Antigravity\bin\agy-node.cmd" build-standalone.js
  goto :done
)

echo [!] Node.js was not found on this computer.
echo     Install it once from https://nodejs.org (pick the LTS version),
echo     then run build-standalone.bat again.

:done
pause
