// =====================================================================
// ☁️ 搶答大擂台：雲端題庫＋教師後台（第二階段）
// ・後端：萬用遊戲端 Code.gs v3.4（GET 加 &t=、POST 用 text/plain；網址固定在程式碼）
// ・題庫格式和「氣球拍拍」相同：{ title, tasks:[{task, correct:[], wrong:[]}] }
// ・00000 是公開代碼（預設題庫）；其他代碼一定要讀到老師的題庫，絕不退回預設題庫
// =====================================================================
const Platform = (() => {
  const GAS_URL = "https://script.google.com/macros/s/AKfycbyq_Ml5QbApyvPNBm4Jo8UI37sRgOOtzCMQOCHviXGATWD71v39CGiUvLkN-hLd0Q/exec";   // 搶答大擂台專用 Code.gs v3.4
  const BALLOON_GAS_URL = "https://script.google.com/macros/s/AKfycbzM3SN_KA-2oF7bzs5A5eSV2EkLcL9YxRIhzPU0Rhd6QifLIJbxlf6FeIPT6YVb8skk/exec";   // 匯入氣球拍拍題目用（唯讀）
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ready = () => !!GAS_URL;

  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast._h); toast._h = setTimeout(() => t.classList.remove('show'), 3200); }
  function showOv(id) { const el = $(id); if (el) el.classList.add('show'); }
  function closeOv(id) { const el = $(id); if (el) el.classList.remove('show'); }

  async function gasGet(params, url = GAS_URL) {
    const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const res = await fetch(`${url}?${qs}&t=${Date.now()}`, { method: 'GET', credentials: 'omit', redirect: 'follow' });
    return res.json();
  }
  async function gasPost(body) {
    const res = await fetch(GAS_URL, { method: 'POST', credentials: 'omit', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return res.json();
  }
  function showConnError(note) { $('conn-error-note').textContent = note || ''; showOv('conn-error-modal'); }
  function openInNewTab() {
    closeOv('conn-error-modal');
    const c = (($('login-code') || {}).value || '').trim();
    window.open(location.href.split('?')[0] + (/^\d{5}$/.test(c) ? `?code=${c}` : ''), '_blank');
  }

  // ---------- 選項文字（相容氣球拍拍：emoji、注音括號、圖片網址） ----------
  const stripZy = (s) => String(s || '').replace(/\s*[(（]\s*[ㄅ-ㄯㆠ-ㆿ˙ˊˇˋ\s]+\s*[)）]/gu, '').trim();
  function optView(raw) {
    let s = String(raw || '').trim(), url = '';
    const bar = s.indexOf('|');
    if (bar >= 0) { const a = s.slice(0, bar).trim(), b = s.slice(bar + 1).trim(); if (/^(https?:|data:image)/i.test(b)) { s = a; url = b; } else if (/^(https?:|data:image)/i.test(a)) { s = b; url = a; } }
    if (!url && /^(https?:|data:image)/i.test(s)) { url = s; s = ''; }
    return { text: stripZy(s), img: url, zt: s };
  }
  function cleanTasks(cfg) {
    return (cfg && Array.isArray(cfg.tasks) ? cfg.tasks : []).map(t => ({
      task: stripZy(t.task || ''),
      correct: (Array.isArray(t.correct) ? t.correct : String(t.correct || '').split(/[,，、]/)).map(x => String(x).trim()).filter(Boolean),
      wrong: (Array.isArray(t.wrong) ? t.wrong : String(t.wrong || '').split(/[,，、]/)).map(x => String(x).trim()).filter(Boolean),
    })).filter(t => t.task && t.correct.length);
  }

  // ---------- 讀取代碼題庫 ----------
  // 回傳 { ok:true, bank, bz } 或 { ok:false, reason:'bad-code'|'net'|'no-backend' }
  async function loadRoom(code) {
    if (code === '00000' && !ready()) return { ok: true, bank: Banks.PRIME, isDefault: true };
    if (!ready()) return { ok: false, reason: 'no-backend' };
    try {
      const d = await gasGet({ action: 'getRoomConfig', roomCode: code });
      const tasks = cleanTasks(d && d.config);
      if (d && d.status === 'success' && tasks.length) return { ok: true, bank: { title: stripZy(d.config.title || '自訂題庫'), tasks }, bz: d.config.bz || null, zy: d.config.enableZhuyin === true };
      if (code === '00000') return { ok: true, bank: Banks.PRIME, isDefault: true };
      return { ok: false, reason: 'bad-code' };   // 🚫 非 00000 絕不退回預設題庫
    } catch (e) {
      return { ok: false, reason: 'net' };
    }
  }
  function markPlayed(code) { if (ready() && code !== '00000') gasGet({ action: 'markPlayed', roomCode: code }).catch(() => {}); }

  // ---------- 最近大家在玩 ----------
  async function loadRecentCodes(box, onPick) {
    if (!box) return;
    let local = [];
    try { local = JSON.parse(localStorage.getItem('BZ_RECENT') || '[]'); } catch (e) {}
    const render = (list) => {
      box.innerHTML = list.length ? '🕘 最近：' + list.slice(0, 6).map(r => `<button type="button" class="rc-chip" data-c="${esc(r.code)}">${esc(r.code)}<small>${esc(r.title || '')}</small></button>`).join('') : '';
      box.querySelectorAll('.rc-chip').forEach(b => b.addEventListener('click', () => onPick(b.dataset.c)));
    };
    render(local);
    if (!ready()) return;
    try {
      const d = await gasGet({ action: 'getPublicRecentCodes' });
      const pub = ((d && (d.codes || d.list)) || []).map(r => ({ code: String(r.roomCode || r.code || '').padStart(5, '0'), title: r.title || '' })).filter(r => /^\d{5}$/.test(r.code));
      const seen = new Set(); render(local.concat(pub).filter(r => !seen.has(r.code) && seen.add(r.code)));
    } catch (e) {}
  }
  function rememberCode(code, title) {
    if (code === '00000') return;
    try { let l = JSON.parse(localStorage.getItem('BZ_RECENT') || '[]').filter(r => r.code !== code); l.unshift({ code, title: title || '' }); localStorage.setItem('BZ_RECENT', JSON.stringify(l.slice(0, 8))); } catch (e) {}
  }

  // ---------- 成績與排行榜 ----------
  function unpack(r) {
    let rank = String(r.rankTitle || ''), topic = String(r.topicSummary || ''), wrong = String(r.wrongDetails || '');
    if (rank.includes('||')) { const p = rank.split('||'); rank = p[0] || ''; if (!topic) topic = p[1] || ''; if (!wrong || wrong === '無') wrong = p[2] || ''; }
    return Object.assign({}, r, { rankTitle: rank, topicSummary: topic || '搶答大擂台', wrongDetails: wrong || '全對無失誤' });
  }
  async function uploadBatch(code, records) {
    if (!ready()) return { ok: false, msg: '後台尚未設定' };
    try {
      const d = await gasPost({ action: 'submitBatchScores', roomCode: code, records });
      if (d && d.status === 'success') return { ok: true, board: (d.leaderboard || []).map(unpack) };
      return { ok: false, msg: (d && d.message) || '上傳失敗' };
    } catch (e) { return { ok: false, msg: '網路不穩' }; }
  }
  function boardRows(list) {
    if (!list.length) return '<tr><td colspan="7">目前還沒有紀錄，快來當第一名！</td></tr>';
    return list.slice(0, 100).map((it, k) => `<tr><td>${k < 3 ? ['🥇', '🥈', '🥉'][k] : k + 1}</td><td>${esc(it.playerName)}</td><td class="sc">${esc(it.score)}</td>
      <td><span class="ok">${esc(it.correctCount)}</span> / <span class="ng">${esc(it.wrongCount)}</span></td><td>${esc(it.maxCombo)}</td><td>${esc(it.rankTitle)}</td><td>${esc(String(it.timestamp || '').substring(5, 16))}</td></tr>`).join('');
  }
  async function openBoard(code) {
    code = (String(code || '').replace(/\D/g, '') || '00000').padStart(5, '0');
    $('board-title').textContent = `🏆 代碼 [${code}] 排行榜`;
    const tb = $('board-tbody');
    showOv('board-modal');
    if (!ready()) { tb.innerHTML = '<tr><td colspan="7">⚠️ 雲端後台還沒設定好，目前沒有排行榜。</td></tr>'; return; }
    tb.innerHTML = '<tr><td colspan="7">☁️ 讀取中…</td></tr>';
    try { const d = await gasGet({ action: 'getLeaderboard', roomCode: code }); tb.innerHTML = boardRows(((d && d.leaderboard) || []).map(unpack)); }
    catch (e) { tb.innerHTML = '<tr><td colspan="7">⚠️ 讀取失敗，請稍後再試</td></tr>'; }
  }

  // =====================================================================
  // 👩‍🏫 教師後台（教師專屬通行碼＋本遊戲 5 組代碼額度）
  // =====================================================================
  const S = { teacherPass: '', teacherName: '', isSuper: false, myRooms: [], remaining: 5, maxQ: 5, code: '', pin: '', cfg: null, logs: [] };
  function openTeacher() {
    if (!ready()) { toast('⚠️ 雲端後台還沒設定好（需要先部署搶答大擂台的 Code.gs）'); return; }
    showOv('teacher-login-modal'); setTimeout(() => $('teacher-pass-input').focus(), 60);
  }
  async function verifyTeacher() {
    const inp = $('teacher-pass-input'), pass = inp.value.trim();
    if (!pass) { toast('⚠️ 請輸入您的教師專屬通行碼！'); return; }
    toast('☁️ 正在驗證教師通行碼與查詢額度…');
    try {
      const d = await gasPost({ action: 'verifyTeacherPass', teacherPass: pass });
      if (d && d.status === 'success' && d.user) {
        Object.assign(S, { teacherPass: d.user.passCode, teacherName: d.user.name, isSuper: !!d.user.isSuperAdmin, myRooms: d.myRooms || [], remaining: d.remainingQuota, maxQ: d.user.maxQuota || 5 });
        inp.value = ''; closeOv('teacher-login-modal'); openRoomModal();
      } else { toast((d && d.message) || '❌ 通行碼無效'); inp.value = ''; inp.focus(); }
    } catch (e) { showConnError('（教師驗證連線失敗）'); }
  }
  function openRoomModal() {
    const rem = S.remaining ?? 5;
    $('teacher-quota-banner').innerHTML = `👋 <b>${esc(S.teacherName || '老師')}</b> 您好！搶答大擂台剩餘額度：<b style="color:${rem > 0 ? '#16a34a' : '#dc2626'}">${rem} / ${S.maxQ} 組</b>
      ${S.myRooms.length ? `<div style="margin-top:6px">📂 您已建立的代碼（點一下直接進入）：<div class="pf-chips">${S.myRooms.map(r => `<button type="button" class="rc-chip" data-c="${esc(r.roomCode)}">🔑 ${esc(r.roomCode)}<small>${esc(r.title)}</small></button>`).join('')}</div></div>` : ''}`;
    $('teacher-quota-banner').querySelectorAll('.rc-chip').forEach(b => b.addEventListener('click', () => { $('maintain-code').value = b.dataset.c; $('maintain-pin').value = ''; submitMaintain(); }));
    const btn = $('btn-create-room');
    if (rem <= 0 && !S.isSuper) { btn.disabled = true; btn.textContent = '🛑 額度已滿（請維護既有代碼）'; roomMode('maintain'); }
    else { btn.disabled = false; btn.textContent = '✨ 建立代碼並進入後台'; roomMode('create'); suggestCodes(); }
    showOv('teacher-room-modal');
  }
  function roomMode(m) { $('rm-create').style.display = m === 'create' ? '' : 'none'; $('rm-maintain').style.display = m === 'maintain' ? '' : 'none'; $('rm-tab-create').classList.toggle('on', m === 'create'); $('rm-tab-maintain').classList.toggle('on', m === 'maintain'); }
  async function suggestCodes() {
    const box = $('create-suggest'); box.innerHTML = '';
    try {
      const d = await gasGet({ action: 'getRecommendedCodes' }); const list = (d && d.recommended) || [];
      box.innerHTML = list.map(c => `<button type="button" class="rc-chip" data-c="${esc(c)}">✨ ${esc(c)}</button>`).join('');
      box.querySelectorAll('.rc-chip').forEach(b => b.addEventListener('click', () => { $('create-code').value = b.dataset.c; }));
      if (!$('create-code').value && list[0]) $('create-code').value = list[0];
    } catch (e) {}
  }
  function defaultCfg() { return { title: '', tasks: [], listOnHome: true, bz: { n: 2, qn: 10, qt: 10 } }; }   // 新代碼：空白題庫＋預設公開
  async function submitCreate() {
    const code = ($('create-code').value || '').replace(/\D/g, '');
    if (code.length !== 5) { toast('⚠️ 請輸入完整的 5 位數字代碼！'); return; }
    if (code === '00000') { toast('⚠️ 00000 是公開代碼，請換一組'); return; }
    let pin = $('create-pin').value.trim(); if (!pin) pin = 'z' + Math.random().toString(36).slice(2, 9);   // 不填共用密碼：自動產生（本人用教師通行碼就能維護）
    const blank = defaultCfg();   // 後台從空白開始
    const cfg = Object.assign({}, blank, { title: '預設題庫', tasks: JSON.parse(JSON.stringify(Banks.PRIME.tasks)), listOnHome: false });   // 雲端先放預設題庫，老師按儲存才換成新題目
    try {
      const d = await gasPost({ action: 'createNewRoom', roomCode: code, teacherPin: pin, teacherPass: S.teacherPass, config: cfg });
      if (d.status === 'success') { toast(d.message || '✅ 已建立'); $('create-pin').value = ''; enterAdmin(code, pin, blank); }
      else toast(d.message || '建立失敗');
    } catch (e) { showConnError('（建立代碼連線失敗）'); }
  }
  async function submitMaintain() {
    const code = (($('maintain-code').value || '').replace(/\D/g, '') || '00000').padStart(5, '0'), pin = $('maintain-pin').value.trim();
    try {
      const d = await gasPost({ action: 'verifyRoomPin', roomCode: code, teacherPin: pin, teacherPass: S.teacherPass });
      if (d.status === 'success') { toast(d.message || '✅ 驗證成功'); $('maintain-pin').value = ''; S.isSuper = S.isSuper || !!d.isSuperAdmin; enterAdmin(code, d.roomPin || pin, d.config); }
      else toast(d.message || '驗證失敗');
    } catch (e) { showConnError('（驗證代碼連線失敗）'); }
  }
  function enterAdmin(code, pin, cfg) {
    S.code = code; S.pin = pin;
    const c = cfg && typeof cfg === 'object' ? cfg : {};
    S.cfg = { title: stripZy(c.title || ''), tasks: cleanTasks(c), bz: Object.assign({ n: 2, qn: 10, qt: 10 }, c.bz || {}), raw: c };
    closeOv('teacher-room-modal');
    $('admin-title').textContent = `⚙️ 代碼 [${code}] 管理後台`;
    renderTasks(); adminTab('tasks'); showOv('admin-overlay');
  }
  function adminTab(t) {
    ['tasks', 'records', 'diag'].forEach(k => { $('admin-panel-' + k).style.display = k === t ? '' : 'none'; });
    document.querySelectorAll('[data-atab]').forEach(b => b.classList.toggle('on', b.dataset.atab === t));
    if (t === 'records') loadRecords(); if (t === 'diag') runDiag();
  }
  const seg = (id, vals, cur, fmt) => `<span class="pf-seg" id="${id}">${vals.map(v => `<button type="button" data-v="${v}" class="${v === cur ? 'on' : ''}">${fmt(v)}</button>`).join('')}</span>`;
  function taskRowHtml(t, i) {
    return `<tr data-i="${i}"><td>${i + 1}</td><td><input class="t-task" value="${esc(t.task)}" placeholder="題目，例如：哪一個是哺乳類？"></td>
      <td><textarea class="t-cor" rows="2" placeholder="正確答案，用逗號分開">${esc(t.correct.join(', '))}</textarea></td>
      <td><textarea class="t-wr" rows="2" placeholder="錯誤答案（至少 1 個，建議 3 個以上）">${esc(t.wrong.join(', '))}</textarea></td>
      <td><button type="button" class="pf-del" title="刪除這題">🗑</button></td></tr>`;
  }
  function renderTasks() {
    const c = S.cfg, p = $('admin-panel-tasks');
    p.innerHTML = `
      <div class="pf-sec"><h3>📝 基本設定</h3>
        <div class="pf-row"><label>題庫名稱</label><input id="cfg-title" maxlength="30" value="${esc(c.title)}" placeholder="請輸入單元名稱（必填）"></div>
        <div class="pf-row"><label>預設人數</label>${seg('cfg-n', [2, 3, 4], c.bz.n, v => `${v} 人`)}</div>
        <div class="pf-row"><label>預設題數</label>${seg('cfg-qn', [5, 10, 15, 20], c.bz.qn, v => `${v} 題`)}</div>
        <div class="pf-row"><label>每題秒數</label>${seg('cfg-qt', [8, 10, 15, 20], c.bz.qt, v => `${v} 秒`)}</div>
        <div class="pf-row"><label class="pf-check"><input type="checkbox" id="cfg-zy" ${S.cfg.raw && S.cfg.raw.enableZhuyin === true ? 'checked' : ''}> ㄅㄆㄇ 學生輸入這個代碼時，預設開啟注音（低年級建議勾選）</label></div>
        <div class="pf-row"><label class="pf-check"><input type="checkbox" id="cfg-list-home" ${S.cfg.raw && S.cfg.raw.listOnHome === true ? 'checked' : ''}> 🔥 公開這組代碼：列在首頁「最近大家在玩」和阿集老師的「代碼公開區」</label></div>
        <p class="pf-note">學生輸入這個代碼時會自動套用人數、題數、秒數；上台前在首頁還是可以臨時改。公開後其他老師也能直接用這組題目（預設不公開）。</p></div>
      <div class="pf-sec"><h3>❓ 題目（每題抽 1 個正確＋3 個錯誤變成 4 選 1）</h3>
        <div class="pf-tablewrap"><table class="pf-table"><thead><tr><th style="width:36px">#</th><th style="width:28%">題目</th><th>✅ 正確答案</th><th>❌ 錯誤答案</th><th style="width:44px"></th></tr></thead>
        <tbody id="task-tbody">${c.tasks.map(taskRowHtml).join('')}</tbody></table></div>
        <div class="pf-tools"><button type="button" id="btn-add-task">➕ 新增一題</button><button type="button" id="btn-clear-tasks" class="danger">🧹 清空全部題目</button></div>
        <p class="pf-note">💡 答案可以加 emoji（🐳 鯨魚），也可以和「氣球拍拍」一樣用「名稱|圖片網址」放圖片。錯誤答案不到 3 個時，那題就只出 2～3 個選項。</p></div>
      <div class="pf-sec"><h3>📋 快速貼上題目</h3>
        <textarea id="quick-paste" rows="5" placeholder="任務：哪一個是哺乳類？&#10;正確：鯨魚, 蝙蝠&#10;錯誤：鯊魚, 企鵝, 青蛙"></textarea>
        <div class="pf-tools"><button type="button" id="btn-paste-add">➕ 加到題目最後面</button></div>
        <p class="pf-note">💡 點 <a href="https://gemini.google.com/gem/1xGeE_rij5N9Ycmymlxzhc6tWkkGG0cqn?usp=sharing" target="_blank" rel="noopener" style="color:#7c3aed;font-weight:900">✨ AI 出題小幫手</a>（上傳教材或輸入關鍵字），產生題目後整段貼在這裡。</p></div>
      <div class="pf-sec"><h3>📥 從「氣球拍拍」匯入題目</h3>
        <div class="pf-row"><label>氣球拍拍代碼</label><input id="import-code" maxlength="5" inputmode="numeric" placeholder="5 位數" style="max-width:140px"><button type="button" id="btn-import">📥 匯入</button></div>
        <p class="pf-note">兩個遊戲的題目格式一樣，匯入後會加到題目最後面（不會改到氣球拍拍原本的題庫）。</p></div>
      <div class="pf-sec"><h3>🔗 給學生的連結</h3><div class="pf-row"><code id="stu-link">${esc(location.href.split('?')[0] + '?code=' + S.code)}</code><button type="button" id="btn-copy-link">📋 複製</button></div></div>
      <div class="pf-save"><button type="button" id="btn-save-cfg">💾 儲存題庫</button></div>`;
    p.querySelectorAll('.pf-seg').forEach(sg => sg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }));
    const tb = $('task-tbody');
    tb.addEventListener('click', e => { if (e.target.closest('.pf-del')) { collectTasks(); S.cfg.tasks.splice(+e.target.closest('tr').dataset.i, 1); redrawTasks(); } });
    $('btn-add-task').addEventListener('click', () => { collectTasks(); S.cfg.tasks.push({ task: '', correct: [], wrong: [] }); redrawTasks(); const r = tb.lastElementChild; if (r) r.querySelector('.t-task').focus(); });
    $('btn-clear-tasks').addEventListener('click', () => { if (confirm('確定要清空全部題目嗎？（按「儲存題庫」之前都還可以重新進入後台復原）')) { S.cfg.tasks = []; redrawTasks(); } });
    $('btn-paste-add').addEventListener('click', () => {
      const b = Banks.parsePaste($('quick-paste').value);
      if (!b.tasks.length) { toast('⚠️ 讀不到題目，請檢查格式（任務／正確／錯誤）'); return; }
      collectTasks(); S.cfg.tasks.push(...b.tasks); redrawTasks(); $('quick-paste').value = ''; toast(`✅ 已加入 ${b.tasks.length} 題`);
    });
    $('btn-import').addEventListener('click', importBalloon);
    $('btn-copy-link').addEventListener('click', () => { const t = $('stu-link').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('📋 已複製學生連結')).catch(() => prompt('請複製這個連結：', t)); });
    $('btn-save-cfg').addEventListener('click', saveCfg);
  }
  function redrawTasks() { $('task-tbody').innerHTML = S.cfg.tasks.map(taskRowHtml).join(''); }
  function collectTasks() {
    const split = (v) => String(v || '').split(/[,，、\n]/).map(x => x.trim()).filter(Boolean);
    S.cfg.tasks = [...document.querySelectorAll('#task-tbody tr')].map(r => ({ task: r.querySelector('.t-task').value.trim(), correct: split(r.querySelector('.t-cor').value), wrong: split(r.querySelector('.t-wr').value) }));
  }
  async function importBalloon() {
    const code = ($('import-code').value || '').replace(/\D/g, '');
    if (code.length !== 5) { toast('⚠️ 請輸入 5 位數的氣球拍拍代碼'); return; }
    toast('☁️ 正在讀取氣球拍拍題庫…');
    try {
      const d = await gasGet({ action: 'getRoomConfig', roomCode: code }, BALLOON_GAS_URL);
      const tasks = cleanTasks(d && d.config);
      if (!(d && d.status === 'success') || !tasks.length) { toast('❌ 找不到這個氣球拍拍代碼的題目'); return; }
      collectTasks(); S.cfg.tasks.push(...tasks); redrawTasks();
      toast(`✅ 已從氣球拍拍 [${code}] 匯入 ${tasks.length} 題（記得按儲存）`);
    } catch (e) { toast('⚠️ 連不到氣球拍拍的雲端題庫，請稍後再試'); }
  }
  // 儲存前檢查：單元名稱必填、至少 1 題
  function precheck() {
    if (document.getElementById('task-tbody')) collectTasks();
    const t = $('cfg-title');
    if (t && !t.value.trim()) { toast('⚠️ 請先輸入「單元名稱」再儲存！'); t.focus(); t.style.outline = '4px solid #f59e0b'; setTimeout(() => { t.style.outline = ''; }, 2500); return false; }
    if (!S.cfg.tasks.some(x => x.task || x.correct.length)) { toast('⚠️ 還沒有題目：請按「✨ 打開 AI 出題小幫手」產生題目，貼到「快速貼上題目」'); return false; }
    return true;
  }
  async function saveCfg() {
    collectTasks();
    if (!precheck()) return false;
    const tasks = S.cfg.tasks.filter(t => t.task || t.correct.length || t.wrong.length);
    const bad = tasks.findIndex(t => !t.task || !t.correct.length || !t.wrong.length);
    if (!tasks.length) { toast('⚠️ 至少要有 1 題！'); return false; }
    if (bad >= 0) { toast(`⚠️ 第 ${bad + 1} 題的題目、正確答案、錯誤答案都要填`); return false; }
    const pickOn = (id, d) => +((document.querySelector(`#${id} .on`) || {}).dataset?.v || d);
    const out = Object.assign({}, S.cfg.raw || {}, { title: ($('cfg-title').value || '').trim(), tasks, enableZhuyin: $('cfg-zy').checked, bz: { n: pickOn('cfg-n', 2), qn: pickOn('cfg-qn', 10), qt: pickOn('cfg-qt', 10) }, listOnHome: $('cfg-list-home').checked, gameType: 'buzz' });
    delete out.roomPin; delete out.teacherPin; delete out.teacherPass;
    try {
      const d = await gasPost({ action: 'saveRoomConfig', roomCode: S.code, teacherPin: S.pin, teacherPass: S.teacherPass, config: out });
      if (d.status === 'success') { S.cfg = { title: out.title, tasks, bz: out.bz, raw: out }; redrawTasks(); toast('✅ 已儲存！學生下次輸入代碼就會用新題目'); return true; }
      toast(d.message || '儲存失敗'); return false;
    } catch (e) { showConnError('（儲存題庫連線失敗）'); return false; }
  }
  async function loadRecords() {
    const p = $('admin-panel-records'); p.innerHTML = '<div class="pf-sec">☁️ 正在讀取成績…</div>';
    try { const d = await gasGet({ action: 'getTeacherRecords', roomCode: S.code }); S.logs = ((d && d.allLogs) || []).map(unpack); renderRecords(); }
    catch (e) { p.innerHTML = '<div class="pf-sec">⚠️ 讀取失敗，請到「🩺 連線檢查」看看。</div>'; }
  }
  function renderRecords() {
    const p = $('admin-panel-records'), L = S.logs;
    const wrongCnt = {};
    L.forEach(r => String(r.wrongDetails || '').split('、').map(x => x.trim()).filter(x => x && x !== '全對無失誤' && x !== '無').forEach(x => { wrongCnt[x] = (wrongCnt[x] || 0) + 1; }));
    const top = Object.entries(wrongCnt).sort((a, b) => b[1] - a[1]).slice(0, 8);
    p.innerHTML = `
      <div class="pf-sec"><h3>🧠 最常答錯的題目</h3>${top.length ? top.map(([k, v]) => `<div class="pf-bar"><span>${esc(k)}</span><span class="b"><i style="width:${Math.min(100, Math.round(v / Math.max(1, top[0][1]) * 100))}%"></i></span><span>${v} 次</span></div>`).join('') : '<p class="pf-note">目前沒有答錯紀錄 🎉</p>'}</div>
      <div class="pf-sec"><h3>📋 完整紀錄（共 ${L.length} 筆）</h3>
        <div class="pf-tools"><button type="button" id="btn-rec-reload">🔄 重新整理</button><button type="button" id="btn-csv">📥 匯出 CSV</button><button type="button" id="btn-clear-scores" class="danger">🧹 清空這個代碼的成績</button></div>
        <div class="pf-tablewrap"><table class="pf-table"><thead><tr><th>時間</th><th>選手</th><th>分數</th><th>答對/答錯</th><th>最高連勝</th><th>名次</th><th style="text-align:left">答錯的題目</th></tr></thead><tbody>
        ${L.map(r => `<tr><td>${esc(String(r.timestamp).substring(5, 16))}</td><td>${esc(r.playerName)}</td><td class="sc">${esc(r.score)}</td><td>${esc(r.correctCount)} / ${esc(r.wrongCount)}</td><td>${esc(r.maxCombo)}</td><td>${esc(r.rankTitle)}</td><td style="text-align:left">${esc(r.wrongDetails)}</td></tr>`).join('') || '<tr><td colspan="7">尚無紀錄</td></tr>'}
        </tbody></table></div></div>`;
    $('btn-rec-reload').addEventListener('click', loadRecords);
    $('btn-csv').addEventListener('click', exportCsv);
    $('btn-clear-scores').addEventListener('click', clearScores);
  }
  function exportCsv() {
    const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    let csv = '時間,代碼,座號,選手,分數,答對,答錯,最高連勝,秒數,名次,題庫,答錯的題目\n';
    S.logs.forEach(r => { csv += [r.timestamp, r.roomCode, r.seatNo, r.playerName, r.score, r.correctCount, r.wrongCount, r.maxCombo, r.durationSeconds, r.rankTitle, r.topicSummary, r.wrongDetails].map(q).join(',') + '\n'; });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `搶答大擂台_${S.code}_成績.csv`; document.body.appendChild(a); a.click(); a.remove();
  }
  async function clearScores() {
    const ans = prompt(`⚠️ 要清空代碼 [${S.code}] 的「全部成績」嗎？\n這個動作不能復原。確定的話，請輸入代碼 ${S.code}：`);
    if (ans === null) return; if (ans.trim() !== S.code) { toast('代碼不符，已取消'); return; }
    try { const d = await gasPost({ action: 'clearRoomScores', roomCode: S.code, teacherPin: S.pin, teacherPass: S.teacherPass }); toast(d.message || (d.status === 'success' ? '已清空' : '清空失敗')); loadRecords(); }
    catch (e) { showConnError('（清空成績連線失敗）'); }
  }
  async function runDiag() {
    const p = $('admin-panel-diag'); p.innerHTML = '<div class="pf-sec">🩺 檢查中…</div>';
    const rows = [], t0 = performance.now();
    try {
      const r = await fetch(`${GAS_URL}?t=${Date.now()}`, { method: 'GET', credentials: 'omit', redirect: 'follow' }); const d = await r.json();
      rows.push(['☁️ 雲端後台', `✅ 正常（${esc(d.version || d.status)}，${Math.round(performance.now() - t0)} 毫秒）`]);
      const vm = String(d.version || '').match(/v(\d+)\.(\d+)/), vn = vm ? (+vm[1]) * 100 + (+vm[2]) : 0;
      rows.push(['🔐 後台版本', vn >= 304 ? `✅ 已是 ${esc(vm[0])}` : `⚠️ 目前是 ${esc(vm ? vm[0] : '舊版')}，請更新成 Code.gs v3.4`]);
    } catch (e) { rows.push(['☁️ 雲端後台', '❌ 連不上（請檢查網路，或確認 GAS 已部署為「任何人」可存取）']); }
    try {
      const d = await gasGet({ action: 'getRoomConfig', roomCode: S.code }); const leak = d && d.config && ('roomPin' in d.config);
      rows.push(['📥 讀取這組代碼', d && d.status === 'success' ? `✅ 正常（${cleanTasks(d.config).length} 題）` : '⚠️ ' + esc(d && d.status)]);
      rows.push(['🛡 管理密碼保護', leak ? '❌ 學生端讀得到管理密碼！請更新後台 v3.4' : '✅ 學生端讀不到管理密碼']);
    } catch (e) { rows.push(['📥 讀取這組代碼', '❌ 失敗']); }
    rows.push(['🔊 音效', window.AudioContext || window.webkitAudioContext ? '✅ 這台瀏覽器可以播放' : '⚠️ 這台瀏覽器不支援 Web Audio']);
    p.innerHTML = `<div class="pf-sec"><h3>🩺 連線檢查</h3><table class="pf-table"><tbody>${rows.map(r => `<tr><td style="text-align:left;width:170px">${r[0]}</td><td style="text-align:left">${r[1]}</td></tr>`).join('')}</tbody></table>
      <p class="pf-note">後端網址已固定在程式碼裡（${esc(GAS_URL.slice(0, 60))}…）。</p></div>`;
  }

  function bind() {
    $('teacher-pass-input').addEventListener('keydown', e => { if (e.key === 'Enter') verifyTeacher(); });
    $('btn-teacher-next').addEventListener('click', verifyTeacher);
    $('rm-tab-create').addEventListener('click', () => roomMode('create'));
    $('rm-tab-maintain').addEventListener('click', () => roomMode('maintain'));
    $('btn-create-room').addEventListener('click', submitCreate);
    $('btn-maintain-room').addEventListener('click', submitMaintain);
    document.querySelectorAll('[data-atab]').forEach(b => b.addEventListener('click', () => adminTab(b.dataset.atab)));
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeOv(b.dataset.close)));
    $('btn-conn-reload').addEventListener('click', () => location.reload());
    $('btn-conn-newtab').addEventListener('click', openInNewTab);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') ['teacher-login-modal', 'teacher-room-modal', 'conn-error-modal', 'board-modal'].forEach(closeOv); });
  }
  document.addEventListener('DOMContentLoaded', bind);

  return { ready, loadRoom, markPlayed, uploadBatch, openBoard, boardRows, openTeacher, showConnError, loadRecentCodes, rememberCode, optView, stripZy, _S: S, saveCfg, precheck, _gasUrl: () => GAS_URL };
})();
