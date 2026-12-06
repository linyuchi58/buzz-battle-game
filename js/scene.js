// 🎨 搶答大擂台：卡通競技場（背景、角色、拔河繩、水球、彩帶）全部用 Canvas 即時畫
const Scene = (() => {
  let cv, ctx, W = 0, H = 0, DPR = 1;
  let bgCache = null, bgKey = '';
  let layout = { players: [], mode: 'tug', arenaTop: 0, arenaBottom: 0 };
  let tug = 0, tugShow = 0;
  const pstate = [];          // 每位玩家動畫狀態
  const parts = [], floats = [], shots = [];
  let crowdCheer = 0, shake = 0;
  let clouds = [];
  let last = performance.now(), T = 0;

  // ---------- 角色 ----------
  const CHARS = {
    bear:    { name: '熊熊', body: '#c8875a', belly: '#f3d2b3', ear: 'round' },
    bunny:   { name: '兔兔', body: '#f6f1ea', belly: '#ffd6e0', ear: 'long' },
    cat:     { name: '喵喵', body: '#ffb35c', belly: '#ffe7c7', ear: 'cat' },
    frog:    { name: '蛙蛙', body: '#79d16b', belly: '#dff7c9', ear: 'frog' },
    penguin: { name: '企鵝', body: '#3c4a6b', belly: '#ffffff', ear: 'none', beak: true },
    chick:   { name: '小雞', body: '#ffe066', belly: '#fff6c2', ear: 'tuft', beak: true },
  };
  const CHAR_KEYS = Object.keys(CHARS);

  function ellipse(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }

  // (x, y) 是腳底中心；s 是角色大約高度
  function drawChar(c, type, x, y, s, o = {}) {
    const C = CHARS[type] || CHARS.bear;
    const t = o.t || 0, mood = o.mood || 'idle';
    c.save();
    c.translate(x, y);
    const squash = o.squash || 0;
    c.scale(1 + squash * 0.12, 1 - squash * 0.12);
    if (o.lean) c.rotate(o.lean);
    const bob = mood === 'idle' ? Math.sin(t * 3 + (o.seed || 0)) * s * 0.012 : 0;
    // 影子
    if (!o.noShadow) ellipse(c, 0, 0, s * 0.3, s * 0.06, 'rgba(0,0,0,0.18)');
    const hy = -s * 0.62 + bob, hr = s * 0.32;
    const by = -s * 0.2 + bob;
    // 腳
    ellipse(c, -s * 0.11, -s * 0.03, s * 0.09, s * 0.05, shade(C.body, -18));
    ellipse(c, s * 0.11, -s * 0.03, s * 0.09, s * 0.05, shade(C.body, -18));
    if (type === 'penguin' || type === 'chick') { ellipse(c, -s * 0.11, -s * 0.03, s * 0.09, s * 0.045, '#ff9f1c'); ellipse(c, s * 0.11, -s * 0.03, s * 0.09, s * 0.045, '#ff9f1c'); }
    // 身體
    ellipse(c, 0, by, s * 0.22, s * 0.2, C.body);
    ellipse(c, 0, by + s * 0.03, s * 0.14, s * 0.14, C.belly);
    // 手
    const armUp = mood === 'happy' ? 1 : (o.pull ? 0.2 : 0);
    const aw = Math.sin(t * 14) * (mood === 'happy' ? 0.25 : 0);
    for (const sd of [-1, 1]) {
      c.save(); c.translate(sd * s * 0.2, by - s * 0.05);
      c.rotate(sd * (0.5 + armUp * 1.9 + aw * sd) - (o.pull ? sd * 0.2 : 0));
      ellipse(c, 0, s * 0.08, s * 0.06, s * 0.11, shade(C.body, -8));
      c.restore();
    }
    // 圍巾（玩家顏色）
    if (o.scarf) {
      c.fillStyle = o.scarf; c.beginPath(); c.roundRect(-s * 0.2, by - s * 0.2, s * 0.4, s * 0.07, s * 0.035); c.fill();
      c.beginPath(); c.roundRect(s * 0.06, by - s * 0.16, s * 0.07, s * 0.14, s * 0.03); c.fill();
    }
    // 耳朵（畫在頭後面）
    c.save(); c.translate(0, hy);
    if (C.ear === 'round') { ellipse(c, -hr * 0.72, -hr * 0.72, hr * 0.3, hr * 0.3, C.body); ellipse(c, hr * 0.72, -hr * 0.72, hr * 0.3, hr * 0.3, C.body); ellipse(c, -hr * 0.72, -hr * 0.72, hr * 0.16, hr * 0.16, C.belly); ellipse(c, hr * 0.72, -hr * 0.72, hr * 0.16, hr * 0.16, C.belly); }
    if (C.ear === 'long') {
      // 兔耳：開心時直直豎起來狂抖、暈的時候往兩邊垂下、被打到會往後彈
      let base = 0.18, w = Math.sin(t * 2.5) * 0.08, len = 1;
      if (mood === 'happy') { base = 0.05; w = Math.sin(t * 22) * 0.28; len = 1.15; }
      else if (mood === 'dizzy') { base = 1.25; w = Math.sin(t * 3) * 0.12; len = 0.95; }
      else if (mood === 'hit') { base = 0.55; w = Math.sin(t * 30) * 0.2; }
      for (const sd of [-1, 1]) { c.save(); c.translate(sd * hr * 0.4, -hr * 0.75); c.rotate(sd * (base + w * sd)); ellipse(c, 0, -hr * 0.5 * len, hr * 0.22, hr * 0.62 * len, C.body); ellipse(c, 0, -hr * 0.45 * len, hr * 0.11, hr * 0.48 * len, C.belly); c.restore(); }
    }
    if (C.ear === 'cat') { for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * hr * 0.88, -hr * 0.3); c.lineTo(sd * hr * 0.62, -hr * 1.18); c.lineTo(sd * hr * 0.15, -hr * 0.82); c.closePath(); c.fillStyle = C.body; c.fill(); c.beginPath(); c.moveTo(sd * hr * 0.72, -hr * 0.45); c.lineTo(sd * hr * 0.6, -hr * 0.98); c.lineTo(sd * hr * 0.32, -hr * 0.78); c.closePath(); c.fillStyle = '#ffd1dc'; c.fill(); } }
    if (C.ear === 'tuft') { for (let k = -1; k <= 1; k++) ellipse(c, k * hr * 0.15, -hr * 1.0, hr * 0.08, hr * 0.22, C.body, k * 0.4); }
    // 頭
    ellipse(c, 0, 0, hr, hr * 0.94, C.body);
    if (type === 'penguin') ellipse(c, 0, hr * 0.12, hr * 0.78, hr * 0.7, '#ffffff');
    if (type === 'frog') { for (const sd of [-1, 1]) { ellipse(c, sd * hr * 0.48, -hr * 0.78, hr * 0.3, hr * 0.28, C.body); } }
    // 臉（表情誇張版）
    const big = type === 'bunny' ? 1.25 : 1.1;           // 兔兔的表情再更誇張一點
    const eyY = type === 'frog' ? -hr * 0.78 : -hr * 0.05;
    const exx = type === 'frog' ? hr * 0.48 : hr * 0.38;
    const ink = '#2b2118';
    if (type === 'frog') for (const sd of [-1, 1]) ellipse(c, sd * hr * 0.48, eyY, hr * 0.22, hr * 0.22, '#fff');
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (mood === 'happy') {
      // 「> <」瞇眼大笑
      c.strokeStyle = ink; c.lineWidth = Math.max(2.5, hr * 0.1);
      for (const sd of [-1, 1]) { const x0 = sd * exx; c.beginPath(); c.moveTo(x0 - sd * hr * 0.15 * big, eyY - hr * 0.12 * big); c.lineTo(x0 + sd * hr * 0.06, eyY); c.lineTo(x0 - sd * hr * 0.15 * big, eyY + hr * 0.12 * big); c.stroke(); }
    } else if (mood === 'dizzy') {
      c.strokeStyle = ink; c.lineWidth = Math.max(2, hr * 0.075);
      for (const sd of [-1, 1]) { c.save(); c.translate(sd * exx, eyY); c.rotate(t * 9 * sd); c.beginPath(); for (let a = 0; a < 11; a += 0.35) { const r = a * hr * 0.016 * big; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); c.restore(); }
    } else if (mood === 'hit') {
      // 嚇一跳：白眼大圓眼＋小黑點
      for (const sd of [-1, 1]) { ellipse(c, sd * exx, eyY, hr * 0.17 * big, hr * 0.2 * big, '#fff'); c.strokeStyle = ink; c.lineWidth = Math.max(1.5, hr * 0.05); c.beginPath(); c.ellipse(sd * exx, eyY, hr * 0.17 * big, hr * 0.2 * big, 0, 0, Math.PI * 2); c.stroke(); ellipse(c, sd * exx, eyY, hr * 0.05, hr * 0.05, ink); }
    } else {
      const blink = (Math.sin(t * 1.3 + (o.seed || 0) * 3) > 0.985) ? 0.15 : 1;
      for (const sd of [-1, 1]) {
        ellipse(c, sd * exx, eyY, hr * 0.12 * big, hr * 0.16 * big * blink, ink);
        if (blink > 0.5) { ellipse(c, sd * exx + hr * 0.04, eyY - hr * 0.06, hr * 0.045 * big, hr * 0.045 * big, '#fff'); ellipse(c, sd * exx - hr * 0.035, eyY + hr * 0.06, hr * 0.022, hr * 0.022, '#fff'); }
      }
    }
    // 腮紅：開心時變大變紅
    const blushA = mood === 'happy' ? 0.85 : 0.45, blushS = mood === 'happy' ? 1.35 : 1;
    ellipse(c, -hr * 0.6, hr * 0.24, hr * 0.15 * blushS, hr * 0.095 * blushS, `rgba(255,105,140,${blushA})`);
    ellipse(c, hr * 0.6, hr * 0.24, hr * 0.15 * blushS, hr * 0.095 * blushS, `rgba(255,105,140,${blushA})`);
    if (mood === 'happy') for (const sd of [-1, 1]) { c.strokeStyle = 'rgba(230,60,100,.6)'; c.lineWidth = 1.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(sd * hr * (0.5 + k * 0.08), hr * 0.2); c.lineTo(sd * hr * (0.47 + k * 0.08), hr * 0.3); c.stroke(); } }
    // 嘴巴
    const my = hr * 0.24;
    if (C.beak) {
      c.fillStyle = '#ff9f1c';
      if (mood === 'happy' || mood === 'hit') {   // 張大嘴
        const op = mood === 'happy' ? 0.28 + Math.abs(Math.sin(t * 16)) * 0.08 : 0.22;
        c.beginPath(); c.moveTo(-hr * 0.17, hr * 0.1); c.lineTo(hr * 0.17, hr * 0.1); c.lineTo(0, hr * 0.02); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(-hr * 0.15, hr * 0.14); c.lineTo(hr * 0.15, hr * 0.14); c.lineTo(0, hr * (0.14 + op)); c.closePath(); c.fill();
        ellipse(c, 0, hr * 0.15, hr * 0.1, hr * 0.035, '#c2410c');
      } else { c.beginPath(); c.moveTo(-hr * 0.14, hr * 0.12); c.lineTo(hr * 0.14, hr * 0.12); c.lineTo(0, hr * 0.32); c.closePath(); c.fill(); }
    } else {
      c.strokeStyle = ink; c.lineWidth = Math.max(1.8, hr * 0.065);
      if (mood === 'happy') {
        // 超大張嘴＋舌頭（兔兔還有大門牙）
        const mw = hr * 0.27 * big, mh = hr * (0.3 + Math.abs(Math.sin(t * 16)) * 0.06) * big;
        c.fillStyle = '#7a1f2b'; c.beginPath(); c.moveTo(-mw, my - hr * 0.08); c.quadraticCurveTo(0, my - hr * 0.02, mw, my - hr * 0.08); c.quadraticCurveTo(mw * 0.9, my + mh, 0, my + mh); c.quadraticCurveTo(-mw * 0.9, my + mh, -mw, my - hr * 0.08); c.fill();
        ellipse(c, 0, my + mh * 0.7, mw * 0.55, mh * 0.3, '#ff7a90');
        if (type === 'bunny') { c.fillStyle = '#fff'; c.fillRect(-hr * 0.1, my - hr * 0.075, hr * 0.095, hr * 0.12); c.fillRect(hr * 0.005, my - hr * 0.075, hr * 0.095, hr * 0.12); c.strokeStyle = '#e5d9cc'; c.lineWidth = 1; c.strokeRect(-hr * 0.1, my - hr * 0.075, hr * 0.095, hr * 0.12); c.strokeRect(hr * 0.005, my - hr * 0.075, hr * 0.095, hr * 0.12); }
      } else if (mood === 'hit') {
        ellipse(c, 0, my + hr * 0.08, hr * 0.1 * big, hr * 0.14 * big, '#7a1f2b');      // 嚇到「O」
      } else if (mood === 'dizzy') {
        c.beginPath(); for (let k = 0; k <= 8; k++) { const x = -hr * 0.22 + k * hr * 0.055; c.lineTo(x, my + hr * 0.06 + (k % 2 ? -1 : 1) * hr * 0.045); } c.stroke();   // 波浪嘴
      } else if (type === 'cat') { c.beginPath(); c.arc(-hr * 0.08, hr * 0.2, hr * 0.08, 0, Math.PI); c.arc(hr * 0.08, hr * 0.2, hr * 0.08, 0, Math.PI); c.stroke(); }
      else if (type === 'frog') { c.beginPath(); c.arc(0, hr * 0.05, hr * 0.42, Math.PI * 0.2, Math.PI * 0.8); c.stroke(); }
      else if (type === 'bunny') { c.beginPath(); c.moveTo(0, hr * 0.15); c.lineTo(0, hr * 0.22); c.stroke(); c.beginPath(); c.arc(-hr * 0.06, hr * 0.22, hr * 0.06, 0, Math.PI); c.arc(hr * 0.06, hr * 0.22, hr * 0.06, 0, Math.PI); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-hr * 0.055, hr * 0.27, hr * 0.11, hr * 0.08); }
      else { c.beginPath(); c.arc(0, hr * 0.18, hr * 0.12, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); }
      if (type === 'bear') ellipse(c, 0, hr * 0.12, hr * 0.08, hr * 0.06, ink);
      if (type === 'bunny') ellipse(c, 0, hr * 0.12, hr * 0.065, hr * 0.05, '#ff8fab');
    }
    // 汗滴／眼淚
    if (mood === 'hit' || mood === 'dizzy') {
      c.fillStyle = 'rgba(116,192,252,.95)';
      const sx = hr * 0.78, sy = -hr * 0.45 + (mood === 'hit' ? Math.sin(t * 10) * hr * 0.04 : 0);
      c.beginPath(); c.moveTo(sx, sy - hr * 0.2); c.quadraticCurveTo(sx + hr * 0.13, sy, sx, sy + hr * 0.06); c.quadraticCurveTo(sx - hr * 0.13, sy, sx, sy - hr * 0.2); c.fill();
      if (type === 'bunny' && mood === 'hit') for (const sd of [-1, 1]) { const ty = (t * 3) % 1; ellipse(c, sd * exx, eyY + hr * (0.22 + ty * 0.5), hr * 0.04, hr * 0.07, 'rgba(116,192,252,.9)'); }
    }
    // 開心：頭上冒愛心／閃光
    if (mood === 'happy') for (let k = 0; k < (type === 'bunny' ? 3 : 2); k++) {
      const a = t * 2 + k * 2.2, hx = Math.cos(a) * hr * 1.05, hy2 = -hr * 1.05 - ((t * 0.9 + k * 0.33) % 1) * hr * 0.6;
      drawHeart(c, hx, hy2, hr * (type === 'bunny' ? 0.22 : 0.17), '#ff5c8a');
    }
    // 暈眩星星
    if (mood === 'dizzy') for (let k = 0; k < 3; k++) { const a = t * 4 + k * 2.1; drawStar(c, Math.cos(a) * hr * 0.9, -hr * 1.1 + Math.sin(a) * hr * 0.2, hr * 0.14, '#ffd43b'); }
    c.restore();
    c.restore();
  }
  function drawHeart(c, x, y, r, fill) {
    c.save(); c.translate(x, y); c.fillStyle = fill; c.beginPath(); c.moveTo(0, r * 0.35);
    c.bezierCurveTo(-r * 1.2, -r * 0.5, -r * 0.4, -r * 1.3, 0, -r * 0.5); c.bezierCurveTo(r * 0.4, -r * 1.3, r * 1.2, -r * 0.5, 0, r * 0.35); c.fill(); c.restore();
  }
  function drawStar(c, x, y, r, fill) {
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16); let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // ---------- 背景（靜態部分畫在快取畫布） ----------
  function horizonY() { return layout.arenaTop ? layout.arenaTop + (layout.arenaBottom - layout.arenaTop) * 0.18 : H * 0.42; }
  function buildBg() {
    const key = W + 'x' + H + ':' + Math.round(horizonY());
    if (bgKey === key && bgCache) return;
    bgKey = key;
    bgCache = document.createElement('canvas'); bgCache.width = W * DPR; bgCache.height = H * DPR;
    const c = bgCache.getContext('2d'); c.scale(DPR, DPR);
    const hy = horizonY();
    const sky = c.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#5ec8ff'); sky.addColorStop(0.65, '#a8e4ff'); sky.addColorStop(1, '#e6f8ff');
    c.fillStyle = sky; c.fillRect(0, 0, W, hy + 2);
    // 遠山
    c.fillStyle = '#9fd8c3';
    c.beginPath(); c.moveTo(0, hy);
    for (let x = 0; x <= W; x += W / 8) c.quadraticCurveTo(x + W / 16, hy - H * (0.09 + 0.05 * Math.sin(x * 0.01)), x + W / 8, hy);
    c.lineTo(W, hy + 4); c.lineTo(0, hy + 4); c.fill();
    c.fillStyle = '#7cc8a4';
    c.beginPath(); c.moveTo(0, hy);
    for (let x = -W / 12; x <= W; x += W / 6) c.quadraticCurveTo(x + W / 12, hy - H * 0.055, x + W / 6, hy);
    c.lineTo(W, hy + 4); c.lineTo(0, hy + 4); c.fill();
    // 草地
    const g = c.createLinearGradient(0, hy, 0, H);
    g.addColorStop(0, '#8fd968'); g.addColorStop(0.4, '#6cc24a'); g.addColorStop(1, '#4fa83a');
    c.fillStyle = g; c.fillRect(0, hy, W, H - hy);
    // 草地條紋
    c.globalAlpha = 0.08; c.fillStyle = '#ffffff';
    for (let i = 0; i < 10; i++) { const y0 = hy + (H - hy) * (i / 10) ** 1.4; const y1 = hy + (H - hy) * ((i + 0.5) / 10) ** 1.4; if (i % 2 === 0) c.fillRect(0, y0, W, y1 - y0); }
    c.globalAlpha = 1;
    // 小花
    for (let i = 0; i < 70; i++) {
      const x = (i * 197.3) % W, y = hy + 20 + ((i * 83.7) % (H - hy - 20));
      const col = ['#fff', '#ffe066', '#ffadc6', '#ffffff'][i % 4];
      for (let k = 0; k < 5; k++) ellipse(c, x + Math.cos(k * 1.256) * 4, y + Math.sin(k * 1.256) * 4, 3, 3, col);
      ellipse(c, x, y, 2.4, 2.4, '#ffb703');
    }
    // 中央沙土跑道
    const ay = layout.arenaBottom || H * 0.6;
    c.fillStyle = 'rgba(255,214,140,0.85)';
    c.beginPath(); c.ellipse(W / 2, ay - (ay - hy) * 0.15, W * 0.46, (ay - hy) * 0.5, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 4; c.setLineDash([16, 12]);
    c.beginPath(); c.ellipse(W / 2, ay - (ay - hy) * 0.15, W * 0.43, (ay - hy) * 0.42, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    // 樹
    for (let i = 0; i < 16; i++) {
      const x = (i + 0.5) * W / 16 + Math.sin(i * 7) * 20, s = H * (0.045 + 0.02 * ((i * 37) % 3) / 2);
      if (Math.abs(x - W / 2) < W * 0.12) continue;
      c.fillStyle = '#8b5a2b'; c.fillRect(x - s * 0.08, hy - s * 0.9, s * 0.16, s * 0.9);
      ellipse(c, x, hy - s * 1.1, s * 0.55, s * 0.5, i % 3 ? '#3fa34d' : '#2e8b57');
      ellipse(c, x - s * 0.18, hy - s * 1.25, s * 0.22, s * 0.18, 'rgba(255,255,255,0.18)');
    }
  }

  function drawSun(c) {
    const x = W * 0.08, y = H * 0.12, r = Math.min(W, H) * 0.06;
    c.save(); c.translate(x, y); c.rotate(T * 0.15);
    c.fillStyle = 'rgba(255,236,150,0.45)';
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(r * 1.1, -r * 0.18); c.lineTo(r * 2.1, 0); c.lineTo(r * 1.1, r * 0.18); c.fill(); }
    c.restore();
    const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, '#fff7c2'); g.addColorStop(1, '#ffd43b');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  function initClouds() {
    clouds = [];
    for (let i = 0; i < 6; i++) clouds.push({ x: Math.random() * W, y: H * (0.05 + Math.random() * 0.22), s: 0.6 + Math.random() * 0.7, v: 6 + Math.random() * 12 });
  }
  function drawClouds(c, dt) {
    for (const cl of clouds) {
      cl.x += cl.v * dt; if (cl.x - 200 * cl.s > W) cl.x = -200 * cl.s;
      const s = cl.s * Math.min(W, H) * 0.07;
      c.fillStyle = 'rgba(255,255,255,0.92)';
      [[0, 0, 1], [-0.9, 0.2, 0.7], [0.9, 0.25, 0.75], [0.4, -0.35, 0.7], [-0.4, -0.25, 0.6]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(cl.x + dx * s, cl.y + dy * s, r * s, 0, Math.PI * 2); c.fill(); });
    }
  }
  function drawBunting(c) {
    const cols = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#da77f2', '#ffa94d'];
    const y0 = H * 0.015, sag = H * 0.035;
    for (let row = 0; row < 2; row++) {
      const x0 = row === 0 ? 0 : W * 0.5, x1 = row === 0 ? W * 0.5 : W;
      const n = 14;
      c.strokeStyle = 'rgba(80,60,40,0.5)'; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i <= 20; i++) { const u = i / 20; c.lineTo(x0 + (x1 - x0) * u, y0 + Math.sin(u * Math.PI) * sag); } c.stroke();
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, y = y0 + Math.sin(u * Math.PI) * sag;
        const sw = Math.sin(T * 2 + i) * 0.08, fw = (x1 - x0) / n * 0.38;
        c.save(); c.translate(x, y); c.rotate(sw);
        c.fillStyle = cols[(i + row * 3) % cols.length]; c.beginPath(); c.moveTo(-fw, 0); c.lineTo(fw, 0); c.lineTo(0, fw * 1.6); c.closePath(); c.fill();
        c.restore();
      }
    }
  }
  function drawCrowd(c) {
    const hy = horizonY(), n = Math.floor(W / 26);
    const cols = ['#ff8787', '#74c0fc', '#ffe066', '#8ce99a', '#e599f7', '#ffc078', '#f8f9fa'];
    // 看台
    c.fillStyle = '#e9ecef'; c.fillRect(0, hy - H * 0.035, W * 0.36, H * 0.035); c.fillRect(W * 0.64, hy - H * 0.035, W * 0.36, H * 0.035);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * W / n;
      if (x > W * 0.36 && x < W * 0.64) continue;
      const ch = crowdCheer > 0 ? Math.abs(Math.sin(T * 14 + i * 1.7)) * 9 * Math.min(1, crowdCheer) : Math.abs(Math.sin(T * 2 + i)) * 1.5;
      const y = hy - H * 0.04 - ch;
      ellipse(c, x, y + 8, 9, 9, cols[(i * 3) % cols.length]);
      ellipse(c, x, y - 6, 7, 7, ['#f1c27d', '#e0ac69', '#ffdbac', '#c68642'][i % 4]);
      if (crowdCheer > 0 && i % 3 === 0) { c.strokeStyle = cols[i % cols.length]; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 7, y + 2); c.lineTo(x + 12, y - 12 - ch * 0.4); c.stroke(); }
    }
    c.fillStyle = '#ffffff'; c.fillRect(0, hy - 3, W * 0.36, 4); c.fillRect(W * 0.64, hy - 3, W * 0.36, 4);
  }

  // ---------- 玩家站台與角色 ----------
  function getPS(i) { return pstate[i] || (pstate[i] = { jump: 0, dizzy: 0, hit: 0, happy: 0, frozen: false, squash: 0 }); }
  function drawPlatform(c, p) {
    const rx = p.size * 0.62, ry = p.size * 0.17;
    ellipse(c, p.x, p.y + ry * 0.45, rx, ry, shade(p.color, -45));
    ellipse(c, p.x, p.y, rx, ry, p.color);
    ellipse(c, p.x, p.y - ry * 0.15, rx * 0.78, ry * 0.62, shade(p.color, 35));
  }
  function drawPlayers(c, dt) {
    const L = layout.players;
    // 拔河繩
    if (layout.mode === 'tug' && L.length === 2) {
      tugShow += (tug - tugShow) * Math.min(1, dt * 6);
      const a = L[0], b = L[1], ry = a.y - a.size * 0.25;
      const half = (b.x - a.x) / 2, mid = (a.x + b.x) / 2;
      // 中線
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5; c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(mid, ry - a.size * 0.35); c.lineTo(mid, a.y + a.size * 0.2); c.stroke(); c.setLineDash([]);
      // 勝利線
      for (const sd of [-1, 1]) { c.fillStyle = sd < 0 ? a.color : b.color; c.globalAlpha = 0.5; c.fillRect(mid + sd * half * 0.62 - 3, ry - a.size * 0.25, 6, a.size * 0.45); c.globalAlpha = 1; }
      const wob = Math.sin(T * 9) * 2;
      c.strokeStyle = '#b07a3a'; c.lineWidth = Math.max(5, a.size * 0.05); c.lineCap = 'round';
      const off = tugShow * half * 0.62;
      c.beginPath(); c.moveTo(a.x + a.size * 0.2 + off * 0.3, ry);
      c.quadraticCurveTo(mid, ry + 10 + wob, b.x - b.size * 0.2 + off * 0.3, ry); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.stroke();
      // 中間紅旗
      const fx = mid + off;
      c.fillStyle = '#ff3b5c'; c.beginPath(); c.moveTo(fx, ry + 2); c.lineTo(fx - 12, ry + 34); c.lineTo(fx + 12, ry + 34); c.closePath(); c.fill();
      ellipse(c, fx, ry + 4, 6, 6, '#ffd43b');
    }
    L.forEach((p, i) => {
      const st = getPS(i);
      drawPlatform(c, p);
      st.jump = Math.max(0, st.jump - dt * 1.6); st.dizzy = Math.max(0, st.dizzy - dt); st.hit = Math.max(0, st.hit - dt); st.happy = Math.max(0, st.happy - dt);
      st.squash *= Math.pow(0.0001, dt);
      const jy = st.jump > 0 ? -Math.sin((1 - st.jump) * Math.PI * 2) * p.size * 0.35 * Math.max(0, st.jump) : 0;
      const hx = st.hit > 0 ? Math.sin(st.hit * 40) * 6 * st.hit : 0;
      let mood = 'idle';
      if (st.happy > 0) mood = 'happy'; else if (st.hit > 0) mood = 'hit'; else if (st.dizzy > 0 || st.frozen) mood = 'dizzy';
      let lean = 0;
      if (layout.mode === 'tug' && L.length === 2) lean = (i === 0 ? -1 : 1) * (0.12 + 0.05 * Math.sin(T * 6 + i));
      drawChar(c, p.type, p.x + hx, p.y + Math.min(0, jy), p.size, { t: T, mood, lean, scarf: p.color, seed: i * 1.7, squash: st.squash, pull: layout.mode === 'tug' });
      if (st.frozen) {
        c.save(); c.globalAlpha = 0.55;
        const g = c.createLinearGradient(p.x - p.size * 0.4, p.y - p.size, p.x + p.size * 0.4, p.y);
        g.addColorStop(0, '#e3fafc'); g.addColorStop(1, '#66d9e8');
        c.fillStyle = g; c.beginPath(); c.roundRect(p.x - p.size * 0.42, p.y - p.size * 1.08, p.size * 0.84, p.size * 1.1, 14); c.fill();
        c.globalAlpha = 0.9; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(p.x - p.size * 0.3, p.y - p.size * 0.95); c.lineTo(p.x - p.size * 0.12, p.y - p.size * 0.7); c.stroke();
        c.restore();
      }
    });
  }

  // ---------- 特效 ----------
  function spawnParts(x, y, n, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = opt.dir != null ? opt.dir + (Math.random() - 0.5) * (opt.spread || Math.PI) : Math.random() * Math.PI * 2;
      const sp = (opt.speed || 300) * (0.4 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: opt.g != null ? opt.g : 700, life: (opt.life || 1.2) * (0.6 + Math.random() * 0.6), age: 0,
        color: opt.colors ? opt.colors[i % opt.colors.length] : '#fff', size: (opt.size || 8) * (0.6 + Math.random() * 0.8), shape: opt.shape || 'rect', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12 });
    }
  }
  function drawParts(c, dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt;
      if (p.age > p.life) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      c.save(); c.globalAlpha = Math.min(1, (p.life - p.age) * 3); c.translate(p.x, p.y); c.rotate(p.rot);
      if (p.shape === 'circle') { c.fillStyle = p.color; c.beginPath(); c.arc(0, 0, p.size / 2, 0, Math.PI * 2); c.fill(); }
      else if (p.shape === 'star') drawStar(c, 0, 0, p.size, p.color);
      else { c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
      c.restore();
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i]; f.age += dt;
      if (f.age > f.life) { floats.splice(i, 1); continue; }
      const k = f.age / f.life, sc = k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15));
      c.save(); c.globalAlpha = Math.min(1, (1 - k) * 2.5); c.translate(f.x, f.y - k * 60); c.scale(sc, sc);
      c.font = `900 ${f.size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = f.size * 0.18; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.strokeText(f.text, 0, 0);
      c.fillStyle = f.color; c.fillText(f.text, 0, 0);
      c.restore();
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.age += dt;
      const k = Math.min(1, s.age / s.dur);
      const x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 + (s.y1 - s.y0) * k - Math.sin(k * Math.PI) * s.arc;
      if (k >= 1) {
        shots.splice(i, 1);
        spawnParts(s.x1, s.y1, 26, { colors: ['#74c0fc', '#a5d8ff', '#e7f5ff', '#4dabf7'], shape: 'circle', speed: 380, size: 12, life: 0.8 });
        const st = getPS(s.to); st.hit = 0.9;
        shake = Math.max(shake, 0.25);
        if (s.onHit) s.onHit();
        continue;
      }
      c.save(); c.translate(x, y); c.rotate(k * 10);
      ellipse(c, 0, 0, s.r, s.r * 0.88, '#4dabf7'); ellipse(c, -s.r * 0.3, -s.r * 0.35, s.r * 0.25, s.r * 0.18, 'rgba(255,255,255,0.7)');
      c.fillStyle = '#1c7ed6'; c.beginPath(); c.moveTo(s.r * 0.9, -s.r * 0.1); c.lineTo(s.r * 1.25, -s.r * 0.25); c.lineTo(s.r * 1.25, s.r * 0.1); c.fill();
      c.restore();
    }
  }
  const FONT = '"Huninn", "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif';

  // ---------- 主迴圈 ----------
  function resize() {
    if (!cv) return;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    bgKey = '';
    if (!clouds.length) initClouds();
  }
  function frame(nowT) {
    const dt = Math.min(0.05, (nowT - last) / 1000); last = nowT; T += dt;
    if (cv && W > 0) {
      crowdCheer = Math.max(0, crowdCheer - dt * 0.6);
      shake = Math.max(0, shake - dt);
      buildBg();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * 10 * shake : 0, sy = shake > 0 ? (Math.random() - 0.5) * 10 * shake : 0;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bgCache, 0, 0, W, H);
      drawSun(ctx); drawClouds(ctx, dt); drawBunting(ctx); drawCrowd(ctx);
      ctx.save(); ctx.translate(sx, sy);
      if (layout.players.length) drawPlayers(ctx, dt);
      drawParts(ctx, dt);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }

  return {
    CHARS, CHAR_KEYS, drawChar, shade,
    init(canvas) { cv = canvas; ctx = cv.getContext('2d'); resize(); window.addEventListener('resize', () => setTimeout(resize, 30)); requestAnimationFrame(frame); },
    resize,
    setLayout(l) { layout = Object.assign({ players: [], mode: 'tug' }, l); bgKey = ''; },
    clearPlayers() { layout.players = []; pstate.length = 0; tug = tugShow = 0; parts.length = 0; floats.length = 0; shots.length = 0; },
    setTug(v) { tug = Math.max(-1, Math.min(1, v)); },
    happy(i) { const s = getPS(i); s.happy = 1.4; s.jump = 1; s.squash = 0.6; },
    dizzy(i, sec = 1.5) { const s = getPS(i); s.dizzy = sec; },
    setFrozen(i, f) { getPS(i).frozen = f; },
    cheer(sec = 1.6) { crowdCheer = sec; },
    throwAt(from, to, onHit) {
      const a = layout.players[from], b = layout.players[to]; if (!a || !b) return;
      shots.push({ x0: a.x, y0: a.y - a.size * 0.8, x1: b.x, y1: b.y - b.size * 0.6, arc: Math.max(80, Math.abs(b.x - a.x) * 0.3), age: 0, dur: 0.6, r: a.size * 0.12, to, onHit });
    },
    confetti(x, y, n = 60) { spawnParts(x, y, n, { colors: ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#da77f2', '#ffa94d'], speed: 520, dir: -Math.PI / 2, spread: Math.PI * 0.9, size: 13, life: 2 }); },
    stars(x, y, n = 14) { spawnParts(x, y, n, { colors: ['#ffd43b', '#fff3bf', '#ffe066'], shape: 'star', speed: 260, size: 12, g: 300, life: 1 }); },
    floatText(x, y, text, color = '#e8590c', size = 46) { floats.push({ x, y, text, color, size, age: 0, life: 1.4 }); },
    shake(v = 0.3) { shake = Math.max(shake, v); },
    playerPos(i) { return layout.players[i]; },
    size() { return { W, H }; },
  };
})();
