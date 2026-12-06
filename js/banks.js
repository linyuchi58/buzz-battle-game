// 📚 題庫：格式和「氣球拍拍」相同 { title, tasks: [{ task, correct: [], wrong: [] }] }
// 每一題會抽 1 個正確答案 ＋ 3 個錯誤答案，變成 4 選 1
const Banks = (() => {
  const PRIME = {
    title: '質數挑戰賽',
    tasks: [
      { task: '哪一個是個位數的質數？', correct: ['2', '3', '5', '7'], wrong: ['1', '4', '6', '8', '9'] },
      { task: '哪一個是 10～29 的質數？', correct: ['11', '13', '17', '19', '23', '29'], wrong: ['12', '15', '21', '25', '27'] },
      { task: '哪一個是 30～49 的質數？', correct: ['31', '37', '41', '43', '47'], wrong: ['33', '35', '39', '45', '49'] },
      { task: '哪一個是 50～69 的質數？', correct: ['53', '59', '61', '67'], wrong: ['51', '55', '57', '63', '65', '69'] },
      { task: '哪一個是 70～89 的質數？', correct: ['71', '73', '79', '83', '89'], wrong: ['75', '77', '81', '85', '87'] },
      { task: '哪一個是 90～100 的質數？', correct: ['97'], wrong: ['91', '93', '95', '99'] },
      { task: '尾數是 3，哪一個是質數？', correct: ['3', '13', '23', '43', '53', '73', '83'], wrong: ['33', '63', '93'] },
      { task: '尾數是 7，哪一個是質數？', correct: ['7', '17', '37', '47', '67', '97'], wrong: ['27', '57', '77', '87'] },
      { task: '尾數是 9，哪一個是質數？', correct: ['19', '29', '59', '79', '89'], wrong: ['9', '39', '49', '69', '99'] },
      { task: '小心陷阱！哪一個才是質數？', correct: ['41', '43', '61', '71'], wrong: ['51', '57', '87', '91'] },
    ],
  };

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uniq = (a) => [...new Set(a.map(x => String(x).trim()).filter(Boolean))];

  // 九九乘法：錯誤答案用「容易算錯」的數字
  function timesQuestions(n) {
    const pairs = [];
    for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) pairs.push([a, b]);
    return shuffle(pairs).slice(0, n).map(([a, b]) => {
      const ans = a * b;
      const near = uniq([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, ans + 1, ans - 1, ans + 10, ans - 10, a + b]).map(Number)
        .filter(v => v > 0 && v !== ans);
      return { text: `${a} × ${b} = ?`, tag: '九九乘法', correct: String(ans), wrong: shuffle(near).slice(0, 3).map(String) };
    });
  }

  // 解析貼上的題目（任務／正確／錯誤 三行一組；也接受「題目｜正確｜錯1,錯2」一行一題）
  function parsePaste(txt) {
    const tasks = []; let cur = null;
    const split = (s) => uniq(s.split(/[,，、;；\/]/));
    String(txt || '').split(/\r?\n/).forEach(line => {
      const l = line.trim(); if (!l) return;
      const bar = l.split(/[|｜]/);
      if (bar.length >= 3) { tasks.push({ task: bar[0].trim(), correct: split(bar[1]), wrong: split(bar.slice(2).join(',')) }); cur = null; return; }
      const m = l.match(/^(任務|題目|問題|Q)\s*[:：]\s*(.*)$/i);
      if (m) { cur = { task: m[2].trim(), correct: [], wrong: [] }; tasks.push(cur); return; }
      const c = l.match(/^(正確|正解|答案|對|A)\s*[:：]\s*(.*)$/i);
      if (c && cur) { cur.correct.push(...split(c[2])); return; }
      const w = l.match(/^(錯誤|陷阱|錯|干擾|W)\s*[:：]\s*(.*)$/i);
      if (w && cur) { cur.wrong.push(...split(w[2])); return; }
    });
    return { title: '自訂題目', tasks: tasks.filter(t => t.task && t.correct.length) };
  }

  // 由題庫產生 n 道 4 選 1 題目
  function buildQuestions(bank, n) {
    const tasks = (bank.tasks || []).filter(t => t.correct && t.correct.length);
    if (!tasks.length) return [];
    let pool = [];
    tasks.forEach((t, ti) => uniq(t.correct).forEach(c => pool.push({ ti, c })));
    const out = [];
    let bag = shuffle(pool), lastTi = -1;
    while (out.length < n) {
      if (!bag.length) bag = shuffle(pool);
      let k = bag.findIndex(e => e.ti !== lastTi);
      if (k < 0) k = 0;
      const e = bag.splice(k, 1)[0];
      const t = tasks[e.ti];
      const corr = new Set(uniq(t.correct));
      let wrong = uniq(t.wrong || []).filter(w => !corr.has(w));
      // 錯誤答案不到 3 個：就只出 2～3 個選項（不拿別題的答案來湊，避免出現不相干的選項）
      if (!wrong.length) {
        const extra = shuffle(uniq(tasks.flatMap(x => x.wrong || []))).filter(w => !corr.has(w));
        wrong = extra.slice(0, 3);
      }
      out.push({ text: t.task, tag: bank.title || '', correct: e.c, wrong: shuffle(wrong).slice(0, 3) });
      lastTi = e.ti;
      if (pool.length === 0) break;
    }
    return out;
  }

  function questionsFor(kind, n, pasteText) {
    if (kind === 'times') return { title: '九九乘法', list: timesQuestions(n) };
    if (kind === 'paste') { const b = parsePaste(pasteText); return { title: b.title, list: buildQuestions(b, n), taskCount: b.tasks.length }; }
    return { title: PRIME.title, list: buildQuestions(PRIME, n) };
  }

  return { PRIME, parsePaste, buildQuestions, questionsFor, shuffle };
})();
