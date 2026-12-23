/* ------------------------------------------------------------------ *
 *  SHAPES - most round things are carved from distance fields and
 *  turned into smooth meshes once, at load (surface nets).
 * ------------------------------------------------------------------ */
const { clamp, mix, sstep } = Phys;
const makeRng = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const sminK = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smaxK = (a, b, k) => -sminK(-a, -b, k);
/* ellipsoid distance, good enough near the surface */
function ell(x, y, z, rx, ry, rz) {
  const a = x / rx, b = y / ry, c = z / rz, k0 = Math.sqrt(a * a + b * b + c * c);
  const d = a / rx, e = b / ry, f = c / rz, k1 = Math.sqrt(d * d + e * e + f * f);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
function capsule(x, y, z, a, b, ra, rb = ra) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}
/* cheap smooth 3D value noise for shapes */
const noise3 = (() => {
  const h = (i, j, k) => { let n = (i * 374761393 + j * 668265263 + k * 2147483647 + 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    return mix(mix(mix(h(i, j, k), h(i + 1, j, k), u), mix(h(i, j + 1, k), h(i + 1, j + 1, k), u), v),
      mix(mix(h(i, j, k + 1), h(i + 1, j, k + 1), u), mix(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
  };
})();

function sdfMesh(sdf, lo, hi, cell, color) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const g = new Float32Array(nx * ny * nz), sy = nx, sz = nx * ny;
  /* skip blocks that are clearly far from the surface */
  const B = 4, far = cell * B * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = sdf(lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (k + 1.5) * cell), skip = Math.abs(d) > far;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++)
      g[a + b * sy + c * sz] = skip ? d : sdf(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz;
    v[0] = g[o]; v[1] = g[o + 1]; v[2] = g[o + sy]; v[3] = g[o + sy + 1]; v[4] = g[o + sz]; v[5] = g[o + sz + 1]; v[6] = g[o + sz + sy]; v[7] = g[o + sz + sy + 1];
    let m = 0; for (let c = 0; c < 8; c++) if (v[c] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]);
      x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
    id[o] = pos.length / 3; pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = g[o] < 0;
    const quad = (a, b, c, d, f) => { if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
    if (s !== g[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
    if (s !== g[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], s);
    if (s !== g[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], s);
  }
  const n = pos.length / 3, nor = new Float32Array(n * 3), col = color ? new Float32Array(n * 3) : null, e = cell * 0.35;
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], a, b, c, l;
    for (let r = 0; r < 2; r++) {
      a = sdf(x + e, y, z) - sdf(x - e, y, z); b = sdf(x, y + e, z) - sdf(x, y - e, z); c = sdf(x, y, z + e) - sdf(x, y, z - e);
      l = len3(a, b, c) || 1; a /= l; b /= l; c /= l;
      if (r === 0) { const d = clamp(sdf(x, y, z), -cell, cell); x -= a * d; y -= b * d; z -= c * d; }
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor[i * 3] = a; nor[i * 3 + 1] = b; nor[i * 3 + 2] = c;
    if (col) { const q = color(x, y, z, a, b, c); col[i * 3] = q[0]; col[i * 3 + 1] = q[1]; col[i * 3 + 2] = q[2]; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) { geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.userData.paint = color; }
  geo.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/* join plain geometries into one (position, normal, optional uv, one colour each) */
function mergeGeo(list) {
  let nv = 0, ni = 0; for (const { g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint32Array(ni);
  let a = 0, b = 0; const v = new THREE.Vector3(), m3 = new THREE.Matrix3();
  for (const { g, m, c = [1, 1, 1] } of list) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, gc = g.attributes.color; if (m) m3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); v.toArray(P, (a + i) * 3);
      v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(m3).normalize(); v.toArray(N, (a + i) * 3);
      if (u) { U[(a + i) * 2] = u.getX(i); U[(a + i) * 2 + 1] = u.getY(i); }
      for (let k = 0; k < 3; k++) C[(a + i) * 3 + k] = c[k] * (gc ? gc.array[i * 3 + k] : 1);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I[b + i] = g.index.array[i] + a; else for (let i = 0; i < p.count; i++) I[b + i] = a + i;
    a += p.count; b += g.index ? g.index.count : p.count;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(new THREE.BufferAttribute(I, 1));
  return o;
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

/* give a standard material fine surface detail and light that leaks through it.
   The numbers are uniforms: tune(mat, {...}) changes them later without a new shader */
function organic(mat, o = {}) {
  const U = mat.userData.org = { oBump: { value: new THREE.Vector4() }, oLeak: { value: new THREE.Vector4() }, oAmb: { value: new THREE.Vector4() } }; mat.userData.look = {};
  tune(mat, o); const bump = o.bump ? 1 : 0, leak = o.leak || o.thru ? 1 : 0;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying mat3 vNMx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vNMx = normalMatrix;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 oBump, oLeak, oAmb; varying vec3 vOP; varying mat3 vNMx;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 q = vOP * oBump.y * vec3(1., 1., oAmb.w); float n = vn3(q * .22) * .6 + vn3(q * .9) * .4; diffuseColor.rgb *= 1. + (n - .5) * oBump.z; }`)
      .replace('#include <normal_fragment_maps>', bump ? `#include <normal_fragment_maps>\n{ vec3 q = vOP * oBump.y * vec3(1., 1., oAmb.w); float e = .35; float n0 = vn3(q); vec3 gr = vec3(vn3(q + vec3(e,0,0)) - n0, vn3(q + vec3(0,e,0)) - n0, vn3(q + vec3(0,0,e)) - n0) / e; vec3 fq = fwidth(q); float fw = clamp(1.2 - fq.x - fq.y - fq.z, 0., 1.); normal = normalize(normal - vNMx * gr * oBump.x * fw); }` : '#include <normal_fragment_maps>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0 && ${leak}
        { float nl = dot(normal, directionalLights[0].direction); float wrap = max(0., (nl + .45) / 1.45) - max(0., nl);
          float back = pow(max(0., dot(-geometryViewDir, directionalLights[0].direction)), 2.) * .8 + max(0., -nl) * .55;
          reflectedLight.directDiffuse += diffuseColor.rgb * oLeak.rgb * directionalLights[0].color * (wrap * oLeak.w + back * oBump.w) * .3183; }
        #endif
        reflectedLight.indirectDiffuse *= oAmb.rgb;`);
  };
  mat.customProgramCacheKey = () => 'org' + bump + leak;
  return mat;
}
function tune(mat, o) {
  const k = Object.assign({ bump: 0, freq: 30, mottle: 0, leak: 0, leakCol: [1, .6, .3], thru: 0, amb: [1, 1, 1], streak: 1 }, mat.userData.look, o), U = mat.userData.org; mat.userData.look = k;
  U.oBump.value.set(k.bump, k.freq, k.mottle * 2, k.thru); U.oLeak.value.set(...k.leakCol, k.leak); U.oAmb.value.set(...k.amb, k.streak); return mat;
}
/* run a colour function over a finished mesh again: how one wheel becomes five cheeses */
function repaint(geo, fn = geo.userData.paint) {
  geo.userData.paint = fn; const p = geo.attributes.position.array, n = geo.attributes.normal.array, c = geo.attributes.color; for (let i = 0; i < p.length; i += 3) { const q = fn(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]); c.array[i] = q[0]; c.array[i + 1] = q[1]; c.array[i + 2] = q[2]; } c.needsUpdate = true; return geo;
}
/* box with round edges */
function rbox(w, h, l, r = 0.05, seg = 3) {
  const n = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, half = 0.5 / n, v = new THREE.Vector3(), k = new THREE.Vector3(); r = Math.min(r, w / 2, h / 2, l / 2);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); k.set(v.x - Math.sign(v.x) * half, v.y - Math.sign(v.y) * half, v.z - Math.sign(v.z) * half).normalize(); p.setXYZ(i, Math.sign(v.x) * (w / 2 - r) + k.x * r, Math.sign(v.y) * (h / 2 - r) + k.y * r, Math.sign(v.z) * (l / 2 - r) + k.z * r); q.setXYZ(i, k.x, k.y, k.z); }
  g.computeBoundingSphere(); return g;
}
const turned = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/* picnic cloth: scarf, flags and the menus share it */
function ginghamTex(n = 4, a = '#c8202b', b = '#fff6ea') {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = b; g.fillRect(0, 0, w, w); const s = w / n; g.fillStyle = a;
    g.globalAlpha = 0.56; for (let i = 0; i < n; i += 2) { g.fillRect(i * s, 0, s, w); g.fillRect(0, i * s, w, s); }
    g.globalAlpha = 0.62; for (let i = 0; i < n; i += 2) for (let j = 0; j < n; j += 2) g.fillRect(i * s, j * s, s, s);
    g.globalAlpha = 0.07; g.fillStyle = '#000'; for (let i = 0; i < w; i += 3) { g.fillRect(i, 0, 1, w); g.fillRect(0, i, w, 1); }
  }, { repeat: true });
}
