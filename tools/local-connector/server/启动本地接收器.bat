@echo off
title PAI Canvas Local Receiver
echo.
echo ========================================
echo   PAI Canvas Local Receiver
echo ========================================
echo.

REM Check Python
py --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python 3.x not found.
    echo https://www.python.org/downloads/
    pause
    exit /b 1
)

REM Start server
cd /d "%~dp0"
py paicanvas-local-server.py

pause
