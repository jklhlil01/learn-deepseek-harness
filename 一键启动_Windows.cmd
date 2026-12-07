@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 22.6+ 后再双击运行！
  pause
  exit /b 1
)
node tool\start.mjs %*
if "%~1"=="--no-keep" exit /b %errorlevel%
echo.
echo 已退出启动器，当前终端已保留（输入 一键启动_Windows.cmd 或 npm start 可重新打开菜单）。
cmd /k
exit /b 0
