/* ------------------------------------------------------------------ *
 *  THE MOUSE - white, one grey ear, gingham scarf.
 *  Body and head are carved shapes with a real fur coat (stacked
 *  shells); limbs, tail and scarf are rebuilt every frame.
 *  Local space: feet at the origin, facing -Z.
 * ------------------------------------------------------------------ */
const FUR = { white: lin('#fbf7f0'), grey: lin('#7d828e'), pink: lin('#f0a3a0'), blush: lin('#f6c3b8'), skin: lin('#eeA39b'), dark: lin('#2a1c1c') };

/* tapered tube through a bent limb, rebuilt on the CPU */
class Limb {
  constructor(rings, seg) {
    this.r = rings; this.s = seg; const n = (rings + 1) * (seg + 1), ix = [];
    this.geo = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.n = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(n * 2);
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const o = i * (seg + 1) + j; uv[o * 2] = j / seg; uv[o * 2 + 1] = i / rings; if (i < rings && j < seg) ix.push(o, o + 1, o + seg + 1, o + 1, o + seg + 2, o + seg + 1); }
    this.geo.setAttribute('position', this.p); this.geo.setAttribute('normal', this.n); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(ix);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  }
  /* pt(t, out) gives the centre line, rad(t) the thickness */
  build(pt, rad) {
    const { r, s } = this, P = this.p.array, N = this.n.array, c = Limb.a, d = Limb.b, T = Limb.c, U = Limb.d, B = Limb.e;
    U.set(0.37, 0.05, 0.9).normalize();
    for (let i = 0; i <= r; i++) {
      const t = i / r; pt(t, c); pt(Math.min(1, t + 0.02), d); pt(Math.max(0, t - 0.02), T); T.subVectors(d, T).normalize();
      U.addScaledVector(T, -U.dot(T)); if (U.lengthSq() < 1e-5) U.set(1, 0, 0).addScaledVector(T, -T.x); U.normalize(); B.crossVectors(T, U);
      const q = rad(t);
      for (let j = 0; j <= s; j++) {
        const a = j / s * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), o = (i * (s + 1) + j) * 3;
        const nx = U.x * x + B.x * y, ny = U.y * x + B.y * y, nz = U.z * x + B.z * y;
        P[o] = c.x + nx * q; P[o + 1] = c.y + ny * q; P[o + 2] = c.z + nz * q; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz;
      }
    }
    this.p.needsUpdate = this.n.needsUpdate = true;
  }
}
Limb.a = new THREE.Vector3(); Limb.b = new THREE.Vector3(); Limb.c = new THREE.Vector3(); Limb.d = new THREE.Vector3(); Limb.e = new THREE.Vector3();

const uFur = { bend: { value: new THREE.Vector3(0, -0.5, 0) } };
function furMat(len, colorAttr, base) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: colorAttr, color: colorAttr ? 0xffffff : new THREE.Color().setRGB(...(base || FUR.white)), roughness: 0.95, envMapIntensity: 1.0 });
  m.alphaToCoverage = true;
  m.onBeforeCompile = s => {
    s.uniforms.uBend = uFur.bend;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shell; varying float vSh; varying vec3 vRoot; uniform vec3 uBend;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSh = shell; vRoot = position;
        vec3 bw = (vec4(uBend, 0.) * modelMatrix).xyz; bw -= objectNormal * dot(bw, objectNormal);
        float fl = ${len.toFixed(4)} * (0.82 + 0.36 * sin(position.x * 31. + position.y * 27.) * sin(position.z * 29. + 1.3));
        transformed += objectNormal * shell * fl + bw * shell * shell * fl;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSh; varying vec3 vRoot; float gCov;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = vRoot * 105., ci = floor(q), cf = q - ci - .5, r = h33(ci + 7.);
          float d = length(cf - (r - .5) * .55), top = .5 + .5 * r.z, th = .62 * (1. - pow(clamp(vSh / top, 0., 1.), 1.7));
          float aa = max(.12, fwidth(d) * .8); gCov = smoothstep(th + aa * .3, th - aa, d); 
          gCov = mix(gCov, 1. - vSh * .9, smoothstep(.5, 1.6, fwidth(q.x) + fwidth(q.y) + fwidth(q.z)));
          if (gCov < .03) discard;
          diffuseColor.rgb *= mix(.80, 1.10, vSh) * (.95 + .10 * r.y); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { float nl = dot(normal, directionalLights[0].direction); float wrap = max(0., (nl + .5) / 1.5) - max(0., nl); float rim = clamp(1. - dot(normal, geometryViewDir), 0., 1.); rim *= rim * rim;
          float bk = pow(max(0., dot(-geometryViewDir, directionalLights[0].direction)), 3.);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * (wrap * vec3(.55,.46,.42) + rim * vSh * (.10 + bk * 1.6)) * .3183;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * rim * vSh * .16; }
        #endif`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = gCov;');
  };
  m.customProgramCacheKey = () => 'fur' + len + colorAttr;
  return m;
}
function furMesh(geo, len, shells, colorAttr, base) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: colorAttr, color: colorAttr ? new THREE.Color(0.80, 0.78, 0.76) : new THREE.Color().setRGB(...(base || FUR.white)).multiplyScalar(0.79), roughness: 1 }));
  core.castShadow = true; core.receiveShadow = true; g.add(core);
  const ig = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) ig.setAttribute(k, geo.attributes[k]); ig.setIndex(geo.index);
  const sh = new Float32Array(shells); for (let i = 0; i < shells; i++) sh[i] = (i + 0.6) / shells;
  ig.setAttribute('shell', new THREE.InstancedBufferAttribute(sh, 1)); ig.instanceCount = shells; ig.boundingSphere = geo.boundingSphere;
  const coat = new THREE.Mesh(ig, furMat(len, colorAttr, base)); coat.receiveShadow = true; coat.renderOrder = 1; g.add(coat);
  g.userData.core = core; g.userData.coat = coat;
  return g;
}

