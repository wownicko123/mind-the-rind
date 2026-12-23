/* ------------------------------------------------------------------ *
 *  COURSE KIT - the pieces every level is built from.
 *  A cursor walks along the route and drops decks; each call also
 *  leaves notes for the robot rider (nav). Everything that moves is
 *  updated in Course.update().
 * ------------------------------------------------------------------ */
const LAUNCH = { f: 14.5, u: 12 };                    // what the big mousetrap does to you
const TOAST = { u: 12.8, wait: 0.16 };                // and the toaster
const T = { yellow: 0, blue: 1, red: 2, green: 3, plum: 4 };
const TAU = Math.PI * 2;
const ahead = yaw => [-Math.sin(yaw), -Math.cos(yaw)], aside = yaw => [Math.cos(yaw), -Math.sin(yaw)];

function courseKit(P) {
  const items = [], solids = [], gates = [], crumbs = [], nav = [], parts = [], zones = [];
  const cur = { x: 0, y: 0, z: 0, yaw: 0 };
  let part = -1, last = null;
  const go = (f, s = 0, up = 0) => { const a = ahead(cur.yaw), b = aside(cur.yaw); cur.x += a[0] * f + b[0] * s; cur.z += a[1] * f + b[1] * s; cur.y += up; };
  const at = (f, s = 0, up = 0) => { const a = ahead(cur.yaw), b = aside(cur.yaw); return [cur.x + a[0] * f + b[0] * s, cur.y + up, cur.z + a[1] * f + b[1] * s]; };
  /* a point on a deck: forward from its middle, then to the right */
  const on = (it, f, s = 0, up = 0) => { const a = ahead(it.yaw), b = aside(it.yaw), c = Math.cos(it.pitch || 0); return [it.x + a[0] * f * c + b[0] * s, it.y + Math.sin(it.pitch || 0) * f + up, it.z + a[1] * f * c + b[1] * s]; };

  function put(it) { it.part = part; it.id = items.length; items.push(it); if (it.col) { it.col.own = it; solids.push(it.col); } return it; }
  const add = it => (last = put(it));
  const node = (p, o = {}) => nav.push(Object.assign({ x: p[0], y: p[1], z: p[2], part, item: last }, o));
  const tail = () => nav[nav.length - 1];

  /* flat or sloped plank deck. gap, dx, dy are measured from the end of the previous one */
  function deck(w, l, o = {}) {
    const { gap = 0, dx = 0, dy = 0, pitch = 0, trim = part % 5, kind = 'deck', turn = 0, quiet = false, skin = null } = o;
    if (nav.length && (gap > 0.95 || dy > 0.12)) tail().jump = true;
    go(gap, dx, dy);
    cur.yaw += turn;
    const c = Math.cos(pitch), s = Math.sin(pitch), h = 0.3, mid = at(l / 2 * c, 0, l / 2 * s);
    const up = [Math.sin(cur.yaw) * s, c, Math.cos(cur.yaw) * s];               // collider sits just under the surface
    const it = add({ kind, x: mid[0], y: mid[1], z: mid[2], yaw: cur.yaw, pitch, w, l, trim, skin,
      col: P.box(mid[0] - up[0] * h, mid[1] - up[1] * h, mid[2] - up[2] * h, w / 2, h, l / 2, cur.yaw, pitch) });
    if (skin) it.col.grip = skin === 'butter' ? 0.15 : 0.22;
    if (!quiet) { const a = Math.min(1, l * 0.3); node(at(a * c, 0, a * s)); node(at((l - 0.25) * c, 0, (l - 0.25) * s)); }
    go(l * c, 0, l * s);
    return it;
  }
  /* leave the last deck by its side: 1 = left, -1 = right */
  function corner(dir) {
    const it = last; it.exit = dir;
    nav.pop();
    node([it.x, it.y, it.z], { slow: true });
    cur.x = it.x; cur.y = it.y; cur.z = it.z;
    cur.yaw += dir * Math.PI / 2;
    go(it.w / 2);
    node(at(-0.25));
  }
  function round(r, o = {}) {
    const { gap = 0, dx = 0, dy = 0, spin = 0, trim = part % 5, kind = 'round', skin = null } = o;
    if (nav.length && (gap > 0.95 || dy > 0.12)) tail().jump = true;
    go(gap, dx, dy);
    const mid = at(r);
    const it = add({ kind, x: mid[0], y: mid[1], z: mid[2], yaw: cur.yaw, r, trim, spin, skin, a: 0, col: P.cyl(mid[0], mid[1] - 0.3, mid[2], r, 0.3) });
    if (skin) it.col.grip = skin === 'butter' ? 0.15 : 0.22;
    node(at(1)); node(at(2 * r - 0.3));
    go(2 * r);
    return it;
  }
  /* turn on a round board and leave it in a new direction */
  function bend(a) { const it = last; cur.yaw += a; cur.x = it.x; cur.z = it.z; go(it.r - 0.15); nav.pop(); node(at(-0.5)); }

  /* checkpoint: a new part begins on the deck it is placed on */
  function gate(name, tip, o = {}) {
    part++;
    parts.push({ name, tip });
    const raise = (it, x, z) => {
      const s = aside(it.yaw);
      gates.push({ i: part, name, x, y: it.y, z, yaw: it.yaw, w: it.w, on: part === 0, t: 0 });
      it.gate = true; it.part = part;
      for (const e of [-1, 1]) { const c = P.cyl(x + s[0] * e * (it.w / 2 - 0.28), it.y + 2, z + s[1] * e * (it.w / 2 - 0.28), 0.075, 2); c.own = { kind: 'post' }; solids.push(c); }
      return it;
    };
    return {
      place(it) { const p = on(it, -(it.l / 2 - (o.back === undefined ? 1.6 : o.back))); return raise(it, p[0], p[2]); },
      here() { return raise(last, last.x, last.z); },
    };
  }

  const crumb = (p, o = {}) => crumbs.push(Object.assign({ x: p[0], y: p[1] + 0.75, z: p[2], got: false, id: crumbs.length }, o));
  /* crumbs in a row along the last deck, or in an arc over the gap ahead */
  function row(n, s = 0, it = last) { for (let i = 0; i < n; i++) crumb(on(it, ((i + 0.5) / n - 0.5) * it.l * 0.72, s)); }
  function arc(n, gap, dx = 0, dy = 0, h = 1.15) { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; crumb(at(gap * t, dx * t, dy * t + 4 * h * t * (1 - t) + 0.1)); } }
  function ring(n, r, a0 = 0, it = last) { for (let i = 0; i < n; i++) { const a = i / n * TAU + a0; crumb([it.x + Math.cos(a) * r, it.y, it.z + Math.sin(a) * r]); } }
  /* crumbs along the path of a throw that starts at p */
  function flight(n, p, f, u, y0, time) { const d = ahead(cur.yaw); for (let i = 1; i <= n; i++) { const t = i / (n + 1) * time; crumb([p[0] + d[0] * f * t, y0 + P.R + u * t - P.G / 2 * t * t - 0.75, p[2] + d[1] * f * t]); } }

  /* ---- set pieces ---- */
  function slats(n, w, l, o = {}) {
    const { gap = 0.56, dx = () => 0, trim = part % 5, every = 2 } = o;
    for (let i = 0; i < n; i++) { deck(w, l, { gap, dx: dx(i), kind: 'slat', trim, quiet: true }); if (i % every === every - 1) { node(at(-l / 2)); crumb(at(-l / 2)); } }
  }
  /* list of [gap, dx, dy]. chain: touch one and the rest follow, this many seconds apart */
  function crackers(list, chain = 0) {
    const all = [];
    for (const [g, dx = 0, dy = 0, turn = 0] of list) {
      if (nav.length) tail().jump = true;
      go(g, dx, dy); cur.yaw += turn;
      const m = at(1.75);
      const it = add({ kind: 'cracker', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, w: 3.5, l: 3.5, pitch: 0, t: -1, drop: 0, tw: (all.length % 2 ? 1 : -1) * 0.3, mates: chain ? all : null, no: all.length, chain,
        col: P.box(m[0], m[1] - 0.16, m[2], 1.75, 0.16, 1.75, cur.yaw) });
      all.push(it); node(at(0.9)); node(at(3.2)); crumb(at(1.75)); go(3.5);
    }
    return all;
  }
  /* deck hung from a balloon: axis side, up or fore */
  function lift(g, dy, axis, amp, period, phase, size = 5) {
    tail().jump = true; go(g, 0, dy);
    const m = at(size / 2), f = ahead(cur.yaw), s = aside(cur.yaw), d = axis === 'side' ? [s[0], 0, s[1]] : axis === 'up' ? [0, 1, 0] : [f[0], 0, f[1]];
    const it = add({ kind: 'lift', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: size, l: size, trim: items.length % 5, d, amp, period, phase, off: 0, base: [m[0], m[1], m[2]],
      col: P.box(m[0], m[1] - 0.3, m[2], size / 2, 0.3, size / 2, cur.yaw) });
    tail().wait = it;
    node(at(1.2), { ride: it }); node(at(size - 0.3), { ride: it });
    go(size);
    return it;
  }
  function seesaw(g, dx, dy, trim = part % 5, l = 9.5) {
    tail().jump = true; go(g, dx, dy); const m = at(l / 2);
    const it = add({ kind: 'seesaw', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: 3, l, trim, a: 0.13, av: 0, rest: 0.13, col: P.box(m[0], m[1] - 0.3, m[2], 1.5, 0.3, l / 2, cur.yaw) });
    node(at(1)); node(at(l - 0.35)); row(3); go(l);
    return it;
  }
  /* small trap on a deck: f forward of its rear edge, s to the right */
  function trap(host, f, s, yaw) {
    const p = on(host, f - host.l / 2, s);
    return put({ kind: 'trap', big: false, x: p[0], y: p[1] + 0.1, z: p[2], yaw: host.yaw + yaw, pitch: 0, w: 1.35, l: 2.1, t: -1, bar: 0, hold: 0, col: P.box(p[0], p[1] + 0.05, p[2], 0.675, 0.05, 1.05, host.yaw + yaw) });
  }
  /* its own platform; throws you over the next gap */
  function bigTrap(gap = 11, dy = 0.5) {
    go(0.12); const m = at(3.2);
    const it = add({ kind: 'trap', big: true, x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: 4.4, l: 6.4, t: -1, bar: 0, hold: 0, col: P.box(m[0], m[1] - 0.2, m[2], 2.2, 0.2, 3.2, cur.yaw) });
    node(at(1)); node(at(4.6), { launch: true }); go(6.4);
    flight(6, at(-2.3), LAUNCH.f, LAUNCH.u, cur.y, 1.12);
    return { land(w, l, o = {}) { const d = deck(w, l, Object.assign({ gap, dy }, o)); nav[nav.length - 3].jump = false; return d; } };
  }
  /* rolls to and fro along a deck: hop it */
  function pin(host, o = {}) {
    const { mid = 0, range = 3, period = 5, phase = 0 } = o, r = 0.38, hl = host.w / 2 - 0.62, k = TAU / period;
    const it = put({ kind: 'pin', host, yaw: host.yaw, r, hl, roll: 0, x: 0, y: 0, z: 0, along: t => mid + Math.sin(t * k + phase) * range, vel: t => Math.cos(t * k + phase) * range * k, col: P.cap(0, 0, 0, r, hl, host.yaw) });
    it.pos = t => on(host, it.along(t), 0, r);
    return it;
  }
  /* cheese on a rope, swinging across a deck */
  function swing(host, o = {}) {
    const { mid = 0, amp = 0.95, period = 2.8, phase = 0 } = o, r = 0.60, h = 5.6, L = h - r - 0.30, k = TAU / period, p = on(host, mid, 0, h), s = aside(host.yaw);
    const it = put({ kind: 'swing', host, yaw: host.yaw, r, L, amp, x: p[0], y: p[1], z: p[2], th: 0, col: P.cap(p[0], p[1] - L, p[2], r, 0) });
    it.ang = t => Math.sin(t * k + phase) * amp; it.angv = t => Math.cos(t * k + phase) * amp * k;
    it.pos = t => { const a = it.ang(t); return [p[0] + s[0] * Math.sin(a) * L, p[1] - Math.cos(a) * L, p[2] + s[1] * Math.sin(a) * L]; };
    return it;
  }
  /* roll on and the toaster throws you up to a higher deck */
  function toast(dy = 3, o = {}) {
    const { gap = 2.1 } = o; go(0.10); const l = 2.6, m = at(l / 2);
    const it = add({ kind: 'toast', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w: 3.2, l, t: -1, pop: 0, dy, f: 5.4, col: P.box(m[0], m[1] - 0.2, m[2], 1.6, 0.2, l / 2, cur.yaw) });
    node(at(0.5), { slow: true }); node(at(l / 2 + 0.2), { launch: true });
    flight(4, m, it.f, TOAST.u, cur.y, 0.86); go(l);
    return { land(w, d, q = {}) { const k = deck(w, d, Object.assign({ gap, dy }, q)); nav[nav.length - 3].jump = false; return k; } };
  }
  /* climb round a centre: positive da turns left */
  function spiral(n, da, o = {}) {
    const { w = 3.2, l = 1.3, pitch = 0.10, trim = part % 5 } = o, gap = w / 2 * Math.abs(da) + 0.07, R = (l + gap) / Math.abs(da), c = at(0, da > 0 ? -R : R);
    for (let i = 0; i < n; i++) { deck(w, l, { gap, dy: gap * Math.tan(pitch), pitch, kind: 'slat', trim, quiet: true }); if (i % 2) node(at(-l / 2)); if (i % 3 === 1) crumb(at(-l / 2)); cur.yaw += da; }
    return { x: c[0], z: c[2], R };
  }
  /* planks of light that come and go in a wave you can ride */
  function blinks(list, o = {}) {
    const { period = 4.6, duty = 0.52, beat = 0.95, w = 4.2, l = 3.8, phase = 0 } = o;
    list.forEach(([g, dx = 0, dy = 0], i) => {
      tail().jump = true; if (!i) tail().wave = null; go(g, dx, dy); const m = at(l / 2);
      const it = add({ kind: 'blink', x: m[0], y: m[1], z: m[2], yaw: cur.yaw, pitch: 0, w, l, trim: i % 5, period, duty, phase: phase - i * beat / period, show: 0, col: P.box(m[0], m[1] - 0.15, m[2], w / 2, 0.15, l / 2, cur.yaw) });
      it.at = t => { const f = (t / period + it.phase) % 1; return f < 0 ? f + 1 : f; };            // 0..duty = solid
      if (!i) tail().wave = it;
      node(at(0.9)); node(at(l - 0.3)); crumb(at(l / 2)); go(l);
    });
  }
  /* balls of Edam rolling down a slope toward you */
  function balls(host, o = {}) {
    const { n = 4, every = 1.7, speed = 5.2, lanes = [-1.5, 1.4, 0, -0.6, 1.6], phase = 0 } = o, r = 0.52, run = host.l + 5, cyc = n * every;
    for (let i = 0; i < n; i++) {
      const it = put({ kind: 'ball', host, yaw: host.yaw, r, roll: 0, x: 0, y: -99, z: 0, lane: lanes[i % lanes.length], live: false, col: P.cap(0, -99, 0, r, 0) });
      it.gone = t => { const u = ((t + phase + i * every) % cyc + cyc) % cyc; return u * speed; };   // metres rolled so far
      it.speed = speed;
      it.pos = t => { const d = it.gone(t); if (d > run) return null; const a = host.l / 2 - d, p = on(host, a, it.lane, r); if (a < -host.l / 2) { const q = -host.l / 2 - a; p[1] = on(host, -host.l / 2)[1] + r - q * q * 0.55; } return p; };
    }
  }
  /* sideways gusts over a stretch of the course */
  function wind(from, to, push, period = 3.2) { zones.push({ kind: 'wind', from, to, push, period, part }); }
  /* light gravity from here on (until the next call) */
  function moon(k) { zones.push({ kind: 'moon', k, part }); for (const n of nav) if (n.part === part || n.item && n.item.part === part) n.gk = k; }

  /* the last board, with a mouse hole in a very big cheese */
  function finale(o = {}) {
    const { gap = 3, dy = 0 } = o; if (nav.length && gap > 0.95) tail().jump = true; go(gap, 0, dy);
    const e = round(9, { gap: 0, trim: T.yellow, kind: 'finish' });
    nav.pop(); nav.pop(); node(at(-15)); node(at(-6.4)); node(at(-4.4), { end: true });
    const G = e.goal = { x: at(-6)[0], z: at(-6)[2], y: e.y, yaw: cur.yaw }, f = ahead(G.yaw), s = aside(G.yaw);
    const wall = (side, deep, hw, hd) => { const c = P.box(G.x + s[0] * side + f[0] * deep, G.y + 2.6, G.z + s[1] * side + f[1] * deep, hw, 2.6, hd, G.yaw); c.own = { kind: 'prop' }; c.bounce = 0.25; solids.push(c); };
    wall(2.62, 1.5, 1.32, 1.5); wall(-2.30, 1.5, 1.02, 1.5); wall(0, 2.75, 1.4, 0.25);
    return e;
  }
  /* one enormous Edam that rolls after you from here to there (nav indexes) */
  function chase(from, to, o = {}) {
    const pts = nav.slice(from, to + 1).map(n => [n.x, n.y, n.z]), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    const it = put({ kind: 'boulder', x: pts[0][0], y: pts[0][1], z: pts[0][2], yaw: 0, r: o.r || 2.1, pts, len, s: 0, v: 0, on: false, done: false, fall: 0, roll: 0, dir: [0, 0, -1], start: o.start || 7, near: 99 });
    it.point = s => { let i = 1; while (i < len.length - 1 && len[i] < s) i++; const k = P.clamp((s - len[i - 1]) / (len[i] - len[i - 1] || 1), 0, 9); return pts[0].map((_, j) => P.mix(pts[i - 1][j], pts[i][j], k)); };
    return it;
  }

  const K = { P, T, items, solids, gates, crumbs, nav, parts, zones, cur, go, at, on, node, tail, deck, corner, round, bend, gate, crumb, row, arc, ring, flight, slats, crackers, lift, seesaw, trap, bigTrap, pin, swing, toast, spiral, blinks, balls, wind, moon, finale, chase,
    get last() { return last; }, set last(v) { last = v; }, get part() { return part; } };
  K.finish = info => endCourse(K, info);
  return K;
}

