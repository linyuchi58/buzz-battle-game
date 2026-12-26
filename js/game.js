// 🏟️ 搶答大擂台：主程式（首頁設定 → 就位 → 倒數 → 搶答 → 頒獎）
(() => {
  const $ = (s) => document.querySelector(s);
  const COLORS = ['#ff4d5e', '#2f9bff', '#22c55e', '#ffb703'];
  const CNAMES = ['紅色', '藍色', '綠色', '黃色'];
  const OPT_ICON = ['▲', '●', '■', '◆'];
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- 設定（記在這台電腦） ----------
  const CFG = Object.assign({ n: 2, bank: 'code', code: '00000', qn: 10, qt: 10, early: true, tts: false, zy: false, chars: ['bear', 'bunny', 'cat', 'frog'], names: ['', '', '', ''], paste: '' },
    (() => { try { return JSON.parse(localStorage.getItem('BZ_CFG') || '{}'); } catch (e) { return {}; } })());
  if (CFG.bank === 'prime') CFG.bank = 'code';
  const saveCfg = () => { try { localStorage.setItem('BZ_CFG', JSON.stringify(CFG)); } catch (e) {} };

  function applyZy() {
    document.body.classList.toggle('zy-on', !!CFG.zy);
    const b = document.getElementById('btn-zy'); if (b) { b.classList.toggle('off', !CFG.zy); b.title = CFG.zy ? '注音：開（點一下關閉）' : '注音：關（點一下開啟）'; }
    const t = document.getElementById('tog-zy'); if (t) { t.classList.toggle('on', !!CFG.zy); t.textContent = CFG.zy ? 'ㄅㄆㄇ 注音：開' : 'ㄅㄆㄇ 注音：關'; }
    setTimeout(() => { try { fitAll(); } catch (e) {} }, 30);
  }
  function toggleZy() { CFG.zy = !CFG.zy; saveCfg(); applyZy(); SFX.play.pop(); toast(CFG.zy ? 'ㄅㄆㄇ 已開啟注音' : '🔤 已切換為純國字'); }
  function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); }
  function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
  function overlay(id, on) { $('#' + id).classList.toggle('show', on); }

  // ---------- 小角色畫布 ----------
  const minis = new Set();
  function paintMini(cv, type, color, mood, t) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
    if (!r.width) return;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
    const s = Math.min(r.height * 0.86, r.width * 0.9);
    Scene.drawChar(c, type, r.width / 2, r.height * 0.96, s, { t, mood, scarf: color, seed: (cv._seed || 0) });
  }
  (function miniLoop(t) { minis.forEach(m => { if (m.cv.isConnected && m.cv.offsetParent) paintMini(m.cv, m.type(), m.color, m.mood ? m.mood() : 'idle', t / 1000); }); requestAnimationFrame(miniLoop); })(0);
  function addMini(cv, type, color, mood) { cv._seed = Math.random() * 5; const m = { cv, type, color, mood }; minis.add(m); return m; }
  function clearMinis(container) { minis.forEach(m => { if (!m.cv.isConnected || (container && container.contains(m.cv))) minis.delete(m); }); }

  // ---------- 按住 N 毫秒才觸發 ----------
  function holdButton(el, ms, onDone) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      const t0 = performance.now(); let raf = 0, done = false;
      el.classList.add('holding');
      const stop = () => { cancelAnimationFrame(raf); el.classList.remove('holding'); el.style.setProperty('--p', 0); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop); el.removeEventListener('lostpointercapture', stop); };
      el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop); el.addEventListener('lostpointercapture', stop);
      const step = (t) => { const p = Math.min(1, (t - t0) / ms); el.style.setProperty('--p', p); if (p >= 1 && !done) { done = true; stop(); onDone(); return; } raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    });
  }

  // ---------- 全螢幕 ----------
  function isFs() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function enterFs() { try { const el = document.documentElement, r = el.requestFullscreen || el.webkitRequestFullscreen; if (r && !isFs()) { const p = r.call(el); if (p && p.catch) p.catch(() => {}); } } catch (e) {} }
  function toggleFs() { if (isFs()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else enterFs(); }
  function updFsLabels() { const on = isFs(); $('#btn-fs').textContent = on ? '✕' : '⛶'; $('#btn-fs').title = on ? '離開全螢幕' : '全螢幕'; $('#btn-fs-home').textContent = on ? '✕ 離開全螢幕' : '⛶ 全螢幕'; }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { updFsLabels(); setTimeout(layoutScene, 120); }));

  // ================= 首頁 =================
  function renderHome() {
    document.querySelectorAll('#pc-chips .chip').forEach(b => b.classList.toggle('on', +b.dataset.n === CFG.n));
    document.querySelectorAll('#bank-chips .chip').forEach(b => b.classList.toggle('on', b.dataset.bank === CFG.bank));
    document.querySelectorAll('#qn-chips .chip').forEach(b => b.classList.toggle('on', +b.dataset.v === CFG.qn));
    document.querySelectorAll('#qt-chips .chip').forEach(b => b.classList.toggle('on', +b.dataset.v === CFG.qt));
    $('#paste-box').classList.toggle('show', CFG.bank === 'paste');
    $('#code-box').classList.toggle('show', CFG.bank === 'code');
    if (document.activeElement !== $('#login-code')) $('#login-code').value = CFG.code || '00000';
    $('#paste-text').value = CFG.paste || '';
    $('#tog-early').classList.toggle('on', CFG.early);
    $('#tog-sfx').classList.toggle('on', SFX.sfxOn);
    $('#tog-music').classList.toggle('on', SFX.musicOn);
    $('#tog-tts').classList.toggle('on', CFG.tts);
    $('#tog-early').textContent = CFG.n === 2 ? '🏁 繩子拉到底就提前獲勝' : '🏁 星星集滿就提前獲勝';
    updBankInfo();
    const box = $('#players-setup');
    clearMinis(box);
    box.style.gridTemplateColumns = `repeat(${CFG.n}, 1fr)`;
    box.innerHTML = '';
    for (let i = 0; i < CFG.n; i++) {
      const d = document.createElement('div'); d.className = 'pcard'; d.style.setProperty('--pc', COLORS[i]);
      d.innerHTML = `<button class="swap" type="button">🔄 換角色</button><canvas></canvas><div class="who">${i + 1} 號・${CNAMES[i]}位置</div><input maxlength="10" placeholder="${CNAMES[i]}選手（可不填）" value="${esc(CFG.names[i] || '')}">`;
      const cv = d.querySelector('canvas');
      const cycle = () => { SFX.play.pop(); const k = Scene.CHAR_KEYS; CFG.chars[i] = k[(k.indexOf(CFG.chars[i]) + 1) % k.length]; saveCfg(); };
      cv.addEventListener('click', cycle); d.querySelector('.swap').addEventListener('click', cycle);
      d.querySelector('input').addEventListener('input', (e) => { CFG.names[i] = e.target.value.trim(); saveCfg(); });
      box.appendChild(d);
      addMini(cv, () => CFG.chars[i], COLORS[i]);
    }
  }
  function updBankInfo() {
    let info = '';
    if (CFG.bank === 'paste') { const b = Banks.parsePaste(CFG.paste); info = b.tasks.length ? `✅ 讀到 ${b.tasks.length} 題任務` : '⚠️ 還沒有題目'; }
    else if (CFG.bank === 'times') info = '2×2 到 9×9 隨機出題';
    else info = '00000＝預設質數題庫；輸入老師給的代碼就會用老師的題目';
    $('#bank-info').textContent = info;
  }
  function bindHome() {
    $('#pc-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.n = +b.dataset.n; saveCfg(); renderHome(); });
    $('#bank-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.bank = b.dataset.bank; saveCfg(); renderHome(); });
    $('#qn-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.qn = +b.dataset.v; saveCfg(); renderHome(); });
    $('#qt-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; SFX.play.pop(); CFG.qt = +b.dataset.v; saveCfg(); renderHome(); });
    $('#paste-text').addEventListener('input', e => { CFG.paste = e.target.value; saveCfg(); updBankInfo(); });
    $('#tog-early').addEventListener('click', () => { CFG.early = !CFG.early; saveCfg(); renderHome(); });
    $('#tog-sfx').addEventListener('click', () => { SFX.setSfx(!SFX.sfxOn); SFX.play.pop(); renderHome(); updTopIcons(); });
    $('#tog-music').addEventListener('click', () => { SFX.setMusic(!SFX.musicOn); renderHome(); updTopIcons(); });
    $('#tog-tts').addEventListener('click', () => { CFG.tts = !CFG.tts; saveCfg(); renderHome(); });
    $('#tog-zy').addEventListener('click', toggleZy);
    $('#btn-fs-home').addEventListener('click', toggleFs);
    $('#btn-start').addEventListener('click', startSession);
    const ci = $('#login-code');
    ci.addEventListener('input', () => { ci.value = ci.value.replace(/\D/g, '').slice(0, 5); if (ci.value.length === 5) { CFG.code = ci.value; saveCfg(); checkCode(ci.value); } else setCodeStatus('', ''); });
    ci.addEventListener('focus', () => ci.select());
    $('#btn-board-home').addEventListener('click', () => Platform.openBoard(CFG.bank === 'code' ? CFG.code : '00000'));
    $('#btn-teacher').addEventListener('click', () => Platform.openTeacher());
    Platform.loadRecentCodes($('#recent-codes'), (c) => { CFG.bank = 'code'; CFG.code = c; saveCfg(); renderHome(); $('#login-code').value = c; checkCode(c); });
  }
  // ---------- 代碼題庫 ----------
  let roomCache = null;   // { code, res, at }
  function setCodeStatus(cls, txt) { const el = $('#code-status'); el.className = 'code-status ' + cls; el.textContent = txt; }
  async function checkCode(code) {
    setCodeStatus('wait', '☁️ 讀取中…');
    const res = await Platform.loadRoom(code);
    if (($('#login-code').value || '') !== code) return res;
    roomCache = { code, res, at: Date.now() };
    if (res.ok) {
      setCodeStatus('ok', res.isDefault ? '✅ 公開代碼：預設質數題庫' : `✅ ${res.bank.title}（${res.bank.tasks.length} 種題目）`);
      if (!res.isDefault) { CFG.zy = !!res.zy; saveCfg(); applyZy(); }
      if (res.bz && !res.isDefault) {   // 老師在後台設定的預設值
        if ([2, 3, 4].includes(+res.bz.n)) CFG.n = +res.bz.n;
        if (+res.bz.qn > 0) CFG.qn = +res.bz.qn;
        if (+res.bz.qt > 0) CFG.qt = +res.bz.qt;
        renderHome();
      }
    } else if (res.reason === 'bad-code') setCodeStatus('err', '❌ 挑戰代碼錯誤，請詢問老師');
    else if (res.reason === 'no-backend') setCodeStatus('err', '⚠️ 雲端後台還沒設定好，目前只能用 00000');
    else setCodeStatus('err', '⚠️ 連不到雲端題庫');
    return res;
  }

  // ================= 遊戲狀態 =================
  let G = null;
  async function startSession() {
    SFX.init();
    let r;
    if (CFG.bank === 'code') {
      const code = (($('#login-code').value || '').replace(/\D/g, '') || '00000').padStart(5, '0').slice(0, 5);
      $('#login-code').value = code; CFG.code = code; saveCfg();
      let res = roomCache && roomCache.code === code && roomCache.res.ok && Date.now() - roomCache.at < 600000 ? roomCache.res : null;
      if (!res) { const btn = $('#btn-start'); btn.disabled = true; btn.textContent = '☁️ 載入題庫…'; res = await checkCode(code); btn.disabled = false; btn.textContent = '▶️ 開始搶答'; }
      if (!res.ok) {
        if (res.reason === 'net') { Platform.showConnError('（無法連到雲端題庫，請依上面兩步驟排除）'); return; }
        toast(res.reason === 'no-backend' ? '⚠️ 雲端後台還沒設定好，目前只能用 00000' : '❌ 挑戰代碼錯誤，請詢問老師');
        $('#login-code').focus(); $('#login-code').select(); return;
      }
      r = { title: res.bank.title, list: Banks.buildQuestions(res.bank, CFG.qn), cloud: true, code };
      Platform.markPlayed(code); Platform.rememberCode(code, res.bank.title);
    } else r = Banks.questionsFor(CFG.bank, CFG.qn, CFG.paste);
    if (!r.list.length) { toast('⚠️ 題目讀不到，請檢查貼上的格式（任務／正確／錯誤）'); return; }
    if (CFG.bank === 'paste' && r.list.some(q => q.wrong.length < 1)) { toast('⚠️ 有些題目沒有錯誤答案，請在「錯誤：」後面加上選項'); return; }
    enterFs();
    G = {
      n: CFG.n, qList: r.list, title: r.title, cloud: !!r.cloud, code: r.code || '', bankRes: r, qi: 0, phase: 'ready', mode: CFG.n === 2 ? 'tug' : 'stars',
      players: Array.from({ length: CFG.n }, (_, i) => ({ i, name: CFG.names[i] || `${CNAMES[i]}選手`, type: CFG.chars[i], color: COLORS[i], score: 0, correct: 0, wrong: 0, stars: 0, streak: 0, maxStreak: 0, best: Infinity, frozenUntil: 0, wrongSet: new Set(), wrongQs: [], order: [] })),
    };
    G.target = G.mode === 'tug' ? Math.max(3, Math.round(G.qList.length / 2)) : Math.max(3, Math.ceil(G.qList.length / 2));
    G.tug = 0;
    buildGameDom();
    show('game');
    layoutScene();
    openReady();
  }

  // ---------- 就位畫面 ----------
  let readyState = [], readyAuto = true, readyStarting = false;
  function openReady() {
    G.phase = 'ready'; readyState = Array(G.n).fill(false); readyAuto = true; readyStarting = false;
    $('#ready-title').textContent = G.qi === 0 && !G.replay ? '請挑戰的同學站到自己的位置！' : '下一場的同學請站到自己的位置！';
    const cols = $('#ready-cols'); clearMinis(cols); cols.innerHTML = '';
    cols.style.gridTemplateColumns = `repeat(${G.n}, 1fr)`;
    G.players.forEach((p, i) => {
      const d = document.createElement('div'); d.className = 'r-col'; d.style.setProperty('--pc', p.color);
      d.innerHTML = `<canvas></canvas><div class="rn">${i + 1} 號・${esc(p.name)}</div><button class="r-btn" type="button">✋ 我站好了</button>`;
      d.querySelector('.r-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleReady(i); });
      cols.appendChild(d);
      addMini(d.querySelector('canvas'), () => p.type, p.color, () => readyState[i] ? 'happy' : 'idle');
    });
    updReadyUi();
    overlay('ready', true);
  }
  function toggleReady(i) {
    if (readyStarting) return;
    readyState[i] = !readyState[i];
    if (readyState[i]) SFX.play.ready(); else SFX.play.pop();
    updReadyUi();
    if (readyAuto && readyState.every(Boolean)) { readyStarting = true; setTimeout(() => { if ($('#ready').classList.contains('show')) beginCountdown(); }, 700); }
  }
  function updReadyUi() {
    document.querySelectorAll('#ready-cols .r-col').forEach((d, i) => { d.classList.toggle('ok', readyState[i]); d.querySelector('.r-btn').textContent = readyState[i] ? '✅ 準備好了！' : '✋ 我站好了'; });
    $('#ready-count').textContent = `已站好 ${readyState.filter(Boolean).length} / ${G.n} 人`;
    const a = $('#ready-auto'); a.classList.toggle('off', !readyAuto); a.querySelector('.bx').textContent = readyAuto ? '✓' : '';
  }

  // ---------- 遊戲畫面 DOM ----------
  function buildGameDom() {
    const box = $('#panels'); box.innerHTML = '';
    box.style.gridTemplateColumns = `repeat(${G.n}, 1fr)`;
    G.players.forEach((p, i) => {
      const d = document.createElement('div'); d.className = 'ppanel'; d.style.setProperty('--pc', p.color);
      d.innerHTML = `<div class="ph"><span class="nm">${esc(p.name)}</span><span class="stars"></span><span class="sc">0</span></div>
        <div class="answers">${[0, 1, 2, 3].map(k => `<button class="ans o${k}" type="button" data-k="${k}"><span class="ic">${OPT_ICON[k]}</span><span class="tx"></span></button>`).join('')}</div>
        <div class="ice">🧊 冰凍中<small>答錯了，等一下再搶！</small></div><div class="winband">🎉 搶到了！</div>`;
      d.querySelectorAll('.ans').forEach(b => {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('pressed'); answer(i, +b.dataset.k); });
        const up = () => b.classList.remove('pressed');
        b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
      });
      box.appendChild(d);
      p.el = d;
    });
    $('#mode-pill').textContent = G.mode === 'tug' ? `🪢 拔河對決（拉 ${G.target} 格獲勝）` : `⭐ 集星大賽（集滿 ${G.target} 顆）`;
    if (!CFG.early) $('#mode-pill').textContent = G.mode === 'tug' ? '🪢 拔河對決' : '⭐ 集星大賽';
    G.players.forEach(updPlayerHud);
    $('#qtext').textContent = '準備好了嗎？'; $('#qtag').textContent = G.title;
    $('#q-progress').textContent = `第 1 / ${G.qList.length} 題`;
    setTimer(1, CFG.qt);
  }
  function updPlayerHud(p) {
    const st = p.el.querySelector('.stars');
    if (G.mode === 'stars') st.innerHTML = CFG.early ? Array.from({ length: G.target }, (_, k) => `<span class="s ${k < p.stars ? 'on' : ''}">★</span>`).join('') : `⭐ × ${p.stars}`;
    else st.innerHTML = `<span style="color:#475569;font-weight:900;">答對 ${p.correct}</span>`;
    p.el.querySelector('.sc').textContent = p.score;
  }
  function layoutScene() {
    if (!G || !$('#game').classList.contains('active')) { Scene.setLayout({ players: [] }); return; }
    Scene.resize();
    const ar = $('#arena').getBoundingClientRect();
    const players = G.players.map((p, i) => {
      const r = p.el.getBoundingClientRect();
      const size = Math.min(ar.height * 0.78, r.width * 0.42, 260);
      return { x: r.left + r.width / 2, y: ar.bottom - ar.height * 0.06, size, color: p.color, type: p.type };
    });
    Scene.setLayout({ players, mode: G.mode, arenaTop: ar.top, arenaBottom: ar.bottom });
    Scene.setTug(G.tug / G.target);
  }
  window.addEventListener('resize', () => setTimeout(() => { layoutScene(); fitAll(); }, 60));

  // ---------- 倒數 ----------
  function beginCountdown() {
    overlay('ready', false);
    G.phase = 'countdown'; G.uploaded = false; G.t0 = Date.now() + 3500;
    layoutScene();
    SFX.musicStart(124);
    const el = $('#cd-num'); overlay('countdown', true);
    const seq = ['3', '2', '1', 'GO!'];
    seq.forEach((s, k) => setTimeout(() => {
      el.textContent = s; el.className = 'cd' + (s === 'GO!' ? ' go' : ''); void el.offsetWidth; el.classList.add('anim');
      if (s === 'GO!') SFX.play.go(); else SFX.play.drum();
    }, k * 850));
    setTimeout(() => { overlay('countdown', false); nextQuestion(true); }, seq.length * 850 + 100);
  }

  // ---------- 題目 ----------
  let tick = null;
  function nextQuestion(first) {
    if (!first) G.qi++;
    if (G.qi >= G.qList.length || isEarlyWin()) return finish();
    const q = G.qList[G.qi];
    G.phase = 'question'; G.qStart = performance.now() + 350; G.qDur = CFG.qt * 1000;
    $('#q-progress').textContent = `第 ${G.qi + 1} / ${G.qList.length} 題`;
    $('#qtag').textContent = q.tag || G.title;
    const sign = $('#sign'); sign.classList.remove('pop'); void sign.offsetWidth; sign.classList.add('pop');
    $('#qtext').innerHTML = Zhuyin.html(q.text);
    const opts = [q.correct, ...q.wrong];
    G.players.forEach(p => {
      p.wrongSet = new Set(); p.frozenUntil = 0; p.el.classList.remove('frozen', 'win'); Scene.setFrozen(p.i, false);
      p.order = Banks.shuffle(opts);   // 每個人的選項順序不同，避免看旁邊同學按哪裡
      p.el.querySelectorAll('.ans').forEach((b, k) => {
        b.className = `ans o${k}`; b.style.visibility = k < p.order.length ? '' : 'hidden';
        const v = Platform.optView(p.order[k] != null ? p.order[k] : '');
        b.classList.toggle('has-img', !!v.img);
        const old = b.querySelector('img'); if (old) old.remove();
        if (v.img) { const im = document.createElement('img'); im.src = v.img; im.alt = v.text; im.draggable = false; b.insertBefore(im, b.querySelector('.tx')); }
        b.querySelector('.tx').innerHTML = Zhuyin.html(v.zt);
      });
    });
    fitAll();
    SFX.play.whistle();
    if (CFG.tts && 'speechSynthesis' in window) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(q.text.replace(/[×x]/g, '乘').replace(/=\s*\?/, '等於多少')); u.lang = 'zh-TW'; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) {} }
    const left = G.qList.length - G.qi;
    SFX.setTempo(left <= 3 ? 150 : 124);
    clearInterval(tick); let lastSec = -1;
    tick = setInterval(() => {
      if (G.phase !== 'question') return;
      const el = Math.max(0, performance.now() - G.qStart), rem = Math.max(0, G.qDur - el);
      setTimer(rem / G.qDur, Math.ceil(rem / 1000));
      const sec = Math.ceil(rem / 1000);
      if (sec !== lastSec) { lastSec = sec; if (sec <= 3 && sec > 0) SFX.play.tickUrgent(); }
      G.players.forEach(p => { if (p.frozenUntil && performance.now() >= p.frozenUntil) { p.frozenUntil = 0; p.el.classList.remove('frozen'); Scene.setFrozen(p.i, false); } });
      if (rem <= 0) timeUp();
    }, 80);
  }
  function setTimer(frac, sec) {
    $('#timer-fg').setAttribute('stroke-dashoffset', String(263.9 * (1 - frac)));
    $('#timer-num').textContent = sec;
    $('#timer').classList.toggle('warn', sec <= 3 && G && G.phase === 'question');
  }
  // 讓文字剛好塞滿按鈕／看板
  function fitText(box, txt, maxPx, minPx) {
    let px = maxPx; txt.style.fontSize = px + 'px';
    const W = box.clientWidth - 16, H = box.clientHeight - 8;
    for (let k = 0; k < 30 && px > minPx && (txt.scrollWidth > W || txt.scrollHeight > H); k++) { px *= 0.9; txt.style.fontSize = px + 'px'; }
  }
  function fitAll() {
    if (!G) return;
    const sign = $('#sign'), qt = $('#qtext');
    fitText(sign, qt, Math.min(sign.clientHeight * 0.5, window.innerWidth * 0.05), 16);
    G.players.forEach(p => p.el.querySelectorAll('.ans').forEach(b => { const tx = b.querySelector('.tx'); fitText(b, tx, Math.min(b.clientHeight * 0.48, b.clientWidth * 0.3), 12); }));
  }

  function answer(i, k) {
    if (!G || G.phase !== 'question') return;
    const now = performance.now();
    if (now < G.qStart) return;
    const p = G.players[i];
    if (p.frozenUntil && now < p.frozenUntil) return;
    const val = p.order[k];
    if (val == null || p.wrongSet.has(val)) return;
    const q = G.qList[G.qi];
    SFX.play.pop();
    if (val === q.correct) win(i, now - G.qStart);
    else {
      p.wrongSet.add(val); p.wrong++; p.streak = 0;
      const qt = Platform.stripZy(q.text); if (!p.wrongQs.includes(qt)) p.wrongQs.push(qt);
      p.el.querySelectorAll('.ans')[k].classList.add('wrong');
      SFX.play.wrong(); setTimeout(() => SFX.play.freeze(), 120);
      p.frozenUntil = now + 1500; p.el.classList.add('frozen'); Scene.setFrozen(i, true); Scene.dizzy(i, 1.5);
      // 全部的人都把錯的選項按光了 → 直接公布
      if (G.players.every(pp => pp.wrongSet.size >= q.wrong.length)) setTimeout(() => { if (G.phase === 'question') timeUp(); }, 400);
    }
  }
  function win(i, ms) {
    G.phase = 'reveal'; clearInterval(tick); G.done = (G.done || 0) + 1;
    const p = G.players[i], q = G.qList[G.qi];
    const remFrac = Math.max(0, 1 - ms / G.qDur);
    p.streak++; p.maxStreak = Math.max(p.maxStreak, p.streak);
    const pts = 100 + Math.round(50 * remFrac) + Math.min(5, p.streak - 1) * 10;
    p.score += pts; p.correct++; p.stars++; p.best = Math.min(p.best, ms);
    if (G.mode === 'tug') { G.tug += i === 0 ? -1 : 1; Scene.setTug(G.tug / G.target); }
    G.players.forEach(pp => { if (pp !== p) pp.streak = 0; });
    SFX.play.correct(); setTimeout(() => SFX.play.cheer(), 150);
    p.el.classList.add('win');
    G.players.forEach(pp => { pp.frozenUntil = 0; pp.el.classList.remove('frozen'); Scene.setFrozen(pp.i, false); });
    const sc = p.el.querySelector('.sc'); sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
    revealAnswer(q.correct);
    updPlayerHud(p);
    const pos = Scene.playerPos(i);
    Scene.happy(i); Scene.cheer(); Scene.stars(pos.x, pos.y - pos.size * 0.7, 16);
    Scene.floatText(pos.x + pos.size * 0.55, pos.y - pos.size * 0.75, `+${pts}`, '#e8590c', Math.max(34, pos.size * 0.3));
    if (p.streak >= 3) setTimeout(() => Scene.floatText(pos.x - pos.size * 0.6, pos.y - pos.size * 0.75, `🔥 ${p.streak} 連勝`, '#d6336c', Math.max(26, pos.size * 0.2)), 300);
    if (G.mode === 'stars') setTimeout(() => SFX.play.star(), 250);
    // 朝其他人丟水球
    setTimeout(() => {
      G.players.forEach(o => { if (o.i === i) return; SFX.play.throw(); Scene.throwAt(i, o.i, () => { SFX.play.splash(); Scene.dizzy(o.i, 1.6); }); });
    }, 250);
    if (isEarlyWin()) { flashMsg(G.mode === 'tug' ? '🪢 拉過界線了！' : '⭐ 星星集滿了！'); }
    setTimeout(() => nextQuestion(false), 2300);
  }
  function timeUp() {
    if (G.phase !== 'question') return;
    G.phase = 'reveal'; clearInterval(tick); setTimer(0, 0); G.done = (G.done || 0) + 1;
    G.players.forEach(p => { p.streak = 0; p.frozenUntil = 0; p.el.classList.remove('frozen'); Scene.setFrozen(p.i, false); });
    SFX.play.timeup();
    flashMsg('⏰ 時間到！');
    revealAnswer(G.qList[G.qi].correct);
    setTimeout(() => nextQuestion(false), 2000);
  }
  function revealAnswer(correct) {
    G.players.forEach(p => p.el.querySelectorAll('.ans').forEach((b, k) => {
      if (p.order[k] === correct) b.classList.add('right'); else if (!b.classList.contains('wrong')) b.classList.add('dim');
    }));
  }
  function flashMsg(t) { const m = $('#arena-msg'); m.textContent = t; m.classList.remove('show'); void m.offsetWidth; m.classList.add('show'); }
  function isEarlyWin() {
    if (!CFG.early || !G) return false;
    if (G.mode === 'tug') return Math.abs(G.tug) >= G.target;
    return G.players.some(p => p.stars >= G.target);
  }

  // ---------- 結束與頒獎 ----------
  function finish() {
    G.phase = 'end'; clearInterval(tick);
    try { speechSynthesis.cancel(); } catch (e) {}
    SFX.musicStop();
    SFX.play.whistle();
    flashMsg('🏁 比賽結束！');
    setTimeout(showPodium, 1200);
  }
  function showPodium() {
    const ranked = G.players.slice().sort((a, b) => (b.score - a.score) || (b.correct - a.correct) || (a.best - b.best));
    let rank = 0, prev = null;
    ranked.forEach((p, k) => { if (!prev || p.score !== prev.score || p.correct !== prev.correct) rank = k + 1; p.rank = rank; prev = p; });
    const box = $('#pods'); clearMinis(box); box.innerHTML = '';
    const order = ranked.length >= 3 ? [ranked[1], ranked[0], ranked[2], ranked[3]].filter(Boolean) : [ranked[1], ranked[0]];
    order.forEach(p => {
      const d = document.createElement('div'); d.className = `pod r${Math.min(4, p.rank)}`; d.style.setProperty('--pc', p.color);
      const medal = ['🥇', '🥈', '🥉', '🎖️'][Math.min(3, p.rank - 1)];
      d.innerHTML = `<canvas></canvas><div class="pn">${medal} ${esc(p.name)}</div><div class="ps">${p.score} 分</div>
        <div class="blk">${p.rank}</div><div class="stat">答對 ${p.correct} 題${p.best < Infinity ? `・最快 ${(p.best / 1000).toFixed(1)} 秒` : ''}</div>`;
      box.appendChild(d);
      addMini(d.querySelector('canvas'), () => p.type, p.color, () => p.rank === 1 ? 'happy' : 'idle');
    });
    const done = G.done || 0;
    const top = ranked[0];
    $('#pod-sub').textContent = ranked.length > 1 && ranked[1].score === top.score && ranked[1].correct === top.correct ? `平手！一共比了 ${done} 題` : `恭喜 ${top.name} 拿下冠軍！一共比了 ${done} 題`;
    overlay('podium', true);
    SFX.play.fanfare();
    G.ranked = ranked;
    $('#btn-board-pod').style.display = G.cloud ? '' : 'none';
    if (G.cloud && !G.uploaded) uploadResults(); else $('#pod-upload').textContent = G.cloud ? '' : '💡 這次用的是首頁題目（九九乘法／貼上的題目），成績不上傳雲端';
    domConfetti($('#podium'), 90);
  }
  async function uploadResults() {
    const el = $('#pod-upload');
    if (!Platform.ready()) { el.textContent = '💡 雲端後台還沒設定好，這次成績沒有上傳'; return; }
    el.textContent = '☁️ 正在上傳成績…';
    const modeTxt = G.mode === 'tug' ? '2人拔河' : `${G.n}人集星`;
    const sec = Math.round((Date.now() - (G.t0 || Date.now())) / 1000);
    const records = G.ranked.map(p => {
      const wrongTxt = p.wrongQs.length ? p.wrongQs.slice(0, 6).join('、') : '全對無失誤';
      const rankTxt = `${['🥇 冠軍', '🥈 亞軍', '🥉 季軍', '🎖️ 第4名'][Math.min(3, p.rank - 1)]}（${modeTxt}）`;
      return { seatNo: '-', playerName: p.name, score: p.score, correctCount: p.correct, wrongCount: p.wrong, maxCombo: p.maxStreak, durationSeconds: sec,
        rankTitle: `${rankTxt}||${G.title}||${wrongTxt}`, topicSummary: G.title, wrongDetails: wrongTxt };
    });
    const r = await Platform.uploadBatch(G.code, records);
    if (r.ok) { G.uploaded = true; el.textContent = `✅ ${records.length} 位選手的成績已上傳到代碼 [${G.code}] 排行榜`; }
    else { el.innerHTML = `⚠️ 成績還沒上傳（${r.msg}）<button type="button" id="btn-reupload">🔁 再上傳一次</button>`; $('#btn-reupload').addEventListener('click', uploadResults); }
  }
  function domConfetti(host, n) {
    host.querySelectorAll('.cf').forEach(e => e.remove());
    const cols = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#da77f2', '#ffa94d'];
    for (let k = 0; k < n; k++) {
      const e = document.createElement('i'); e.className = 'cf';
      e.style.cssText = `left:${Math.random() * 100}%;background:${cols[k % cols.length]};animation-delay:${Math.random() * 2.5}s;animation-duration:${2.6 + Math.random() * 2.4}s;--r:${(Math.random() * 2 - 1) * 720}deg;width:${8 + Math.random() * 8}px;height:${5 + Math.random() * 5}px;`;
      host.appendChild(e);
    }
  }
  function endChallenge() {
    if (!G) return goHome();
    clearInterval(tick);
    overlay('countdown', false);
    if (G.phase === 'end') return;
    // 已經比完至少一題 → 直接頒獎；還沒開始 → 回首頁
    if (G.done > 0) { G.phase = 'end'; SFX.musicStop(); try { speechSynthesis.cancel(); } catch (e) {} return showPodium(); }
    goHome();
  }
  function goHome() {
    clearInterval(tick); SFX.musicStop();
    try { speechSynthesis.cancel(); } catch (e) {}
    ['ready', 'countdown', 'podium'].forEach(o => overlay(o, false));
    G = null; Scene.clearPlayers(); Scene.setLayout({ players: [] });
    show('home'); renderHome();
  }
  function playAgain() {
    overlay('podium', false);
    const r = G.cloud && roomCache && roomCache.res.ok ? { list: Banks.buildQuestions(roomCache.res.bank, CFG.qn) } : Banks.questionsFor(CFG.bank, CFG.qn, CFG.paste);
    G.qList = r.list; G.qi = 0; G.tug = 0; G.done = 0; G.replay = true;
    G.players.forEach(p => Object.assign(p, { score: 0, correct: 0, wrong: 0, stars: 0, streak: 0, maxStreak: 0, best: Infinity, wrongQs: [] }));
    Scene.clearPlayers(); buildGameDom(); layoutScene();
    openReady();
  }

  function updTopIcons() {
    $('#btn-sfx').classList.toggle('off', !SFX.sfxOn); $('#btn-sfx').textContent = SFX.sfxOn ? '🔊' : '🔇';
    $('#btn-music').classList.toggle('off', !SFX.musicOn);
  }

  // ---------- 初始化 ----------
  Scene.init($('#bg'));
  bindHome(); renderHome(); updTopIcons(); updFsLabels();
  $('#btn-sfx').addEventListener('click', () => { SFX.setSfx(!SFX.sfxOn); updTopIcons(); });
  $('#btn-music').addEventListener('click', () => { SFX.setMusic(!SFX.musicOn); updTopIcons(); });
  $('#btn-fs').addEventListener('click', toggleFs);
  $('#btn-zy').addEventListener('click', toggleZy);
  applyZy();
  holdButton($('#end-l'), 1000, endChallenge); holdButton($('#end-r'), 1000, endChallenge);
  holdButton($('#ready-end-l'), 1000, goHome); holdButton($('#ready-end-r'), 1000, goHome);
  holdButton($('#ready-start'), 1000, () => { if (!readyStarting) { readyStarting = true; SFX.play.go(); beginCountdown(); } });
  $('#ready-auto').addEventListener('click', () => { readyAuto = !readyAuto; updReadyUi(); if (readyAuto && readyState.every(Boolean) && !readyStarting) { readyStarting = true; setTimeout(beginCountdown, 500); } });
  $('#btn-again').addEventListener('click', playAgain);
  $('#btn-home').addEventListener('click', goHome);
  $('#btn-board-pod').addEventListener('click', () => Platform.openBoard(G && G.code));
  document.addEventListener('pointerdown', () => SFX.init(), { once: true });
  { const uc = new URLSearchParams(location.search).get('code'); if (uc && /^\d{5}$/.test(uc)) { CFG.bank = 'code'; CFG.code = uc; saveCfg(); renderHome(); } }
  if (CFG.bank === 'code' && /^\d{5}$/.test(CFG.code || '')) checkCode(CFG.code);

  // 測試／除錯用
  window.__bz = { get G() { return G; }, CFG, answer, startSession, endChallenge, goHome, beginCountdown, timeUp };
})();
