#!/bin/bash
# 눈 온나 — macOS 삭제 스크립트
# curl -fsSL https://raw.githubusercontent.com/YOUR-GITHUB-ID/nun-onna/main/uninstall-mac.sh | bash
set -uo pipefail

APP_NAME="NunOnna"
APP_PATH="$HOME/Applications/$APP_NAME.app"
[ -d "$APP_PATH" ] || APP_PATH="/Applications/$APP_NAME.app"

if [ -d "$APP_PATH" ]; then
  # 로그인 자동 실행 해제
  "$APP_PATH/Contents/MacOS/$APP_NAME" --uninstall >/dev/null 2>&1 || true
fi
pkill -x "$APP_NAME" 2>/dev/null || true
sleep 0.5
rm -rf "$APP_PATH"
rm -rf "$HOME/Library/Application Support/$APP_NAME"

echo ""
echo "  ✓ 눈 온나를 지웠어요. 다음 겨울에 또 만나요 ❄︎"
echo ""
