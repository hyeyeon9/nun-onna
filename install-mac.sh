#!/bin/bash
# 눈 온나 — macOS 설치 스크립트
# curl -fsSL https://raw.githubusercontent.com/YOUR-GITHUB-ID/nun-onna/main/install-mac.sh | bash
set -euo pipefail

REPO="YOUR-GITHUB-ID/nun-onna"
APP_NAME="NunOnna"
INSTALL_DIR="$HOME/Applications"
APP_PATH="$INSTALL_DIR/$APP_NAME.app"

case "$(uname -m)" in
  arm64) ARCH="arm64" ;;
  *)     ARCH="x64" ;;
esac
URL="https://github.com/$REPO/releases/latest/download/nun-onna-mac-$ARCH.zip"

echo ""
echo "  ❄︎  눈 온나 설치를 시작할게요 ($ARCH)"
echo ""

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "  · 내려받는 중..."
curl -fL --progress-bar "$URL" -o "$TMP/app.zip"

echo "  · 압축 푸는 중..."
ditto -x -k "$TMP/app.zip" "$TMP/unzipped"

# 이미 실행 중이면 끄고 덮어쓰기
pkill -x "$APP_NAME" 2>/dev/null || true
sleep 0.5

mkdir -p "$INSTALL_DIR"
rm -rf "$APP_PATH"
mv "$TMP/unzipped/$APP_NAME.app" "$APP_PATH"

# 서명(ad-hoc)과 격리 속성 정리 → 경고 없이 바로 실행
xattr -dr com.apple.quarantine "$APP_PATH" 2>/dev/null || true
codesign --force --deep --sign - "$APP_PATH" >/dev/null 2>&1 || true

echo "  · 실행 중..."
open "$APP_PATH"

echo ""
echo "  ✓ 설치 끝! 바탕화면에 눈이 내리기 시작해요."
echo "    메뉴바의 ❄︎ 아이콘에서 흩날리는 눈 / 일반 눈 / 폭설을 고를 수 있어요."
echo ""
