// 눈 온나 — 바탕화면(아이콘 뒤, 배경 위)에 눈을 내리는 메뉴바 앱
const { app, BrowserWindow, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const MODES = [
  { id: 'flurry', label: '흩날리는 눈' },
  { id: 'normal', label: '일반 눈' },
  { id: 'blizzard', label: '폭설' },
];

// ---------- 설정 저장 ----------
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { mode: 'normal', mouseWind: true, paused: false };

function loadSettings() {
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsPath(), 'utf8')), paused: false }; }
  catch { /* 첫 실행 */ }
}
function saveSettings() {
  try { fs.writeFileSync(settingsPath(), JSON.stringify(settings)); } catch { /* 무시 */ }
}

// ---------- 눈 창 (디스플레이마다 하나) ----------
let snowWindows = [];

function createSnowWindows() {
  snowWindows.forEach((w) => !w.isDestroyed() && w.destroy());
  snowWindows = [];

  for (const display of screen.getAllDisplays()) {
    const b = display.bounds;
    const win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height,
      // macOS: 'desktop' 타입이면 배경화면 바로 위, 바탕화면 아이콘·다른 창 뒤에 깔림
      // Windows: 'toolbar' 타입이면 Alt+Tab·작업 표시줄에 안 보임
      type: process.platform === 'darwin' ? 'desktop' : (process.platform === 'win32' ? 'toolbar' : undefined),
      transparent: true,
      backgroundColor: '#00000000',
      frame: false,
      hasShadow: false,
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      enableLargerThanScreen: true,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        backgroundThrottling: false,
        sandbox: true,
        contextIsolation: true,
      },
    });
    win.setIgnoreMouseEvents(true);
    win.setVisibleOnAllWorkspaces(true);
    win.setBounds(b);
    win.displayBounds = b;
    win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
    win.webContents.on('did-finish-load', () => {
      win.webContents.send('settings', settings);
      win.showInactive();
    });
    snowWindows.push(win);
  }
}

function broadcastSettings() {
  snowWindows.forEach((w) => !w.isDestroyed() && w.webContents.send('settings', settings));
}

// ---------- 마우스 위치 추적 ----------
// 창은 클릭을 통과시키므로 이벤트 대신 커서 좌표를 직접 읽어서 보냄
let lastCursor = { x: -1, y: -1 };
function startCursorPolling() {
  setInterval(() => {
    if (settings.paused || !settings.mouseWind) return;
    const p = screen.getCursorScreenPoint();
    if (p.x === lastCursor.x && p.y === lastCursor.y) return;
    lastCursor = p;
    for (const w of snowWindows) {
      if (w.isDestroyed()) continue;
      const b = w.displayBounds;
      w.webContents.send('cursor', { x: p.x - b.x, y: p.y - b.y });
    }
  }, 16);
}

// ---------- 메뉴바 아이콘 ----------
let tray;

function buildMenu() {
  const loginOpen = app.getLoginItemSettings().openAtLogin;
  return Menu.buildFromTemplate([
    { label: '❄︎ 눈 온나', enabled: false },
    { type: 'separator' },
    ...MODES.map((m) => ({
      label: m.label,
      type: 'radio',
      checked: settings.mode === m.id,
      click: () => { settings.mode = m.id; saveSettings(); broadcastSettings(); refreshMenu(); },
    })),
    { type: 'separator' },
    {
      label: '마우스 따라 바람',
      type: 'checkbox',
      checked: settings.mouseWind,
      click: (i) => { settings.mouseWind = i.checked; saveSettings(); broadcastSettings(); },
    },
    {
      label: settings.paused ? '다시 내리기' : '잠깐 멈추기',
      click: () => { settings.paused = !settings.paused; broadcastSettings(); refreshMenu(); },
    },
    {
      label: '로그인할 때 자동 실행',
      type: 'checkbox',
      checked: loginOpen,
      click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }),
    },
    { type: 'separator' },
    { label: '종료', role: 'quit' },
  ]);
}

function refreshMenu() {
  tray.setContextMenu(buildMenu());
}

function createTray() {
  const isMac = process.platform === 'darwin';
  const file = isMac ? 'trayTemplate.png' : 'trayWin.png';
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', file));
  if (isMac) icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('눈 온나');
  refreshMenu();
}

// ---------- 시작 ----------
if (process.argv.includes('--uninstall')) {
  // 삭제 스크립트가 호출: 로그인 자동 실행만 끄고 바로 종료
  app.whenReady().then(() => {
    app.setLoginItemSettings({ openAtLogin: false });
    app.quit();
  });
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) app.dock.hide();
    loadSettings();

    // 처음 실행이면 로그인 자동 실행을 켜 둠 (메뉴에서 끌 수 있음)
    if (!fs.existsSync(settingsPath()) && app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: true });
    }
    saveSettings();

    createSnowWindows();
    createTray();
    startCursorPolling();

    let t;
    const rebuild = () => { clearTimeout(t); t = setTimeout(createSnowWindows, 300); };
    screen.on('display-added', rebuild);
    screen.on('display-removed', rebuild);
    screen.on('display-metrics-changed', rebuild);
  });

  app.on('window-all-closed', (e) => e.preventDefault());
}
