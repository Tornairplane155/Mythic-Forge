@echo off
title Build share zip - Mythic Forge
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0make-share-zip.ps1"
pause
