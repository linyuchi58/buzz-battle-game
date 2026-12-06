// 🔊 搶答大擂台：全部音效用 Web Audio 即時合成（不需要下載音檔）
const SFX = (() => {
  let ctx = null, master = null, sfxGain = null, musicGain = null;
  let sfxOn = true, musicOn = true;
  try { sfxOn = localStorage.getItem('BZ_SFX') !== '0'; musicOn = localStorage.getItem('BZ_MUSIC') !== '0'; } catch (e) {}

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = sfxOn ? 1 : 0; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.32 : 0; musicGain.connect(master);
  }
  const now = () => ctx.currentTime;

  function tone(freq, t0, dur, { type = 'sine', vol = 0.3, slide = 0, attack = 0.005, out = sfxGain } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  let noiseBuf = null;
  function noise(t0, dur, { vol = 0.3, freq = 1200, q = 0.8, type = 'bandpass', slide = 0, out = sfxGain } = {}) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + 0.05);
  }

  const play = {
    pop() { tone(520, now(), 0.09, { type: 'triangle', vol: 0.22, slide: 1.8 }); },
    tick() { tone(1200, now(), 0.05, { type: 'square', vol: 0.06 }); },
    tickUrgent() { const t = now(); tone(880, t, 0.08, { type: 'square', vol: 0.1 }); tone(880, t + 0.12, 0.08, { type: 'square', vol: 0.08 }); },
    drum() { const t = now(); tone(140, t, 0.35, { type: 'sine', vol: 0.6, slide: 0.45 }); noise(t, 0.12, { vol: 0.25, freq: 900 }); },
    go() { const t = now(); [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.06, 0.25, { type: 'square', vol: 0.12 })); noise(t, 0.4, { vol: 0.18, freq: 3000, slide: 0.5 }); },
    whistle() { const t = now(); tone(2100, t, 0.45, { type: 'sine', vol: 0.18 }); tone(2180, t, 0.45, { type: 'sine', vol: 0.1 }); },
    correct() { const t = now(); [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.3, { type: 'triangle', vol: 0.28 })); tone(2637, t + 0.3, 0.5, { type: 'sine', vol: 0.12 }); },
    wrong() { const t = now(); tone(180, t, 0.22, { type: 'sawtooth', vol: 0.18, slide: 0.8 }); tone(150, t + 0.2, 0.3, { type: 'sawtooth', vol: 0.18, slide: 0.7 }); },
    freeze() { const t = now(); for (let i = 0; i < 6; i++) tone(2400 + Math.random() * 1600, t + i * 0.035, 0.12, { type: 'sine', vol: 0.07 }); noise(t, 0.25, { vol: 0.12, freq: 6000, type: 'highpass' }); },
    throw() { tone(400, now(), 0.35, { type: 'sine', vol: 0.12, slide: 2.2 }); },
    splash() { const t = now(); noise(t, 0.45, { vol: 0.45, freq: 1800, slide: 0.3, q: 0.6 }); tone(300, t, 0.15, { type: 'sine', vol: 0.15, slide: 0.5 }); },
    cheer() { const t = now(); for (let i = 0; i < 4; i++) noise(t + i * 0.05, 1.1, { vol: 0.08, freq: 1000 + i * 500, q: 1.5 }); },
    timeup() { const t = now(); tone(440, t, 0.25, { type: 'square', vol: 0.12 }); tone(330, t + 0.22, 0.45, { type: 'square', vol: 0.12 }); },
    star() { const t = now(); tone(1568, t, 0.12, { type: 'triangle', vol: 0.15 }); tone(2093, t + 0.08, 0.25, { type: 'triangle', vol: 0.15 }); },
    ready() { const t = now(); tone(660, t, 0.1, { type: 'triangle', vol: 0.2 }); tone(990, t + 0.08, 0.18, { type: 'triangle', vol: 0.2 }); },
    fanfare() {
      const t = now(); const seq = [[523, 0, .18], [523, .2, .1], [523, .32, .1], [698, .45, .55], [784, .85, .18], [698, 1.05, .18], [784, 1.25, .18], [1047, 1.45, .9]];
      seq.forEach(([f, d, l]) => { tone(f, t + d, l, { type: 'square', vol: 0.12 }); tone(f / 2, t + d, l, { type: 'triangle', vol: 0.12 }); });
      setTimeout(() => play.cheer(), 1400);
    },
  };

  // 🎵 背景音樂：輕快 8 小節循環，可加速
  let musicTimer = null, nextNoteTime = 0, step = 0, tempo = 128;
  const MEL = [72, 0, 76, 0, 79, 0, 76, 79, 81, 0, 79, 0, 76, 0, 72, 0, 74, 0, 77, 0, 81, 0, 77, 81, 79, 0, 76, 0, 74, 0, 71, 0,
               72, 0, 76, 0, 79, 0, 84, 83, 81, 0, 79, 0, 77, 0, 76, 0, 74, 0, 72, 74, 76, 0, 79, 0, 72, 0, 0, 0, 72, 0, 0, 0];
  const BASS = [48, 48, 55, 55, 53, 53, 55, 55, 50, 50, 53, 53, 55, 55, 43, 43];
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function scheduler() {
    if (!ctx) return;
    while (nextNoteTime < ctx.currentTime + 0.15) {
      const sp = 60 / tempo / 2, t = nextNoteTime;
      const m = MEL[step % MEL.length];
      if (m) tone(mf(m), t, sp * 0.9, { type: 'square', vol: 0.09, out: musicGain });
      if (step % 2 === 0) tone(mf(BASS[(step / 2 | 0) % BASS.length]), t, sp * 1.7, { type: 'triangle', vol: 0.22, out: musicGain });
      if (step % 4 === 0) tone(90, t, 0.12, { type: 'sine', vol: 0.35, slide: 0.5, out: musicGain });
      if (step % 4 === 2) noise(t, 0.06, { vol: 0.08, freq: 7000, type: 'highpass', out: musicGain });
      nextNoteTime += sp; step++;
    }
  }
  function musicStart(bpm = 128) {
    init(); if (!ctx) return;
    tempo = bpm;
    if (musicTimer) return;
    nextNoteTime = ctx.currentTime + 0.05; step = 0;
    musicTimer = setInterval(scheduler, 40);
  }
  function musicStop() { clearInterval(musicTimer); musicTimer = null; }
  function setTempo(bpm) { tempo = bpm; }

  function setSfx(on) { sfxOn = on; if (sfxGain) sfxGain.gain.value = on ? 1 : 0; try { localStorage.setItem('BZ_SFX', on ? '1' : '0'); } catch (e) {} }
  function setMusic(on) { musicOn = on; if (musicGain) musicGain.gain.value = on ? 0.32 : 0; try { localStorage.setItem('BZ_MUSIC', on ? '1' : '0'); } catch (e) {} }

  return {
    init, musicStart, musicStop, setTempo, setSfx, setMusic,
    get sfxOn() { return sfxOn; }, get musicOn() { return musicOn; },
    play: new Proxy(play, { get: (o, k) => () => { try { init(); if (ctx && o[k]) o[k](); } catch (e) {} } }),
  };
})();
