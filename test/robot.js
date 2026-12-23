// A robot rider that only presses the same keys a player has.
function makeBot(P, C, opt = {}) {
  const skill = opt.skill ?? 1, rnd = opt.rnd || Math.random;
  const B = { i: 1, state: 'run', jumpT: 0, noise: 0, nT: 0 };
  const posOf = (n, tAhead = 0) => {
    const it = n.ride || null; let x = n.x, y = n.y, z = n.z;
    if (it) { const o = Math.sin((C.t + tAhead) * 2 * Math.PI / it.period + it.phase) * it.amp; x += it.d[0] * o; y += it.d[1] * o; z += it.d[2] * o; }
    return [x, y, z];
  };
  B.reset = w => { // nearest nav node ahead
    let bi = 0, bd = 1e9; C.nav.forEach((n, i) => { const p = posOf(n); const d = Math.hypot(p[0] - w.p[0], (p[1] - w.p[1]) * 2, p[2] - w.p[2]); if (d < bd) { bd = d; bi = i; } });
    B.i = Math.min(C.nav.length - 1, bi + 1); B.state = 'run';
  };
  B.drive = (w, inp, dt) => {
    let n = C.nav[B.i]; if (!n) { inp.thr = 0; inp.steer = 0; return; }
    const nx = C.nav[B.i + 1];
    const f = [-Math.sin(w.yaw), -Math.cos(w.yaw)], r = [Math.cos(w.yaw), -Math.sin(w.yaw)];
    let tgt = posOf(n), want = 8.5, jump = false;
    const flight = dy => { const q = P.JUMP * P.JUMP - 2 * P.G * dy; return q < 0 ? 0 : (P.JUMP + Math.sqrt(q)) / P.G; };
    if (n.jump && nx) {
      let np = posOf(nx); const d0 = Math.hypot(tgt[0] - w.p[0], tgt[2] - w.p[2]);
      let dy = np[1] - tgt[1], T = flight(Math.max(-2, dy)) || 0.7;
      if (nx.ride) { // aim where the lift will be
        const eta = d0 / Math.max(3.5, w.speed) + T; np = posOf(nx, eta); dy = np[1] - tgt[1]; T = flight(dy);
        const base = posOf(nx, 0);
      }
      const dir = [np[0] - tgt[0], np[2] - tgt[2]], gd = Math.hypot(dir[0], dir[1]);
      /* shift take-off point sideways toward the landing */
      const pv = C.nav[B.i - 1] || n; let ax = tgt[0] - posOf(pv)[0], az = tgt[2] - posOf(pv)[2]; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
      const side = dir[0] * -az + dir[1] * ax, along = dir[0] * ax + dir[1] * az;
      const room = n.item && n.item.w ? Math.max(0, n.item.w / 2 - 0.9) : (n.item && n.item.r ? 1 : 1);
      const sh = P.clamp(side * 0.8, -room, room);
      tgt = [tgt[0] - az * sh, tgt[1], tgt[2] + ax * sh];
      const need = Math.max(0.3, along - 1 + 0.25) / Math.max(0.35, T);
      want = Math.min(9.3, need * 1.18 + 1.6);
      if (n.item && n.item.kind === 'ramp') want = 20;
      const hold = nx.ride && (dy > 0.95 || Math.abs(side) > room + 1.9);
      const dAlong = (tgt[0] - w.p[0]) * ax + (tgt[2] - w.p[2]) * az;
      if (hold && dAlong < 3.6) want = dAlong < 2.4 ? -1.5 : 0;
      if (!hold && dAlong < Math.max(0.12, w.speed * 0.035) && w.grounded) { jump = true; }
      if (!hold && w.coyote > 0 && !w.grounded && dAlong < 0.1) jump = true;
      if (jump && w.speed < need * 0.8 && dAlong > -0.05 && w.speed < 2) { jump = false; want = -3; }
    } else if (n.launch) { want = 6; }
    else if (nx && !n.end) {
      const p1 = posOf(nx), a1 = Math.atan2(tgt[0] - w.p[0], tgt[2] - w.p[2]), a2 = Math.atan2(p1[0] - tgt[0], p1[2] - tgt[2]);
      let turn = Math.abs(((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const d = Math.hypot(tgt[0] - w.p[0], tgt[2] - w.p[2]);
      if (turn > 0.35) want = Math.min(want, 3.2 + d * 0.8);
    }
    if (n.slow) want = Math.min(want, 4.6);
    const k = n.item && n.item.kind;
    if (k === 'beam') want = Math.min(want, 4.6);
    if (k === 'susan' && !n.jump) want = Math.min(want, 5);
    if (k === 'ramp' && !n.end) want = 20;
    if (n.end) want = 5;
    /* pass the node */
    const dx = tgt[0] - w.p[0], dz = tgt[2] - w.p[2], dist = Math.hypot(dx, dz);
    if (jump && w.coyote > 0) { inp.jumpHit = true; inp.jump = true; B.i++; B.jumpT = 0.5; }
    else if (!n.jump && dist < (k === 'beam' ? 0.7 : 1.0) && B.i < C.nav.length - 1) B.i++;
    else if (!n.jump && dist < 3 && dx * f[0] + dz * f[1] < -0.2 && B.i < C.nav.length - 1) B.i++;
    B.jumpT -= dt; inp.jump = B.jumpT > 0;
    let e = Math.atan2(dx * r[0] + dz * r[1], dx * f[0] + dz * f[1]);
    B.nT -= dt; if (B.nT <= 0) { B.nT = 0.25; B.noise = (rnd() - 0.5) * 2 * (1 - skill); }
    if (Math.abs(e) > 1.2) want = Math.min(want, 1.2);
    inp.steer = P.clamp(e * 2.6 - (w.lean) * 0.5 + B.noise, -1, 1);
    let err = want - w.speed;
    if (!w.grounded && w.air > 0.06) { // steer the fall onto the target instead of holding a speed
      const h = w.p[1] - P.R - tgt[1], q = w.v[1] * w.v[1] + 2 * P.G * h, T = q > 0 ? (w.v[1] + Math.sqrt(q)) / P.G : 0;
      const miss = dist + 0.6 - w.speed * T; err = P.clamp(miss * 0.6, -1, 1);
    }
    inp.thr = P.clamp(err * 1.4, -1, 1); if (Math.abs(inp.thr) < 0.08) inp.thr = 0;
  };
  return B;
}
if (typeof module !== 'undefined') module.exports = { makeBot };
