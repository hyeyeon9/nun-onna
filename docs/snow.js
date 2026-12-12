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
    // 폭설: 바람에 쏠려 날리는 눈발, 가늘고 빠른 잔상 + 뿌연 시야
    blizzard: {
      count: 700, size: [0.7, 3.0], speed: [2.0, 4.4],
      sway: [0.15, 0.5], swayFreq: [0.7, 1.4], alpha: [0.3, 0.7],
      windGain: 1.9, baseWind: 1.0, streak: true, haze: true,
    },
  };

  // 바닥에 쌓이는 눈: 가로 구간(bin)마다 쌓인 높이를 기록
  const GROUND_BIN_W = 10;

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

    // 바닥에 쌓인 눈
    let ground = [];
    let maxGround = 60;
    let blizzardVignette = null;

    function groundBins() { return ground.length; }

    function resetGround() {
      const n = Math.max(2, Math.ceil(W / GROUND_BIN_W) + 1);
      ground = new Array(n).fill(0);
      maxGround = clamp(H * 0.12, 18, 90);
    }

    function groundHeightAt(x) {
      const n = groundBins();
      if (!n) return 0;
      const fi = clamp(x / GROUND_BIN_W, 0, n - 1);
      const i0 = Math.floor(fi), i1 = Math.min(n - 1, i0 + 1);
      const t = fi - i0;
      return ground[i0] * (1 - t) + ground[i1] * t;
    }

    function pileAt(x, amt) {
      const n = groundBins();
      if (!n) return;
      const i = Math.round(x / GROUND_BIN_W);
      for (const [off, w] of [[0, 1], [-1, 0.45], [1, 0.45]]) {
        const j = i + off;
        if (j >= 0 && j < n) ground[j] = Math.min(maxGround, ground[j] + amt * w);
      }
    }

    function settleGround(dt) {
      const n = groundBins();
      if (n < 3) return;
      const k = 0.02 * dt;
      for (let i = 1; i < n - 1; i++) {
        const avg = (ground[i - 1] + ground[i + 1]) / 2;
        ground[i] += (avg - ground[i]) * k;
      }
      // 마우스로 쓸어내기: 쌓인 눈 위를 지나가면 살짝 파임
      if (mouseWind && ptr.x !== null) {
        const surfaceY = H - groundHeightAt(ptr.x);
        if (ptr.y > surfaceY - 18 && ptr.y < H + 10) {
          const speed = clamp(Math.abs(ptr.vx) * 0.5, 0, 6);
          pileAt(ptr.x, -(0.6 + speed) * dt);
        }
      }
      for (let i = 0; i < n; i++) ground[i] = Math.max(0, ground[i]);
    }

    function drawGround() {
      const n = groundBins();
      if (n < 2) return;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H - ground[0]);
      for (let i = 0; i < n; i++) {
        ctx.lineTo(i * GROUND_BIN_W, H - ground[i]);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, H - maxGround, 0, H);
      g.addColorStop(0, 'rgba(255,255,255,0.97)');
      g.addColorStop(0.45, 'rgba(240,246,255,0.92)');
      g.addColorStop(1, 'rgba(206,222,245,0.8)');
      ctx.fillStyle = g;
      ctx.globalAlpha = 1;
      ctx.fill();
      // 윗선 하이라이트
      ctx.beginPath();
      ctx.moveTo(0, H - ground[0]);
      for (let i = 0; i < n; i++) ctx.lineTo(i * GROUND_BIN_W, H - ground[i]);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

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
      resetGround();
      blizzardVignette = null;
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

        settleGround(dt);
        ctx.clearRect(0, 0, W, H);
        drawGround();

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

          if (f.x < -60 || f.x > W + 60) { respawn(f); continue; }
          if (f.y >= H - groundHeightAt(f.x)) {
            pileAt(f.x, 0.4 + f.r * 0.6); // 금방 적당히 쌓이고, 다 차면 더 안 늘어남 (maxGround에서 멈춤)
            respawn(f);
            continue;
          }

          if (m.streak) {
            const len = 2.6 + f.z * 3.2;
            const tx = f.x - vx * len, ty = f.y - vy * len;
            const trail = ctx.createLinearGradient(f.x, f.y, tx, ty);
            trail.addColorStop(0, `rgba(255,255,255,${f.alpha * 0.5})`);
            trail.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.strokeStyle = trail;
            ctx.lineWidth = f.r * 0.7;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(f.x, f.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
          ctx.globalAlpha = f.alpha;
          const s = f.r * 4;
          ctx.drawImage(sprite, f.x - s / 2, f.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;

        if (m.haze) {
          if (!blizzardVignette) {
            const vg = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.75);
            vg.addColorStop(0, 'rgba(210,222,245,0)');
            vg.addColorStop(1, 'rgba(210,222,245,0.16)');
            blizzardVignette = vg;
          }
          ctx.fillStyle = blizzardVignette;
          ctx.fillRect(0, 0, W, H);
        }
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
