@echo off
chcp 65001 >nul
title 寰序核心 Nexora Core Banking - 启动
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-all.ps1"
echo.
echo 按任意键关闭此窗口（关闭窗口不会停止服务）
pause >nul
