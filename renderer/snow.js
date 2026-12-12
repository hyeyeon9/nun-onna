/*
 * 눈 엔진 — 데스크톱 앱(renderer)과 랜딩 페이지(docs)가 같이 씀
 * createSnow(canvas) → { setMode, setPointer, setMouseWind, setPaused }
 */
(function (global) {
  const MODES = {
    // 흩날리는 눈: 적고 가볍고, 크게 흔들리며 천천히
    flurry: {
      count: 110, size: [1.2, 3.4], speed: [0.35, 0.9],
      sway: [1.2, 2.8], swayFreq: [0.4, 1.1], alpha: [0.55, 0.95],
      windGain: 1.6, baseWind: 0, streak: false,
    },
    // 일반 눈: 차분하게 내리는 눈
    normal: {
      count: 300, size: [1, 3.8], speed: [0.8, 1.9],
      sway: [0.3, 1.0], swayFreq: [0.5, 1.2], alpha: [0.45, 0.9],
      windGain: 1.0, baseWind: 0, streak: false,
    },
    // 폭설: 많고 빠르고 비스듬히, 꼬리가 생김
    blizzard: {
      count: 1100, size: [0.9, 4.6], speed: [2.6, 5.6],
      sway: [0.1, 0.5], swayFreq: [0.8, 1.6], alpha: [0.35, 0.85],
      windGain: 2.4, baseWind: 1.4, streak: true,
    },
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function makeSprite() {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return s;
  }

  function createSnow(canvas, initialMode) {
    const ctx = canvas.getContext('2d');
    const sprite = makeSprite();
    let W = 0, H = 0;
    let mode = MODES[initialMode] ? initialMode : 'normal';
    let flakes = [];
    let paused = false;
    let mouseWind = true;

    // 포인터 상태
    const ptr = { x: null, y: null, lastX: null, lastY: null, vx: 0, vy: 0 };
    let wind = 0;

    function targetCount() {
      const area = (W * H) / (1440 * 900);
      return Math.round(MODES[mode].count * clamp(area, 0.35, 2.5));
    }

    function assign(f, keepPos) {
      const m = MODES[mode];
      f.z = Math.random();                         // 깊이 0(멀리) ~ 1(가까이)
      const depth = 0.45 + f.z * 0.55;
      f.r = rand(m.size[0], m.size[1]) * depth;
      f.speed = rand(m.speed[0], m.speed[1]) * depth;
      f.sway = rand(m.sway[0], m.sway[1]);
      f.swayFreq = rand(m.swayFreq[0], m.swayFreq[1]);
      f.phase = Math.random() * Math.PI * 2;
      f.alpha = rand(m.alpha[0], m.alpha[1]) * (0.6 + f.z * 0.4);
      f.push = 0; f.pushY = 0;
      if (!keepPos) { f.x = Math.random() * W; f.y = Math.random() * H; }
      return f;
    }

    function respawn(f) {
      assign(f, true);
      // 바람 방향 반대편 위쪽에서 다시 등장
      if (Math.random() < Math.min(0.6, Math.abs(wind) * 0.15)) {
        f.x = wind > 0 ? -10 : W + 10;
        f.y = Math.random() * H * 0.7;
      } else {
        f.x = Math.random() * (W + 200) - 100;
        f.y = -10 - Math.random() * 40;
      }
    }

    function syncCount() {
      const n = targetCount();
      if (flakes.length > n) flakes.length = n;
      while (flakes.length < n) flakes.push(assign({}, false));
    }

    function resize() {
      const dpr = global.devicePixelRatio || 1;
      W = canvas.clientWidth || global.innerWidth;
      H = canvas.clientHeight || global.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      syncCount();
    }

    function setMode(next) {
      if (!MODES[next]) return;
      mode = next;
      flakes.forEach((f) => assign(f, true));      // 위치는 유지하고 성질만 바꿈
      syncCount();
    }

    function setPointer(x, y) {
      if (ptr.lastX !== null) {
        ptr.vx += (x - ptr.lastX);
        ptr.vy += (y - ptr.lastY);
      }
      ptr.x = ptr.lastX = x;
      ptr.y = ptr.lastY = y;
    }

    let last = performance.now();
    let t = 0;

    function frame(now) {
      const dt = clamp((now - last) / 16.67, 0.2, 3);
      last = now;
      t += dt / 60;

      if (!paused) {
        const m = MODES[mode];

        // 1) 마우스 → 바람: 화면 중앙 기준 위치 + 움직이는 속도
        let target = Math.sin(t * 0.3) * 0.25;         // 기본으로 살랑이는 바람
        if (mouseWind && ptr.x !== null) {
          const pos = clamp((ptr.x / W - 0.5) * 2, -1, 1); // 커서 위치 -1(왼쪽) ~ 1(오른쪽)
          target += pos * 1.6 * m.windGain;           // 커서 쪽으로 기울어짐
          target += (pos < 0 ? -1 : 1) * m.baseWind;  // 폭설은 기본 바람도 커서 쪽으로
          target += clamp(ptr.vx * 0.06, -6, 6) * m.windGain; // 마우스를 휙 움직이면 돌풍
        } else {
          target += m.baseWind;
        }
        wind += (target - wind) * 0.04 * dt;
        ptr.vx *= Math.pow(0.85, dt);
        ptr.vy *= Math.pow(0.85, dt);
        const gust = clamp(ptr.vy * 0.02, -0.6, 1.2); // 아래로 휘두르면 더 빨리 떨어짐

        ctx.clearRect(0, 0, W, H);

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.phase += 0.02 * f.swayFreq * dt;

          // 2) 커서 근처 눈은 살짝 밀려남
          if (mouseWind && ptr.x !== null) {
            const dx = f.x - ptr.x, dy = f.y - ptr.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 140 * 140 && d2 > 1) {
              const d = Math.sqrt(d2);
              const k = (1 - d / 140) * 0.9 * (0.4 + f.z);
              f.push += (dx / d) * k;
              f.pushY += (dy / d) * k * 0.5;
            }
          }
          f.push *= Math.pow(0.92, dt);
          f.pushY *= Math.pow(0.92, dt);

          const windEffect = wind * (0.4 + f.z * 0.8);
          const vx = Math.sin(f.phase) * f.sway * 0.6 + windEffect + f.push;
          const vy = f.speed * (1 + gust) + f.pushY;
          f.x += vx * dt;
          f.y += vy * dt;

          if (f.y > H + 20 || f.x < -60 || f.x > W + 60) { respawn(f); continue; }

          if (m.streak) {
            const len = 2.2 + f.z * 2.5;
            ctx.globalAlpha = f.alpha * 0.55;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = f.r * 0.9;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(f.x, f.y);
            ctx.lineTo(f.x - vx * len, f.y - vy * len);
            ctx.stroke();
          }
          ctx.globalAlpha = f.alpha;
          const s = f.r * 4;
          ctx.drawImage(sprite, f.x - s / 2, f.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(frame);
    }

    global.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);

    return {
      setMode,
      setPointer,
      setMouseWind(on) { mouseWind = !!on; },
      setPaused(on) { paused = !!on; if (paused) ctx.clearRect(0, 0, W, H); },
      get mode() { return mode; },
    };
  }

  global.createSnow = createSnow;
  global.SNOW_MODES = Object.keys(MODES);
})(window);
