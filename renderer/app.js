// 데스크톱 창 안의 렌더러: 메인 프로세스가 보내는 커서 위치와 설정을 눈 엔진에 연결
const snow = createSnow(document.getElementById('snow'), 'normal');

window.snowBridge.onSettings((s) => {
  snow.setMode(s.mode);
  snow.setMouseWind(s.mouseWind);
  snow.setPaused(s.paused);
});

window.snowBridge.onCursor(({ x, y }) => snow.setPointer(x, y));