/* chain of points that follow one another: tail and scarf ends */
class Rope {
  constructor(n, seg) { this.n = n; this.seg = seg; this.p = []; this.q = []; for (let i = 0; i < n; i++) { this.p.push(new THREE.Vector3(0, 0, i * seg)); this.q.push(new THREE.Vector3(0, 0, i * seg)); } this.fresh = true; }
  place(a, dir) { for (let i = 0; i < this.n; i++) { this.p[i].copy(a).addScaledVector(dir, i * this.seg); this.q[i].copy(this.p[i]); } this.fresh = false; }
}

function makeMouse(shells = 14) {
  const root = new THREE.Group(), torso = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group();
  root.add(torso); torso.add(neck); neck.add(head); neck.position.set(0, 0.485, -0.005); head.position.set(0, 0.185, -0.03);
  const shadow = m => { m.traverse(o => { if (o.isMesh) { o.castShadow = o.castShadow || o.userData.cast !== false; o.receiveShadow = true; } }); return m; };
  const greyMix = (x, y, z, d) => { const n = noise3(x * 26 + 3, y * 26 + 8, z * 26) * 0.045 + noise3(x * 9, y * 9, z * 9 + 4) * 0.05; return sstep(0.035, -0.02, d + n - 0.045); };

  /* body */
  const bodyS = (x, y, z) => { const ax = Math.abs(x);
    let d = ell(x, y - 0.262, z - 0.020, 0.178, 0.185, 0.165);
    d = sminK(d, ell(x, y - 0.41, z - 0.0, 0.118, 0.13, 0.105), 0.10);
    return sminK(d, ell(ax - 0.105, y - 0.165, z - 0.02, 0.092, 0.098, 0.105), 0.07); };
  const bodyGeo = sdfMesh(bodyS, [-0.26, 0.02, -0.22], [0.26, 0.58, 0.24], 0.0185, (x, y, z) => {
    let c = FUR.white; c = mixc(c, FUR.grey, greyMix(x, y, z, len3((x - 0.075) * 1.0, (y - 0.30) * 0.9, (z - 0.16) * 0.8) - 0.095));
    return c; });
  torso.add(furMesh(bodyGeo, 0.034, shells, true));

  /* head */
  const headS = (x, y, z) => { const ax = Math.abs(x);
    let d = ell(x, y - 0.012, z - 0.02, 0.238, 0.218, 0.226);
    d = sminK(d, ell(ax - 0.098, y + 0.082, z + 0.105, 0.108, 0.094, 0.108), 0.075);
    d = sminK(d, ell(x, y + 0.062, z + 0.205, 0.080, 0.066, 0.105), 0.085);
    d = smaxK(d, -(len3(ax - 0.118, y - 0.030, z + 0.212) - 0.046), 0.030);
    return d; };
  const headGeo = sdfMesh(headS, [-0.30, -0.27, -0.36], [0.30, 0.27, 0.29], 0.0185, (x, y, z) => {
    let c = FUR.white; const ax = Math.abs(x);
    c = mixc(c, FUR.blush, 0.62 * sstep(0.10, 0.02, len3(ax - 0.165, y + 0.085, z + 0.135)));
    c = mixc(c, FUR.pink, 0.55 * sstep(0.055, 0.02, len3(x, y + 0.045, z + 0.31)));
    const p = Math.min(len3((x + 0.150) * 0.95, (y - 0.135) * 0.9, (z - 0.05) * 0.85) - 0.140, len3(x + 0.125, y - 0.05, z + 0.16) - 0.072);
    return mixc(c, FUR.grey, greyMix(x, y, z, p)); });
  head.add(furMesh(headGeo, 0.026, shells, true));

  const skin = (o = {}) => organic(new THREE.MeshPhysicalMaterial(Object.assign({ color: new THREE.Color().setRGB(...FUR.skin), roughness: 0.48, clearcoat: 0.12, clearcoatRoughness: 0.6 }, o)), { bump: 0.05, freq: 60, mottle: 0.05, leak: 0.7, leakCol: [1.1, 0.42, 0.34], thru: 0.2 });

  /* ears: a cup, pink inside, glowing when the sun is behind them */
  const ears = [];
  const earW = y => 1 + 0.55 * sstep(0.02, -0.17, y) - 0.10 * sstep(0.05, 0.17, y);          // slimmer root, fuller top
  const earOut = (x, y, z) => ell(x * earW(y), y, z, 0.140, 0.170, 0.040), earIn = (x, y, z) => ell(x * earW(y), y - 0.004, z + 0.034, 0.118, 0.147, 0.042);
  const earG = [true, false].map(notch => sdfMesh((x, y, z) => { let d = smaxK(earOut(x, y, z), -earIn(x, y, z), 0.012); if (notch) d = smaxK(d, 0.030 - Math.hypot(x + 0.128, y - 0.070), 0.010); return d; }, [-0.17, -0.19, -0.06], [0.17, 0.19, 0.06], 0.0115));
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(), e = new THREE.Group(); piv.position.set(s * 0.138, 0.150, 0.035); piv.add(e); head.add(piv);
    const base = s < 0 ? FUR.grey : FUR.white, g = earG[s < 0 ? 0 : 1], p = g.attributes.position, n = p.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = sstep(0.012, -0.004, earIn(x, y, z)); const c = mixc(base, mixc(lin('#f5b3a8'), lin('#e88f8c'), sstep(0.10, 0.02, Math.hypot(x, y + 0.03))), q); c.forEach((v, k) => { col[i * 3 + k] = v; }); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, organic(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), { bump: 0.05, freq: 40, mottle: 0.05, leak: 0.6, leakCol: [1.15, 0.45, 0.36], thru: 0.95 }));
    m.castShadow = m.receiveShadow = true; m.position.set(s * 0.030, 0.140, 0); e.add(m);
    /* short fur on the back of the ear */
    const bi = [], q = g.index.array, zc = i => p.getZ(i) - 0.002; for (let i = 0; i < q.length; i += 3) if (g.attributes.normal.getZ(q[i]) > 0.05 && zc(q[i]) > -0.012) bi.push(q[i], q[i + 1], q[i + 2]);
    const bg = new THREE.BufferGeometry(); for (const k in g.attributes) bg.setAttribute(k, g.attributes[k]); bg.setIndex(bi); bg.boundingSphere = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere);
    const f = furMesh(bg, 0.014, Math.max(5, shells >> 1), true); f.userData.core.visible = false; f.position.copy(m.position); e.add(f);
    e.rotation.set(0.10, s * -0.34, s * -0.34, 'YXZ');
    ears.push({ piv, s, a: 0, v: 0, b: 0, bv: 0 });
  }

  /* face */
  const glossy = new THREE.MeshPhysicalMaterial({ color: 0x0b0607, roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.55 });
  const eyes = [], spark = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), fog: false });
  const lidMat = [new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...FUR.grey), roughness: 1 }), new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...FUR.white), roughness: 1 })];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.112, 0.030, -0.176); e.rotation.y = s * -0.42; head.add(e);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.057, 28, 20), glossy); ball.scale.set(1, 1.12, 0.85); ball.castShadow = true; e.add(ball);
    const h1 = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 10), spark); h1.position.set(-0.017, 0.027, -0.041); e.add(h1);
    const h2 = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), spark); h2.position.set(0.017, -0.017, -0.0455); e.add(h2);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0625, 24, 12, 0, 6.2832, 0, Math.PI / 2), lidMat[s < 0 ? 0 : 1]); lid.scale.set(1, 1.12, 0.88); lid.rotation.x = 0.75; e.add(lid);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.042, 4, 8), new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...mixc(FUR.grey, FUR.dark, 0.35)), roughness: 1 }));
    br.rotation.z = Math.PI / 2; const bp = new THREE.Group(); bp.position.set(s * 0.108, 0.128, -0.196); bp.add(br); head.add(bp);
    eyes.push({ e, ball, lid, brow: bp, s });
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.031, 20, 14), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#e8636b'), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 })); nose.scale.set(1.05, 0.8, 0.75); nose.position.set(0, -0.034, -0.322); nose.castShadow = true; head.add(nose);
  const line = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...FUR.dark), roughness: 0.9 });
  const smile = pts => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 14, 0.0042, 6), line); head.add(m); return m; };
  smile([[0, -0.055, -0.325], [0, -0.078, -0.316]]);
  const mouthL = smile([[0, -0.078, -0.317], [-0.028, -0.096, -0.300], [-0.060, -0.086, -0.268]]), mouthR = smile([[0, -0.078, -0.317], [0.028, -0.096, -0.300], [0.060, -0.086, -0.268]]);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.008), new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.25, clearcoat: 0.6 })); teeth.position.set(0, -0.098, -0.300); teeth.rotation.x = -0.25; head.add(teeth);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), new THREE.MeshStandardMaterial({ color: 0x5a1016, roughness: 0.5 })); mouth.position.set(0, -0.112, -0.268); mouth.scale.set(0.01, 0.01, 0.01); head.add(mouth);
  const wm = new THREE.MeshStandardMaterial({ color: 0xf6f1ea, roughness: 0.5 }), whisk = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const g = new THREE.CylinderGeometry(0.0009, 0.0024, 0.21, 5, 5); g.translate(0, 0.105, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + p.getY(k) ** 2 * 1.4);
    const m = new THREE.Mesh(g, wm); m.position.set(s * 0.068, -0.058 - i * 0.012, -0.262); m.rotation.set(0.15, s * -0.35, s * -(1.32 + i * 0.20), 'YXZ'); head.add(m); whisk.push(m);
  }
  /* tuft on the forehead */
  { const g = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.20, c = new THREE.ConeGeometry(0.014, 0.085 - Math.abs(i - 4) * 0.006, 6); c.translate(0, 0.036, 0); g.push({ g: c, m: M4((i - 4) * 0.010, 0.215, -0.035 - (i % 2) * 0.018, -0.75 + (i % 3) * 0.16, a * 0.5, -a) }); }
    const t = new THREE.Mesh(mergeGeo(g), new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...FUR.white), roughness: 1 })); t.castShadow = true; head.add(t); }

  /* limbs */
  const mkLimb = (len, c) => { const l = new Limb(10, 12), m = furMesh(l.geo, len, Math.max(6, shells >> 1), false, c); m.traverse(o => { o.frustumCulled = false; }); root.add(m); return l; };
  const arms = [mkLimb(0.017), mkLimb(0.017)], legs = [mkLimb(0.022), mkLimb(0.022)];
  const handGeo = sdfMesh((x, y, z) => { let d = ell(x, y, z, 0.034, 0.023, 0.036);
    for (const [a, b] of [[[-0.017, 0, -0.024], [-0.028, -0.002, -0.058]], [[0, 0.002, -0.028], [0, 0, -0.067]], [[0.017, 0, -0.024], [0.028, -0.002, -0.058]], [[0.024, 0, 0.002], [0.052, -0.006, -0.014]]]) d = sminK(d, capsule(x, y, z, a, b, 0.0115, 0.0098), 0.012);
    return d; }, [-0.05, -0.04, -0.09], [0.07, 0.04, 0.05], 0.0062);
  const footGeo = sdfMesh((x, y, z) => { let d = ell(x, y - 0.024, z + 0.012, 0.040, 0.026, 0.078);
    for (const k of [-1.5, -0.5, 0.5, 1.5]) d = sminK(d, capsule(x, y, z, [k * 0.017, 0.022, -0.062], [k * 0.026, 0.015, -0.112 + Math.abs(k) * 0.010], 0.0145, 0.0125), 0.014);
    return smaxK(d, -y - 0.0, 0.01); }, [-0.065, -0.01, -0.14], [0.065, 0.07, 0.085], 0.0075);
  const skm = skin(), hands = [], feet = [];
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(handGeo, skm); h.castShadow = h.receiveShadow = true; const hg = new THREE.Group(); h.scale.x = -s; hg.add(h); root.add(hg); hands.push(hg);
    const f = new THREE.Mesh(footGeo, skm); f.castShadow = f.receiveShadow = true; const fg = new THREE.Group(); fg.add(f); root.add(fg); feet.push(fg);
  }
  skm.side = THREE.DoubleSide;

  /* tail and scarf live in world space */
  const loose = new THREE.Group();
  const tailL = new Limb(30, 9), tail = new THREE.Mesh(tailL.geo, skin({ color: new THREE.Color('#e79c92') })); tail.castShadow = tail.receiveShadow = true; tail.frustumCulled = false; loose.add(tail);
  const tailR = new Rope(15, 0.052);
  const cloth = ginghamTex(4); const cm = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.92, side: THREE.DoubleSide });
  cm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nreflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * max(0., -dot(normal, directionalLights[0].direction)) * .10;\n#endif`); };
  /* wrap round the neck: two rolled turns */
  { const list = [];
    for (let k = 0; k < 2; k++) {
      const g = new THREE.BufferGeometry(), A = 72, B = 16, p = [], n = [], u = [], ix = [];
      const c = a => { const y = 0.468 + k * 0.040 + Math.sin(a * 2 + k * 2.1) * 0.009, w = 0.012 * Math.sin(a * 5 + k * 3) + 0.006 * Math.sin(a * 11); return [Math.sin(a) * (0.128 - k * 0.012 + w * 0.4), y, Math.cos(a) * (0.120 - k * 0.012 + w * 0.4) - 0.006]; };
      for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, q = c(a), ox = Math.sin(a), oz = Math.cos(a), r = 0.044 + 0.005 * Math.sin(a * 7 + k) + 0.003 * Math.sin(a * 13 + 2);
        for (let j = 0; j <= B; j++) { const b = j / B * Math.PI * 2, cx = Math.cos(b), sy = Math.sin(b), rr = r * (1 + 0.09 * Math.sin(b * 3 + a * 4) + 0.05 * Math.sin(b * 5 - a * 3)); p.push(q[0] + ox * cx * rr, q[1] + sy * rr * 0.82, q[2] + oz * cx * rr); n.push(ox * cx, sy, oz * cx); u.push(i / A * 5, j / B * 1.6); 
          if (i < A && j < B) { const o = i * (B + 1) + j; ix.push(o, o + B + 1, o + 1, o + 1, o + B + 1, o + B + 2); } } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); list.push({ g });
    }
    const knot = new THREE.SphereGeometry(0.044, 18, 14); { const p = knot.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.12 * Math.sin(p.getX(i) * 130) * Math.sin(p.getY(i) * 110); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.92, p.getZ(i) * f * 0.8); } knot.computeVertexNormals(); }
    list.push({ g: knot, m: M4(0.062, 0.487, 0.142) });
    const m = new THREE.Mesh(mergeGeo(list), cm); m.castShadow = m.receiveShadow = true; torso.add(m); }
  /* two loose ends */
  const strips = [0, 1].map(k => { const n = 9, w = 5, g = new THREE.BufferGeometry(), ix = [], u = [];
    for (let i = 0; i < n * 2; i++) for (let j = 0; j < w; j++) { u.push(j / (w - 1) * 0.62, i / (n * 2 - 1) * 2.1); if (i < n * 2 - 1 && j < w - 1) { const o = i * w + j; ix.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); } }
    const p = new THREE.BufferAttribute(new Float32Array(n * 2 * w * 3), 3).setUsage(THREE.DynamicDrawUsage), nn = new THREE.BufferAttribute(new Float32Array(n * 2 * w * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', p); g.setAttribute('normal', nn); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    const m = new THREE.Mesh(g, cm); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; loose.add(m);
    return { r: new Rope(n, k ? 0.040 : 0.047), w, p, g, k }; });

  /* ---------------------------------------------------------------- */
  const V = () => new THREE.Vector3();
  const f = V(), r = V(), u = V(), up = V(), tl = V(), a = V(), b = V(), c = V(), d = V(), e = V(), bx = V(), by = V(), bz = V(), wv = V(), mat = new THREE.Matrix4(), inv = new THREE.Matrix4(), qh = new THREE.Quaternion(), prevRoot = V();
  const st = { face: 0, faceV: 0, alpha: 0, ph: 0, crouch: 0, crV: 0, air: 0, grab: 0, up: 0, flail: 0, t: 0, blink: 2, idle: 0, tiltF: 0, tiltS: 0, look: 0, lookP: 0, vy: 0, bob: 0, cheer: 0, wave: 0, fall: 0, first: true, dizzy: 0, gait: 0, hop: 0, pv: V() };
  const ease = (x, y, k, dt) => x + (y - x) * (1 - Math.exp(-k * dt));
  const armP = [V(), V()], armT = [V(), V()], legP = [V(), V()], legT = [V(), V()], ctl = V();
  const quad = (p0, p1, p2) => (t, o) => { const k = 1 - t; o.set(0, 0, 0).addScaledVector(p0, k * k).addScaledVector(p1, 2 * k * t).addScaledVector(p2, t * t); };

  /* s: wheel state (already interpolated). m: mood {fall, cheer, wave, look:Vector3|null} */
  function update(dt, w, m = {}) {
    dt = Math.min(dt, 0.05); st.t += dt; const T = st.t;
    const R = Phys.R, sp = w.spin * R, sa = Math.abs(sp), still = sa < 0.25 && !m.fall;
    f.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)); r.set(Math.cos(w.yaw), 0, -Math.sin(w.yaw));
    /* turn round to run the wheel backwards */
    const want = m.face !== undefined ? m.face : (w.thr < -0.1 && w.speed < 0.4) || (w.speed < -0.6 && w.thr <= 0.1) ? Math.PI : 0;
    const pf = st.face; st.face = ease(st.face, want, 9, dt); st.hop = Math.min(1, Math.abs(st.face - pf) / Math.max(dt, 1e-3) / 9);
    st.air = ease(st.air, w.grounded ? 0 : 1, w.grounded ? 18 : 22, dt);
    const rising = !w.grounded && w.v[1] > -1.0, G = !w.grounded && !m.fall;
    st.grab = ease(st.grab, G && rising ? 1 : 0, G ? 16 : 10, dt); st.up = ease(st.up, G && !rising ? 1 : 0, 9, dt);
    st.fall = ease(st.fall, m.fall ? 1 : 0, 8, dt); st.cheer = ease(st.cheer, m.cheer ? 1 : 0, 8, dt); st.wave = ease(st.wave, m.wave ? 1 : 0, 7, dt);
    st.idle = still && w.grounded ? st.idle + dt : 0;
    /* where the feet are on the rim: ahead of the top when speeding up */
    const acc = clamp(w.accel, -14, 14) * (w.grounded ? 1 : 0.2);
    st.alpha = ease(st.alpha, clamp(acc * 0.020 + sp * 0.006, -0.26, 0.26), 9, dt);
    st.tiltF = ease(st.tiltF, clamp(acc * 0.026 + sp * 0.014, -0.40, 0.42) + st.grab * 0.35, 8, dt);
    st.tiltS = ease(st.tiltS, -w.lean * 0.18 + w.steer * 0.12, 8, dt);
    /* squash on landing */
    const tgt = st.grab * 0.62 + (still ? 0.02 : 0.10) + Math.min(0.25, Math.abs(w.lean) * 0.25);
    st.crV += ((tgt - st.crouch) * 210 - st.crV * 17) * dt; st.crouch = clamp(st.crouch + st.crV * dt, -0.12, 1);
    const cl = Math.cos(w.lean), sl = Math.sin(w.lean);
    u.set(0, cl, 0).addScaledVector(r, sl);                                // wheel's own up
    tl.copy(r).multiplyScalar(cl); tl.y -= sl;                              // axle
    /* root frame */
    const ca = Math.cos(st.alpha), sna = Math.sin(st.alpha);
    root.position.set(w.p[0], w.p[1], w.p[2]).addScaledVector(u, ca * (R + 0.006)).addScaledVector(f, sna * R);
    const wob = (1 - sstep(0.4, 2.6, sa)) * (w.grounded ? 1 : 0.3) * (m.calm ? 0.35 : 1);
    const wS = Math.sin(T * 3.1) * 0.05 * wob + Math.sin(T * 7.3) * 0.022 * wob, wF = Math.sin(T * 2.3 + 1) * 0.035 * wob;
    by.set(0, 1, 0).addScaledVector(f, st.tiltF + wF + sna * 0.3).addScaledVector(r, sl * 0.35 + st.tiltS + wS).normalize();
    a.copy(f).multiplyScalar(Math.cos(st.face)).addScaledVector(r, Math.sin(st.face));   // facing
    bz.copy(a).negate(); bz.addScaledVector(by, -bz.dot(by)).normalize(); bx.crossVectors(by, bz);
    mat.makeBasis(bx, by, bz); root.quaternion.setFromRotationMatrix(mat); root.updateMatrix(); root.matrixWorld.copy(root.matrix); inv.copy(root.matrix).invert();
    /* gait */
    const cad = clamp(sa / mix(0.26, 1.5, clamp(sa / 9, 0, 1)), 0, 6.4) * Math.sign(sp); st.gait = ease(st.gait, clamp(sa / 1.2, 0, 1) * (w.grounded ? 1 : 0.25), 10, dt);
    st.ph += cad * dt + (still ? wob * dt * 0.0 : 0);
    const run = st.gait, amp = 0.135 * run, ph = st.ph * Math.PI * 2;
    st.bob = Math.abs(Math.sin(ph)) * 0.026 * run;
    const cr = st.crouch, hipY = -cr * 0.105 + st.bob + st.hop * 0.09 + st.fall * 0.10 + st.cheer * Math.max(0, Math.sin(T * 10)) * 0.045;
    torso.position.set(Math.sin(ph) * 0.012 * run, hipY, 0.01 + cr * 0.045);
    torso.rotation.set(-cr * 0.72 + Math.sin(T * 9) * 0.10 * st.fall + st.cheer * Math.sin(T * 9) * 0.05, Math.sin(ph) * 0.13 * run - w.steer * 0.12 * Math.cos(st.face), Math.sin(ph) * 0.055 * run + Math.sin(T * 13) * 0.12 * st.fall, 'YXZ');
    torso.scale.set(1 + cr * 0.05, 1 - Math.max(0, cr) * 0.10, 1 + cr * 0.05);
    torso.updateMatrix();
    /* head stays level and looks into the turn */
    const dirFace = Math.cos(st.face); let ly = -w.steer * 0.5 * dirFace - clamp(w.lean, -0.5, 0.5) * 0.2, lp = 0;
    if (still && !m.look && st.idle > 2.4 && !m.calm) { ly += Math.sin(T * 0.7) * 0.7; lp += Math.sin(T * 0.9) * 0.12; }
    if (m.look) { a.copy(m.look).applyMatrix4(inv).sub(d.set(0, 0.68, 0)); ly = clamp(Math.atan2(-a.x, -a.z), -1.25, 1.25); lp = clamp(Math.atan2(a.y, Math.hypot(a.x, a.z)), -0.5, 0.6); }
    st.look = ease(st.look, ly, 7, dt); st.lookP = ease(st.lookP, lp + (G ? (rising ? 0.16 : -0.34) : 0), 7, dt);
    neck.rotation.set(-torso.rotation.x * 0.9 + (st.tiltF + sna * 0.3) * 0.85 + st.lookP + Math.cos(ph * 2) * 0.03 * run, st.look, st.look * -0.10 + Math.sin(ph) * -0.03 * run + Math.sin(T * 14) * 0.16 * st.fall - (sl * 0.35 + st.tiltS) * -0.5 * dirFace, 'YXZ');
    neck.position.y = 0.485 - cr * 0.02;
    /* ears trail behind every bump */
    const vy = w.v[1], ay = clamp((vy - st.vy) / Math.max(dt, 1e-3), -160, 160); st.vy = vy;
    for (const q of ears) {
      q.v += (-ay * 0.10 + (-clamp(sp, -3, 9) * 0.028 * dirFace - clamp(vy, -12, 8) * 0.030 - q.a) * 190 - q.v * 11) * dt; q.a = clamp(q.a + q.v * dt, -0.75, 0.75);
      const tw = Math.max(0, Math.sin(T * 0.9 + q.s) - 0.985) * 24 * Math.sin(T * 40);
      q.piv.rotation.set(-q.a * 0.95, q.s * q.a * 0.35, q.s * (-0.02 + q.a * 0.25 + tw * 0.2) - w.lean * 0.12 * dirFace, 'YXZ');
    }
    /* eyes */
    st.blink -= dt; if (st.blink < -0.13) st.blink = 1.6 + Math.random() * 3.2;
    const shut = st.blink < 0 ? Math.sin(clamp(-st.blink / 0.13, 0, 1) * Math.PI) : 0, wide = Math.max(st.fall, st.up * 0.6), joy = st.cheer;
    for (const q of eyes) {
      q.lid.rotation.x = mix(mix(1.02, 1.35, wide), -0.75, Math.max(shut, joy * 0.22)); q.ball.scale.set(1 + wide * 0.10, 1.12 + wide * 0.14, 0.85);
      q.brow.position.y = 0.128 + wide * 0.022 + joy * 0.012 - st.grab * 0.014; q.brow.rotation.z = q.s * (-0.22 - wide * 0.35 + st.grab * 0.62 - joy * 0.10);
    }
    const open = clamp(st.fall * 1.0 + joy * 0.85 + st.up * 0.35 + st.wave * 0.35, 0, 1); mouth.scale.set(0.01 + open * 0.85, 0.01 + open * (0.8 + 0.25 * Math.sin(T * 17) * st.fall), 0.01 + open * 0.6); mouthL.visible = mouthR.visible = open < 0.25;
    nose.position.y = -0.034 + Math.sin(T * 11) * 0.0018 * (Math.sin(T * 1.3) > 0.2 ? 1 : 0);
    whisk.forEach((q, i) => { q.rotation.x = 0.15 + Math.sin(T * 13 + i) * 0.02 + clamp(sp, 0, 9) * 0.02 * dirFace; });

    /* legs: feet step on the turning rim */
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1; let k = ((st.ph + i * 0.5) % 1 + 1) % 1, off, lift;
      if (k < 0.55) { off = mix(-1, 1, k / 0.55); lift = 0; } else { const q = (k - 0.55) / 0.45; off = mix(1, -1, q * q * (3 - 2 * q)); lift = Math.sin(q * Math.PI); }
      const jig = still ? Math.max(0, Math.sin(T * 2.2 + i * Math.PI)) ** 6 * 0.014 * wob : 0;
      const an = st.alpha + (off * amp + Math.sin(T * 12 + i * 2.5) * 0.10 * st.fall) / R, h = lift * 0.075 * run + jig + st.fall * (0.05 + 0.06 * Math.sin(T * 15 + i * 3)) + st.hop * 0.07;
      const side = s * (0.083 + cr * 0.012) * (dirFace < 0 ? -1 : 1);
      b.set(w.p[0], w.p[1], w.p[2]).addScaledVector(u, Math.cos(an) * (R + 0.004 + h)).addScaledVector(f, Math.sin(an) * (R + 0.004 + h)).addScaledVector(tl, side);
      c.copy(b).applyMatrix4(inv);                                          // foot, rider space
      feet[i].position.copy(c);
      /* foot lies along the rim */
      by.copy(u).multiplyScalar(Math.cos(an)).addScaledVector(f, Math.sin(an)); a.copy(f).multiplyScalar(Math.cos(an)).addScaledVector(u, -Math.sin(an)).multiplyScalar(dirFace >= 0 ? 1 : -1);
      a.addScaledVector(tl, s * 0.22 * (dirFace < 0 ? -1 : 1)).addScaledVector(by, -lift * 0.35 * run); bz.copy(a).negate().normalize(); by.addScaledVector(bz, -by.dot(bz)).normalize(); bx.crossVectors(by, bz);
      mat.makeBasis(bx, by, bz); qh.setFromRotationMatrix(mat); feet[i].quaternion.copy(root.quaternion).invert().multiply(qh);
      legP[i].set(s * 0.098, 0.165, 0.012).applyMatrix4(torso.matrix);
      d.set(0, 0.040, 0.045).applyQuaternion(feet[i].quaternion).add(c);    // ankle
      const L = legP[i].distanceTo(d), bend = Math.sqrt(Math.max(0, 0.235 * 0.235 - L * L)) * 0.95;
      ctl.addVectors(legP[i], d).multiplyScalar(0.5); ctl.x += s * bend * 0.45; ctl.z -= bend * 0.95; ctl.y += bend * 0.15; legT[i].copy(d);
      legs[i].build(quad(legP[i], ctl, legT[i]), t => mix(0.078, 0.030, Math.pow(t, 0.8)));
    }
    /* arms */
    const bal = Math.max(wob * 0.9, Math.min(1, Math.abs(w.lean) * 1.6)), swing = Math.sin(ph) * run;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1; armP[i].set(s * 0.118, 0.425, -0.012).applyMatrix4(torso.matrix);
      /* running / balancing */
      c.set(s * (0.245 + bal * 0.055), 0.33 + bal * 0.10 + s * (sl * dirFace) * -0.20 + Math.sin(T * 6.5 + i * 2) * 0.030 * bal, -0.045 - s * swing * 0.115);
      /* holding on to the wheel in a hop */
      if (st.grab > 0.01) { const an = st.alpha + 0.42; b.set(w.p[0], w.p[1], w.p[2]).addScaledVector(u, Math.cos(an) * (R + 0.02)).addScaledVector(f, Math.sin(an) * (R + 0.02) * (dirFace < 0 ? -1 : 1)).addScaledVector(tl, s * 0.165 * (dirFace < 0 ? -1 : 1)).applyMatrix4(inv); c.lerp(b, st.grab); }
      if (st.up > 0.01) c.lerp(b.set(s * 0.285, 0.60 + Math.sin(T * 16 + i * 2) * 0.03, -0.06), st.up * 0.9);
      if (st.fall > 0.01) c.lerp(b.set(s * (0.25 + 0.06 * Math.sin(T * 17 + i)), 0.62 + 0.14 * Math.sin(T * 19 + i * 2.6), -0.05 + 0.10 * Math.cos(T * 19 + i * 2.6)), st.fall);
      if (st.cheer > 0.01) c.lerp(b.set(s * (0.325 + 0.035 * Math.sin(T * 10)), 0.63 + 0.045 * Math.sin(T * 10 + i * 0.6) + hipY, -0.06), st.cheer);
      if (st.wave > 0.01 && i === 1) c.lerp(b.set(0.345 + 0.05 * Math.sin(T * 9.5), 0.60, -0.09), st.wave);
      const L = armP[i].distanceTo(c), max = 0.285; if (L > max) c.sub(armP[i]).multiplyScalar(max / L).add(armP[i]);
      const l2 = Math.min(L, max), bend = Math.sqrt(Math.max(0, 0.295 * 0.295 - l2 * l2)) * 0.55;
      ctl.addVectors(armP[i], c).multiplyScalar(0.5); ctl.x += s * bend * 0.75; ctl.y -= bend * 0.45; ctl.z += bend * 0.55;
      armT[i].copy(c); arms[i].build(quad(armP[i], ctl, armT[i]), t => mix(0.052, 0.027, t));
      a.subVectors(c, ctl).normalize(); hands[i].position.copy(c).addScaledVector(a, 0.022);
      bz.copy(a).negate(); by.set(0, 1, 0); if (i === 1 && st.wave > 0.5) by.set(0, 0.1, 1); by.addScaledVector(bz, -by.dot(bz)); if (by.lengthSq() < 0.02) by.set(0, 0, -1).addScaledVector(bz, bz.z); by.normalize(); bx.crossVectors(by, bz);
      mat.makeBasis(bx, by, bz); hands[i].quaternion.setFromRotationMatrix(mat);
    }
    root.updateMatrixWorld(true);

    /* wind = minus our own speed, plus a breeze */
    wv.set(-w.v[0], -w.v[1], -w.v[2]).multiplyScalar(0.9); wv.x += 1.1 + Math.sin(T * 1.7) * 0.8; wv.z += 0.5 * Math.sin(T * 1.1 + 2);
    b.set(0, -0.55, 0).addScaledVector(wv, 0.09); uFur.bend.value.lerp(b, 1 - Math.exp(-dt * 8));

    /* tail: base on the rump, springs toward a lazy S */
    const jump = st.first || prevRoot.distanceTo(root.position) > 3; prevRoot.copy(root.position);
    a.set(0, 0.145, 0.128).applyMatrix4(torso.matrixWorld); bz.set(0, 0, 1).transformDirection(torso.matrixWorld); by.set(0, 1, 0); bx.set(1, 0, 0).transformDirection(torso.matrixWorld);
    if (jump) tailR.place(a, bz);
    { const P = tailR.p, Q = tailR.q, n = tailR.n, S = tailR.seg; const h = dt * dt;
      for (let i = 1; i < n; i++) {
        const k = i / (n - 1), p = P[i], q = Q[i]; b.copy(p).sub(q).multiplyScalar(Math.pow(0.03, dt)); q.copy(p); p.add(b);
        const an = 0.15 + k * 1.75 - k * k * 0.7; c.copy(a).addScaledVector(bz, Math.sin(Math.min(1.5, an + 0.35)) * S * i * (0.86 - k * 0.30)).addScaledVector(by, S * i * (k * 0.80 - 0.12)).addScaledVector(bx, Math.sin(T * 1.9 + k * 4.2) * 0.10 * k - w.steer * 0.12 * k * dirFace);
        p.addScaledVector(c.sub(p), Math.min(1, dt * mix(26, 7, k))); p.y -= 3 * h; p.addScaledVector(wv, 0.55 * k * h * 9);
      }
      for (let it = 0; it < 6; it++) { P[0].copy(a); P[1].copy(a).addScaledVector(bz, S * 0.90).addScaledVector(by, S * 0.32); for (let i = 2; i < n; i++) { b.subVectors(P[i], P[i - 1]); const l = b.length() || 1e-4; if (i === 2) P[2].addScaledVector(b, (S - l) / l); else { P[i].addScaledVector(b, (S - l) / l * 0.6); P[i - 1].addScaledVector(b, -(S - l) / l * 0.4); } } }
      tailL.build((t, o) => { const x = t * (n - 1), i = Math.min(n - 2, x | 0), k = x - i, p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)], k2 = k * k, k3 = k2 * k;
        for (const ax of ['x', 'y', 'z']) o[ax] = 0.5 * (2 * p1[ax] + (p2[ax] - p0[ax]) * k + (2 * p0[ax] - 5 * p1[ax] + 4 * p2[ax] - p3[ax]) * k2 + (3 * p1[ax] - p0[ax] - 3 * p2[ax] + p3[ax]) * k3); }, t => (0.0205 * (1 - t) + 0.0062) * (1 + 0.035 * Math.sin(t * 190)));
    }
    /* scarf ends */
    for (const q of strips) {
      a.set(0.062 + (q.k ? 0.020 : -0.016), 0.487 - (q.k ? 0.012 : 0), 0.160).applyMatrix4(torso.matrixWorld); bx.set(1, 0, 0).transformDirection(torso.matrixWorld); bz.set(0, 0, 1).transformDirection(torso.matrixWorld);
      if (jump) q.r.place(a, b.copy(bz).multiplyScalar(0.4).add(c.set(0, -0.9, 0)).normalize());
      const P = q.r.p, Q = q.r.q, n = q.r.n, S = q.r.seg, h = dt * dt;
      const ws = wv.length();
      for (let i = 1; i < n; i++) {
        const k = i / (n - 1), p = P[i], o = Q[i]; b.copy(p).sub(o).multiplyScalar(Math.pow(0.045, dt)); o.copy(p); p.add(b); p.y -= 7.5 * h;
        const fl = Math.sin(T * (7 + ws * 1.3) - i * 0.95 + q.k * 1.7);
        p.addScaledVector(wv, h * (6.2 + 1.5 * fl) * (0.5 + 0.5 * k)); p.addScaledVector(bx, fl * h * (5 + ws * 5.5) * k); p.y += Math.cos(T * (6 + ws) - i * 0.8 + q.k) * h * ws * 2.6 * k;
      }
      c.set(0, 0.27, 0.02).applyMatrix4(torso.matrixWorld);
      for (let it = 0; it < 5; it++) { P[0].copy(a); for (let i = 1; i < n; i++) { b.subVectors(P[i], P[i - 1]); const l = b.length() || 1e-4; if (i === 1) P[1].addScaledVector(b, (S - l) / l); else { P[i].addScaledVector(b, (S - l) / l * 0.6); P[i - 1].addScaledVector(b, -(S - l) / l * 0.4); }
          b.subVectors(P[i], c); const dd = b.length(); if (dd < 0.212) P[i].addScaledVector(b, (0.212 - dd) / dd); } }
      const N = n * 2, W = q.w, arr = q.p.array; const wd = q.k ? 0.036 : 0.042;
      for (let i = 0; i < N; i++) {
        const x = i / (N - 1) * (n - 1), i0 = Math.min(n - 2, x | 0), k = x - i0; b.lerpVectors(P[i0], P[i0 + 1], k); d.subVectors(P[Math.min(n - 1, i0 + 1)], P[Math.max(0, i0 - 1 + (k > 0.5 ? 1 : 0))]).normalize();
        e.copy(bx).addScaledVector(d, -bx.dot(d)); const tw = Math.sin(T * 3 + i * 0.35 + q.k * 2) * 0.30 * (i / N); if (e.lengthSq() < 1e-3) e.copy(bz); e.normalize(); by.crossVectors(d, e); e.multiplyScalar(Math.cos(tw)).addScaledVector(by, Math.sin(tw)); by.crossVectors(d, e);
        const ww = wd * (0.55 + 0.45 * sstep(0, 0.35, i / N));
        for (let j = 0; j < W; j++) { const v = j / (W - 1) * 2 - 1, o3 = (i * W + j) * 3, cu = (v * v - 0.4) * 0.010 * (1 - 0.4 * i / N); arr[o3] = b.x + e.x * v * ww + by.x * cu; arr[o3 + 1] = b.y + e.y * v * ww + by.y * cu; arr[o3 + 2] = b.z + e.z * v * ww + by.z * cu; }
      }
      q.p.needsUpdate = true; q.g.computeVertexNormals();
    }
    st.first = false;
  }
  return { root, loose, update, st, head, land(v) { st.crV += clamp(v, 0, 14) * 0.95; }, coats: () => { const l = []; root.traverse(o => { if (o.userData.coat) l.push(o.userData.coat); }); return l; } };
}