/* turns a finished kit into a course that can be ridden */
function endCourse(K, info) {
  const { P, items, solids, gates, crumbs, nav, parts, zones } = K;
  /* the lowest deck of each part decides when a fall is a fall */
  parts.forEach((p, i) => {
    let lo = 1e9;
    for (const it of items) if ((it.part === i || it.part === i + 1) && (it.w || it.r) && !['pin', 'swing', 'ball', 'boulder'].includes(it.kind)) lo = Math.min(lo, it.y - (it.pitch ? Math.abs(Math.sin(it.pitch)) * it.l / 2 : 0) - (it.amp && it.d && it.d[1] ? it.amp : 0));
    p.kill = lo - 7;
  });
  const end = items.find(i => i.kind === 'finish'), g0 = gates[0];
  const C = Object.assign({ items, solids, gates, crumbs, nav, parts, zones, end, t: 0, push: 0, start: { x: g0.x, y: g0.y, z: g0.z, yaw: g0.yaw } }, info);
  const movers = items.filter(i => ['lift', 'susan', 'seesaw', 'cracker', 'trap', 'pin', 'swing', 'toast', 'blink', 'ball', 'boulder'].includes(i.kind));
  C.hazards = items.filter(i => ['pin', 'swing', 'ball'].includes(i.kind));
  const winds = zones.filter(z => z.kind === 'wind'), moons = zones.filter(z => z.kind === 'moon');

  C.reset = () => {
    for (const it of movers) {
      if (it.kind === 'cracker') { it.t = -1; it.drop = 0; it.col.on = true; }
      if (it.kind === 'seesaw') { it.a = it.rest; it.av = 0; }
      if (it.kind === 'trap') { it.t = -1; it.bar = 0; it.hold = 0; }
      if (it.kind === 'toast') { it.t = -1; it.pop = 0; }
      if (it.kind === 'boulder') { it.on = it.done = false; it.s = it.v = it.fall = 0; it.near = 99; }
    }
  };
  /* gust strength now, -1..1 of full */
  C.gust = t => 0.35 + 0.65 * Math.max(0, Math.sin(t * TAU / 3.2)) ** 0.7;

  /* everything that moves; ev collects sounds and effects */
  C.update = (dt, w, ev) => {
    C.t += dt; const t = C.t;
    for (const it of movers) {
      const c = it.col;
      if (it.kind === 'lift') {
        const k = TAU / it.period, o = Math.sin(t * k + it.phase) * it.amp, vel = Math.cos(t * k + it.phase) * it.amp * k;
        it.off = o; it.x = it.base[0] + it.d[0] * o; it.y = it.base[1] + it.d[1] * o; it.z = it.base[2] + it.d[2] * o;
        c.c[0] = it.x; c.c[1] = it.y - 0.3; c.c[2] = it.z; c.v[0] = it.d[0] * vel; c.v[1] = it.d[1] * vel; c.v[2] = it.d[2] * vel;
      } else if (it.kind === 'susan') { it.a += it.spin * dt; c.w[1] = it.spin; }
      else if (it.kind === 'seesaw') {
        let tq = -(it.a - it.rest) * 5.5;
        if (c.hit) { const f = ahead(it.yaw); const arm = c.lx * f[0] + c.lz * f[1]; tq += -arm * (c.load / dt) * 0.055; }
        it.av += tq * dt; it.av *= Math.exp(-dt * 1.7); it.a += it.av * dt;
        const lim = 0.2;
        if (it.a > lim) { it.a = lim; if (it.av > 0.5) ev.push({ k: 'thud', it }); it.av *= -0.15; }
        if (it.a < -lim) { it.a = -lim; if (it.av < -0.5) ev.push({ k: 'thud', it }); it.av *= -0.15; }
        it.pitch = it.a; P.orient(c, it.yaw, it.a, 0);
        c.c[0] = it.x - c.ay[0] * 0.3; c.c[1] = it.y - c.ay[1] * 0.3; c.c[2] = it.z - c.ay[2] * 0.3;
        c.w[0] = c.ax[0] * it.av; c.w[1] = c.ax[1] * it.av; c.w[2] = c.ax[2] * it.av;
      } else if (it.kind === 'cracker') {
        if (c.hit && it.t === -1) { it.t = 0; ev.push({ k: 'crack', it }); if (it.mates && !it.mates.some(m => m !== it && m.t !== -1)) it.mates.forEach(m => { if (m.no > it.no) m.t = -1 - (m.no - it.no) * it.chain; else if (m.no < it.no) m.t = 0; }); }
        if (it.t < -1) { it.t += dt; if (it.t >= -1) { it.t = 0; ev.push({ k: 'crack', it }); } }
        if (it.t >= 0) {
          it.t += dt; const hold = it.chain ? 0.95 : 0.75;
          if (it.t > hold) { if (c.on) { c.on = false; ev.push({ k: 'crumble', it }); } it.drop = 0.5 * 13 * (it.t - hold) ** 2; }
          if (it.t > (it.chain ? 9 : 5)) { it.t = -1; it.drop = 0; c.on = true; it.pop = 0; }
        }
        if (it.pop !== undefined && it.pop < 1) it.pop = Math.min(1, it.pop + dt * 3);
      } else if (it.kind === 'trap') {
        if (it.t < 0 && it.hold <= 0 && c.hit) {
          const f = ahead(it.yaw), z = c.lx * f[0] + c.lz * f[1];
          if (it.big ? z > 0.9 : true) {
            it.t = 0; ev.push({ k: 'snap', it });
            if (it.big) { w.v[0] = f[0] * LAUNCH.f; w.v[2] = f[1] * LAUNCH.f; w.v[1] = LAUNCH.u; w.spin = LAUNCH.f / P.R; w.noControl = 0.25; }
            else { w.v[0] = f[0] * 4.2 + w.v[0] * 0.1; w.v[2] = f[1] * 4.2 + w.v[2] * 0.1; w.v[1] = 7.6; w.noControl = 0.25; }
            w.grounded = false; w.coyote = 0; w.buffer = 0; w.air = 0.02; w.jumping = false;
          }
        }
        if (it.t >= 0) { it.t += dt; it.bar = Math.min(1, it.t / 0.09); if (it.t > 1.6) { it.t = -1; it.hold = 1.2; } }
        else if (it.hold > 0) { it.hold -= dt; it.bar = Math.max(0, it.hold / 1.2); }
      } else if (it.kind === 'toast') {
        const f = ahead(it.yaw);
        if (it.t < 0 && c.hit && c.lx * f[0] + c.lz * f[1] > -0.55) { it.t = 0; ev.push({ k: 'tick', it }); }
        if (it.t >= 0) {
          const was = it.t; it.t += dt;
          if (was < TOAST.wait) { const k = Math.exp(-dt * 9); if (c.hit) { w.v[0] *= k; w.v[2] *= k; } }                       // settles into the slot
          if (was < TOAST.wait && it.t >= TOAST.wait) { ev.push({ k: 'pop', it }); if (Math.hypot(w.p[0] - it.x, w.p[2] - it.z) < 2.2 && Math.abs(w.p[1] - it.y - P.R) < 0.6) { w.v[0] = f[0] * it.f; w.v[2] = f[1] * it.f; w.v[1] = TOAST.u; w.noControl = 0.12; w.grounded = false; w.coyote = 0; w.buffer = 0; w.air = 0.02; w.jumping = false; } }
          it.pop = it.t < TOAST.wait ? -it.t / TOAST.wait : Math.max(0, 1 - (it.t - TOAST.wait) * 1.1);
          if (it.t > 1.6) { it.t = -1; it.pop = 0; }
        }
      } else if (it.kind === 'pin') {
        const v = it.vel(t), p = it.pos(t), f = ahead(it.yaw), s = aside(it.yaw); it.x = p[0]; it.y = p[1]; it.z = p[2]; it.roll += v / it.r * dt;
        c.c[0] = p[0]; c.c[1] = p[1]; c.c[2] = p[2]; c.v[0] = f[0] * v; c.v[2] = f[1] * v; c.w[0] = -s[0] * v / it.r; c.w[2] = -s[1] * v / it.r;
      } else if (it.kind === 'swing') {
        const a = it.ang(t), av = it.angv(t), p = it.pos(t), s = aside(it.yaw); it.th = a; c.c[0] = p[0]; c.c[1] = p[1]; c.c[2] = p[2];
        c.v[0] = s[0] * Math.cos(a) * av * it.L; c.v[1] = Math.sin(a) * av * it.L; c.v[2] = s[1] * Math.cos(a) * av * it.L;
      } else if (it.kind === 'blink') {
        const f = it.at(t); it.live = f < it.duty; if (it.live !== c.on) { if (!it.live && Math.hypot(w.p[0] - it.x, w.p[2] - it.z) < 14) ev.push({ k: 'wink', it }); c.on = it.live; }
        it.warn = it.live ? P.sstep(it.duty - 0.16, it.duty, f) : 0; it.show += ((it.live ? 1 : 0) - it.show) * Math.min(1, dt * (it.live ? 16 : 11));
      } else if (it.kind === 'ball') {
        const p = it.pos(t); it.live = !!p; c.on = !!p; if (p) { const f = ahead(it.yaw), cp = Math.cos(it.host.pitch); it.x = p[0]; it.y = p[1]; it.z = p[2]; it.roll = it.gone(t) / it.r; c.c[0] = p[0]; c.c[1] = p[1]; c.c[2] = p[2]; c.v[0] = -f[0] * it.speed * cp; c.v[1] = -Math.sin(it.host.pitch) * it.speed; c.v[2] = -f[1] * it.speed * cp; }
      } else if (it.kind === 'boulder' && w.p) {
        /* it only wakes once you are well past the place where it lands */
        const q = it.pts[0], q1 = it.pts[1], dx = q1[0] - q[0], dz = q1[2] - q[2], dl = Math.hypot(dx, dz) || 1, gone = ((w.p[0] - q[0]) * dx + (w.p[2] - q[2]) * dz) / dl, off = Math.abs((w.p[0] - q[0]) * dz - (w.p[2] - q[2]) * dx) / dl;
        if (!it.on && !it.done && gone > it.start && gone < it.start + 9 && off < 6 && Math.abs(w.p[1] - q[1]) < 3) { it.on = true; it.landed = false; it.s = -1.5; it.v = 3; ev.push({ k: 'boulder', it }); }
        if (it.on) {
          const L = it.len[it.len.length - 1], a = it.point(Math.max(0, it.s)), gap = Math.hypot(w.p[0] - a[0], w.p[2] - a[2]); it.near = gap;
          if (it.s < L) { const want = P.clamp(3.9 + (gap - 6) * 1.15, 3.9, 14); it.v += (want - it.v) * Math.min(1, dt * 2.6); it.s += it.v * dt; const b = it.point(Math.min(L, Math.max(0, it.s) + 0.3)), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; if (it.s > 0.1) it.dir = [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l]; it.x = a[0]; it.y = a[1] + it.r + Math.max(0, -it.s) * 3.4; it.z = a[2]; if (it.s >= 0 && !it.landed) { it.landed = true; ev.push({ k: 'boom', it }); } }
          else { it.fall += dt; it.x += it.dir[0] * it.v * dt; it.z += it.dir[2] * it.v * dt; it.y -= 20 * it.fall * dt; if (it.fall > 2.2) { it.on = false; it.done = true; it.near = 99; } }
          it.roll += it.v / it.r * dt;
          if (Math.hypot(w.p[0] - it.x, w.p[1] - it.y, w.p[2] - it.z) < it.r + 0.42 && !w.flat) { w.flat = true; ev.push({ k: 'flat', it }); w.v[0] = it.dir[0] * 9; w.v[2] = it.dir[2] * 9; w.v[1] = 6; w.noControl = 3; }
        }
      }
      if (c) { c.hit = 0; c.load = 0; }
    }
    /* gusts mostly matter in the air; light gravity counts everywhere in its part */
    C.push = 0; for (const z of winds) if (w.p && inZone(w.p, z)) { C.push = z.push * C.gust(t); const s = aside(z.from.yaw), k = C.push * (w.grounded ? 0.30 : 1) * dt; w.v[0] += s[0] * k; w.v[2] += s[1] * k; }
    w.gk = 1; for (const z of moons) if (C.cp === undefined ? w.p && inPart(w.p, z.part) : C.cp === z.part) w.gk = z.k;
  };
  const inZone = (p, z) => { const a = z.from, b = z.to, dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, k = ((p[0] - a.x) * dx + (p[2] - a.z) * dz) / L; if (k < -0.05 || k > 1.05) return false; return Math.hypot(p[0] - a.x - dx * k, p[2] - a.z - dz * k) < 7; };
  const inPart = (p, i) => { let best = 1e9, bp = 0; for (const it of items) if (it.w || it.r) { const d = Math.hypot(it.x - p[0], it.z - p[2]) - (it.r || it.l / 2); if (d < best) { best = d; bp = it.part; } } return bp === i; };
  C.reset();
  return C;
}
if (typeof module !== 'undefined') module.exports = { courseKit, T };
