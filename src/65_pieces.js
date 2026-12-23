/* ------------------------------------------------------------------ *
 *  PIECES - the moving and slippery things, one maker for each.
 *  Every maker gets the library L (shared materials and shapes that
 *  live as long as the page) and the course item it should draw.
 * ------------------------------------------------------------------ */

/* cracks, bubbles and frost for ice, baked once: r cracks, g frost, b bubbles */
function bakeIce(renderer, size = 1024) {
  const T = new THREE.WebGLRenderTarget(size, size, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 4 });
  const m = FS.mat(`varying vec2 vUv;
    vec2 pt(vec2 c, float n){ c = mod(c, n); return vec2(h21(c + n * 3.1), h21(c.yx + n * 7.7 + 5.)); }
    float edge(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p), mg, mr; float md = 8.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + pt(i + g, n) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
      md = 8.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), r = g + pt(i + g, n) - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }
    float v(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(mod(i,n)+n), h21(mod(i+vec2(1,0),n)+n), f.x), mix(h21(mod(i+vec2(0,1),n)+n), h21(mod(i+vec2(1,1),n)+n), f.x), f.y); }
    void main(){ vec2 p = vUv, w = p + (vec2(v(p, 9.), v(p + .37, 9.)) - .5) * .06;
      float c = (1. - smoothstep(.0, .016, edge(w, 3.))) * smoothstep(.30, .62, v(p + .11, 5.)) + (1. - smoothstep(.0, .022, edge(w + .4, 7.))) * smoothstep(.50, .76, v(p + .61, 6.)) * .7;
      float f = v(p, 4.) * .45 + v(p + .3, 11.) * .30 + v(p + .7, 31.) * .25, b = 0.;
      for (int k = 0; k < 2; k++) { float n = k == 0 ? 14. : 27.; vec2 q = p * n, i = floor(q); vec2 o = pt(i, n) * .5 + .25; float r = .05 + .12 * h21(mod(i, n) + 3.); if (h21(mod(i, n) + 9.) > .62) { float d = length(fract(q) - o) / r; b = max(b, smoothstep(1., .82, d) * (.35 + .65 * smoothstep(.55, 1., d))); } }
      gl_FragColor = vec4(c, f, b, 1.); }`);
  FS.draw(renderer, m, T); m.dispose(); return T.texture;
}
/* a slab that looks deep: the cracks slide against each other as you move */
function iceMaterial(tIce) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.15 });
  m.onBeforeCompile = s => {
    s.uniforms.tIce = { value: tIce };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 half2; varying vec3 vOP, vON; varying vec2 vH; varying mat3 vNMx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal; vH = half2; vNMx = normalMatrix;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tIce; varying vec3 vOP, vON; varying vec2 vH; varying mat3 vNMx; float gFrost;')
      .replace('#include <color_fragment>', `{ vec3 lv = normalize(transpose(vNMx) * normalize(vViewPosition)), an = abs(vON); vec2 p = an.y > .5 ? vOP.xz : an.x > an.z ? vOP.zy : vOP.xy; vec2 sl = an.y > .5 ? lv.xz / max(.25, lv.y) : vec2(0.);
        vec3 a = texture2D(tIce, p * .115).rgb, b = texture2D(tIce, (p - sl * .16) * .115 + .37).rgb, c = texture2D(tIce, (p - sl * .42) * .09 + .71).rgb, d = texture2D(tIce, (p - sl * .8) * .07 + .13).rgb;
        float deep = b.r * .42 + c.r * .24 + d.r * .12, fr = a.g * .6 + d.g * .4; vec3 k = mix(vec3(.085,.25,.33), vec3(.31,.54,.62), smoothstep(.25, .70, fr)); k = mix(k, vec3(.58,.76,.82), smoothstep(.50, .90, d.g) * .7); vec2 sc = vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6); k += vec3(.30,.36,.38) * smoothstep(.80, .97, vn2(vec2(p.x * 42., p.y * 1.3))) * .45 + vec3(.30,.36,.38) * smoothstep(.84, .98, vn2(vec2(sc.x * 36., sc.y * 1.1) + 9.)) * .40;
        k += vec3(.62,.80,.86) * deep * .75 + vec3(.55,.74,.80) * (b.b * .30 + c.b * .22); k = mix(k, vec3(.85,.94,.97), a.r * .80);
        vec2 q = vH.y < 0. ? vec2(vH.x - length(vOP.xz)) : vH - abs(vOP.xz); float e = min(q.x, q.y) + (a.g - .5) * .55, sn = 1. - smoothstep(.10, .34, e); sn = max(sn, smoothstep(.66, .80, vn2(vOP.xz * .62 + 7.) * .7 + a.g * .45) * step(.5, an.y)); if (an.y < .5) sn = smoothstep(-.10, -.02, vOP.y + (a.g - .5) * .10) * .9;
        k = mix(k, vec3(.90,.945,1.0), sn); gFrost = clamp(sn + a.r * .35, 0., 1.); diffuseColor.rgb = k; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .88, gFrost);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - gFrost;');
  };
  m.customProgramCacheKey = () => 'ice'; return m;
}
const halves = (g, x, z) => { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = x; a[i * 2 + 1] = z; } g.setAttribute('half2', new THREE.BufferAttribute(a, 2)); return g; };

/* wood for round things: the baked boards wrapped round an axle that lies along X */
function turnedWood(tex, flour = 0) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.58 });
  m.onBeforeCompile = s => {
    s.uniforms.tA = { value: tex.a }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec3 vOP;').replace('#include <color_fragment>', `{ float t = abs(fract(atan(vOP.z, vOP.y) * .31831) * 2. - 1.); vec4 w = texture2D(tA, vec2((3. + .03 + .94 * t) / 8., vOP.x * .25 + .4)); vec3 c = w.rgb * w.rgb * vec3(1.18, 1.10, .98); float f = smoothstep(.40, .85, vn3(vOP * 2.6 + 5.) * .45 + vn3(vOP * 9.) * .30 + vn3(vOP * 31.) * .25) * ${flour.toFixed(2)}; diffuseColor.rgb = mix(c, vec3(.93,.90,.84), f); }`);
  };
  m.customProgramCacheKey = () => 'turned' + flour; return m;
}

/* Edam: a red ball with a slice missing, so you can see it roll. Radius 1, axle along X */
function edamGeometry(cell) {
  const a0 = -0.42, a1 = 0.42, n1 = [Math.sin(a0), -Math.cos(a0)], n2 = [-Math.sin(a1), Math.cos(a1)], holes = [], r = makeRng(5);   // the notch opens toward +Y
  for (const [n, k] of [[n1, -1], [n2, 1]]) for (let i = 0, t = 0; i < 9 && t < 200; t++) { const d = 0.18 + r() * 0.66, x = (r() - 0.5) * 1.5 * Math.sqrt(1 - d * d), s = 0.045 + r() ** 2 * 0.12, a = k < 0 ? a0 : a1, p = [x, Math.cos(a) * d, Math.sin(a) * d]; if (Math.hypot(x, d) + s > 0.9 || holes.some(h => len3(h[0] - p[0], h[1] - p[1], h[2] - p[2]) < h[3] + s + 0.02)) continue; holes.push([...p, s]); i++; }
  const f = (x, y, z) => { let d = len3(x * 1.06, y, z) - 1; if (d > 0.4) return d; const inside = Math.min(-(y * n1[0] + z * n1[1]), -(y * n2[0] + z * n2[1])); d = smaxK(d, inside, 0.035); for (const h of holes) { const q = h[3] - len3(x - h[0], y - h[1], z - h[2]); if (q > d - 0.03) d = smaxK(d, q, 0.02); } return d; };
  const red = lin('#b80f1b'), dark = lin('#8f0b15'), face = lin('#f9c747'), deep = lin('#ee9f22');
  return sdfMesh(f, [-1.06, -1.1, -1.1], [1.06, 1.1, 1.1], cell, (x, y, z) => { const q = len3(x * 1.06, y, z), n = noise3(x * 4 + 9, y * 4, z * 4); let c = mixc(red, dark, clamp((n - 0.45) * 0.9, 0, 0.6)); return mixc(mixc(face, deep, clamp((0.93 - q) * 0.25 + (n - 0.5) * 0.5, 0, 0.7)), c, sstep(0.935, 0.955, q)); });
}
/* paper band round the middle, with the slice left out */
function edamBand() {
  const p = [], n = [], u = [], ix = [], N = 120, a0 = 0.47, a1 = Math.PI * 2 - 0.47, hw = 0.20; for (let i = 0; i <= N; i++) { const a = mix(a0, a1, i / N), c = Math.cos(a), s = Math.sin(a); for (const x of [-hw, 0, hw]) { const r = Math.sqrt(1 - (x * 1.06) ** 2) + 0.006; p.push(x, c * r, s * r); n.push(x, c * r, s * r); u.push(1 - i / N, 0.5 - x / hw / 2); } if (i < N) for (const k of [0, 1]) { const o = i * 3 + k; ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
const edamLabel = () => canvasTex(2048, 160, (g, w, h) => { g.fillStyle = '#f9c747'; g.fillRect(0, 0, w, h); g.fillStyle = '#12486a'; g.fillRect(0, 10, w, 9); g.fillRect(0, h - 19, w, 9); g.font = '96px Caprasimo, "Cooper Black", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#b80f1b' : '#12486a'; g.fillText(i % 2 ? 'EDAM' : 'GREAT', w * (i + 0.5) / 6, h / 2 + 5); } });

/* provolone in a rope net, hanging from y = 0 downward by L */
function swingMesh(L, it) {
  const g = new THREE.Group(), y = -it.L, prof = [[0.001, -0.60], [0.20, -0.575], [0.38, -0.475], [0.52, -0.31], [0.595, -0.08], [0.60, 0.06], [0.565, 0.24], [0.47, 0.40], [0.33, 0.52], [0.20, 0.60], [0.135, 0.68], [0.16, 0.77], [0.15, 0.86], [0.07, 0.92], [0.001, 0.925]];
  const c = new THREE.Mesh(L.keep('provolone', () => turned(prof, 44)), L.mat('provolone')); c.position.y = y; c.castShadow = c.receiveShadow = true; g.add(c);
  const net = new THREE.Mesh(L.keep('net', () => {
    const l = [], R = t => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= t) { const a = prof[i - 1], b = prof[i]; return mix(a[0], b[0], (t - a[1]) / (b[1] - a[1])); } return 0.1; };
    for (const t of [-0.40, 0.02, 0.38]) l.push({ g: new THREE.TorusGeometry(R(t) + 0.012, 0.022, 6, 40), m: M4(0, t, 0, Math.PI / 2) });
    for (let i = 0; i < 7; i++) { const pts = []; for (let k = 0; k <= 16; k++) { const t = -0.59 + k / 16 * 1.22, r = R(t) + 0.012, a = i / 7 * TAU + 0.18 * Math.sin(k * 0.9 + i); pts.push(V3(Math.cos(a) * r, t, Math.sin(a) * r)); } l.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.020, 5) }); }
    l.push({ g: new THREE.TorusGeometry(0.15, 0.045, 8, 24), m: M4(0, 0.68, 0, Math.PI / 2) }); return mergeGeo(l); }), L.mat('rope')); net.position.y = y; net.castShadow = true; g.add(net);
  const len = it.L - 0.88, rope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, len, 8), L.mat('rope')); rope.position.y = -len / 2; rope.castShadow = true; g.add(rope); return g;
}

/* rolling pin along X */
function pinMesh(L, it) {
  const g = new THREE.Group(), r = it.r, h = it.hl, k = 'pin' + h.toFixed(2);
  const body = new THREE.Mesh(L.keep(k, () => { const t = turned([[0.001, -h - 0.30], [0.13, -h - 0.30], [0.27, -h - 0.27], [0.345, -h - 0.19], [r - 0.006, -h - 0.08], [r, -h], [r, -h * 0.5], [r, 0], [r, h * 0.5], [r, h], [r - 0.006, h + 0.08], [0.345, h + 0.19], [0.27, h + 0.27], [0.13, h + 0.30], [0.001, h + 0.30]], 44); t.rotateZ(-Math.PI / 2); return t; }), L.mat('turned'));
  const hand = new THREE.Mesh(L.keep(k + 'h', () => mergeGeo([1, -1].map(s => ({ g: turned([[0.075, 0], [0.075, 0.10], [0.125, 0.14], [0.150, 0.28], [0.140, 0.44], [0.095, 0.55], [0.001, 0.58]], 28), m: M4(s * (h + 0.29), 0, 0, 0, 0, -s * Math.PI / 2) })))), L.paint(TRIM[2]));
  for (const m of [body, hand]) { m.castShadow = m.receiveShadow = true; g.add(m); } const spin = new THREE.Group(); spin.add(g); g.userData = {}; const o = new THREE.Group(); o.add(spin); o.userData.spin = spin; return o;
}

/* the outline of a slice of bread, about 2 wide */
function breadShape(k = 1) { const s = new THREE.Shape(); s.moveTo(-0.80 * k, -0.92 * k); s.quadraticCurveTo(-0.94 * k, -0.92 * k, -0.93 * k, -0.76 * k); s.lineTo(-0.90 * k, 0.24 * k); s.bezierCurveTo(-1.24 * k, 0.44 * k, -1.12 * k, 0.98 * k, -0.58 * k, 0.98 * k); s.lineTo(0.58 * k, 0.98 * k); s.bezierCurveTo(1.12 * k, 0.98 * k, 1.24 * k, 0.44 * k, 0.90 * k, 0.24 * k); s.lineTo(0.93 * k, -0.76 * k); s.quadraticCurveTo(0.94 * k, -0.92 * k, 0.80 * k, -0.92 * k); s.closePath(); return s; }
function breadGeometry(k, d) {
  const b = 0.05 * k, g = new THREE.ExtrudeGeometry(breadShape(k), { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 14 }); g.rotateX(-Math.PI / 2); g.translate(0, -d + b, 0);     // top at y = 0, crown toward -Z
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), crumb = lin('#f0cf8d'), toast = lin('#c98636'), crust = lin('#8a4a1c'); for (let i = 0; i < p.count; i++) { const e = sstep(0.55, 0.95, n.getY(i)); mixc(crust, mixc(crumb, toast, 0.35), e).forEach((v, j) => { c[i * 3 + j] = v; }); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/* crumb with pores, darker toward the crust */
function breadMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP, vON; varying mat3 vNMx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal; vNMx = normalMatrix;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP, vON; varying mat3 vNMx;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float t = smoothstep(.6, .95, abs(vON.y)); vec2 p = vOP.xz; float a = vn2(p * 9.) * .5 + vn2(p * 23.) * .3 + vn2(p * 51.) * .2, g = vn2(p * 1.7 + 3.); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.10,1.04,.92), vec3(.66,.42,.22), clamp(smoothstep(.35, .85, g) * .75 + length(p) * .16, 0., 1.)) * (1. - smoothstep(.56, .74, a) * .38), t); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 q = vOP * 19.; float e = .4, n0 = vn3(q); vec3 gr = vec3(vn3(q + vec3(e,0,0)) - n0, vn3(q + vec3(0,e,0)) - n0, vn3(q + vec3(0,0,e)) - n0) / e; normal = normalize(normal - vNMx * gr * .30); }'); };
  m.customProgramCacheKey = () => 'bread'; return m;
}
/* a chrome toaster you can stand on: top of the toast at y = 0 */
function toasterMesh(L, it) {
  const g = new THREE.Group(), w = it.w, l = it.l, H = 2.3, chrome = L.mat('chrome'), black = L.mat('bakelite'), put = (ge, m, x, y, z, p = g) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  put(L.keep('tBody', () => rbox(w, H, l, 0.34, 7)), chrome, 0, -H / 2 - 0.13, 0); put(L.keep('tFoot', () => rbox(w + 0.10, 0.34, l + 0.10, 0.12, 4)), black, 0, -H - 0.10, 0);
  put(L.keep('tWell', () => { const e = new THREE.ShapeGeometry(breadShape(1.17), 16); e.rotateX(-Math.PI / 2); return e; }), L.mat('coil'), 0, -0.122, 0.0).castShadow = false;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(L.keep('tRib', () => rbox(0.05, 0.07, l * 0.62, 0.03, 2)), chrome, s * (w / 2 + 0.012), -0.75 - i * 0.24, 0);
  const pad = new THREE.Group(); g.add(pad); put(L.keep('tSlice', () => breadGeometry(1.12, 0.24)), L.mat('bread'), 0, 0, 0, pad);
  for (const [x, z] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.6], [0.6, 0.6]]) put(L.keep('tRod', () => new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8)), chrome, x, -0.82, z, pad);
  const lever = new THREE.Group(); g.add(lever); put(L.keep('tLev', () => rbox(0.42, 0.16, 0.30, 0.07, 3)), black, 0, 0, l / 2 + 0.16, lever); put(L.keep('tSlot', () => rbox(0.07, 1.15, 0.03, 0.015, 1)), black, 0, -1.05, l / 2 + 0.012); put(L.keep('tDial', () => { const d = turned([[0.18, 0], [0.17, 0.05], [0.15, 0.085], [0.001, 0.09]], 28); d.rotateX(Math.PI / 2); return d; }), black, 0.75, -1.45, l / 2 + 0.005);
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw; g.userData = { pad, lever }; return g;
}

/* a plank made of light. It fades in, holds, flickers, and is gone */
function lightPlank(L, it) {
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: Object.assign({ uK: { value: 0 }, uWarn: { value: 0 }, uT: L.T, uWheel: L.wheelAt, uHalf: { value: new THREE.Vector2(it.w / 2, it.l / 2) }, uCol: { value: new THREE.Vector3(...[[0.16, 0.86, 0.78], [0.22, 0.66, 1.10], [0.62, 0.42, 1.12]][it.trim % 3]) } }, SKY),
    vertexShader: 'varying vec3 vP, vN, vW; void main(){ vP = position; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL_COMMON + `uniform float uK, uWarn, uT; uniform vec2 uHalf; uniform vec3 uCol, uWheel; varying vec3 vP, vN, vW;
      void main(){ float k = uK * (1. - uWarn * (.30 + .45 * step(.5, fract(uT * 7.)))); vec2 q = uHalf - abs(vP.xz); float e = min(q.x, q.y), rim = 1. - smoothstep(.02, .13, e), pw = uHalf.x * .5, px = abs(fract(vP.x / pw + .5) - .5) * pw, seam = 1. - smoothstep(.0, .022, abs(px - pw * .5) );
        float gr = vn2(vP.xz * vec2(9., 1.1) + 4.) * .6 + vn2(vP.xz * vec2(24., 2.5)) * .4, sw = pow(.5 + .5 * sin(vP.z * 1.6 + vP.x * .5 - uT * 2.6), 6.);
        float top = smoothstep(.3, .8, vN.y); vec3 c = uCol * (.30 + .34 * gr + .42 * sw) * mix(.55, 1., top); c += uCol * rim * 1.9 * top + uCol * seam * .30 * top + vec3(1.,.95,.8) * rim * .25;
        c *= 1. - top * .55 * (1. - smoothstep(.10, .62, length((vW - uWheel).xz))) * step(vW.y, uWheel.y);
        float a = mix(.05 + .30 * rim * top, .93, k); c = mix(uCol * (.10 + .55 * rim), c, k); vec3 d = vW - cameraPosition; float hz = 1. - exp(-dot(d, d) * 1.1e-5); gl_FragColor = vec4(mix(c, hazeCol(normalize(d)), hz), a); }` });
  const o = new THREE.Mesh(L.keep(`plank${it.w}_${it.l}`, () => { const g = rbox(it.w, 0.18, it.l, 0.05, 2); g.translate(0, -0.09, 0); return g; }), m); o.position.set(it.x, it.y, it.z); o.rotation.y = it.yaw; o.renderOrder = 2; return o;
}

/* flame: a soft teardrop that always faces you */
function flameMesh(L, h) {
  const m = L.keep('flameMat', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: L.T },
    vertexShader: 'varying vec2 v; varying float s; void main(){ v = position.xy; vec4 o = modelMatrix * vec4(0.,0.,0.,1.); s = o.x * 3.1 + o.z * 1.7; vec4 p = viewMatrix * o; float k = length(modelMatrix[0].xyz); p.xyz += vec3(position.x * k, 0., 0.) + (viewMatrix * vec4(0., position.y * k, 0., 0.)).xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: GLSL_COMMON + 'uniform float uT; varying vec2 v; varying float s; void main(){ float y = v.y, t = uT * 1.5 + s; float x = v.x + (vn2(vec2(y * 2.2 - t * 1.6, s)) - .5) * .28 * smoothstep(0., .9, y); float w = .26 * sqrt(max(0., y)) * pow(max(0., 1. - y), .75) * 1.75; float d = abs(x) / max(w, .001); float a = (1. - smoothstep(.35, 1., d)) * step(0., y) * step(y, 1.); vec3 c = mix(vec3(2.6,.85,.16), vec3(3.4,2.5,1.15), smoothstep(1., .0, d) * smoothstep(1., .25, y)); c = mix(vec3(.25,.45,1.5), c, smoothstep(.02, .20, y)); float g = exp(-length(vec2(v.x, (y - .42) * .8)) * 4.2) * .30; gl_FragColor = vec4(c * a + vec3(1.,.50,.16) * g, 1.); }' }));
  const o = new THREE.Mesh(L.keep('flameGeo', () => new THREE.PlaneGeometry(1.6, 1.8).translate(0, 0.5, 0)), m); o.scale.setScalar(h); o.frustumCulled = false; o.renderOrder = 6; return o;
}
