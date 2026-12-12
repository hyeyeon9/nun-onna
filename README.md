# 눈 온나 ❄︎

바탕화면(배경화면 위, 아이콘과 창 뒤)에 눈이 내리는 메뉴바 앱. macOS · Windows.

- 마우스 위치와 움직임에 따라 바람 방향이 바뀜 (커서 근처 눈은 살짝 밀려남)
- 모드 3가지: **흩날리는 눈 / 일반 눈 / 폭설**
- 처음 실행 시 로그인 자동 실행 켜짐 (메뉴에서 끌 수 있음)

## 설치 (한 줄)

**Mac** — 터미널에 붙여 넣기
```bash
curl -fsSL https://raw.githubusercontent.com/hyeyeon9/nun-onna/main/install-mac.sh | bash
```

**Windows** — `Win + R` 실행 창에 붙여 넣기
```
powershell -c "irm https://raw.githubusercontent.com/hyeyeon9/nun-onna/main/install.ps1 | iex"
```

지우기는 `install` 대신 `uninstall-mac.sh` / `uninstall.ps1`.

## 배포 세팅 (처음 한 번)

1. GitHub에 **public** 저장소 `nun-onna`를 만들고 이 폴더를 push
2. `YOUR-GITHUB-ID`를 내 아이디로 일괄 변경 (스크립트 4개, `docs/index.html`, 이 README)
   ```bash
   grep -rl YOUR-GITHUB-ID . --exclude-dir=node_modules | xargs sed -i '' 's/YOUR-GITHUB-ID/내아이디/g'
   ```
3. Settings → Pages → `main` 브랜치 `/docs` 폴더로 설정
4. 태그 push → Actions가 맥(arm64·x64)·윈도우 zip을 빌드해서 Releases에 올림
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   ```
5. `https://내아이디.github.io/nun-onna/` 공유하면 끝

버전 올릴 땐 `package.json` version 바꾸고 새 태그만 push하면 돼요. 설치 스크립트는 항상 최신 릴리스를 받아요.

## 로컬 개발

```bash
npm install
npm start
```

## 동작 방식

- macOS: `type: 'desktop'` 창이라 배경화면 바로 위, 아이콘·창 뒤에 깔림
- Windows: 클릭이 통과되는 투명 창 (다른 창을 누르면 그 창이 위로 올라옴)
- 커서 좌표는 메인 프로세스에서 16ms마다 읽어서 렌더러로 전달
- 설치 스크립트는 curl/irm으로 받아서 브라우저 다운로드 경고(Gatekeeper·SmartScreen)가 뜨지 않음. 맥은 ad-hoc 서명까지 스크립트가 처리
