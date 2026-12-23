/* ------------------------------------------------------------------ *
 *  THE GAME - courses, input, camera, states, HUD
 * ------------------------------------------------------------------ */
const $ = id => document.getElementById(id);
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('rind.' + k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rind.' + k, JSON.stringify(v)); } catch (e) {} } };
const TIERS = [
  { px: 0.62e6, msaa: 2, cloud: 0.34, ao: false, shells: 7, shadow: 1024, wood: 1024, steps: 28, lamps: 1 },
  { px: 1.25e6, msaa: 4, cloud: 0.42, ao: true, shells: 10, shadow: 2048, wood: 1024, steps: 36, lamps: 2 },
  { px: 2.40e6, msaa: 4, cloud: 0.50, ao: true, shells: 14, shadow: 2048, wood: 2048, steps: 44, lamps: 3 }];
const RATINGS = [[0, 'Mild'], [24, 'Medium'], [46, 'Mature'], [66, 'Extra mature'], [84, 'Vintage']];
const clock = t => { t = Math.round(t * 10) / 10; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
const place10 = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/* a cheese seen from above, for the course cards */
function cheeseIcon(id) {
  const R = { cheddar: ['#e58a18', '#ffc531', '#c9760c'], leicester: ['#c04a14', '#f58a36', '#c04a14'], brie: ['#fffdf5', '#f6e2a8', '#dcb45c'], stilton: ['#9b8257', '#f5ecd0', '#41647c'], edam: ['#b80f1b', '#d3242e', '#8f0b15'], dip: ['#2f86c4', '#ffeec2', '#12486a'] }[id];
  const hole = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${R[2]}"/>`, body = `<circle cx="22" cy="22" r="20.5" fill="${R[0]}"/><circle cx="22" cy="22" r="16.8" fill="${R[1]}"/>`;
  const more = id === 'stilton' ? `<path d="M9 18q6-3 9 2t9 1 8-6M11 29q5 1 8-3t8 3 7-1M22 7q-3 5 1 9t-1 9 2 11" fill="none" stroke="${R[2]}" stroke-width="2.6" stroke-linecap="round"/>` : id === 'edam' ? `<path d="M22 22 37.5 8.5A20.5 20.5 0 0 1 42.3 19z" fill="#f9c747"/>${hole(35.5, 16, 1.7)}<circle cx="19" cy="23" r="8.5" fill="#f9c747"/><circle cx="19" cy="23" r="6.5" fill="#12486a"/>` : id === 'dip' ? `<text x="22" y="32" text-anchor="middle" font-family="Caprasimo,Georgia,serif" font-size="28" fill="${R[2]}">?</text>` : `${hole(15, 16, 4)}${hole(28, 14, 2.6)}${hole(30, 26, 4.4)}${hole(17, 30, 3)}${hole(23, 22, 1.8)}`;
  return `<svg class="ch" viewBox="0 0 44 44" aria-hidden="true">${body}${more}</svg>`;
}
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

async function boot(saved) {
  const canvas = $('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
  const bar = (k, label) => { $('bar').style.width = Math.round(k * 100) + '%'; if (label) $('stage').textContent = label; };
  const breathe = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });
  const stop = msg => { $('stage').textContent = msg; $('load').classList.add('bad'); };
  bar(0.06, 'Setting the table');
  try { await Promise.race([Promise.all([document.fonts.load('60px Caprasimo'), document.fonts.load('700 16px Nunito')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return stop('This game needs 3D graphics (WebGL 2), and this browser has it switched off.');
  let tier = coarse ? 1 : 2;
  { const x = probe.getExtension('WEBGL_debug_renderer_info'), n = x ? probe.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; if (/swiftshader|llvmpipe|basic render|softpipe/i.test(n)) tier = 0; else if (/intel.*(hd|uhd) graphics|mali-[gt]?[1-6]\d\b|adreno.*[3-5]\d\d/i.test(n)) tier = Math.min(tier, 1); const l = probe.getExtension('WEBGL_lose_context'); l && l.loseContext(); }
  const forced = +(new URLSearchParams(location.search).get('q') || -1); if (forced >= 0) tier = Math.min(2, forced);
  const q = Object.assign({}, TIERS[tier]);

  bar(0.14, 'Setting the table'); await breathe();
  const g = makeGfx(canvas, { shadow: q.shadow, keep: !!window.__keep }), { scene, camera } = g;
  bar(0.26, 'Maturing the cheese'); await breathe();
  const wheel = makeWheelMesh(); scene.add(wheel);
  bar(0.42, 'Waking the mouse'); await breathe();
  const mouse = makeMouse(q.shells); scene.add(mouse.root, mouse.loose);
  bar(0.56, 'Nailing down the planks'); await breathe();
  const lib = makeLibrary(g, q, k => bar(0.56 + k * 0.16)), fx = makeFx(scene), snd = makeAudio(), board = makeBoard(store); lib.clouds.U.steps.value = q.steps; sinkable(scene);
  bar(0.74, 'Nailing down the planks'); await breathe();
  let C = null, world = null, total = 0;                                   // the course being ridden, and its scenery

  /* ---------------- state ---------------- */
  const w = Phys.makeWheel(), inp = { thr: 0, steer: 0, jump: false, jumpHit: false };
  const G = { mode: 'title', cp: 0, time: 0, moving: false, crumbs: 0, falls: 0, t: 0, fallT: 0, wipe: 1, wipeDir: 0, wipeDone: null, endT: 0, lastY: 0, tickD: 0, used: {}, level: 0, seed: 0, par: 118, robot: 0, board: '', busy: false, queue: null, flatT: 0, toastT: 0 };
  /* best rides by course; version 1 only knew the first one */
  const bests = store.get('bests', null) || (store.get('best', null) ? { cheddar: store.get('best') } : {});
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const cam = { p: V(), yaw: 0, fy: 0, fx: 0, fz: 0, fov: 55, shake: 0, blend: 1, from: V(), fromT: V(), look: V(), ox: 0, oy: 0, tilt: 0, vy: 0 };

  function place(i, drop = 0.9) {
    const a = C.gates[i], f = [-Math.sin(a.yaw), -Math.cos(a.yaw)], k = i ? 0.9 : 1.7;
    w.p = [a.x + f[0] * k, a.y + Phys.R + drop, a.z + f[1] * k]; w.v = [0, 0, 0]; w.yaw = a.yaw; w.lean = w.leanV = w.spin = w.accel = w.speed = 0; w.noControl = 0; w.grounded = false; w.air = 0.2; w.coyote = 0; w.buffer = 0; w.jumping = false; w.flat = false; w.gk = 1; w.ground = null; w.ev.length = 0; G.flatT = 0; C.cp = G.cp;
    C.reset(); G.lastY = a.y; G.fallT = 0; cam.yaw = w.yaw; cam.fx = w.p[0]; cam.fz = w.p[2]; cam.fy = a.y + Phys.R; cam.ox = cam.oy = 0; cam.vy = 0; fx.clear();
  }
  function fresh() { G.cp = 0; G.time = 0; G.crumbs = 0; G.falls = 0; G.moving = false; C.crumbs.forEach(c => { c.got = false; }); C.gates.forEach(a => { a.on = a.i === 0; }); hud(true); }
  /* the round wipe: close over the mouse, change something, open again */
  function wipe(fn, now) { if (G.wipeDir && !now) return; if (!G.wipeDir) G.wipe = 1; G.wipeDir = -1; G.wipeDone = fn; }

  /* ---------------- HUD ---------------- */
  const el = { time: $('time'), crumbs: $('crumbs'), toast: $('toast'), tn: $('toastName'), tt: $('toastTip'), track: $('track') };
  let shown = {};
  function hud(force) {
    const a = clock(G.time), b = G.crumbs + '/' + total; if (force || shown.a !== a) el.time.textContent = shown.a = a; if (force || shown.b !== b) el.crumbs.textContent = shown.b = b;
    if (force || shown.c !== G.cp) { shown.c = G.cp; [...el.track.children].forEach((x, i) => { x.className = i < G.cp ? 'done' : i === G.cp ? 'now' : ''; }); }
  }
  function toast(i) { el.tn.textContent = C.parts[i].name; el.tt.textContent = C.parts[i].tip; el.toast.classList.toggle('on', i > 0 || document.body.classList.contains('touch')); G.toastT = 4; }
  const show = m => { document.body.dataset.mode = m; };

  /* ---------------- input ---------------- */
  const K = {}, MAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'j' };
  let stick = null, tx = 0, ty = 0, tj = false, padJ = false, padStart = false, padLR = 0;
  const hop = () => { inp.jumpHit = true; G.used.j = true; };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.tagName === 'INPUT') { if (e.code === 'Escape') e.target.blur(); return; } if (document.body.dataset.board !== undefined) { if (e.code === 'Escape') shut(); return; } const a = MAP[e.code];
    if (G.mode === 'title' && (a === 'l' || a === 'r') && !e.repeat) { e.preventDefault(); pick(clamp((G.want === undefined ? G.level : G.want) + (a === 'r' ? 1 : -1), 0, LEVELS.length - 1)); return; }
    if (a) { if (G.mode === 'play' || G.mode === 'title') e.preventDefault(); if (!e.repeat) { if (a === 'j' && G.mode === 'play') hop(); K[a] = true; if (a !== 'j') G.used[a === 'l' || a === 'r' ? 's' : a] = true; } if (G.mode === 'title' && (a === 'j') && document.activeElement !== $('play')) start(); return; }
    if (e.repeat) return;
    if (e.code === 'Enter' && G.mode === 'title' && document.activeElement === document.body) start();
    if (e.code === 'KeyR' && G.mode === 'play' && !G.busy) again();
    if ((e.code === 'KeyP' || e.code === 'Escape') && (G.mode === 'play' || G.mode === 'pause')) pause(G.mode === 'play');
    if (e.code === 'KeyM') sound(!snd.on); if (e.code === 'KeyN') music(!snd.music);
  });
  addEventListener('keyup', e => { const a = MAP[e.code]; if (a) K[a] = false; });
  const letGo = () => { for (const k in K) K[k] = false; stick = null; tx = ty = 0; tj = false; $('knob').style.transform = ''; $('stick').classList.remove('on'); $('hop').classList.remove('on'); };
  addEventListener('blur', () => { letGo(); if (G.mode === 'play' && G.moving && !window.__keep) pause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (G.mode === 'play' && !window.__keep) pause(true); snd.sleep(); } else snd.wake(); });
  /* drag to look around; on a touch screen the left half is a stick */
  let drag = null;
  canvas.addEventListener('pointerdown', e => {
    try { canvas.setPointerCapture(e.pointerId); } catch (x) {} window.focus && window.focus();
    if (G.mode !== 'play') return;
    if (e.pointerType === 'touch') { document.body.classList.add('touch'); if (e.clientX < innerWidth * 0.6 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); return; } }
    if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', e => {
    if (stick && e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy), m = 56; if (l > m) { dx *= m / l; dy *= m / l; } $('knob').style.transform = `translate(${dx}px,${dy}px)`; const dead = v => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86; tx = clamp(dead(dx / m) * 1.15, -1, 1); ty = clamp(dead(-dy / m) * 1.35, -1, 1); if (ty) G.used.f = true; if (tx) G.used.s = true; }
    else if (drag && e.pointerId === drag.id) { cam.ox = clamp(cam.ox - (e.clientX - drag.x) * 0.006, -2.6, 2.6); cam.oy = clamp(cam.oy + (e.clientY - drag.y) * 0.004, -0.5, 0.9); drag.x = e.clientX; drag.y = e.clientY; cam.hold = 0.9; }
  });
  const up = e => { if (stick && e.pointerId === stick.id) { stick = null; tx = ty = 0; $('stick').classList.remove('on'); $('knob').style.transform = ''; } if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  $('hop').addEventListener('pointerdown', e => { e.preventDefault(); try { $('hop').setPointerCapture(e.pointerId); } catch (x) {} tj = true; $('hop').classList.add('on'); if (G.mode === 'play') hop(); });
  for (const n of ['pointerup', 'pointercancel']) $('hop').addEventListener(n, () => { tj = false; $('hop').classList.remove('on'); });
  addEventListener('contextmenu', e => { if (e.target === canvas || e.target === $('hop')) e.preventDefault(); });
  if (coarse) document.body.classList.add('touch');
  function readInput(dt) {
    let t = (K.f ? 1 : 0) - (K.b ? 1 : 0), s = (K.r ? 1 : 0) - (K.l ? 1 : 0), j = !!K.j || tj; if (tx || ty) { s = tx; t = ty; }
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of pads) if (p && p.connected && p.axes.length > 1) { const dz = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82; const a = dz(p.axes[0]), b = dz(-p.axes[1]) + (p.buttons[7] ? p.buttons[7].value : 0) - (p.buttons[6] ? p.buttons[6].value : 0); if (a) s = a; if (b) t = clamp(b, -1, 1); const lr = Math.abs(a) > 0.6 ? Math.sign(a) : p.buttons[14] && p.buttons[14].pressed ? -1 : p.buttons[15] && p.buttons[15].pressed ? 1 : 0; if (lr && !padLR && G.mode === 'title') pick(clamp((G.want === undefined ? G.level : G.want) + lr, 0, LEVELS.length - 1)); padLR = lr; const jb = p.buttons[0] && p.buttons[0].pressed; if (jb && !padJ) { if (G.mode === 'play') hop(); else if (G.mode === 'title') start(); } padJ = jb; if (jb) j = true; const sb = p.buttons[9] && p.buttons[9].pressed; if (sb && !padStart && (G.mode === 'play' || G.mode === 'pause')) pause(G.mode === 'play'); padStart = sb; break; }
    inp.thr = t; inp.steer += (s - inp.steer) * (1 - Math.exp(-dt * (s ? 13 : 18))); if (Math.abs(inp.steer) < 0.01) inp.steer = 0; inp.jump = j;
  }

  /* ---------------- courses ---------------- */
  const DIP = LEVELS.findIndex(l => l.dip), today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const hole = i => { $('holeName').textContent = LEVELS[i].name; $('holeText').textContent = LEVELS[i].about; };
  /* the robot rides every Lucky Dip first. Today's is the same for everybody */
  function findDip(from) {
    const daily = !from, base = daily ? today() : from;
    for (let k = 0; k < 25; k++) { const seed = daily ? base * 10 + k : (base + k * 7919) % 2147483647, c = buildCourse(Phys, DIP, seed); if (tangled(c)) continue; const r = testRide(Phys, c, { skill: 0.9, seed: 1, maxFalls: 6, limit: 220 }); if (r.done) return { seed, t: r.t, daily }; }
    return { seed: base, t: 80, daily: false };
  }
  /* build a course behind the closed hole */
  async function load(i, from = 0, exact = false) {
    const lv = LEVELS[i]; hole(i); document.body.dataset.busy = ''; await breathe();
    const dip = lv.dip ? (exact ? { seed: from, t: 80, daily: false } : findDip(from)) : null; if (world) world.dispose();
    C = buildCourse(Phys, i, dip ? dip.seed : 1); G.level = i; G.want = undefined; G.seed = dip ? dip.seed : 0; G.robot = dip ? dip.t : 0; G.par = dip ? dip.t * 1.28 : lv.par; G.board = !lv.dip ? lv.id : dip.daily ? 'daily-' + today() : ''; total = C.crumbs.length;
    C.boulder = C.items.find(x => x.kind === 'boulder'); const z = C.zones.find(x => x.kind === 'wind'); C.lee = z ? aside(z.from.yaw) : [0, 0];
    const t = THEMES[C.sky]; lib.dress(C.sky, C.cheese); wheel.userData.dress(C.cheese); fx.theme(t); snd.song(t.tune); await breathe();
    world = buildWorld(lib, C); store.set('level', lv.id);
    $('track').innerHTML = C.parts.map(() => '<i></i>').join(''); fresh(); place(0, 0); cam.blend = 1; for (let k = 0; k < 20; k++) tick(1 / 60); G.t += 0.01; pictures(1 / 60);
    await warm(); cards(); delete document.body.dataset.busy;
  }
  /* compile and draw everything once out of sight, so nothing stutters when it first appears */
  async function warm() {
    try { if (g.renderer.compileAsync) await Promise.race([g.renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 9000))]); } catch (e) {}
    const cull = [], hid = []; scene.traverse(o => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; cull.push(o); } if (!o.visible && !o.isLight) { o.visible = true; hid.push(o); } }); const z = g.uFin.iris.value.z; g.uFin.iris.value.z = -0.2;
    g.render(q, lib.clouds); cull.forEach(o => { o.frustumCulled = true; }); hid.forEach(o => { o.visible = false; }); g.uFin.iris.value.z = z; await breathe();
  }
  /* close the hole, change course, open again */
  function travel(i, from, then, exact) { if (G.busy) { G.queue = [i, from, then, exact]; return; } hole(i); G.busy = 'soon'; wipe(() => load(i, from, exact).then(() => then && then()), true); }

  /* ---------------- course cards ---------------- */
  let pickT = 0; const holeOf = i => LEVELS[i].dip ? 'daily-' + today() : LEVELS[i].id;
  function cards() {
    const sel = G.want === undefined ? G.level : G.want;
    $('levels').innerHTML = LEVELS.map((l, i) => { const b = bests[holeOf(i)]; return `<button class="lv" role="radio" aria-checked="${i === sel}" data-i="${i}">${cheeseIcon(l.id)}<b>${l.name}</b><span>${b ? clock(b.t) + ', ' + b.r.toLowerCase() : l.dip ? 'New every day' : 'Not ridden yet'}</span></button>`; }).join('');
    const b = bests[holeOf(sel)], el = $('best'); if (LEVELS[sel].dip) { el.textContent = G.level === sel ? (G.board ? 'Today\u2019s dip, the same for everyone.' : 'A dip all of your own.') + ` The robot took ${clock(G.robot)}.` : ''; const s = document.createElement('button'); s.className = 'alt'; s.textContent = 'Shuffle'; s.onclick = () => { snd.init(); snd.click(); travel(DIP, 1 + Math.floor(Math.random() * 2e9)); s.blur(); }; if (G.level === sel) el.append(s); } else el.textContent = b ? `Best ride ${clock(b.t)}, ${b.r.toLowerCase()}` : LEVELS[sel].about;
    const on = $('levels').children[sel]; if (on && $('levels').scrollWidth > $('levels').clientWidth) $('levels').scrollLeft = on.offsetLeft - ($('levels').clientWidth - on.offsetWidth) / 2;
  }
  $('levels').onclick = e => { const b = e.target.closest('.lv'); if (!b) return; snd.init(); snd.click(); pick(+b.dataset.i, 30); document.activeElement && document.activeElement.blur(); };
  /* wait a moment in case you are only passing by */
  function pick(i, ms = 380) { if (i === (G.want === undefined ? G.level : G.want)) return; G.want = i; cards(); clearTimeout(pickT); pickT = setTimeout(() => { if (G.mode !== 'title' || G.want === undefined) return; if (G.want === G.level) { G.want = undefined; cards(); return; } travel(G.want, 0); }, ms); }

  /* ---------------- flow ---------------- */
  function start() {
    if (G.mode !== 'title') return; snd.init(); snd.click(); if (G.busy || G.want !== undefined && G.want !== G.level) { clearTimeout(pickT); G.go = true; if (!G.busy) travel(G.want, 0); return; }
    G.go = false; G.mode = 'play'; show('play'); cam.blend = 0; cam.from.copy(camera.position); cam.fromT.copy(cam.look); toast(G.cp); hud(true); document.activeElement && document.activeElement.blur(); mouse.land(5);
  }
  function pause(v) { if (v && G.mode === 'play') { G.mode = 'pause'; show('pause'); snd.hush(); letGo(); $('resume').focus({ preventScroll: true }); } else if (!v && G.mode === 'pause') { G.mode = 'play'; show('play'); last = 0; document.activeElement && document.activeElement.blur(); } }
  function again() { if (G.mode !== 'play' || G.wipeDir || G.busy) return; wipe(() => { place(G.cp); snd.spawn(); }); }
  function restart() { if (G.busy) return; wipe(() => { fresh(); place(0); G.mode = 'play'; show('play'); toast(0); snd.spawn(); last = 0; }, true); if (G.mode === 'pause') { G.mode = 'play'; show('play'); } document.activeElement && document.activeElement.blur(); }
  /* straight into another course, or back to the cards */
  const ride = (i, from) => { G.mode = 'away'; show('away'); snd.hush(); travel(i, from, () => { G.mode = 'play'; show('play'); toast(0); hud(true); snd.spawn(); last = 0; }); document.activeElement && document.activeElement.blur(); };
  function home() { if (G.busy) return; const go = () => { G.want = undefined; fresh(); place(0, 0); G.mode = 'title'; show('title'); cards(); last = 0; $('play').textContent = 'Play'; }; if (G.mode === 'pause') { G.mode = 'away'; show('away'); } snd.hush(); wipe(go, true); document.activeElement && document.activeElement.blur(); }
  const sound = v => { snd.on = v; store.set('sound', v); $('bSound').setAttribute('aria-pressed', v); }, music = v => { snd.music = v; store.set('music', v); $('bMusic').setAttribute('aria-pressed', v); };
  $('play').onclick = start; $('resume').onclick = () => pause(false); $('flags').onclick = () => { pause(false); again(); }; $('over').onclick = restart; $('replay').onclick = restart; $('leave').onclick = $('leave2').onclick = home; $('bPause').onclick = () => pause(G.mode === 'play'); $('bSound').onclick = () => { snd.init(); sound(!snd.on); $('bSound').blur(); }; $('bMusic').onclick = () => { snd.init(); music(!snd.music); $('bMusic').blur(); };
  $('next').onclick = () => { snd.click(); if (LEVELS[G.level].dip) ride(DIP, 1 + Math.floor(Math.random() * 2e9)); else ride(G.level + 1, 0); };
  sound(store.get('sound', true)); music(store.get('music', true));

  function finish() {
    G.mode = 'finish'; G.endT = 0; snd.win(); snd.hush(); G.time = Math.round(G.time * 1000) / 1000;
    const pct = G.crumbs / total, slow = G.level === 0 ? 330 : G.par * 2.8, score = pct * 42 + 58 * clamp((slow - G.time) / (slow - G.par), 0, 1); let r = 0; RATINGS.forEach((x, i) => { if (score >= x[0]) r = i; });
    G.rank = r; $('rank').textContent = RATINGS[r][1]; $('sum').textContent = `${clock(G.time)} on the clock, ${G.crumbs} of ${total} crumbs, ${G.falls === 0 ? 'no tumbles' : G.falls === 1 ? 'one tumble' : G.falls + ' tumbles'}.`;
    $('scale').innerHTML = RATINGS.map((x, i) => `<li class="${i === r ? 'me' : ''}">${x[1]}</li>`).join('');
    const key = G.board || 'dip-' + G.seed, was = bests[key], better = !was || G.time < was.t, dip = LEVELS[G.level].dip, versus = dip ? (G.time < G.robot ? ` You beat the robot by ${clock(G.robot - G.time)}.` : ` The robot took ${clock(G.robot)}.`) : '';
    $('record').textContent = (better ? (was ? `New best, ${clock(was.t - G.time)} faster than before.` : 'Your first ride here. That is the time to beat.') : `Your best is ${clock(was.t)}.`) + versus;
    if (better) { bests[key] = { t: G.time, r: RATINGS[r][1], c: G.crumbs }; const keep = {}; for (const k in bests) if (!/^dai|^dip/.test(k) || k === holeOf(DIP)) keep[k] = bests[k]; store.set('bests', keep); }
    $('next').textContent = dip ? 'Another dip' : G.level + 1 === DIP ? 'Lucky Dip' : 'Next course'; post();
  }

  /* ---------------- leaderboard ---------------- */
  async function post() {
    const f = $('nameForm'), p = $('place'), level = G.board, ride = { time: G.time, crumbs: G.crumbs, falls: G.falls }; G.ride = ride; f.hidden = true; p.textContent = ''; $('topBtn2').hidden = !level; if (!level) return;
    if (!board.name) { f.hidden = false; $('nameWhy').textContent = board.online ? 'Put your time on the leaderboard. Everyone who plays can see the name, and your best rides go up under it from now on.' : 'Put a name to that time. Scores stay on this device.'; return; }
    p.textContent = board.online ? 'Posting your time\u2026' : ''; const d = await board.post(level, ride); if (G.ride !== ride) return;
    const at = d.rank ? `${place10(d.rank)} of ${d.riders}` : ''; p.textContent = d.lost ? 'The leaderboard is out of reach right now. Your time is saved here and will go up later.' : at ? `${board.name}, you are ${at} on ${LEVELS[G.level].dip ? 'today\u2019s dip' : LEVELS[G.level].name}${d.shared ? '' : ', on this device'}.` : '';
  }
  $('nameForm').onsubmit = async e => { e.preventDefault(); const v = $('name').value.trim(); if (!v) { $('name').focus(); return; } await board.rename(v); $('name').blur(); post(); };
  let tab = 0, asked = 0;
  function top(i) { document.body.dataset.board = ''; tab = i; $('rename').hidden = true; $('tabs').innerHTML = LEVELS.map((l, k) => `<button role="radio" aria-checked="${k === i}" data-i="${k}" aria-label="${l.dip ? 'Today\u2019s dip' : l.name}">${cheeseIcon(l.id)}${['Cheddar', 'Leicester', 'Brie', 'Stilton', 'Edam', 'Today\u2019s dip'][k]}</button>`).join(''); fill(); }
  async function fill() {
    const me = ++asked, l = $('list'), say = t => { l.innerHTML = ''; const p = document.createElement('p'); p.textContent = t; l.append(p); }; say('Fetching the times\u2026'); $('note').textContent = ''; $('who').hidden = !board.name; const d = await board.look(holeOf(tab)); if (me !== asked) return;
    if (!d.top.length) say(d.lost ? 'The leaderboard is out of reach right now. Try again in a minute.' : 'Nobody has ridden this one yet. It is all yours.');
    else { l.innerHTML = ''; d.top.forEach((r, i) => { const li = document.createElement('li'), cell = (t, x) => { const o = document.createElement(t); o.textContent = x; li.append(o); }; if (r.you) li.className = 'you'; cell('i', i + 1); cell('b', r.name); cell('span', `${r.crumbs} crumbs, ${r.falls === 0 ? 'no tumbles' : r.falls === 1 ? '1 tumble' : r.falls + ' tumbles'}`); cell('time', clock(r.time)); l.append(li); }); }
    $('note').textContent = d.lost && d.top.length ? 'The shared board is out of reach, so these are the rides on this device.' : (d.rank > d.top.length ? `You are ${place10(d.rank)} of ${d.riders}.` : d.riders ? `${d.riders} ${d.riders === 1 ? 'rider' : 'riders'} so far${board.name ? `. You ride as ${board.name}` : ''}.` : '') + (!d.shared && !d.lost && d.riders ? ' Scores here stay on this device.' : '');
  }
  function shut() { delete document.body.dataset.board; document.activeElement && document.activeElement.blur(); }
  $('topBtn').onclick = () => { snd.init(); snd.click(); top(G.want === undefined ? G.level : G.want); }; $('topBtn2').onclick = () => { snd.click(); top(G.level); }; $('shut').onclick = shut; $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) top(+b.dataset.i); };
  $('who').onclick = () => { $('rename').hidden = !$('rename').hidden; $('name2').value = board.name; if (!$('rename').hidden) $('name2').focus(); }; $('rename').onsubmit = async e => { e.preventDefault(); $('name2').blur(); $('rename').hidden = true; $('note').textContent = 'Changing your name\u2026'; await board.rename($('name2').value); fill(); };

  /* ---------------- one tick ---------------- */
  const ndc = V(), tmp = V(), tgt = V(), mood = {}, lookAt = V();
  function events() {
    for (const e of w.ev) {
      const p = w.p, y = p[1] - Phys.R;
      if (e.k === 'jump') { snd.jump(); fx.land(p[0], y, p[2], 2.5, w.v[0], w.v[2]); }
      else if (e.k === 'land') { snd.land(e.f); mouse.land(e.f); fx.land(p[0], y, p[2], e.f, w.v[0], w.v[2]); if (!calm) cam.shake = Math.max(cam.shake, clamp((e.f - 5) / 16, 0, 0.5)); }
      else if (e.k === 'bump') { snd.bump(e.f); mouse.land(e.f * 0.8); if (e.f > 3) fx.bump(p[0], p[1], p[2], w.v[0] * 0.2, w.v[2] * 0.2); if (!calm) cam.shake = Math.max(cam.shake, clamp(e.f / 22, 0, 0.4)); }
      else if (e.k === 'crack') snd.crack();
      else if (e.k === 'crumble') { snd.crumble(); fx.cracker(e.it.x, e.it.y, e.it.z); }
      else if (e.k === 'snap') { snd.snap(e.it.big); mouse.land(12); fx.bump(p[0], y, p[2], w.v[0] * 0.2, w.v[2] * 0.2); if (!calm) cam.shake = 0.5; if (e.it.big) fx.party(e.it.x, e.it.y, e.it.z, 40, 9, 5); }
      else if (e.k === 'thud') snd.thud();
      else if (e.k === 'tick') { snd.press(); mouse.land(4); }
      else if (e.k === 'pop') { snd.pop(); mouse.land(13); fx.land(p[0], y, p[2], 9, 0, 0); if (!calm) cam.shake = 0.35; }
      else if (e.k === 'wink') snd.wink();
      else if (e.k === 'boulder') snd.boulder();
      else if (e.k === 'boom') { snd.thud(); snd.land(14); fx.flat(e.it.x, e.it.y - e.it.r, e.it.z); if (!calm) cam.shake = 0.7; }
      else if (e.k === 'flat') { snd.flat(); fx.flat(p[0], y, p[2]); if (!calm) cam.shake = 0.7; }
    }
    w.ev.length = 0;
  }
  function tick(dt) {
    G.t += dt;
    readInput(dt); if (window.__bot && G.mode === 'play') window.__bot(w, inp, dt, C, G);
    const live = G.mode === 'play' || G.mode === 'finish' || G.mode === 'title' || G.mode === 'away';
    if (G.mode === 'title' || G.mode === 'away') { inp.thr = inp.steer = 0; inp.jump = inp.jumpHit = false; }
    if (G.mode === 'finish') { // roll to a halt right in front of the mouse hole
      inp.thr = inp.steer = 0; inp.jump = inp.jumpHit = false; G.endT += dt; const e = C.end.goal, b = [Math.sin(e.yaw), Math.cos(e.yaw)], k = 1 - Math.exp(-dt * 7), gx = (e.x + b[0] * 1.25 - w.p[0]) * 2.6, gz = (e.z + b[1] * 1.25 - w.p[2]) * 2.6;
      w.v[0] += (gx - w.v[0]) * k; w.v[2] += (gz - w.v[2]) * k; w.spin += ((-gx * b[0] - gz * b[1]) / Phys.R - w.spin) * k; w.yaw += angDiff(e.yaw, w.yaw) * k; }
    if (G.wipeDir < 0) { inp.thr = 0; inp.jumpHit = false; }
    if (G.mode === 'play' && !G.moving && (inp.thr || inp.steer || inp.jumpHit)) G.moving = true;
    if (G.mode === 'play' && G.moving) G.time += dt;
    if (live) {
      const n = Math.max(1, Math.ceil(dt * 240 - 0.01)), h = dt / n; const g0 = w.ground;
      for (let i = 0; i < n; i++) { Phys.step(w, inp, h, C.solids); C.update(h, w, w.ev); }
      /* plank joints and slats clack past */
      if (w.grounded) { G.tickD += Math.abs(w.speed) * dt; if (w.ground && g0 && w.ground !== g0 && Math.abs(w.speed) > 1) { snd.tick(2.2); G.tickD = 0; } else if (G.tickD > 1.5) { G.tickD = Math.random() * 0.4; snd.tick(clamp(Math.abs(w.speed) / 8, 0.2, 1)); }
        G.lastY = w.p[1] - Phys.R; if (w.slip > 3.2 && Math.random() < dt * 40) fx.skid(w.p[0], w.p[1] - Phys.R, w.p[2], w.v[0], w.v[2]); }
      events(); const o = C.boulder; if (o) { const k = o.on && G.mode === 'play' ? clamp(1 - (o.near - 2) / 15, 0, 1) : 0; snd.rumble(k); if (!calm && k > 0.45) cam.shake = Math.max(cam.shake, (k - 0.45) * 0.30); }
    }
    if (G.mode === 'play') {
      for (const c of C.crumbs) if (!c.got) { let x = c.x, y = c.y, z = c.z; if (c.ride) { x += c.ride.d[0] * c.ride.off; y += c.ride.d[1] * c.ride.off; z += c.ride.d[2] * c.ride.off; } const dx = x - w.p[0], dy = y - w.p[1] - 0.35, dz = z - w.p[2]; if (dx * dx + dz * dz < 0.85 && Math.abs(dy) < 1.45) { c.got = true; G.crumbs++; snd.crumb(); fx.munch(x, y, z); el.crumbs.parentNode.classList.remove('pop'); void el.crumbs.parentNode.offsetWidth; el.crumbs.parentNode.classList.add('pop'); } }
      for (const a of C.gates) if (!a.on && a.i > G.cp && Math.abs(w.p[1] - a.y) < 2.6) { const f = [-Math.sin(a.yaw), -Math.cos(a.yaw)], dx = w.p[0] - a.x, dz = w.p[2] - a.z, along = dx * f[0] + dz * f[1], side = dx * f[1] * -1 + dz * f[0]; if (Math.abs(along) < 1.2 && Math.abs(side) < a.w / 2) { for (const b of C.gates) if (b.i <= a.i) b.on = true; G.cp = C.cp = a.i; snd.gate(); toast(a.i); const r = [Math.cos(a.yaw), -Math.sin(a.yaw)]; for (const e of [-1, 1]) fx.party(a.x + r[0] * e * (a.w / 2 - 0.3), a.y + 1.6, a.z + r[1] * e * (a.w / 2 - 0.3), 22, 5, 2.4); } }
      const e = C.end.goal, f = [-Math.sin(e.yaw), -Math.cos(e.yaw)], dx = w.p[0] - e.x, dz = w.p[2] - e.z, al = dx * f[0] + dz * f[1], sd = dx * -f[1] + dz * f[0]; if (al > -3.4 && al < 3 && Math.abs(sd) < 1.7 && w.grounded && !w.flat && Math.abs(w.p[1] - e.y) < 2.5 && !G.wipeDir) finish();
      /* falling */
      const below = w.p[1] - Phys.R - G.lastY; if (!w.grounded && w.v[1] < -5 && below < -1.5) { if (!G.fallT && !G.wipeDir) { if (!groundBelow(C.solids, w.p[0], w.p[1], w.p[2])) { G.fallT = 0.001; snd.fall(); } } } else if (w.grounded) G.fallT = 0;
      if (G.fallT) G.fallT += dt;
      if (w.flat) { G.flatT += dt; if (G.flatT > 0.95 && !G.wipeDir) { G.falls++; wipe(() => { place(G.cp); snd.spawn(); }); } }
      else if (w.p[1] < C.parts[G.cp].kill && !G.wipeDir) { G.falls++; snd.poof(); fx.splash(w.p[0], w.p[1] - 1, w.p[2]); wipe(() => { place(G.cp); snd.spawn(); }); }
    }
    if (G.mode === 'finish') { const e = C.end.goal, r = [Math.cos(e.yaw), -Math.sin(e.yaw)], b = [Math.sin(e.yaw), Math.cos(e.yaw)]; if (G.endT > 0.25 && G.endT < 6 && Math.random() < dt * 5) { const s = Math.random() < 0.5 ? -1 : 1; fx.party(e.x + r[0] * s * 3 + b[0] * 1.2, e.y + 0.4, e.z + r[1] * s * 3 + b[1] * 1.2, 26, 9, 3); } if (G.endT > 1.7 && document.body.dataset.mode !== 'finish') { show('finish'); $('rank').focus({ preventScroll: true }); } }
    if (G.toastT > 0 && G.mode === 'play') { G.toastT -= dt; if (G.toastT <= 0) el.toast.classList.remove('on'); }
    if (G.wipeDir) { G.wipe += G.wipeDir * dt / (G.wipeDir < 0 ? 0.38 : 0.46); if (G.wipe <= 0 && G.wipeDir < 0) { G.wipe = 0; G.wipeDir = 1; const fn = G.wipeDone; G.wipeDone = null; const p = fn && fn();
      if (p && p.then) { G.busy = true; G.wipeDir = 0; p.catch(e => { console.error(e); stop('Something went wrong while loading. Reload the page to try again.'); document.body.classList.remove('ready'); show('load'); G.mode = 'lost'; }).then(() => { G.busy = false; G.wipeDir = 1; last = 0; const n = G.queue; G.queue = null; if (n) travel(...n); else if (G.go) start(); }); } } else if (G.wipe >= 1 && G.wipeDir > 0) { G.wipe = 1; G.wipeDir = 0; } }
    snd.roll(live && G.mode !== 'title' ? w.speed : 0, w.grounded, G.mode === 'title' ? 1 : Math.hypot(...w.v)); snd.tune();
  }

  /* ---------------- pictures ---------------- */
  function pictures(dt) {
    const T = G.t;
    wheel.position.set(w.p[0], w.p[1], w.p[2]); wheel.rotation.set(0, w.yaw, -w.lean, 'YXZ'); wheel.userData.spin.rotation.x = -w.ang;
    /* mood of the rider */
    mood.fall = G.fallT > 0; mood.cheer = G.mode === 'finish' && G.endT > 0.5; mood.calm = G.mode === 'title'; mood.look = null; mood.face = undefined; mood.wave = false;
    if (G.mode === 'title') { mood.face = Math.PI * 0.90; mood.look = lookAt.copy(camera.position); mood.wave = Math.sin(T * 0.55) > -0.25; }
    else if (G.mode === 'finish') { mood.face = G.endT > 0.35 ? Math.PI : undefined; if (G.endT > 0.6) mood.look = lookAt.copy(camera.position); }
    else if (mouse.st.idle > 4.5) { mood.face = Math.PI * 0.94; mood.look = lookAt.copy(camera.position); mood.wave = mouse.st.idle % 7 > 5; }
    mouse.root.scale.setScalar(1); mouse.update(dt, w, mood); { const k = w.flat ? 1 - Math.exp(-(G.flatT + 0.02) * 26) : 0; wheel.scale.set(1 + k * 0.5, 1 - k * 0.62, 1 + k * 0.25); if (k) { mouse.root.scale.set(1 + k * 0.45, 1 - k * 0.72, 1 + k * 0.45); mouse.root.position.y -= k * 0.42; mouse.root.updateMatrixWorld(true); } }
    world.update(dt, T, w); fx.update(dt, T);
    /* landing ring */
    const gr = w.grounded || G.mode !== 'play' ? null : groundBelow(C.solids, w.p[0], w.p[1], w.p[2]), k = fx.ring.material.uniforms.k; const h = gr ? w.p[1] - Phys.R - gr.y : 0;
    k.value += ((gr && h > 0.25 ? 1 : 0) - k.value) * Math.min(1, dt * 14); fx.ring.visible = k.value > 0.02; if (gr) { fx.ring.position.set(w.p[0], gr.y + 0.012, w.p[2]); fx.ring.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), tgt.set(...gr.n)); fx.ring.material.uniforms.s.value = clamp(h / 2.2, 0, 1); }

    /* camera */
    const asp = innerWidth / Math.max(1, innerHeight), sp = Math.hypot(w.v[0], w.v[2]); let base = 55; if (asp < 1.25) base = Math.min(80, 2 * Math.atan(Math.tan(33.5 * Math.PI / 180) / asp) * 180 / Math.PI);
    if (G.mode === 'title') {
      /* stand far enough back that wheel and mouse fit above the panel */
      const a = w.yaw + Math.sin(T * 0.16) * 0.22 + 0.34, wide = asp > 1.05, free = 1 - clamp(($('title').offsetHeight + 12) / Math.max(1, innerHeight), 0, 0.72), fv = base * 0.88, d = Math.max(wide ? 4.5 : 5.6, 2.5 / (2 * Math.tan(fv * Math.PI / 360) * free * 0.80)); camera.position.set(w.p[0] + Math.sin(a) * d, w.p[1] + 0.75 + d * 0.085 + Math.sin(T * 0.21) * 0.10, w.p[2] + Math.cos(a) * d); const rx = Math.cos(a), rz = -Math.sin(a), sh = wide ? -0.20 : 0; cam.look.set(w.p[0] + rx * sh, w.p[1] + 0.50, w.p[2] + rz * sh); cam.fov += (fv - cam.fov) * Math.min(1, dt * 6);
      cam.yaw = w.yaw; cam.fx = w.p[0]; cam.fy = w.p[1]; cam.fz = w.p[2];
    } else {
      const fin = G.mode === 'finish' ? sstep(0.2, 2.0, G.endT) : 0;
      if (cam.hold > 0) cam.hold -= dt; else if (!drag) { const k = Math.exp(-dt * (sp > 1 ? 2.6 : 0.5)); cam.ox *= k; cam.oy *= k; }
      cam.yaw += angDiff(G.mode === 'finish' ? C.end.goal.yaw : w.yaw, cam.yaw) * (1 - Math.exp(-dt * (w.grounded ? 3.6 : 2.4)));
      const f = 1 - Math.exp(-dt * 16); cam.fx += (w.p[0] - cam.fx) * f; cam.fz += (w.p[2] - cam.fz) * f;
      const fy = Math.max(w.p[1], G.lastY - (G.fallT ? 1.2 : 3)); cam.fy += (fy - cam.fy) * (1 - Math.exp(-dt * (w.grounded ? 8 : fy < cam.fy ? 5 : 3.4)));
      cam.vy += ((w.grounded ? w.v[1] : clamp(w.v[1], -8, 2)) - cam.vy) * (1 - Math.exp(-dt * 3));
      const bo = C.boulder, chase = bo && bo.on && !bo.fall ? clamp((9.6 - bo.near) / 3.8, 0, 1) : 0; cam.up = (cam.up || 0) + (chase - (cam.up || 0)) * (1 - Math.exp(-dt * 4));
      const free = fin ? 1 - clamp(($('finish').firstElementChild.offsetHeight + 12) / Math.max(1, innerHeight), 0, 0.74) : 1, back = fin ? Math.max(7.4, 2.7 / (2 * Math.tan(cam.fov * Math.PI / 360) * free * 0.84)) : 0;
      const a = cam.yaw + cam.ox, port = asp < 0.85 ? 1 : 0, d = mix(4.55 + Math.min(sp, 16) * 0.085 + port * 0.5, back, fin), el_ = clamp(0.445 + cam.oy + port * 0.10 - fin * 0.30 + cam.up * 0.60, 0.02, 1.35);
      tgt.set(cam.fx, cam.fy, cam.fz); const cx = Math.sin(a) * Math.cos(el_) * d, cz = Math.cos(a) * Math.cos(el_) * d; camera.position.set(tgt.x + cx, tgt.y + 0.30 + Math.sin(el_) * d - cam.vy * 0.05, tgt.z + cz);
      const ah = mix(2.7, 0.0, fin) * Math.max(0, Math.cos(cam.ox)); cam.look.set(tgt.x - Math.sin(cam.yaw) * ah, mix(tgt.y + 0.62 + cam.vy * 0.17, tgt.y + 0.52, fin), tgt.z - Math.cos(cam.yaw) * ah);
      if (G.fallT) { // look straight down the hole it fell through, so no deck gets in the way
        const k = sstep(0, 0.55, G.fallT), b = 1.5; camera.position.lerp(tmp.set(w.p[0] + Math.sin(a) * b, G.lastY + 4.4, w.p[2] + Math.cos(a) * b), k); cam.look.lerp(tmp.set(w.p[0], w.p[1] + 0.5, w.p[2]), k); }
      if (cam.blend < 1) { cam.blend = Math.min(1, cam.blend + dt / 1.1); const k = sstep(0, 1, cam.blend); camera.position.lerpVectors(cam.from, tmp.copy(camera.position), k); cam.look.lerpVectors(cam.fromT, tmp.copy(cam.look), k); }
      cam.fov += (base + (calm ? 0 : clamp(sp - 6, 0, 12) * 1.15) - fin * 8 - cam.fov) * Math.min(1, dt * 4);
    }
    cam.shake *= Math.exp(-dt * 7); if (cam.shake > 0.004) { camera.position.x += Math.sin(T * 71) * cam.shake * 0.12; camera.position.y += Math.sin(T * 83 + 1) * cam.shake * 0.16; }
    camera.up.set(0, 1, 0); camera.lookAt(cam.look); cam.tilt += ((G.mode === 'play' && !calm ? -w.lean * 0.055 : 0) - cam.tilt) * Math.min(1, dt * 5); camera.rotateZ(cam.tilt);
    { const b = G.mode === 'title' ? $('title') : document.body.dataset.mode === 'finish' ? $('finish').firstElementChild : null, want = b ? clamp((b.offsetHeight + 12) / Math.max(1, innerHeight) * 0.50, 0, 0.37) : 0; cam.lift = cam.lift === undefined ? want : cam.lift + (want - cam.lift) * Math.min(1, dt * 4); if (cam.lift > 0.001) camera.setViewOffset(1, 1, 0, cam.lift, 1, 1); else camera.clearViewOffset(); }
    camera.fov = cam.fov; camera.aspect = g.W / g.H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    g.aimSun(tmp.set(w.p[0] - Math.sin(cam.yaw) * 6, w.p[1], w.p[2] - Math.cos(cam.yaw) * 6));
    if (!calm) { const v = lib.clouds.weather(dt, cam.yaw); if (v) snd.thunder(v); }
    fx.drift(dt, T, camera, g.H, C.push * C.lee[0] * 0.7, C.push * C.lee[1] * 0.7);
    /* wipe and speed blur */
    const U = g.uFin; U.time.value = T; const bl = calm || G.mode !== 'play' ? 0 : clamp((sp - 8.5) / 9, 0, 1) * 0.075; U.blur.value += (bl - U.blur.value) * Math.min(1, dt * 4); if (U.blur.value < 0.002) U.blur.value = 0;
    if (G.wipeDir || G.wipe < 1) { ndc.set(w.p[0], w.p[1] + 0.5, w.p[2]).project(camera); U.iris.value.set(clamp(ndc.x * 0.5 + 0.5, 0.15, 0.85), clamp(ndc.y * 0.5 + 0.5, 0.15, 0.85), G.wipe <= 0 ? -0.2 : 1.5 * Math.pow(G.wipe, 1.6)); } else U.iris.value.z = 2;
    hud();
    const h1 = G.mode === 'play' && G.cp === 0 && !G.busy; $('keys').classList.toggle('on', h1 && !(G.used.f && G.used.s && G.used.j)); $('k1').classList.toggle('ok', !!G.used.f); $('k2').classList.toggle('ok', !!G.used.s); $('k3').classList.toggle('ok', !!G.used.j);
  }

  /* ---------------- size and speed ---------------- */
  let scale = 1, lw = 0, lh = 0;
  function resize(force) {
    const cw = Math.max(1, canvas.clientWidth), ch = Math.max(1, canvas.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt(q.px * scale / (cw * ch * dpr * dpr))), W = Math.max(2, Math.round(cw * dpr * k)), H = Math.max(2, Math.round(ch * dpr * k));
    if (!force && W === lw && H === lh) return; lw = W; lh = H; g.renderer.setPixelRatio(1); g.renderer.setSize(W, H, false); g.size(W, H, q);
  }
  new ResizeObserver(() => resize()).observe(canvas);
  /* drop detail when the machine struggles; put it back if that made no difference */
  const base = Object.assign({}, q); let avg = 16.7, since = 0, drops = 0, first = 0, settled = false;
  function pace(ms) {
    if (settled || window.__keep) return; avg += (ms - avg) * 0.06; since += ms;
    if (avg > 22 && since > 1400) {
      if (!drops) first = avg; else if (drops >= 3 && avg > first * 0.93) { settled = true; scale = 1; Object.assign(q, base); lib.clouds.U.steps.value = q.steps; return resize(true); }
      drops++; since = 0; if (scale > 0.5) scale *= 0.70; else if (q.ao) q.ao = false; else if (lib.clouds.U.steps.value > 22) { lib.clouds.U.steps.value = 22; q.cloud = 0.28; } else if (q.msaa) q.msaa = 0; else if (scale > 0.2) scale *= 0.75; else settled = true; resize(true);
    } else if (avg < 13.5 && since > 8000 && scale < 1 && drops < 3) { since = 0; scale = Math.min(1, scale * 1.25); resize(true); }
  }
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame); const raw = last ? ts - last : 16.7; last = ts; if (G.busy === true || !world || G.mode === 'pause' && !G.wipeDir) { snd.tune(); return; }
    const dt = clamp(raw / 1000, 0.001, 0.05); tick(dt); pictures(dt); g.render(q, lib.clouds); if (raw < 250) pace(raw);
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); G.mode = 'lost'; document.body.classList.remove('ready'); show('load'); stop('The graphics were interrupted. Reload the page to carry on.'); });

  /* ---------------- go ---------------- */
  resize(true); bar(0.80, 'Fluffing the clouds'); await breathe();
  /* carry on after an update of the page, or open where you were last time */
  const old = saved && (saved.v === 1 || saved.v === 2) && saved.playing ? saved : null, lastLv = LEVELS.findIndex(l => l.id === (old && old.v === 2 ? old.level : old ? 'cheddar' : store.get('level', 'cheddar')));
  await load(Math.max(0, lastLv), old && old.seed || 0, !!(old && old.seed)); bar(0.96, 'Ready'); await breathe();
  if (old) { G.cp = clamp(old.cp | 0, 0, C.parts.length - 1); G.time = +old.time || 0; G.falls = old.falls | 0; (old.got || []).forEach(i => { if (C.crumbs[i]) C.crumbs[i].got = true; }); G.crumbs = C.crumbs.filter(c => c.got).length; C.gates.forEach(a => { a.on = a.i <= G.cp; }); place(G.cp, 0); $('play').textContent = 'Keep rolling'; hud(true); }
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ v: 2, level: LEVELS[G.level].id, seed: G.seed, playing: G.mode !== 'title' && G.mode !== 'finish', cp: G.cp, time: G.time, falls: G.falls, got: C.crumbs.filter(c => c.got).map(c => c.id) }));
  bar(1); show('title'); cam.lift = undefined; for (let i = 0; i < 90; i++) pictures(1 / 60); g.render(q, lib.clouds); document.body.classList.add('ready'); board.flush();
  /* handle for poking at the game from the console */
  window.rind = { Phys, G, w, g, q, cam, inp, tick, pictures, start, place, finish, load, travel, lib, mouse, fx, snd, board, resize, makeBot, get C() { return C; }, get world() { return world; }, step(dt, n = 1) { for (let i = 0; i < n; i++) { tick(dt); pictures(dt); } }, draw() { g.render(q, lib.clouds); } };
  if (!window.__manual) requestAnimationFrame(frame);
}
{ const go = d => boot(d).catch(e => { console.error(e); $('stage').textContent = 'Something went wrong while loading. Reload the page to try again.'; $('load').classList.add('bad'); });
  const h = window.claude && window.claude.hot; h && h.ready ? h.ready(go) : go(h && h.data || {}); }
