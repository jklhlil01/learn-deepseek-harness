#!/usr/bin/env bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 22.6+ 后再双击运行！"
  read -r -p "按回车键关闭..."
  exit 1
fi
node tool/start.mjs "$@"
echo ""
echo "已退出启动器，当前终端已保留（输入 npm start 可重新打开菜单）。"
exec "${SHELL:-/bin/zsh}" -l
