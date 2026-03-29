@echo off
chcp 65001 >nul
title PAI Canvas Frontend Startup

echo ========================================
echo      PAI Canvas 前端启动脚本
echo ========================================
echo.

node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js 18+ from https://nodejs.org/
    exit /b 1
)

cd /d "%~dp0"

if not exist node_modules (
    echo [INFO] node_modules not found, running npm install...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] npm install failed.
        exit /b 1
    )
)

echo [INFO] Starting frontend dev server...
start "PAI Canvas Frontend" cmd /k "cd /d "%~dp0" && npm run dev"

echo [OK] Frontend terminal started.
exit /b 0
