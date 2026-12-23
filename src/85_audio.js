/* ------------------------------------------------------------------ *
 *  SOUND - everything is synthesised, nothing is loaded
 * ------------------------------------------------------------------ */
function makeAudio() {
  let ac = null, out, sfx, mus, noise, roll, rollF, rollG, wind, windG, on = true, musicOn = true, nextNote = 0, step16 = 0, bar = 0, mood = 1, rum, rumG, song = {};
  const now = () => ac.currentTime;
  function init() {
    if (ac) { ac.state === 'suspended' && ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.12; out = ac.createGain(); out.gain.value = on ? 0.9 : 0; out.connect(comp);
    /* last in line: loud pile-ups are rounded off instead of crackling */
    { const pre = ac.createGain(), soft = ac.createWaveShaper(), N = 2049, c = new Float32Array(N); pre.gain.value = 0.3; for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) / 0.3, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.72 ? a : 0.72 + 0.25 * Math.tanh((a - 0.72) / 0.25)); } soft.curve = c; comp.connect(pre); pre.connect(soft); soft.connect(ac.destination); }
    sfx = ac.createGain(); sfx.gain.value = 1.2; sfx.connect(out); mus = ac.createGain(); mus.gain.value = 0.55; mus.connect(out);
    /* a small room for the music */
    { const len = ac.sampleRate * 1.3 | 0, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } const cv = ac.createConvolver(); cv.buffer = ir; const g = ac.createGain(); g.gain.value = 0.22; mus.connect(cv); cv.connect(g); g.connect(out); }
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); { const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.6 + w * 0.4; d[i] = b * 1.3; } }
    roll = ac.createBufferSource(); roll.buffer = noise; roll.loop = true; rollF = ac.createBiquadFilter(); rollF.type = 'bandpass'; rollF.frequency.value = 140; rollF.Q.value = 0.8; rollG = ac.createGain(); rollG.gain.value = 0; roll.connect(rollF); rollF.connect(rollG); rollG.connect(sfx); roll.start();
    wind = ac.createBufferSource(); wind.buffer = noise; wind.loop = true; const wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 520; wf.Q.value = 0.5; windG = ac.createGain(); windG.gain.value = 0.02; wind.playbackRate.value = 0.6; wind.connect(wf); wf.connect(windG); windG.connect(sfx); wind.start(0, 1); wind.f = wf;
    rum = ac.createBufferSource(); rum.buffer = noise; rum.loop = true; const rf = ac.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 95; rf.Q.value = 2.2; rumG = ac.createGain(); rumG.gain.value = 0; rum.playbackRate.value = 0.5; rum.connect(rf); rf.connect(rumG); rumG.connect(sfx); rum.start(0, 0.5);
    nextNote = now() + 0.15;
  }
  const env = (g, t, a, v, d, end = 0.0001) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); };
  function tone(f0, f1, d, v, type = 'sine', t = now(), a = 0.004, dest = sfx) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); env(g, t, a, v, d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + a + 0.05); return o; }
  function hiss(fr, q, d, v, type = 'bandpass', t = now(), f1 = fr, dest = sfx, a = 0.002) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(fr, t); if (f1 !== fr) f.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + d + a + 0.05); }
  const squeak = (t, f, d, v, bend = 1.5) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), f1 = ac.createBiquadFilter(); o.type = 'triangle'; f1.type = 'bandpass'; f1.frequency.value = f * 1.7; f1.Q.value = 0.7; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * bend, t + d * 0.45); o.frequency.exponentialRampToValueAtTime(f * 0.95, t + d); l.frequency.value = 34; lg.gain.value = f * 0.045; l.connect(lg); lg.connect(o.frequency); env(g, t, 0.012, v, d); o.connect(f1); f1.connect(g); g.connect(sfx); o.start(t); l.start(t); o.stop(t + d + 0.1); l.stop(t + d + 0.1); };
  const wood = (t, f, v, dest = sfx) => { tone(f, f * 0.55, 0.13, v, 'sine', t, 0.002, dest); tone(f * 2.76, f * 2.2, 0.05, v * 0.30, 'sine', t, 0.001, dest); hiss(f * 7, 1.2, 0.035, v * 0.55, 'bandpass', t, f * 7, dest); };
  const bell = (t, f, v, d = 0.55, dest = sfx) => { tone(f, f, d, v, 'sine', t, 0.003, dest); tone(f * 3.98, f * 3.98, d * 0.28, v * 0.22, 'sine', t, 0.002, dest); tone(f * 2, f * 2, d * 0.5, v * 0.12, 'triangle', t, 0.002, dest); };
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12), PENTA = [0, 2, 4, 7, 9];
  let combo = 0, comboT = 0;
  const S = {
    jump() { const t = now(); squeak(t, 880 + Math.random() * 120, 0.16, 0.16, 1.55); hiss(420, 0.7, 0.20, 0.10, 'bandpass', t, 1400); wood(t, 150, 0.16); },
    land(f) { const t = now(), v = clamp(f / 11, 0.1, 1); wood(t, 96 + Math.random() * 10, 0.62 * v); hiss(260, 0.6, 0.16, 0.30 * v, 'lowpass', t); if (f > 9) squeak(t + 0.04, 640, 0.10, 0.06, 1.2); },
    tick(v) { wood(now(), 170 + Math.random() * 50, 0.10 * v); },
    bump(f) { const t = now(), v = clamp(f / 7, 0.15, 1); wood(t, 122, 0.55 * v); squeak(t + 0.03, 1050, 0.13, 0.10 * v, 0.7); },
    crumb() { const t = now(); combo = t - comboT < 1.6 ? combo + 1 : 0; comboT = t; const n = 72 + PENTA[combo % 5] + 12 * Math.min(1, Math.floor(combo / 5)); bell(t, NOTE(n), 0.17, 0.42); bell(t + 0.045, NOTE(n + 7), 0.08, 0.3); hiss(2600, 1, 0.05, 0.07, 'highpass', t); },
    gate() { const t = now(); [67, 71, 74, 79].forEach((n, i) => bell(t + i * 0.085, NOTE(n), 0.20, 0.7)); },
    crack() { const t = now(); for (let i = 0; i < 4; i++) hiss(2400 + Math.random() * 2200, 2, 0.04, 0.75, 'bandpass', t + i * 0.055 + Math.random() * 0.03); },
    crumble() { const t = now(); for (let i = 0; i < 9; i++) hiss(700 + Math.random() * 1900, 1.5, 0.06, 0.38 * (1 - i / 11), 'bandpass', t + i * 0.035 + Math.random() * 0.02); tone(130, 60, 0.2, 0.2, 'sine', t); },
    snap(big) { const t = now(); hiss(3400, 0.8, 0.045, 0.75, 'highpass', t); tone(2350, 1900, 0.09, 0.14, 'square', t, 0.001); wood(t + 0.012, big ? 88 : 150, 0.8); const o = tone(big ? 130 : 210, big ? 480 : 520, big ? 0.55 : 0.30, 0.16, 'sawtooth', t + 0.02, 0.01); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 23; lg.gain.value = 34; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.7); if (big) { squeak(t + 0.12, 900, 0.7, 0.13, 1.9); hiss(300, 0.6, 0.8, 0.28, 'bandpass', t + 0.05, 1500); } },
    fall() { const t = now(); tone(1250, 260, 0.95, 0.12, 'sine', t, 0.03); squeak(t, 1150, 0.55, 0.20, 1.35); hiss(500, 0.5, 0.9, 0.12, 'bandpass', t, 1500, sfx, 0.25); },
    poof() { const t = now(); hiss(900, 0.4, 0.5, 0.50, 'lowpass', t, 200); },
    spawn() { const t = now(); tone(320, 640, 0.16, 0.12, 'triangle', t); squeak(t + 0.10, 960, 0.12, 0.14, 1.3); },
    thud() { wood(now(), 84, 0.42); },
    press() { const t = now(); hiss(1800, 2, 0.03, 0.5, 'bandpass', t); wood(t + 0.01, 210, 0.35); for (let i = 0; i < 4; i++) hiss(4200, 6, 0.018, 0.22, 'bandpass', t + 0.05 + i * 0.03); },
    pop() { const t = now(); hiss(2600, 0.8, 0.05, 0.55, 'highpass', t); bell(t, NOTE(84), 0.22, 1.1); const o = tone(150, 560, 0.42, 0.18, 'sawtooth', t, 0.006), l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 27; lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 0.5); squeak(t + 0.08, 940, 0.45, 0.13, 1.8); },
    wink() { const t = now(); tone(NOTE(88), NOTE(76), 0.22, 0.05, 'sine', t, 0.01); tone(NOTE(95), NOTE(83), 0.16, 0.03, 'sine', t + 0.03, 0.01); },
    boulder() { const t = now(); hiss(160, 0.8, 1.3, 0.8, 'lowpass', t, 60, sfx, 0.12); wood(t, 52, 0.8); squeak(t + 0.35, 1180, 0.32, 0.2, 1.5); },
    thunder(v) { const t = now() + 0.6 + Math.random() * 1.2; hiss(150, 0.5, 2.6, 0.34 * v, 'lowpass', t, 48, sfx, 0.35); hiss(90, 0.7, 1.9, 0.26 * v, 'lowpass', t + 0.7, 40, sfx, 0.3); },
    flat() { const t = now(); wood(t, 60, 0.75); hiss(420, 0.6, 0.25, 0.6, 'lowpass', t); squeak(t + 0.05, 1500, 0.5, 0.24, 0.45); tone(300, 90, 0.5, 0.12, 'triangle', t + 0.02); },
    click() { bell(now(), NOTE(76), 0.10, 0.18); },
    win() { const t = now(); [[0, 60], [0.13, 64], [0.26, 67], [0.39, 72], [0.62, 69], [0.75, 72], [0.88, 76], [1.12, 79]].forEach(([d, n]) => { bell(t + d, NOTE(n), 0.24, 0.9); bell(t + d, NOTE(n - 12), 0.12, 0.7); }); for (let i = 0; i < 5; i++) { hiss(1200, 0.7, 0.10, 0.24, 'bandpass', t + 0.2 + i * 0.28, 3200); } squeak(t + 1.35, 980, 0.22, 0.12, 1.6); squeak(t + 1.62, 1180, 0.28, 0.12, 1.5); },
  };
  /* a small swung tune: plucked bass, off-beat chords, marimba. Eight bars, varied as it repeats */
  const CH = [[48, [64, 67, 72]], [45, [64, 69, 72]], [41, [65, 69, 72]], [43, [65, 67, 71]], [48, [64, 67, 72]], [40, [64, 68, 71]], [41, [65, 69, 72]], [43, [62, 67, 71]]];
  const MEL = [[76, 0, 79, 76, 0, 72, 74, 0], [76, 0, 72, 69, 0, 0, 0, 0], [69, 72, 74, 72, 0, 77, 76, 0], [74, 0, 0, 71, 0, 67, 0, 0], [76, 0, 79, 76, 0, 84, 81, 79], [80, 0, 76, 71, 0, 0, 74, 0], [77, 76, 74, 72, 0, 69, 72, 0], [71, 0, 74, 79, 0, 0, 0, 0]];
  function tune() {
    if (!ac || !musicOn || !on) { if (ac) nextNote = Math.max(nextNote, now() + 0.05); return; }
    if (now() - nextNote > 0.5) nextNote = now() + 0.05;
    const beat = 60 / (song.beat || 116), key = n => n + (song.minor && [4, 9, 11].includes(n % 12) ? -1 : 0) + (song.shift || 0), soft = song.soft;
    while (nextNote < now() + 0.16) {
      const i = step16 % 8, b = bar % 8, t = nextNote, [root, ch] = CH[b], rep = Math.floor(bar / 8) % 4;
      if (i === 0 || i === 4) { const n = key(i ? root + 7 - (root > 45 ? 12 : 0) : root); tone(NOTE(n), NOTE(n), soft ? 0.5 : 0.26, 0.34, 'triangle', t, 0.006, mus); }
      if (i === 2 || i === 6) ch.forEach((n, k) => { tone(NOTE(key(n)), NOTE(key(n)), soft ? 0.4 : 0.09, soft ? 0.05 : 0.075, 'triangle', t + k * (soft ? 0.03 : 0.008), 0.003, mus); });
      if (rep !== 0 || mood > 0) { const n = MEL[b][i]; if (n && !(rep === 2 && i % 2)) bell(t, NOTE(key(n) + (soft ? 12 : 0) - (rep === 3 ? 12 : 0)), soft ? 0.09 : 0.15, soft ? 0.9 : 0.34, mus); }
      if (rep > 1 && i % 2 && !soft) hiss(6500, 1, 0.025, 0.05, 'highpass', t, 6500, mus);
      nextNote += (i % 2 ? 0.42 : 0.58) * beat; step16++; if (step16 % 8 === 0) bar++;
    }
  }
  const safe = k => (...a) => { if (ac && on && ac.state === 'running') try { S[k](...a); } catch (e) {} };
  const api = { init, tune, get on() { return on; }, set on(v) { on = v; if (ac) out.gain.setTargetAtTime(v ? 0.9 : 0, now(), 0.03); }, get music() { return musicOn; }, set music(v) { musicOn = v; if (ac) mus.gain.setTargetAtTime(v ? 0.55 : 0, now(), 0.08); },
    roll(speed, grounded, air) { if (!ac) return; const t = now(), k = clamp(Math.abs(speed) / 10, 0, 1.4); rollG.gain.setTargetAtTime(grounded ? k * 0.30 : 0, t, 0.03); rollF.frequency.setTargetAtTime(90 + k * 260, t, 0.05); roll.playbackRate.setTargetAtTime(0.35 + k * 0.8, t, 0.05); windG.gain.setTargetAtTime(0.012 + clamp(air / 16, 0, 1.2) * 0.085, t, 0.12); wind.f.frequency.setTargetAtTime(380 + air * 48, t, 0.12); },
    song(t) { song = t || {}; step16 = bar = 0; }, rumble(k) { if (ac) rumG.gain.setTargetAtTime(k * 0.62, now(), 0.12); },
    hush() { if (ac) { rumG.gain.setTargetAtTime(0, now(), 0.05); rollG.gain.setTargetAtTime(0, now(), 0.05); windG.gain.setTargetAtTime(0.01, now(), 0.1); } }, sleep() { ac && ac.state === 'running' && ac.suspend(); }, wake() { ac && ac.state === 'suspended' && ac.resume(); } };
  for (const k in S) api[k] = safe(k);
  return api;
}
