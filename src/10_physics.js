/* ------------------------------------------------------------------ *
 *  PHYSICS  - a cheese wheel is a rounded disc rolling on boxes and
 *  cylinders. No engine: closest point between disc and shape, then
 *  a normal impulse, rolling friction and side grip.
 *  Axes: Y up. yaw 0 faces -Z, positive yaw turns left.
 * ------------------------------------------------------------------ */
const Phys = (() => {
  const R = 0.6;            // wheel radius
  const RR = 0.19;          // rounding of the rim (half the thickness)
  const RD = R - RR;        // radius of the flat disc inside
  const K = 0.5;            // spin inertia share
  const G = 20;             // gravity
  const VMAX = 9.4;         // what the mouse can reach on the flat
  const VBACK = 4.2;
  const JUMP = 7.9;
  const MU = 1.5, MU_SIDE = 1.6;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* box collider: centre c, unit axes ax ay az, half sizes h */
  function box(cx, cy, cz, hx, hy, hz, yaw = 0, pitch = 0, roll = 0) {
    const b = {
      shape: 'box', on: true, c: [cx, cy, cz], h: [hx, hy, hz],
      ax: [1, 0, 0], ay: [0, 1, 0], az: [0, 0, 1], v: [0, 0, 0], w: [0, 0, 0],
      yaw, pitch, roll, rad: Math.hypot(hx, hy, hz), load: 0, hit: 0, bounce: 0.1, own: null,
    };
    orient(b, yaw, pitch, roll);
    return b;
  }
  /* rotation = Ry(yaw) * Rx(pitch) * Rz(roll), same as three.js order YXZ */
  function orient(b, yaw, pitch, roll) {
    b.yaw = yaw; b.pitch = pitch; b.roll = roll;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
    b.ax[0] = cy * cz + sy * sx * sz; b.ax[1] = cx * sz; b.ax[2] = -sy * cz + cy * sx * sz;
    b.ay[0] = -cy * sz + sy * sx * cz; b.ay[1] = cx * cz; b.ay[2] = sy * sz + cy * sx * cz;
    b.az[0] = sy * cx; b.az[1] = -sx; b.az[2] = cy * cx;
  }
  /* upright cylinder collider */
  function cyl(cx, cy, cz, r, hh) {
    return { shape: 'cyl', on: true, c: [cx, cy, cz], r, hh, v: [0, 0, 0], w: [0, 0, 0], rad: Math.hypot(r, hh), load: 0, hit: 0, bounce: 0.1, own: null };
  }

  /* capsule lying along its own X axis; half length 0 makes a ball */
  function cap(cx, cy, cz, r, hl = 0, yaw = 0) {
    const b = box(cx, cy, cz, hl + r, r, r, yaw); b.shape = 'cap'; b.r = r; b.hl = hl; b.rad = hl + r; b.bounce = 0.35; return b;
  }

  function makeWheel() {
    return {
      p: [0, R, 0], v: [0, 0, 0], yaw: 0, lean: 0, leanV: 0, spin: 0, ang: 0,
      grounded: false, coyote: 0, buffer: 0, air: 0, jumping: false, n: [0, 1, 0], ground: null,
      speed: 0, accel: 0, thr: 0, steer: 0, slip: 0, wobble: 0, side: 0, lastLand: 0, noControl: 0,
      ev: [],
    };
  }

  /* closest points between the wheel's disc (centre p, axle a) and a shape.
     Works in the shape's own frame. Result in O. */
  const O = { d: 0, nx: 0, ny: 0, nz: 0, qx: 0, qy: 0, qz: 0 };
  function closest(px, py, pz, axx, axy, axz, s) {
    let hx, hy, hz, isCyl = s.shape === 'cyl', isCap = s.shape === 'cap', r = 0, hh = 0;
    if (isCap) { r = s.r; hh = s.hl; } else if (isCyl) { r = s.r; hh = s.hh; } else { hx = s.h[0]; hy = s.h[1]; hz = s.h[2]; }
    let qx, qy, qz;
    const onShape = (x, y, z) => {
      if (isCap) {
        const t = clamp(x, -hh, hh), l = Math.hypot(x - t, y, z), k = l > r ? r / l : 1;
        qx = t + (x - t) * k; qy = y * k; qz = z * k;
      } else if (isCyl) {
        const l = Math.hypot(x, z), k = l > r ? r / l : 1;
        qx = x * k; qz = z * k; qy = clamp(y, -hh, hh);
      } else { qx = clamp(x, -hx, hx); qy = clamp(y, -hy, hy); qz = clamp(z, -hz, hz); }
    };
    onShape(px, py, pz);
    let dx = 0, dy = 0, dz = 0;
    if (isCap && Math.hypot(px - clamp(px, -hh, hh), py, pz) < r) {
      const t = clamp(px, -hh, hh), l = Math.hypot(px - t, py, pz) || 1e-6;
      O.d = l - r; O.nx = (px - t) / l; O.ny = py / l; O.nz = pz / l; O.qx = t + O.nx * r; O.qy = O.ny * r; O.qz = O.nz * r;
      return O;
    }
    if (qx === px && qy === py && qz === pz) {           // centre is inside: push out the nearest way
      const top = (isCyl ? hh : hy) - py;
      O.d = -top; O.nx = 0; O.ny = 1; O.nz = 0; O.qx = px; O.qy = py + top; O.qz = pz;
      if (!isCyl) {
        const sx = hx - Math.abs(px), sz = hz - Math.abs(pz);
        if (sx < top && sx < sz) { O.d = -sx; O.nx = Math.sign(px); O.ny = 0; O.qx = O.nx * hx; O.qy = py; }
        else if (sz < top) { O.d = -sz; O.nz = Math.sign(pz); O.ny = 0; O.qz = O.nz * hz; O.qy = py; }
      } else {
        const l = Math.hypot(px, pz) || 1e-6, sr = r - l;
        if (sr < top) { O.d = -sr; O.nx = px / l; O.nz = pz / l; O.ny = 0; O.qx = O.nx * r; O.qz = O.nz * r; O.qy = py; }
      }
      return O;
    }
    for (let i = 0; i < 12; i++) {
      let wx = qx - px, wy = qy - py, wz = qz - pz;
      const a = wx * axx + wy * axy + wz * axz;
      wx -= a * axx; wy -= a * axy; wz -= a * axz;
      const l = Math.hypot(wx, wy, wz);
      if (l > RD) { const k = RD / l; wx *= k; wy *= k; wz *= k; }
      dx = px + wx; dy = py + wy; dz = pz + wz;
      const ox = qx, oy = qy, oz = qz;
      onShape(dx, dy, dz);
      if (Math.abs(ox - qx) + Math.abs(oy - qy) + Math.abs(oz - qz) < 1e-5) break;
    }
    let nx = dx - qx, ny = dy - qy, nz = dz - qz;
    const dist = Math.hypot(nx, ny, nz);
    if (dist < 1e-5) {                                    // disc cuts the surface: lift it out
      O.d = 0; O.nx = 0; O.ny = 1; O.nz = 0;
      if (isCap || py < (isCyl ? hh : hy)) { const l = Math.hypot(px - qx, pz - qz) || 1; O.nx = (px - qx) / l; O.nz = (pz - qz) / l; O.ny = 0; }
    } else { O.d = dist; O.nx = nx / dist; O.ny = ny / dist; O.nz = nz / dist; }
    O.qx = qx; O.qy = qy; O.qz = qz;
    return O;
  }

  /* One fixed step. inp: {thr, steer, jump(held), jumpHit} */
  function step(w, inp, dt, solids) {
    const p = w.p, v = w.v;
    const free = w.noControl > 0;
    if (free) w.noControl -= dt;
    const beam = w.grounded && w.ground && w.ground.own && w.ground.own.kind === 'beam' ? w.ground.own : null;
    const thr = free ? 0 : inp.thr, steer = free ? 0 : inp.steer * (beam ? 0.62 : 1);
    w.thr = thr; w.steer = steer;
    const fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw), rx = Math.cos(w.yaw), rz = -Math.sin(w.yaw);
    let vf = v[0] * fx + v[2] * fz;
    const sp = Math.abs(vf);

    /* jump, with a little forgiveness on both sides of the edge */
    if (inp.jumpHit) { w.buffer = 0.14; inp.jumpHit = false; }
    w.buffer -= dt; w.coyote -= dt;
    if (w.buffer > 0 && w.coyote > 0 && !free) {
      v[1] = Math.max(JUMP, v[1] * 0.55 + JUMP);
      w.buffer = 0; w.coyote = 0; w.jumping = true; w.grounded = false; w.air = 0.001;
      w.ev.push({ k: 'jump' });
    }

    /* the mouse runs on top: torque on the wheel */
    let s = w.spin * R;
    if (thr !== 0) {
      const tgt = thr > 0 ? thr * VMAX : thr * VBACK;
      const against = s * thr < 0 && Math.abs(s) > 0.3;
      if (against || Math.abs(s) < Math.abs(tgt)) {
        const a = against ? 34 : 24 * (1 - 0.5 * Math.min(1, Math.abs(s) / VMAX));
        s += Math.sign(tgt) * a * dt;
        if (!against && Math.abs(s) > Math.abs(tgt)) s = tgt;
      }
    } else if (w.grounded) {
      const drag = sp < 0.9 ? 9 : 4.2;
      s -= Math.sign(s) * Math.min(Math.abs(s), drag * dt);
    }
    w.spin = s / R;

    /* lean into the turn, turn because of the lean */
    const pace = clamp(sp / 8, 0, 1);
    const lim = mix(0.16, 0.62, Math.sqrt(pace));
    let aim = steer * lim;
    if (!w.grounded) aim *= 0.45;
    const om = w.grounded ? 11 : 7;
    w.leanV += ((aim - w.lean) * om * om - 2 * 0.78 * om * w.leanV) * dt;
    w.lean += w.leanV * dt;
    w.lean = clamp(w.lean, -1.35, 1.35);
    if (w.grounded) {
      const roll = G * Math.tan(clamp(w.lean, -0.7, 0.7)) * vf / Math.max(vf * vf, 12);
      const pivot = steer * 2.5 * (1 - sstep(0.6, 3.6, sp));
      w.yaw -= clamp(roll + pivot, -3, 3) * dt;
      w.yaw += (w.ground ? w.ground.w[1] * 0.3 : 0) * dt;
      if (beam && Math.abs(steer) < 0.05 && vf > 1) { let d = (beam.yaw - w.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; if (Math.abs(d) < 0.6) w.yaw += d * 1.5 * dt; }
    } else {
      w.yaw -= steer * 1.5 * dt;
      const side = 6.5 * steer * dt, fwd = (thr > 0 && vf < VMAX * 0.9 ? 3.2 : thr < 0 && vf > -2 ? -5.5 : 0) * Math.abs(thr) * dt;
      v[0] += rx * side + fx * fwd; v[2] += rz * side + fz * fwd;
    }

    /* gravity, heavier once the jump key is let go, lighter on the moon */
    let g = G * (w.gk || 1);
    if (w.jumping && v[1] > 2.6 && !inp.jump) g *= 2.3;
    if (v[1] < 0) w.jumping = false;
    v[1] -= g * dt;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;

    /* contacts */
    const cl = Math.cos(w.lean), sl = Math.sin(w.lean);
    const cyw = Math.cos(w.yaw), syw = Math.sin(w.yaw);
    const axx = cyw * cl, axy = -sl, axz = -syw * cl;      // axle, world
    const wasAir = w.air;
    let touch = false, best = 0.35, bn = null, bg = null, tip = 0, slip = 0;
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (!b.on) continue;
      const ox = p[0] - b.c[0], oy = p[1] - b.c[1], oz = p[2] - b.c[2], reach = b.rad + R + 0.05;
      if (ox * ox + oy * oy + oz * oz > reach * reach) continue;
      let nx, ny, nz, qx, qy, qz, d;
      if (b.shape === 'cyl') {
        closest(ox, oy, oz, axx, axy, axz, b); d = O.d;
        if (d >= RR) continue;
        nx = O.nx; ny = O.ny; nz = O.nz; qx = O.qx; qy = O.qy; qz = O.qz;
      } else {
        const A = b.ax, B = b.ay, C = b.az;
        closest(ox * A[0] + oy * A[1] + oz * A[2], ox * B[0] + oy * B[1] + oz * B[2], ox * C[0] + oy * C[1] + oz * C[2],
          axx * A[0] + axy * A[1] + axz * A[2], axx * B[0] + axy * B[1] + axz * B[2], axx * C[0] + axy * C[1] + axz * C[2], b);
        d = O.d;
        if (d >= RR) continue;
        nx = O.nx * A[0] + O.ny * B[0] + O.nz * C[0]; ny = O.nx * A[1] + O.ny * B[1] + O.nz * C[1]; nz = O.nx * A[2] + O.ny * B[2] + O.nz * C[2];
        qx = O.qx * A[0] + O.qy * B[0] + O.qz * C[0]; qy = O.qx * A[1] + O.qy * B[1] + O.qz * C[1]; qz = O.qx * A[2] + O.qy * B[2] + O.qz * C[2];
      }
      const pen = RR - d;
      /* surface speed at the touching point */
      const sx = b.v[0] + b.w[1] * qz - b.w[2] * qy, sy = b.v[1] + b.w[2] * qx - b.w[0] * qz, sz = b.v[2] + b.w[0] * qy - b.w[1] * qx;
      let ux = v[0] - sx, uy = v[1] - sy, uz = v[2] - sz;
      const vn = ux * nx + uy * ny + uz * nz;
      let jn = 0;
      if (vn < 0) {
        const e = vn < -4 ? b.bounce : 0;
        jn = -vn * (1 + e);
        v[0] += nx * jn; v[1] += ny * jn; v[2] += nz * jn;
        ux += nx * jn; uy += ny * jn; uz += nz * jn;
        if (vn < -2.2) {
          if (ny > 0.5) { if (wasAir > 0.1) { w.ev.push({ k: 'land', f: -vn, b }); w.lastLand = -vn; } }
          else w.ev.push({ k: 'bump', f: -vn, b });
        }
      }
      p[0] += nx * pen * 0.7; p[1] += ny * pen * 0.7; p[2] += nz * pen * 0.7;
      b.load += jn; b.hit = 1; b.lx = qx; b.ly = qy; b.lz = qz;
      /* rolling direction at this contact = normal x axle */
      let tx = ny * axz - nz * axy, ty = nz * axx - nx * axz, tz = nx * axy - ny * axx;
      let tl = Math.hypot(tx, ty, tz);
      if (tl > 0.05) {
        tx /= tl; ty /= tl; tz /= tl;
        const load = Math.max(jn, G * dt * Math.max(0, ny)), grip = b.grip === undefined ? 1 : b.grip;
        const slipV = ux * tx + uy * ty + uz * tz - w.spin * R;
        let jt = -slipV / (1 + 1 / K);
        jt = clamp(jt, -MU * grip * load, MU * grip * load);
        v[0] += tx * jt; v[1] += ty * jt; v[2] += tz * jt;
        w.spin -= jt / (K * R);
        slip = Math.max(slip, Math.abs(slipV));
        const lx = ty * nz - tz * ny, ly = tz * nx - tx * nz, lz = tx * ny - ty * nx;
        let js = -(ux * lx + uy * ly + uz * lz);
        js = clamp(js, -MU_SIDE * grip * load, MU_SIDE * grip * load);
        v[0] += lx * js; v[1] += ly * js; v[2] += lz * js;
      }
      if (ny > best) { best = ny; bn = [nx, ny, nz]; bg = b; }
      if (ny > 0.2) touch = true;
      /* hanging over a side edge tips the wheel */
      const arm = (qx + b.c[0] - p[0]) * cyw + (qz + b.c[2] - p[2]) * -syw + RD * sl;
      if (Math.abs(arm) > 0.03 && Math.abs(w.lean) < 0.9) tip -= arm * 95 * Math.max(0, ny);
    }
    w.leanV += tip * dt;
    w.slip = slip;
    if (bn) {
      if (!w.grounded && w.air > 0.03) w.accel = 0;
      w.grounded = true; w.coyote = 0.13; w.air = 0; w.n = bn; w.ground = bg;
    } else {
      w.grounded = false; w.air += dt;
      if (!touch) w.ground = null;
    }
    w.ang += w.spin * dt;
    vf = v[0] * fx + v[2] * fz;
    w.accel += ((vf - w.speed) / dt - w.accel) * Math.min(1, dt * 14);
    w.speed = vf;
  }

  return { R, RR, RD, G, JUMP, VMAX, clamp, mix, sstep, box, cyl, cap, orient, makeWheel, step, closest, O };
})();
if (typeof module !== 'undefined') module.exports = { Phys };
