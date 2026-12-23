/* ------------------------------------------------------------------ *
 *  THE ROBOT RIDER - presses only what a player can press.
 *  It proves that courses can be finished: in the tests, and before
 *  every Lucky Dip is handed to the player.
 *  skill 1 has steady hands, skill 0 wobbles all over the place.
 * ------------------------------------------------------------------ */
function makeBot(P, C, opt = {}) {
  const skill = opt.skill === undefined ? 1 : opt.skill, rnd = opt.rnd || Math.random, nav = C.nav, clamp = P.clamp;
  const B = { i: 0, jumpT: 0, noise: 0, nT: 0 };
  const posOf = (n, later = 0) => { let { x, y, z } = n; const it = n.ride; if (it) { const o = Math.sin((C.t + later) * 2 * Math.PI / it.period + it.phase) * it.amp; x += it.d[0] * o; y += it.d[1] * o; z += it.d[2] * o; } return [x, y, z]; };
  const airtime = (dy, gk = 1) => { const g = P.G * gk, q = P.JUMP * P.JUMP - 2 * g * dy; return q < 0 ? 0 : (P.JUMP + Math.sqrt(q)) / g; };
  /* start again from the nearest note ahead */
  B.reset = w => { let bi = 0, bd = 1e9; nav.forEach((n, i) => { const p = posOf(n), d = Math.hypot(p[0] - w.p[0], (p[1] - w.p[1]) * 2, p[2] - w.p[2]); if (d < bd) { bd = d; bi = i; } }); B.i = Math.min(nav.length - 1, bi + 1); B.jumpT = 0; };

  B.drive = (w, inp, dt) => {
    const n = nav[B.i]; if (!n) { inp.thr = inp.steer = 0; return; }
    const nx = nav[B.i + 1], f = [-Math.sin(w.yaw), -Math.cos(w.yaw)], r = [Math.cos(w.yaw), -Math.sin(w.yaw)], k = n.item && n.item.kind, sp = w.speed;
    let tgt = posOf(n), want = 8.5, jump = false, hop = false;

    if (n.jump && nx) {
      let np = posOf(nx); const gk = n.gk || 1, d0 = Math.hypot(tgt[0] - w.p[0], tgt[2] - w.p[2]);
      let dy = np[1] - tgt[1], T = airtime(Math.max(-2, dy), gk) || 0.7; const eta = d0 / Math.max(3.5, sp) + T;
      if (nx.ride) { np = posOf(nx, eta); dy = np[1] - tgt[1]; T = airtime(dy, gk); }                    // aim where the lift will be
      const pv = nav[B.i - 1] || n, pp = posOf(pv); let ax = tgt[0] - pp[0], az = tgt[2] - pp[2]; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
      const dir = [np[0] - tgt[0], np[2] - tgt[2]], side = dir[0] * -az + dir[1] * ax, along = dir[0] * ax + dir[1] * az;
      const room = n.item && n.item.w ? Math.max(0, n.item.w / 2 - 0.9) : 1, sh = clamp(side * 0.8, -room, room);
      tgt = [tgt[0] - az * sh, tgt[1], tgt[2] + ax * sh];
      const need = Math.max(0.3, along - 1 + 0.25) / Math.max(0.35, T);
      want = Math.min(9.3, need * (gk < 1 ? 1.08 : 1.18) + (gk < 1 ? 0.5 : 1.6)); if (k === 'ramp') want = 20; if (k === 'blink') want = Math.max(want, 6.2); if (n.item && n.item.chain) want = Math.max(want, 7.4);
      let hold = nx.ride && (dy > 0.95 || Math.abs(side) > room + 1.9);
      if (n.wave) { const a = n.wave.at(C.t + eta); hold = !(a > 0.015 && a < n.wave.duty * 0.42); }                             // catch the wave as it brightens
      else if (nx.item && nx.item.kind === 'blink' && k === 'blink') { const a = nx.item.at(C.t + Math.max(0.05, T)); if (a > nx.item.duty && n.item.duty - n.item.at(C.t) > 0.16) hold = true; }
      const togo = (tgt[0] - w.p[0]) * ax + (tgt[2] - w.p[2]) * az;
      if (hold && togo < 3.6) want = togo < 2.4 ? -1.5 : 0;
      if (!hold && togo < Math.max(0.12, sp * 0.035) && w.grounded) jump = true;
      if (!hold && w.coyote > 0 && !w.grounded && togo < 0.1) jump = true;
      if (jump && sp < need * 0.8 && togo > -0.05 && sp < 2) { jump = false; want = -3; }
    } else if (n.launch) want = k === 'toast' ? 3.2 : 6;
    else if (nx && !n.end) {
      const p1 = posOf(nx), a1 = Math.atan2(tgt[0] - w.p[0], tgt[2] - w.p[2]), a2 = Math.atan2(p1[0] - tgt[0], p1[2] - tgt[2]), turn = Math.abs(((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (turn > 0.35) want = Math.min(want, 3.2 + Math.hypot(tgt[0] - w.p[0], tgt[2] - w.p[2]) * 0.8);
    }
    if (n.slow) want = Math.min(want, 4.6);
    if (k === 'beam') want = Math.min(want, 4.6);
    if (k === 'slat' && n.item.pitch) want = Math.min(want, 5.2);
    if (k === 'susan' && !n.jump) want = Math.min(want, 5);
    if (n.item && n.item.skin && k !== 'ramp') want = Math.min(want, n.jump ? 7 : 6);
    if (k === 'ramp' && !n.end && !(n.item.pitch > 0 && n.item.l > 10)) want = 20;
    if (n.end) want = 5;

    /* moving things in the way */
    if (w.grounded) for (const h of C.hazards) {
      const dx = h.x - w.p[0], dz = h.z - w.p[2], d = dx * f[0] + dz * f[1];
      if (d < -1 || d > 9 || Math.abs(h.kind === 'swing' ? h.host.y - w.p[1] : h.y - w.p[1]) > 2.6) continue;
      if (h.kind === 'swing') {
        if (d < 0.5) continue; const v = Math.max(sp, 3), t0 = (d - 1.2) / v, t1 = (d + 1.2) / v; let hit = false;
        for (let q = 0; q <= 5; q++) { const p = h.pos(C.t + t0 + (t1 - t0) * q / 5), along = d, lat = (p[0] - w.p[0]) * r[0] + (p[2] - w.p[2]) * r[1]; if (Math.abs(lat) < 1.4) hit = true; }
        if (hit) want = d < 2.3 ? -2 : Math.min(want, (d - 1.9) * 1.5);
      } else {
        const p = h.pos(C.t), p2 = h.pos(C.t + 0.1); if (!p || !p2) continue;
        const D = (p[0] - w.p[0]) * f[0] + (p[2] - w.p[2]) * f[1], D2 = (p2[0] - w.p[0] - w.v[0] * 0.1) * f[0] + (p2[2] - w.p[2] - w.v[2] * 0.1) * f[1], lat = (p[0] - w.p[0]) * r[0] + (p[2] - w.p[2]) * r[1], close = (D - D2) / 0.1;
        if (D < 0.2 || Math.abs(lat) > (h.kind === 'ball' ? 1.15 : h.hl + 0.7)) continue;
        const ttc = (D - P.R - h.r) / Math.max(0.5, close);
        if (close > 2.6 && ttc < 0.24) hop = true; else if (close <= 2.6 && D < 2.4) want = Math.min(want, 2);
      }
    }

    /* on to the next note? */
    const dx = tgt[0] - w.p[0], dz = tgt[2] - w.p[2], dist = Math.hypot(dx, dz), fast = Math.max(1, sp * 0.09);
    if (jump && w.coyote > 0) { inp.jumpHit = true; B.i++; B.jumpT = 0.5; }
    else if (!n.jump && dist < (k === 'beam' ? 0.7 : fast) && B.i < nav.length - 1) B.i++;
    else if (!n.jump && dist < 3 && dx * f[0] + dz * f[1] < -0.2 && B.i < nav.length - 1) B.i++;
    else if (hop && w.coyote > 0 && B.jumpT <= 0) { inp.jumpHit = true; B.jumpT = 0.4; }
    B.jumpT -= dt; inp.jump = B.jumpT > 0;

    let e = Math.atan2(dx * r[0] + dz * r[1], dx * f[0] + dz * f[1]);
    if (w.grounded && w.ground && w.ground.grip) { const sv = w.v[0] * r[0] + w.v[2] * r[1]; e -= clamp(sv * 0.16, -0.5, 0.5); }     // counter the slide on ice and butter
    if (!w.grounded && C.push) e -= C.push * 0.03;
    B.nT -= dt; if (B.nT <= 0) { B.nT = 0.25; B.noise = (rnd() - 0.5) * 2 * (1 - skill); }
    if (Math.abs(e) > 1.2) want = Math.min(want, 1.2);
    inp.steer = clamp(e * 2.6 - w.lean * 0.5 + B.noise, -1, 1);
    let err = want - sp;
    if (!w.grounded && w.air > 0.06) {                                 // steer the fall onto the target instead of holding a speed
      const g = P.G * (w.gk || 1), h = w.p[1] - P.R - tgt[1], q = w.v[1] * w.v[1] + 2 * g * h, T = q > 0 ? (w.v[1] + Math.sqrt(q)) / g : 0;
      err = clamp((dist + 0.6 - sp * T) * 0.6, -1, 1);
    }
    inp.thr = clamp(err * 1.4, -1, 1); if (Math.abs(inp.thr) < 0.08) inp.thr = 0;
  };
  return B;
}

/* one whole ride at full speed, no pictures. Same rules as the game. */
function testRide(P, C, opt = {}) {
  let s = (opt.seed || 1) * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const { skill = 1, limit = 300, maxFalls = 40 } = opt, DT = 1 / 240, w = P.makeWheel(), inp = { thr: 0, steer: 0, jump: false, jumpHit: false }, ev = w.ev, bot = makeBot(P, C, { skill, rnd });
  const falls = [], splits = [0], got = new Set(); let cp = 0, t = 0; C.t = (opt.seed || 1) * 0.37; C.cp = 0;
  const spawn = () => { const g = C.gates.find(x => x.i === cp); Object.assign(w, { p: [g.x, g.y + P.R + 0.1, g.z], v: [0, 0, 0], yaw: g.yaw, spin: 0, lean: 0, leanV: 0, noControl: 0, flat: false, gk: 1, jumping: false }); C.reset(); bot.reset(w); };
  spawn(); bot.i = 0;
  const e = C.end.goal, done = () => Math.hypot(e.x - w.p[0], e.z - w.p[2]) < 1.8 && Math.abs(w.p[1] - e.y) < 2; let flat = 0, ok = false;
  for (let n = 0; n < limit / DT; n++) {
    if (n % 4 === 0) bot.drive(w, inp, 1 / 60);
    P.step(w, inp, DT, C.solids); C.update(DT, w, ev); ev.length = 0; t += DT;
    if (n % 8 === 0) {
      for (const g of C.gates) if (g.i > cp && Math.hypot(g.x - w.p[0], g.z - w.p[2]) < g.w / 2 && Math.abs(w.p[1] - g.y) < 2) { cp = g.i; C.cp = cp; splits[cp] = t; }
      for (const c of C.crumbs) if (!got.has(c.id)) { const o = c.ride ? c.ride.off : 0, d = c.ride ? c.ride.d : [0, 0, 0], X = c.x + d[0] * o - w.p[0], Y = c.y + d[1] * o - w.p[1] - 0.35, Z = c.z + d[2] * o - w.p[2]; if (X * X + Z * Z < 0.85 && Math.abs(Y) < 1.45) got.add(c.id); }
    }
    flat = w.flat ? flat + DT : 0;
    if (w.p[1] < C.parts[cp].kill || flat > 0.9) { falls.push({ part: cp, name: C.parts[cp].name, t, why: flat > 0.9 ? 'flattened' : (nav => nav && nav.item ? nav.item.kind : '')(C.nav[Math.max(0, bot.i - 1)]) }); if (falls.length > maxFalls) break; spawn(); flat = 0; }
    if (done()) { ok = true; break; }
  }
  C.reset(); C.t = 0; C.cp = undefined;
  return { done: ok, t, falls, splits, crumbs: got.size, stuck: C.parts[cp].name };
}
if (typeof module !== 'undefined') module.exports = { makeBot, testRide };
