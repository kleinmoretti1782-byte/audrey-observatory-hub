@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 奥黛丽 · 冬夜天文台总大厅

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [提示] 未检测到 python，请先安装 Python 3.9+ 后重试。
    pause
    exit /b 1
)

python "%~dp0server.py" --port 8780
pause
