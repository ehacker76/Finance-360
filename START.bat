@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 from https://nodejs.org/ first. & pause & exit /b 1)
node start.mjs --open
pause
