/* ------------------------------------------------------------------ *
 *  THE COURSE - a cheeseboard picnic above the clouds.
 *  A small builder walks a cursor along the route and drops decks.
 *  Everything that moves is updated in Course.update().
 * ------------------------------------------------------------------ */
function buildCourse(P) {
  const LAUNCH = { f: 14.5, u: 12 };      // what the big mousetrap does to you
  const items = [], solids = [], gates = [], crumbs = [], nav = [], parts = [], props = [];
  const cur = { x: 0, y: 0, z: 0, yaw: 0 };
  let part = -1, last = null;
  const F = yaw => [-Math.sin(yaw), -Math.cos(yaw)], S = yaw => [Math.cos(yaw), -Math.sin(yaw)];
  const go = (f, s = 0, up = 0) => { const a = F(cur.yaw), b = S(cur.yaw); cur.x += a[0] * f + b[0] * s; cur.z += a[1] * f + b[1] * s; cur.y += up; };
  const at = (f, s = 0, up = 0) => { const a = F(cur.yaw), b = S(cur.yaw); return [cur.x + a[0] * f + b[0] * s, cur.y + up, cur.z + a[1] * f + b[1] * s]; };

  function add(it) {
    it.part = part; it.id = items.length;
    items.push(it);
    if (it.col) { it.col.own = it; solids.push(it.col); }
    last = it;
    return it;
  }
  function node(p, o = {}) { nav.push(Object.assign({ x: p[0], y: p[1], z: p[2], part, item: last }, o)); }

  /* flat or sloped plank deck. gap, dx, dy are measured from the end of the previous one */
  function deck(w, l, o = {}) {
    const { gap = 0, dx = 0, dy = 0, pitch = 0, trim = part % 5, kind = 'deck', turn = 0, quiet = false } = o;
    if (nav.length && gap > 0.95) nav[nav.length - 1].jump = true;
    else if (nav.length && dy > 0.12) nav[nav.length - 1].jump = true;
    go(gap, dx, dy);
    cur.yaw += turn;
    const c = Math.cos(pitch), s = Math.sin(pitch), h = 0.3;
    const mid = at(l / 2 * c, 0, l / 2 * s);
    /* collider sits just under the surface */
    const up = [Math.sin(cur.yaw) * s, c, Math.cos(cur.yaw) * s];
    const it = add({ kind, x: mid[0], y: mid[1], z: mid[2], yaw: cur.yaw, pitch, w, l, trim,
      col: P.box(mid[0] - up[0] * h, mid[1] - up[1] * h, mid[2] - up[2] * h, w / 2, h, l / 2, cur.yaw, pitch) });
    if (!quiet) { node(at(Math.min(1, l * 0.3) * c, 0, Math.min(1, l * 0.3) * s)); node(at((l - 0.25) * c, 0, (l - 0.25) * s)); }
    go(l * c, 0, l * s);
    return it;
  }
  /* leave the last deck by its side: 1 = left, -1 = right */
  function corner(dir) {
    const it = last;
    nav.pop();
    node([it.x, it.y, it.z], { slow: true });
    cur.x = it.x; cur.y = it.y; cur.z = it.z;
    cur.yaw += dir * Math.PI / 2;
    go(it.w / 2);
    node(at(-0.25));
  }
  function round(r, o = {}) {
    const { gap = 0, dx = 0, dy = 0, spin = 0, trim = part % 5, kind = 'round' } = o;
    if (nav.length && (gap > 0.95 || dy > 0.12)) nav[nav.length - 1].jump = true;
    go(gap, dx, dy);
    const mid = at(r);
    const it = add({ kind, x: mid[0], y: mid[1], z: mid[2], yaw: cur.yaw, r, trim, spin, a: 0, col: P.cyl(mid[0], mid[1] - 0.3, mid[2], r, 0.3) });
    node(at(1)); node(at(2 * r - 0.3));
    go(2 * r);
    return it;
  }
  function gate(name, tip, o = {}) {
    part++;
    parts.push({ name, tip });
    const back = o.back === undefined ? 1.6 : o.back;
    return { place(it) {
      const f = F(it.yaw), s = S(it.yaw), k = it.l / 2 - back;
      const g = { i: part, name, x: it.x - f[0] * k, y: it.y, z: it.z - f[1] * k, yaw: it.yaw, w: it.w, on: part === 0, t: 0 };
      gates.push(g);
      for (const e of [-1, 1]) {
        const c = P.cyl(g.x + s[0] * e * (it.w / 2 - 0.28), g.y + 2, g.z + s[1] * e * (it.w / 2 - 0.28), 0.075, 2);
        c.own = { kind: 'post' }; solids.push(c);
      }
      return it;
    } };
  }
  const crumb = (p, o = {}) => crumbs.push(Object.assign({ x: p[0], y: p[1] + 0.75, z: p[2], got: false, id: crumbs.length }, o));
  /* crumbs in a row along the last deck, or in an arc over the gap ahead */
  function row(n, s = 0) { const it = last, f = F(it.yaw), r = S(it.yaw); for (let i = 0; i < n; i++) { const k = ((i + 0.5) / n - 0.5) * it.l * 0.72; crumb([it.x + f[0] * k + r[0] * s, it.y + Math.sin(it.pitch || 0) * k, it.z + f[1] * k + r[1] * s]); } }
  function arc(n, gap, dx = 0, dy = 0, h = 1.15) { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; crumb(at(gap * t, dx * t, dy * t + 4 * h * t * (1 - t) + 0.1)); } }

  const T = { yellow: 0, blue: 1, red: 2, green: 3, plum: 4 };

  /* 1 ---------------------------------------------------------------- */
  gate('The Cheeseboard', 'Hop the gaps and pick up the crumbs.', { back: 2.6 }).place(deck(9, 15, { trim: T.yellow }));
  for (const f of [6.5, 4, 1.5]) crumb(at(-f));
  arc(1, 1.5);
  deck(7.5, 9, { gap: 1.5, trim: T.yellow });
  arc(3, 2.5, 0, -0.3);
  deck(7, 9, { gap: 2.5, dy: -0.3, trim: T.blue });
  arc(3, 3, 0, 0.3);
  deck(6.5, 9, { gap: 3, dy: 0.3, trim: T.red });

  /* 2 ---------------------------------------------------------------- */
  arc(3, 3.2);
  gate('Mind the Slats', 'Keep your speed up and the wheel rolls right over the small gaps.').place(deck(6.5, 8, { gap: 3.2, trim: T.blue }));
  for (let i = 0; i < 9; i++) { deck(3.8, 1.15, { gap: i ? 0.5 + (i % 3) * 0.07 : 0.5, kind: 'slat', trim: T.blue, quiet: true }); if (i % 2) { node(at(-0.5)); crumb(at(-0.55)); } }
  deck(5.5, 5.5, { gap: 0.55, trim: T.blue });
  for (let i = 0; i < 8; i++) { const e = i ? (i % 2 ? 0.55 : -0.55) : 0.3; deck(2.7, 1.2, { gap: 0.56, dx: e, kind: 'slat', trim: T.blue, quiet: true }); node(at(-0.6)); if (i % 2) crumb(at(-0.6)); }
  deck(8, 8, { gap: 0.55, dx: -0.3, trim: T.blue });
  corner(-1);

  /* 3 ---------------------------------------------------------------- */
  arc(3, 2.8);
  gate('Hopscotch', 'Lean in the air to line up the next landing.').place(deck(6.5, 8, { gap: 2.8, trim: T.red }));
  const hops = [[2.7, -1.6, 0.4], [2.8, 2.4, 0.4], [3, -2.4, 0.45], [3.1, 2.2, 0.35], [3.2, -1.4, -0.6]];
  hops.forEach(([g, dx, dy], i) => { arc(2, g, dx, dy, 1.2); deck(4.6, 5.4, { gap: g, dx, dy, trim: [T.yellow, T.red, T.green, T.red, T.yellow][i] }); });
  arc(3, 3.6, 0.6, -0.5, 1.2);
  deck(8, 8, { gap: 3.6, dx: 0.6, dy: -0.5, trim: T.red });
  corner(1);

  /* 4 ---------------------------------------------------------------- */
  arc(3, 2.6);
  gate('Cream Crackers', 'They snap. Do not hang about.').place(deck(6.5, 8, { gap: 2.6, trim: T.green }));
  const cr = [[1.7, 0, 0], [1.8, 0.8, 0.1], [1.9, 1.1, 0.15], [1.9, 0.4, 0.15], [2, -0.8, 0.1], [2, -1.2, -0.1], [2.1, -0.6, -0.2], [2.2, 0, 0]];
  cr.forEach(([g, dx, dy], i) => {
    if (nav.length) nav[nav.length - 1].jump = true;
    go(g, dx, dy);
    const m = at(1.75);
    const it = add({ kind: 'cracker', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, w: 3.5, l: 3.5, pitch: 0, t: -1, drop: 0, tw: (i % 2 ? 1 : -1) * 0.3,
      col: P.box(m[0], m[1] - 0.16, m[2], 1.75, 0.16, 1.75, cur.yaw) });
    node(at(0.9)); node(at(3.2));
    crumb(at(1.75));
    go(3.5);
  });
  arc(3, 2.4);
  deck(8, 7, { gap: 2.4, trim: T.green });

  /* 5 ---------------------------------------------------------------- */
  gate('The Tightrope', 'Ease off, small taps, look where you want to go.');
  gates.push({ i: part, name: parts[part].name, x: last.x, y: last.y, z: last.z, yaw: last.yaw, w: last.w, on: false, t: 0 });
  for (const e of [-1, 1]) { const s = S(last.yaw); const c = P.cyl(last.x + s[0] * e * (last.w / 2 - 0.28), last.y + 2, last.z + s[1] * e * (last.w / 2 - 0.28), 0.075, 2); c.own = { kind: 'post' }; solids.push(c); }
  last.part = part;
  deck(2.0, 11, { gap: 0, kind: 'beam', trim: T.plum }); row(4);
  round(2.7, { gap: -0.2, trim: T.plum });
  cur.yaw -= 0.7; { const it = last; cur.x = it.x; cur.z = it.z; go(it.r - 0.15); nav.pop(); node(at(-0.5)); }
  deck(1.8, 9, { gap: 0, kind: 'beam', trim: T.plum }); row(3);
  arc(3, 2.4);
  deck(1.9, 8, { gap: 2.4, kind: 'beam', trim: T.plum }); row(2);
  round(2.7, { gap: -0.2, trim: T.plum });
  cur.yaw += 1.0; { const it = last; cur.x = it.x; cur.z = it.z; go(it.r - 0.15); nav.pop(); node(at(-0.5)); }
  deck(1.7, 9, { gap: 0, kind: 'beam', trim: T.plum, pitch: 0.12 }); row(3);

  /* 6 ---------------------------------------------------------------- */
  arc(2, 2.2);
  gate('Balloon Lifts', 'Wait for the deck to swing to you, then hop.').place(deck(7, 8, { gap: 2.2, trim: T.yellow }));
  const lift = (g, dy, axis, amp, period, phase, size = 5) => {
    nav[nav.length - 1].jump = true;
    go(g, 0, dy);
    const m = at(size / 2), f = F(cur.yaw), s = S(cur.yaw);
    const d = axis === 'side' ? [s[0], 0, s[1]] : axis === 'up' ? [0, 1, 0] : [f[0], 0, f[1]];
    const it = add({ kind: 'lift', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: size, l: size, trim: items.length % 5, d, amp, period, phase, off: 0, base: [m[0], m[1], m[2]],
      col: P.box(m[0], m[1] - 0.3, m[2], size / 2, 0.3, size / 2, cur.yaw) });
    nav[nav.length - 1].wait = it;
    node(at(1.2), { ride: it }); node(at(size - 0.3), { ride: it });
    go(size);
  };
  lift(2.4, 0, 'side', 3, 5.6, 0); crumb([last.x, last.y, last.z], { ride: last });
  arc(1, 2.4, 0, 0, 1.2);
  lift(2.4, 0.3, 'up', 1.3, 4.6, 1); crumb([last.x, last.y, last.z], { ride: last });
  arc(1, 2.5, 0, 0, 1.2);
  lift(2.5, 0.3, 'side', 3.4, 5.2, 2.2, 4.8); crumb([last.x, last.y, last.z], { ride: last });
  arc(2, 2.6, 0, 0, 1.2);
  nav[nav.length - 1].leave = last;
  deck(8, 8, { gap: 2.6, trim: T.yellow });
  corner(1);

  /* 7 ---------------------------------------------------------------- */
  arc(2, 2.4);
  gate('Lazy Susans', 'The boards turn. Let them carry you round, then hop off.').place(deck(6.5, 8, { gap: 2.4, trim: T.blue }));
  arc(1, 2);
  round(3.6, { gap: 2, spin: 0.6, trim: T.red, kind: 'susan' });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; crumb([last.x + Math.cos(a) * 2.2, last.y, last.z + Math.sin(a) * 2.2]); }
  round(3.6, { gap: 2.2, dx: 1.2, dy: 0.25, spin: -0.75, trim: T.yellow, kind: 'susan' });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; crumb([last.x + Math.cos(a) * 2.2, last.y, last.z + Math.sin(a) * 2.2]); }
  round(3.3, { gap: 2.3, dx: -1.6, dy: 0.25, spin: 0.85, trim: T.blue, kind: 'susan' });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; crumb([last.x + Math.cos(a) * 2, last.y, last.z + Math.sin(a) * 2]); }
  arc(2, 2.6);

  /* 8 ---------------------------------------------------------------- */
  gate('Seesaws', 'Roll up past the middle and your weight tips them.').place(deck(6.5, 8, { gap: 2.6, trim: T.green }));
  for (let i = 0; i < 2; i++) {
    nav[nav.length - 1].jump = true;
    go(i ? 2.6 : 2.1, i ? 0.8 : 0, i ? 0.3 : 0.55);
    const l = 9.5, m = at(l / 2);
    add({ kind: 'seesaw', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: 3, l, trim: i ? T.red : T.green, a: 0.13, av: 0, rest: 0.13,
      col: P.box(m[0], m[1] - 0.3, m[2], 1.5, 0.3, l / 2, cur.yaw) });
    node(at(1)); node(at(l - 0.35));
    row(3);
    go(l);
  }
  arc(2, 2.4, 0, -0.3);
  deck(8, 8, { gap: 2.4, dy: -0.25, trim: T.green });
  corner(-1);

  /* 9 ---------------------------------------------------------------- */
  arc(2, 2.4);
  const snapDeck = gate('Snap!', 'Steer round the little traps. Take the big one on purpose.').place(deck(7.5, 19, { gap: 2.4, trim: T.red }));
  nav.pop();
  const trap = (f, s, yaw, big) => {
    const a = F(snapDeck.yaw), b = S(snapDeck.yaw), k = f - snapDeck.l / 2;
    const x = snapDeck.x + a[0] * k + b[0] * s, z = snapDeck.z + a[1] * k + b[1] * s, y = snapDeck.y;
    const w = big ? 4 : 1.35, l = big ? 6.4 : 2.1, h = big ? 0.12 : 0.05;
    const it = add({ kind: 'trap', big, x, y: y + (big ? 0 : h * 2), z, yaw: snapDeck.yaw + yaw, pitch: 0, w, l, t: -1, bar: 0, hold: 0,
      col: P.box(x, y + h, z, w / 2, h, l / 2, snapDeck.yaw + yaw) });
    return it;
  };
  trap(6.4, -1.5, 0.5, false); trap(9.8, 1.7, -0.7, false); trap(13.2, -1.1, 0.9, false); trap(15.6, 2.2, 2.6, false);
  { const a = F(snapDeck.yaw), b = S(snapDeck.yaw); const pt = (f, s) => [snapDeck.x + a[0] * (f - 9.5) + b[0] * s, snapDeck.y, snapDeck.z + a[1] * (f - 9.5) + b[1] * s];
    last = snapDeck;
    for (const [f, s] of [[3, 0.4], [6.4, 1.1], [9.8, -1.3], [13.2, 1.3], [16.5, 0.1], [18.7, 0]]) node(pt(f, s), { slow: true });
    for (const [f, s] of [[6.4, 1.1], [9.8, -1.3], [13.2, 1.3]]) crumb(pt(f, s)); }
  /* the big trap is its own platform and throws you across */
  const big = (() => {
    go(0.12);
    const m = at(3.2);
    const it = add({ kind: 'trap', big: true, x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: 4.4, l: 6.4, t: -1, bar: 0, hold: 0, col: P.box(m[0], m[1] - 0.2, m[2], 2.2, 0.2, 3.2, cur.yaw) });
    node(at(1)); node(at(4.6), { launch: true });
    go(6.4);
    return it;
  })();
  { const l0 = at(-2.3), f = F(cur.yaw), T1 = 1.12;                 // crumbs hang exactly on the flight path
    for (let i = 1; i <= 6; i++) { const t = i / 7 * T1; crumb([l0[0] + f[0] * LAUNCH.f * t, cur.y + P.R + LAUNCH.u * t - P.G / 2 * t * t - 0.75, l0[2] + f[1] * LAUNCH.f * t]); } }
  deck(9, 14, { gap: 11, dy: 0.5, trim: T.red }); nav[nav.length - 3].jump = false;

  /* 10 --------------------------------------------------------------- */
  gate('The Big Drop', 'Flat out down the ramp, hop at the lip, aim for the mouse hole.');
  gates.push({ i: part, name: parts[part].name, x: last.x, y: last.y, z: last.z, yaw: last.yaw, w: last.w, on: false, t: 0 });
  for (const e of [-1, 1]) { const s = S(last.yaw); const c = P.cyl(last.x + s[0] * e * (last.w / 2 - 0.28), last.y + 2, last.z + s[1] * e * (last.w / 2 - 0.28), 0.075, 2); c.own = { kind: 'post' }; solids.push(c); }
  last.part = part;
  deck(5, 20, { gap: 0, kind: 'ramp', pitch: -0.3, trim: T.yellow }); row(5); nav.splice(-2, 1);
  deck(5, 3, { gap: 0, kind: 'ramp', pitch: -0.08, trim: T.yellow, quiet: true });
  deck(5, 3.4, { gap: 0, kind: 'ramp', pitch: 0.2, trim: T.yellow, quiet: true }); node(at(-0.35), { jump: true });
  arc(5, 10.5, 0, -1.2, 2.7);
  go(10.5, 0, -1.6);
  const end = round(9, { gap: 0, trim: T.yellow, kind: 'finish' });
  nav.pop(); nav.pop(); node(at(-15)); node(at(-6.4)); node(at(-4.4), { end: true });
  end.goal = { x: at(-6)[0], z: at(-6)[2], y: end.y, yaw: cur.yaw };
  /* the big cheese is solid apart from its mouse hole */
  { const G = end.goal, f = F(G.yaw), s = S(G.yaw), wall = (side, deep, hw, hd) => { const c = P.box(G.x + s[0] * side + f[0] * deep, G.y + 2.6, G.z + s[1] * side + f[1] * deep, hw, 2.6, hd, G.yaw); c.own = { kind: 'prop' }; c.bounce = 0.25; solids.push(c); };
    wall(2.62, 1.5, 1.32, 1.5); wall(-2.30, 1.5, 1.02, 1.5); wall(0, 2.75, 1.4, 0.25); }

  /* lowest deck of each part decides when a fall is a fall */
  parts.forEach((p, i) => {
    let lo = 1e9;
    for (const it of items) if (it.part === i || it.part === i + 1) lo = Math.min(lo, it.y - (it.pitch ? Math.abs(Math.sin(it.pitch)) * it.l / 2 : 0) - (it.amp && it.d[1] ? it.amp : 0));
    p.kill = lo - 7;
  });

  const C = { items, solids, gates, crumbs, nav, parts, props, big, end, t: 0, start: { x: 0, y: 0, z: -4.2, yaw: 0 } };

  C.reset = () => {
    for (const it of items) {
      if (it.kind === 'cracker') { it.t = -1; it.drop = 0; it.col.on = true; }
      if (it.kind === 'seesaw') { it.a = it.rest; it.av = 0; }
      if (it.kind === 'trap') { it.t = -1; it.bar = 0; it.hold = 0; }
    }
  };

  /* everything that moves; ev collects sounds and effects */
  C.update = (dt, w, ev) => {
    C.t += dt;
    for (const it of items) {
      const c = it.col;
      if (it.kind === 'lift') {
        const k = 2 * Math.PI / it.period, o = Math.sin(C.t * k + it.phase) * it.amp, vel = Math.cos(C.t * k + it.phase) * it.amp * k;
        it.off = o; it.x = it.base[0] + it.d[0] * o; it.y = it.base[1] + it.d[1] * o; it.z = it.base[2] + it.d[2] * o;
        c.c[0] = it.x; c.c[1] = it.y - 0.3; c.c[2] = it.z;
        c.v[0] = it.d[0] * vel; c.v[1] = it.d[1] * vel; c.v[2] = it.d[2] * vel;
      } else if (it.kind === 'susan') {
        it.a += it.spin * dt; c.w[1] = it.spin;
      } else if (it.kind === 'seesaw') {
        let tq = -(it.a - it.rest) * 5.5;
        if (c.hit) { const f = F(it.yaw); const arm = c.lx * f[0] + c.lz * f[1]; tq += -arm * (c.load / dt) * 0.055; }
        it.av += tq * dt; it.av *= Math.exp(-dt * 1.7);
        it.a += it.av * dt;
        const lim = 0.2;
        if (it.a > lim) { it.a = lim; if (it.av > 0.5) ev.push({ k: 'thud', it }); it.av *= -0.15; }
        if (it.a < -lim) { it.a = -lim; if (it.av < -0.5) ev.push({ k: 'thud', it }); it.av *= -0.15; }
        it.pitch = it.a;
        P.orient(c, it.yaw, it.a, 0);
        c.c[0] = it.x - c.ay[0] * 0.3; c.c[1] = it.y - c.ay[1] * 0.3; c.c[2] = it.z - c.ay[2] * 0.3;
        c.w[0] = c.ax[0] * it.av; c.w[1] = c.ax[1] * it.av; c.w[2] = c.ax[2] * it.av;
      } else if (it.kind === 'cracker') {
        if (c.hit && it.t < 0) { it.t = 0; ev.push({ k: 'crack', it }); }
        if (it.t >= 0) {
          it.t += dt;
          if (it.t > 0.75) { if (c.on) { c.on = false; ev.push({ k: 'crumble', it }); } it.drop = 0.5 * 13 * (it.t - 0.75) ** 2; }
          if (it.t > 5) { it.t = -1; it.drop = 0; c.on = true; it.pop = 0; }
        }
        if (it.pop !== undefined && it.pop < 1) it.pop = Math.min(1, it.pop + dt * 3);
      } else if (it.kind === 'trap') {
        if (it.t < 0 && it.hold <= 0 && c.hit) {
          const f = F(it.yaw), z = c.lx * f[0] + c.lz * f[1];
          if (it.big ? z > 0.9 : true) {
            it.t = 0; ev.push({ k: 'snap', it });
            if (it.big) { w.v[0] = f[0] * LAUNCH.f; w.v[2] = f[1] * LAUNCH.f; w.v[1] = LAUNCH.u; w.spin = LAUNCH.f / P.R; w.noControl = 0.25; }
            else { w.v[0] = f[0] * 4.2 + w.v[0] * 0.1; w.v[2] = f[1] * 4.2 + w.v[2] * 0.1; w.v[1] = 7.6; w.noControl = 0.25; }
            w.grounded = false; w.coyote = 0; w.buffer = 0; w.air = 0.02; w.jumping = false;
          }
        }
        if (it.t >= 0) { it.t += dt; it.bar = Math.min(1, it.t / 0.09); if (it.t > 1.6) { it.t = -1; it.hold = 1.2; } }
        else if (it.hold > 0) { it.hold -= dt; it.bar = Math.max(0, it.hold / 1.2); }
      }
      if (c) { c.hit = 0; c.load = 0; }
    }
  };
  return C;
}
if (typeof module !== 'undefined') module.exports = { buildCourse };
