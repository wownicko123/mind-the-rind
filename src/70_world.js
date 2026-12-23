/* ------------------------------------------------------------------ *
 *  THE WORLD - cloud sea, wood, decks and every prop on the course
 * ------------------------------------------------------------------ */
const TRIM = ['#f4b41a', '#2f86c4', '#d8362f', '#4f9f58', '#8a4f98'];

/* ---------- cloud sea: a soft height field, marched per pixel ---------- */
function makeClouds(g) {
  const noise = new THREE.WebGLRenderTarget(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
  const bake = FS.mat(`varying vec2 vUv;
    float w(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); float d = 1.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n); vec2 o = vec2(h21(c + n * 3.1), h21(c.yx + n * 7.7 + 5.)); d = min(d, length(g + o - f)); } return 1. - d; }
    float v(vec2 p, float n){ p *= n; vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); 
      #define H(o) h21(mod(i + o, n) + n * 1.7)
      return mix(mix(H(vec2(0,0)), H(vec2(1,0)), f.x), mix(H(vec2(0,1)), H(vec2(1,1)), f.x), f.y); }
    void main(){ vec2 p = vUv;
      float big = w(p, 5.) * .60 + w(p + .3, 11.) * .28 + w(p + .7, 23.) * .12;
      float lum = v(p, 4.) * .55 + v(p + .2, 9.) * .30 + v(p + .6, 19.) * .15;
      float mid = w(p, 9.) * .55 + w(p + .4, 19.) * .30 + w(p + .1, 41.) * .15;
      float fine = w(p, 17.) * .5 + w(p + .5, 37.) * .3 + v(p, 71.) * .2;
      gl_FragColor = vec4(big, mid, fine, lum); }`);
  FS.draw(g.renderer, bake, noise); bake.dispose();
  const U = { tN: { value: noise.texture }, IVP: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, time: { value: 0 }, steps: { value: 44 } };
  const mat = FS.mat(`
    uniform sampler2D tN; uniform mat4 IVP; uniform vec3 cam; uniform float time, steps; varying vec2 vUv;
    const float Y0 = ${(CLOUD_Y - 13).toFixed(1)}, Y1 = ${(CLOUD_Y + 4.5).toFixed(1)};
    float top(vec2 p, float lod){
      vec4 a = textureLod(tN, p * .0036 + vec2(time * .00035, 0.), lod), b = textureLod(tN, p * .0125 + vec2(.3, time * .0007), max(0., lod - .6));
      float big = smoothstep(.30, .90, a.r) * (.45 + .85 * a.a);
      return mix(Y0, Y1, clamp(big * .74 + (b.g - .45) * .42, 0., 1.)); }
    float fine(vec2 p, float y, float lod){ return textureLod(tN, p * .043 + vec2(y * .034 + time * .001, y * -.041), lod).b; }
    void main(){
      vec4 q = IVP * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(q.xyz / q.w - cam);
      float sd = max(dot(rd, SUN), 0.);
      vec3 col = skyCol(rd);
      /* high thin streaks and the sun itself */
      if (rd.y > 0.01) { vec2 s = rd.xz / (rd.y + .12); float c = textureLod(tN, s * vec2(.05, .13) + .2, 1.).a * .6 + textureLod(tN, s * vec2(.16, .40), 1.).a * .4; c = smoothstep(.50, .82, c) * smoothstep(.02, .25, rd.y); col = mix(col, vec3(1.0,.97,.93) * 1.02 + SUNCOL * pow(sd, 8.) * .6, c * .42); }
      col += vec3(1.,.90,.72) * 9. * smoothstep(.99935, .99975, dot(rd, SUN));
      if (rd.y < 0.02) {
        float t0 = max(0., (cam.y - Y1) / max(-rd.y, 1e-4)); float t = t0, T = 1.; vec3 L = vec3(0.); float tm = 0., wm = 0.;
        t += ign(gl_FragCoord.xy) * (.6 + t * .004);
        for (int i = 0; i < 56; i++) {
          if (float(i) >= steps || T < .03 || t > 1500.) break;
          vec3 p = cam + rd * t; if (p.y > Y1 + 1. && rd.y >= 0.) break;
          float lod = clamp(log2(t * .012), 0., 5.);
          float h = top(p.xz, lod), d = h - p.y;
          if (d > -1.6) {
            d += (fine(p.xz, p.y, clamp(lod - 1., 0., 5.)) - .62) * 3.4;
          }
          if (d > 0.) {
            float st = max(.55, t * .0095), a = 1. - exp(-smoothstep(0., 2.6, d) * st * .62);
            float o1 = top(p.xz + SUN.xz * 4.5, lod + .5) - (p.y + SUN.y * 4.5), o2 = top(p.xz + SUN.xz * 13., lod + 1.) - (p.y + SUN.y * 13.);
            float lit = exp(-max(0., o1) * .42 - max(0., o2) * .20 - max(0., d) * .16);
            float hh = clamp((p.y - Y0) / (Y1 - Y0), 0., 1.);
            vec3 amb = mix(vec3(.20,.31,.50), vec3(.60,.70,.86), smoothstep(.05, .90, hh));
            vec3 c = amb * .82 + vec3(1.0,.87,.70) * lit * (.66 + .9 * pow(sd, 6.) * (1. - smoothstep(0., 4., d) * .6));
            L += T * a * c; tm += T * a * t; wm += T * a; T *= 1. - a; t += st;
          } else t += max(.5 + t * .003, -d / (abs(rd.y) + .75) * .85);
        }
        float far = wm > 0. ? tm / wm : 1500.;
        vec3 hz = hazeCol(rd); vec3 c = (L + T * hz) ; 
        float f = 1. - exp(-pow(far * .00165, 1.35)); c = mix(c, hz, f);
        col = mix(col, c, smoothstep(.02, -.004, rd.y));
      }
      gl_FragColor = vec4(col, 1.);
    }`, U);
  const sm = FS.mat(`uniform sampler2D t; uniform vec2 px; uniform vec2 rs; void main(){ vec2 uv = gl_FragCoord.xy / rs; vec3 c = texture2D(t, uv).rgb * .4 + (texture2D(t, uv + px * vec2(.7,.3)).rgb + texture2D(t, uv + px * vec2(-.7,-.3)).rgb + texture2D(t, uv + px * vec2(-.3,.7)).rgb + texture2D(t, uv + px * vec2(.3,-.7)).rgb) * .15; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, rs: { value: new THREE.Vector2() } });
  const quad = new THREE.Mesh(FS.geo, sm); quad.frustumCulled = false; quad.renderOrder = -1000; g.scene.add(quad);
  const vp = new THREE.Matrix4();
  return { mat, U, quad,
    prepare(cam) { vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.IVP.value.copy(vp).invert(); U.cam.value.setFromMatrixPosition(cam.matrixWorld); },
    show(tex, w, h) { sm.uniforms.t.value = tex; sm.uniforms.px.value.set(1 / tex.image.width, 1 / tex.image.height); sm.uniforms.rs.value.set(w, h); } };
}

/* ---------- wood: eight boards of grain baked once ---------- */
function bakeWood(renderer, size) {
  const o = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) };
  const A = new THREE.WebGLRenderTarget(size, size, o), N = new THREE.WebGLRenderTarget(size, size, o);
  const m1 = FS.mat(`varying vec2 vUv; uniform float px;
    vec4 wood(vec2 uv){
      float id = floor(uv.x * 8.); vec2 p = vec2((fract(uv.x * 8.) - .5) * .6, uv.y * 4.); float s = id * 17.31 + 3.;
      float w1 = vn2(p * vec2(7., 1.5) + s) - .5, w2 = vn2(p * vec2(16., 3.2) + s + 40.) - .5;
      float cx = (h11(s + 1.) - .5) * .30 + .06 * sin(p.y * 1.1 + s);
      float flat_ = step(.30, h11(s + 2.));
      float dir = h11(s + 3.) > .5 ? 1. : -1.;
      float depth = mix(.55, .035 + .085 * abs(p.y - (dir > 0. ? -.3 : 4.3)) + .10 * (vn2(vec2(p.y * .8, s)) - .3), flat_);
      float x = p.x - cx + w1 * .05;
      float r = sqrt(x * x + depth * depth) + w2 * .006;
      float f = r / .0175 + (vn2(p * vec2(3., .6) + s) - .5) * 1.2;
      float kn = 0.;
      for (int i = 0; i < 2; i++) { float q = s + float(i) * 5.7; if (h11(q + 8.) < .55) continue; vec2 k = vec2((h11(q + 9.) - .5) * .42, .35 + h11(q + 10.) * 3.3); vec2 d = (p - k) / vec2(.050 + .03 * h11(q + 11.), .085 + .05 * h11(q + 11.)); float e = exp(-dot(d, d)); f += e * 3.4; kn = max(kn, smoothstep(.55, .95, e)); f += exp(-dot(d, d) * .12) * .8; }
      float t = fract(f), band = smoothstep(.30, .86, t) * (1. - smoothstep(.90, 1., t));
      float fib = vn2(vec2(p.x * 430., p.y * 7.) + s), fb2 = vn2(vec2(p.x * 150., p.y * 2.6) + s * 2.), pore = smoothstep(.80, .95, vn2(vec2(p.x * 300., p.y * 15.) + s * 3.));
      vec3 lt = vec3(.800,.600,.385), dk = vec3(.590,.385,.205);
      vec3 c = mix(lt, dk, band * .60 + (fb2 - .5) * .30); c *= .93 + .14 * fib; c = mix(c, c * vec3(.62,.52,.44), pore * .55); c = mix(c, vec3(.34,.185,.09), kn * .75);
      c *= .92 + .16 * vn2(p * vec2(2.2, .7) + s * 1.3);
      float h = .55 - band * .35 + fib * .16 - pore * .30 - kn * .2;
      return vec4(c * c, h); }
    void main(){ vec4 c = vec4(0.); for (int j = 0; j < 2; j++) for (int i = 0; i < 3; i++) c += wood(vUv + (vec2(float(i) / 3., float(j) / 2.) - vec2(.333, .25)) * px); c /= 6.; gl_FragColor = vec4(sqrt(c.rgb), c.a); }`, { px: { value: 1 / size } });
  FS.draw(renderer, m1, A);
  const m2 = FS.mat(`uniform sampler2D t; uniform float px; varying vec2 vUv; void main(){ float a = texture2D(t, vUv + vec2(px,0.)).a - texture2D(t, vUv - vec2(px,0.)).a, b = texture2D(t, vUv + vec2(0.,px)).a - texture2D(t, vUv - vec2(0.,px)).a; gl_FragColor = vec4(a * .9 + .5, b * .9 + .5, texture2D(t, vUv).a, 1.); }`, { t: { value: A.texture }, px: { value: 1 / size } });
  FS.draw(renderer, m2, N);
  m1.dispose(); m2.dispose();
  return { a: A.texture, n: N.texture };
}

/* one bevelled box; every board of the course is an instance of it */
function boardGeometry() {
  const P = [], B = [], N = [], I = [], key = (c, a) => c * 3 + a, S = c => [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) { const s = S(c), b = [0, 0, 0]; b[a] = s[a]; P.push(...s); B.push(...b); N.push(...b); }
  const tri = (i, j, k) => { const p = q => [0, 1, 2].map(m => P[q * 3 + m] * 0.8 + B[q * 3 + m] * 0.2), a = p(i), b = p(j), c = p(k), u = b.map((v, m) => v - a[m]), w = c.map((v, m) => v - a[m]); const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const o = a.map((v, m) => v + b[m] + c[m]); n[0] * o[0] + n[1] * o[1] + n[2] * o[2] > 0 ? I.push(i, j, k) : I.push(i, k, j); };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const u = 1 << ((a + 1) % 3), v = 1 << ((a + 2) % 3), o = s << a; quad(key(o, a), key(o | u, a), key(o | u | v, a), key(o | v, a)); }
  for (let e = 0; e < 3; e++) { const a = (e + 1) % 3, b = (e + 2) % 3; for (const i of [0, 1]) for (const j of [0, 1]) { const c0 = (i << a) | (j << b), c1 = c0 | (1 << e); quad(key(c0, a), key(c1, a), key(c1, b), key(c0, b)); } }
  for (let c = 0; c < 8; c++) tri(key(c, 0), key(c, 1), key(c, 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('bv', new THREE.Float32BufferAttribute(B, 3)); g.setIndex(I);
  return g;
}
const WOOD = 0, PAINT = 1, FRAME = 2, DARK = 3, IRON = 4;

function boardMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.9 });
  const vert = s => s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 bv, iHalf, iCol; attribute vec4 iMisc; attribute vec2 iOrg; varying vec3 vLP, vLN, vHalf, vCol; varying vec4 vMisc; varying vec2 vOrg; varying mat3 vNMx;`)
    .replace('#include <begin_vertex>', `float bvl = min(.014, min(iHalf.x, min(iHalf.y, iHalf.z)) * .5); vec3 transformed = position * (iHalf - bvl) + bv * bvl;
      vLP = transformed; vLN = normal; vHalf = iHalf; vCol = iCol; vMisc = iMisc; vOrg = iOrg; vNMx = normalMatrix * mat3(instanceMatrix);`);
  m.onBeforeCompile = s => {
    s.uniforms.tA = { value: tex.a }; s.uniforms.tN = { value: tex.n };
    vert(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tA, tN; varying vec3 vLP, vLN, vHalf, vCol; varying vec4 vMisc; varying vec2 vOrg; varying mat3 vNMx; vec3 gGrad; float gRough;`)
    .replace('#include <color_fragment>', `
      { if (vMisc.z > 0. && length(vLP.xz + vOrg) > vMisc.z) discard;
        float sty = floor(vMisc.x + .5), seed = vMisc.y; vec3 an = abs(vLN); vec2 pm; float endg = 0.; vec3 lt, lb;
        if (an.y >= an.x && an.y >= an.z) { pm = vLP.xz; lt = vec3(1,0,0); lb = vec3(0,0,1); } else if (an.x >= an.z) { pm = vec2(vLP.y, vLP.z); lt = vec3(0,1,0); lb = vec3(0,0,1); } else { pm = vLP.xy * vec2(1., .5); endg = 1.; lt = vec3(1,0,0); lb = vec3(0,1,0); }
        if (fract(seed * 7.3) > .5) pm.x = -pm.x; if (fract(seed * 3.7) > .5) pm.y = -pm.y;
        vec2 uv = vec2((floor(fract(seed * 5.13) * 8.) + clamp(pm.x / .6 + .5, .015, .985)) / 8., pm.y / 4. + fract(seed * 11.7));
        vec4 wa = texture2D(tA, uv), wn = texture2D(tN, uv); vec3 w = wa.rgb * wa.rgb; float hgt = wn.z; vec2 gr = (wn.xy - .5);
        vec3 q = vHalf - abs(vLP); float e1 = min(q.x, min(q.y, q.z)), e3 = max(q.x, max(q.y, q.z)), e2 = q.x + q.y + q.z - e1 - e3;   // e2 = distance to the nearest edge
        gRough = .74 - hgt * .16; vec3 c = w; float bump = 1.;
        if (sty < .5) {
          c *= vCol; c *= mix(.55, 1., smoothstep(.0, .035, e2)); c *= .90 + .20 * vn2((vLP.xz + vOrg + seed * 9.) * vec2(1.6, .8));
          if (vLN.y > .5) { vec2 np = vec2(abs(vLP.x) - (vHalf.x > .2 ? vHalf.x - .095 : 0.), abs(vLP.z) - (vHalf.z - .085)) + (vec2(fract(seed * 91.), fract(seed * 57.)) - .5) * .02; float rn = length(np), aa = fwidth(rn) + 1e-4;
            float hole = smoothstep(.034, .017, rn), nail = 1. - smoothstep(.0165 - aa, .0165 + aa, rn); c *= 1. - hole * .55; c = mix(c, vec3(.075,.062,.055), nail); gRough = mix(gRough, .42, nail); gr = mix(gr, np * 9., nail); 
            c *= 1. - .16 * smoothstep(.02, .0, abs(np.x)) * smoothstep(.16, .02, abs(np.y)) * (1. - nail); }
        } else if (sty < 1.5) {
          vec3 k = vec3(vLP.xy * 26., vLP.z * 9.) + seed * 40.; float n = vn3(k * .55) * .60 + vn3(k * 1.7) * .28 + vn3(k * 4.1) * .12; float wear = smoothstep(.055, .0, e2);
          float lim = mix(.90, .63, wear), chip = smoothstep(lim, lim + .035, n), rim = smoothstep(lim - .05, lim, n) * (1. - chip);
          vec3 pc = vCol * (.86 + .22 * vn3(vec3(vLP.xy * 2.2, vLP.z * 1.1) + seed)) * (.94 + .10 * hgt); c = mix(pc * (1. - rim * .18), w * .80, chip); c *= mix(.70, 1., smoothstep(.0, .012, e2)); gRough = mix(.46, .8, chip); bump = mix(.45, 1., chip); gr += vec2(rim * .25, 0.);
        } else if (sty < 2.5) { c = w * vCol * (.80 + .4 * vn3(vec3(vLP.xy * 3., vLP.z) + seed)); c *= mix(.6, 1.12, smoothstep(.0, .03, e2)); gRough = .66; }
        else if (sty < 3.5) { c = vec3(.030, .018, .012); gRough = 1.; bump = 0.; }
        else { vec2 bp = vec2(abs(an.x > .5 ? vLP.z : vLP.x) - max(.03, (an.x > .5 ? vHalf.z : vHalf.x) - .045), vLP.y); float rb = length(bp), bolt = 1. - smoothstep(.020, .024, rb); c = vCol * (.8 + .4 * vn3(vLP * 40. + seed)); c *= 1. - smoothstep(.034, .022, rb) * .5 * (1. - bolt); gRough = .5; gr = mix(vec2(vn2(vLP.xy * 60.) - .5) * .2, bp * 12., bolt); bump = 1.; }
        if (endg > .5 && sty < 3.) { float r = length(vec2(vLP.x + (fract(seed * 19.) - .5) * .3, vLP.y * 1.0 + .22)); c *= .72 + .20 * sin(r * 240. + vn2(vLP.xy * 20.) * 2.); gr = vec2(0.); }
        diffuseColor.rgb = c; gGrad = (lt * gr.x + lb * gr.y) * bump; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - vNMx * gGrad * 1.15);');
  };
  m.customProgramCacheKey = () => 'board';
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bv, iHalf; attribute vec4 iMisc; attribute vec2 iOrg; varying vec4 vC;').replace('#include <begin_vertex>', 'vec3 transformed = position * (iHalf - .008) + bv * .008; vC = vec4(transformed.xz + iOrg, iMisc.z, 0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC;').replace('void main() {', 'void main() { if (vC.z > 0. && length(vC.xy) > vC.z) discard;'); };
  return { mat: m, depth: dm };
}

/* collects boards, then becomes one instanced mesh */
class Boards {
  constructor(kit) { this.k = kit; this.l = []; this.o = new THREE.Matrix4(); }
  at(m) { this.o.copy(m); return this; }
  /* centre x y z, half sizes, style, colour; ry turns the board on the deck */
  add(x, y, z, hx, hy, hz, sty, col, o = {}) {
    const m = M4(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).premultiply(this.o);
    this.l.push({ m, h: [hx, hy, hz], c: Array.isArray(col) ? col : lin(col), s: [sty, this.k.rnd(), o.clip || 0, 0], g: o.org || [0, 0] });
  }
  mesh() {
    const n = this.l.length, g = new THREE.BufferGeometry(), src = this.k.geo; for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index);
    const H = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n * 4), O = new Float32Array(n * 2), me = new THREE.InstancedMesh(g, this.k.mat, n), bb = new THREE.Box3(), v = new THREE.Vector3();
    this.l.forEach((b, i) => { H.set(b.h, i * 3); C.set(b.c, i * 3); S.set(b.s, i * 4); O.set(b.g, i * 2); me.setMatrixAt(i, b.m); const r = Math.hypot(...b.h); v.setFromMatrixPosition(b.m); bb.expandByPoint(v.clone().addScalar(r)); bb.expandByPoint(v.addScalar(-r)); });
    g.setAttribute('iHalf', new THREE.InstancedBufferAttribute(H, 3)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(C, 3)); g.setAttribute('iMisc', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('iOrg', new THREE.InstancedBufferAttribute(O, 2));
    me.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); me.castShadow = me.receiveShadow = true; me.customDepthMaterial = this.k.depth;
    return me;
  }
}
const plankTint = r => { const a = 0.86 + r() * 0.26, w = (r() - 0.5) * 0.10; return [a * (1 + w), a, a * (1 - w * 1.4)]; };

/* the parts every deck is made of, in deck space: top surface at y = 0 */
function deckBoards(b, w, l, trim, o = {}) {
  const r = b.k.rnd, bw = o.bw || 0.15, col = TRIM[trim], wi = w - 2 * bw, li = l - 2 * bw, frame = [0.40, 0.235, 0.155];
  const nc = Math.max(1, Math.round(wi / 0.56)), pw = wi / nc, g = 0.007;
  for (let c = 0; c < nc; c++) {
    const x = -wi / 2 + pw * (c + 0.5); let z = -li / 2; const first = li < 3.4 ? li : 1.3 + ((c * 0.618) % 1) * 2.1;
    let len = first; while (z < li / 2 - 0.01) { let q = Math.min(len, li / 2 - z); if (li / 2 - z - q < 0.7) q = li / 2 - z; if (q > 3.95) q = 3.95; b.add(x, -0.045 - r() * 0.003, z + q / 2, pw / 2 - g, 0.045, q / 2 - g, WOOD, plankTint(r)); z += q; len = 2.5 + r() * 1.2; }
  }
  /* painted kerb round the edge, dark frame below, iron corners */
  for (const s of [-1, 1]) {
    b.add(0, -0.082, s * (l / 2 - bw / 2), bw / 2 - 0.003, 0.082, w / 2, PAINT, col, { ry: Math.PI / 2 });
    b.add(s * (w / 2 - bw / 2), -0.082, 0, bw / 2 - 0.003, 0.082, li / 2 - 0.003, PAINT, col);
    b.add(0, -0.300, s * (l / 2 - 0.105), 0.075, 0.135, w / 2 - 0.03, FRAME, frame, { ry: Math.PI / 2 });
    b.add(s * (w / 2 - 0.105), -0.300, 0, 0.075, 0.135, l / 2 - 0.18, FRAME, frame);
    for (const t of [-1, 1]) if (w > 2.4 && l > 2) { b.add(s * (w / 2 - 0.20), -0.30, t * (l / 2 - 0.024), 0.13, 0.075, 0.012, IRON, [0.10, 0.095, 0.10]); b.add(s * (w / 2 - 0.024), -0.30, t * (l / 2 - 0.20), 0.012, 0.075, 0.13, IRON, [0.10, 0.095, 0.10]); }
  }
  b.add(0, -0.125, 0, wi / 2, 0.022, li / 2, DARK, [0, 0, 0]);
  for (let z = -l / 2 + 1.4; z < l / 2 - 0.8; z += 1.9) b.add(0, -0.27, z, 0.06, 0.12, w / 2 - 0.15, FRAME, frame, { ry: Math.PI / 2 });
}
/* long legs that vanish into the cloud */
function legs(b, x0, z0, y, w, l, yaw) {
  const f = [0.34, 0.20, 0.135], H = 11; const c = Math.cos(yaw), s = Math.sin(yaw), ry = (b.k.rnd() - 0.5) * 0.05;
  const P = (x, z) => [x0 + x * c + z * s, z0 - x * s + z * c]; const px = Math.max(0.35, w / 2 - 0.55), pz = l / 2 - 0.65, keep = b.o.clone(); b.at(new THREE.Matrix4());
  const two = w < 3;
  for (const a of two ? [0] : [-1, 1]) for (const e of [-1, 1]) { const q = P(a * px, e * pz); b.add(q[0], y - 0.42 - H, q[1], two ? 0.13 : 0.12, H, 0.12, FRAME, f, { ry: yaw + ry }); }
  if (!two) for (const e of [-1, 1]) for (const k of [0, 1]) { const q = P(0, e * pz), L = Math.hypot(px * 2, 3.2) / 2; b.at(M4(q[0], y - 2.4 - k * 3.4, q[1], 0, yaw, 0)); b.add(0, 0, (k ? 1 : -1) * 0.13, 0.07, L, 0.035, FRAME, f, { rz: (k ? 1 : -1) * Math.atan2(px * 2, 3.2) }); }
  b.at(keep);
}

const paintMat = (hex, o = {}) => { const m = new THREE.MeshPhysicalMaterial(Object.assign({ color: hex, roughness: 0.44, clearcoat: 0.25, clearcoatRoughness: 0.4 }, o)); return organic(m, { bump: 0.03, freq: 14, mottle: 0.10 }); };
const metal = (c = 0x9aa0a8, r = 0.32) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, envMapIntensity: 1.25 });
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* cheese wedge from a distance field: pick-ups, mountains and the finish */
function wedgeSdf(R, H, half, holes, k, tunnel) {
  const nx = Math.cos(half), nz = Math.sin(half);
  return (x, y, z) => {                                                  // tip at origin, opens toward +X
    const a = Math.abs(z), side = a * nx - x * nz, rim = Math.hypot(x, z) - R, top = Math.abs(y - H / 2) - H / 2;
    let d = smaxK(smaxK(side, rim, k), top, k);
    for (const h of holes) { const q = h[3] - len3(x - h[0], y - h[1], z - h[2]); if (q > d - k) d = smaxK(d, q, k * 0.5); }
    if (tunnel) d = tunnel(d, x, y, z);
    return d;
  };
}
function crumbGeometry(cell = 0.0135) {
  const holes = [[0.17, 0.10, 0.10, 0.034], [0.25, 0.05, 0.125, 0.026], [0.20, 0.145, 0.0, 0.036], [0.31, 0.15, 0.05, 0.026], [0.13, 0.05, -0.075, 0.026], [0.24, 0.09, -0.125, 0.036], [0.30, 0.03, -0.14, 0.02], [0.34, 0.08, 0.02, 0.03]];
  const f = wedgeSdf(0.35, 0.155, 0.46, holes, 0.022), g = sdfMesh((x, y, z) => f(x + 0.21, y + 0.078, z), [-0.24, -0.1, -0.2], [0.18, 0.1, 0.2], cell, (x, y, z) => { const r = Math.hypot(x + 0.21, z); return mixc(CHEESE.pale, CHEESE.rind, sstep(0.325, 0.345, r)); });
  return g;
}

function makeWorld(g, C, q, tick) {
  const { scene, renderer } = g, rnd = makeRng(4242), W = { q, update: null, lights: [] };
  W.clouds = makeClouds(g);
  const tex = bakeWood(renderer, q.wood), bm = boardMaterial(tex), kit = { geo: boardGeometry(), mat: bm.mat, depth: bm.depth, rnd };
  W.kit = kit;
  const cloth = ginghamTex(4), rope = new THREE.MeshStandardMaterial({ color: 0xb99b6b, roughness: 1 }), moving = [];
  const still = {}; const bin = p => still[p] || (still[p] = new Boards(kit));
  const cyl = (r0, r1, h, s = 14) => new THREE.CylinderGeometry(r0, r1, h, s, 1), add = (p, ge, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };

  /* shared bits */
  const stickMat = organic(new THREE.MeshStandardMaterial({ color: '#e3c08c', roughness: 0.7 }), { bump: 0.05, freq: 24, mottle: 0.14 });
  const oliveMat = organic(new THREE.MeshPhysicalMaterial({ color: '#7f9a2c', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }), { bump: 0.05, freq: 18, mottle: 0.18, leak: 0.4, leakCol: [0.9, 1.1, 0.3], thru: 0.1 });
  const tomMat = organic(new THREE.MeshPhysicalMaterial({ color: '#d5281c', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }), { mottle: 0.06, freq: 6, leak: 0.5, leakCol: [1.2, 0.35, 0.15], thru: 0.12 });
  const cheeseMat = organic(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 }), { bump: 0.10, freq: 34, mottle: 0.10, leak: 0.85, leakCol: [1.15, 0.62, 0.16], thru: 0.15, amb: [1.1, 0.95, 0.72] });
  const flagGeo = (() => { const s = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 4; i++) { const y = j / 5, w = 0.17 * (1 - y * 0.98); p.push((i / 4 - 0.5) * 2 * w, -y * 0.40, 0); u.push((i / 4 - 0.5) * w * 4 + 0.5, -y * 0.8); if (i < 4 && j < 5) { const o = j * 5 + i; ix.push(o, o + 5, o + 1, o + 1, o + 5, o + 6); } } s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); s.setIndex(ix); s.computeVertexNormals(); return s; })();
  const uT = { value: 0 }; W.uT = uT;
  const wave = (m, k = 1) => { m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec4 wq = modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.); float fy = -position.y; transformed.z += (sin(uT * 3.4 + wq.x * 2.1 + wq.z * 2.1 + fy * 6.) * .18 + .10) * fy * ${k.toFixed(2)}; }`); }; return m; };
  const flagOn = wave(new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, roughness: 0.9 })), flagOff = wave(new THREE.MeshStandardMaterial({ color: '#f3ead8', side: THREE.DoubleSide, roughness: 0.9 }));

  /* ---------- decks ---------- */
  for (const it of C.items) {
    const b = bin(it.part), k = it.kind;
    if (k === 'deck' || k === 'beam' || k === 'ramp') {
      b.at(M4(it.x, it.y, it.z, it.pitch, it.yaw, 0)); deckBoards(b, it.w, it.l, it.trim, { bw: k === 'beam' ? 0.13 : 0.15 });
      if (k !== 'ramp') legs(b, it.x, it.z, it.y, it.w, it.l, it.yaw); else legs(b, it.x, it.z, it.y - Math.abs(Math.sin(it.pitch)) * it.l * 0.42, it.w, it.l * 0.8, it.yaw);
    } else if (k === 'slat') {
      b.at(M4(it.x, it.y, it.z, 0, it.yaw, 0)); const wi = it.w - 0.30, n = 2, pw = it.l / n;
      for (let i = 0; i < n; i++) b.add(0, -0.045, (i - 0.5) * pw, pw / 2 - 0.006, 0.045, wi / 2 - 0.006, WOOD, plankTint(rnd), { ry: Math.PI / 2 });
      for (const s of [-1, 1]) { b.add(s * (it.w / 2 - 0.075), -0.062, 0, 0.073, 0.062, it.l / 2, PAINT, TRIM[it.trim]); }
      b.add(0, -0.17, 0, it.l / 2 - 0.05, 0.075, it.w / 2 - 0.16, FRAME, [0.40, 0.235, 0.155], { ry: Math.PI / 2 });
      if (it.id % 2 === 0) legs(b, it.x, it.z, it.y + 0.15, 1, 0.5, it.yaw);
    } else if (k === 'round' || k === 'susan' || k === 'finish') {
      const grp = new THREE.Group(); grp.position.set(it.x, it.y, it.z); grp.rotation.y = it.yaw; scene.add(grp); it.view = grp;
      const bb = new Boards(kit), r = it.r, ri = r - 0.13, pw = 0.56, n = Math.ceil(r * 2 / pw);
      for (let c = 0; c < n; c++) { const x = (c - (n - 1) / 2) * pw, near = Math.max(0, Math.abs(x) - pw / 2); const L = Math.sqrt(Math.max(0, ri * ri - near * near)); if (L < 0.12) continue; let z = -L, len = 1.2 + rnd() * 2; while (z < L - 0.01) { let Q = Math.min(len, L - z); if (L - z - Q < 0.6) Q = L - z; if (Q > 3.95) Q = 3.95; const cz = z + Q / 2; bb.add(x, -0.045, cz, pw / 2 - 0.007, 0.045, Q / 2 - 0.007, WOOD, plankTint(rnd), { clip: ri, org: [x, cz] }); z += Q; len = 2.4 + rnd() * 1.3; } }
      const pts = [[r - 0.16, -0.17], [r - 0.16, -0.012], [r - 0.148, 0], [r - 0.022, 0], [r - 0.006, -0.006], [r, -0.022], [r, -0.155], [r - 0.012, -0.17], [r - 0.10, -0.17], [r - 0.10, -0.40], [r - 0.13, -0.43], [0, -0.43]].map(p => new THREE.Vector2(...p));
      const rim = new THREE.Mesh(new THREE.LatheGeometry(pts.slice(0, 9).reverse(), Math.round(40 + r * 10)), paintMat(TRIM[it.trim])); rim.castShadow = rim.receiveShadow = true; grp.add(rim);
      const und = new THREE.Mesh(new THREE.LatheGeometry(pts.slice(8).reverse(), Math.round(40 + r * 10)), organic(new THREE.MeshStandardMaterial({ color: '#6b3f22', roughness: 0.7 }), { bump: 0.05, freq: 10, mottle: 0.25 })); und.castShadow = und.receiveShadow = true; grp.add(und);
      const dk = add(grp, new THREE.CircleGeometry(r - 0.14, 48), new THREE.MeshStandardMaterial({ color: 0x120a06, roughness: 1 }), 0, -0.10, 0, false); dk.rotation.x = -Math.PI / 2;
      grp.add(bb.mesh());
      /* turned pedestal */
      const ped = [[0.0, -0.40], [Math.min(1.5, r * 0.45), -0.42], [Math.min(1.4, r * 0.42), -0.60], [0.34, -0.95], [0.30, -1.3], [0.46, -1.55], [0.46, -1.75], [0.28, -2.1], [0.36, -4.5], [0.44, -7], [0.30, -7.3], [0.46, -7.7], [0.34, -8.2], [0.40, -24]].map(p => new THREE.Vector2(...p));
      const pm = new THREE.Mesh(new THREE.LatheGeometry(ped, 28), organic(new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.6, side: THREE.DoubleSide }), { bump: 0.04, freq: 10, mottle: 0.25 })); pm.castShadow = pm.receiveShadow = true; pm.position.set(it.x, it.y, it.z); scene.add(pm);
      if (k === 'susan') { const kn = add(grp, new THREE.LatheGeometry([[0.17, 0.0], [0.15, 0.03], [0.10, 0.05], [0.0, 0.055]].map(p => new THREE.Vector2(...p)), 24), metal(0xd9a441, 0.28), 0, 0, 0); 
const at = canvasTex(1024, 1024, (c, w) => { c.translate(w / 2, w / 2); if (it.spin > 0) c.scale(1, -1); c.strokeStyle = c.fillStyle = TRIM[it.trim]; const R = w * 0.375; c.lineWidth = w * 0.05; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI * 2 / 3); c.beginPath(); c.arc(0, 0, R, 0.12, 1.42); c.stroke(); c.rotate(1.42); c.beginPath(); c.moveTo(R - w * 0.062, 0); c.lineTo(R + w * 0.062, 0); c.lineTo(R + w * 0.004, w * 0.105); c.closePath(); c.fill(); c.restore(); } c.lineWidth = w * 0.010; c.beginPath(); c.arc(0, 0, w * 0.475, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, w * 0.17, 0, 7); c.stroke();
          c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; const q = makeRng(it.id * 97 + 5); for (let i = 0; i < 900; i++) { c.globalAlpha = 0.25 + q() * 0.6; c.beginPath(); c.ellipse(q() * w, q() * w, 1 + q() * 3, 3 + q() * 20, 0, 0, 7); c.fill(); } c.globalAlpha = 1; for (let x = 0; x < 14; x++) c.fillRect((x + 0.5) * w * 0.56 / (2 * r - 0.4) + w * 0.018, 0, 3, w); });
        const dec = add(grp, new THREE.CircleGeometry(r - 0.18, 64), new THREE.MeshStandardMaterial({ map: at, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, 0.004, 0, false); dec.rotation.x = -Math.PI / 2; moving.push(it); }
    } else if (k === 'lift' || k === 'seesaw') {
      const grp = new THREE.Group(); scene.add(grp); it.view = grp; moving.push(it); const bb = new Boards(kit); deckBoards(bb, it.w, it.l, it.trim); grp.add(bb.mesh());
      if (k === 'lift') {
        const h = it.w / 2 - 0.2, topY = 5.2, bal = new THREE.Group(); grp.add(bal); it.bal = bal;
        for (const a of [-1, 1]) for (const e of [-1, 1]) { const p = [V3(a * h, 0.02, e * h), V3(a * 0.42, topY, e * 0.42)], m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(...p), 1, 0.022, 6), rope); m.castShadow = true; grp.add(m); add(grp, new THREE.TorusGeometry(0.075, 0.018, 8, 16), metal(0x4a4a50, 0.5), a * h, 0.05, e * h); }
        const prof = []; for (let i = 0; i <= 34; i++) { const t = i / 34, a = t * Math.PI; const rr = Math.sin(a) ** 0.92 * 2.7 * (1 + 0.10 * Math.cos(a)); prof.push(new THREE.Vector2(Math.max(0.001, i === 0 ? 0.45 : t < 0.12 ? Math.max(0.45, rr) : rr), topY + 0.35 + (1 - Math.cos(a)) * 3.05)); }
        const cream = '#fff2d8', col = TRIM[it.trim], bt = canvasTex(1024, 512, (c, w, hh) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? cream : col; c.fillRect(i * w / 16, 0, w / 16 + 1, hh); } c.fillStyle = cream; c.fillRect(0, hh * 0.42, w, hh * 0.16); c.fillStyle = col; for (let i = 0; i < 8; i++) { c.beginPath(); const x = (i + 0.5) * w / 8; c.moveTo(x - 44, hh * 0.53); c.quadraticCurveTo(x, hh * 0.40, x + 40, hh * 0.45); c.lineTo(x + 40, hh * 0.55); c.closePath(); c.fill(); } c.globalAlpha = 0.16; c.fillStyle = '#000'; for (let i = 0; i < 32; i++) c.fillRect(i * w / 32 - 1, 0, 2, hh); }, { repeat: true });
        const env = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), organic(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.62, side: THREE.DoubleSide }), { leak: 0.3, leakCol: [1.05, 0.8, 0.6], thru: 0.30 })); { const p = env.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.022 * Math.abs(Math.cos(a * 8)) - 0.02; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } env.geometry.computeVertexNormals(); } env.castShadow = true; bal.add(env);
      } else {                                                           // a cheese wedge for a pivot
        const f = wedgeSdf(1.5, 2.8, 0.62, [[0.9, 0.5, 0.55, 0.22], [1.2, 1.4, 0.6, 0.26], [0.85, 2.1, 0.5, 0.2], [0.8, 0.9, -0.55, 0.24], [1.2, 1.9, -0.7, 0.24], [1.1, 0.4, -0.7, 0.15]], 0.06), ge = W.pivot || (W.pivot = sdfMesh(f, [-0.1, -0.1, -1], [1.6, 2.9, 1], 0.055, (x, y, z) => mixc(CHEESE.face, CHEESE.rind, sstep(1.4, 1.48, Math.hypot(x, z)))));
        const m = add(scene, ge, cheeseMat, it.x, it.y - 0.44, it.z); m.rotation.set(0, it.yaw, 0, 'YXZ'); m.rotateZ(-Math.PI / 2); m.rotateX(Math.PI / 2); m.position.addScaledVector(V3(Math.cos(it.yaw), 0, -Math.sin(it.yaw)), -1.4); 
        const p2 = add(scene, cyl(0.24, 0.30, 24, 16), organic(new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.6 }), { bump: 0.04, freq: 10, mottle: 0.25 }), it.x, it.y - 13.6, it.z);
      }
    } else if (k === 'cracker') {
      if (!W.cracker) W.cracker = crackerMesh();
      const grp = new THREE.Group(); grp.add(W.cracker.clone()); grp.rotation.y = it.yaw + (it.id % 4) * Math.PI / 2; scene.add(grp); it.view = grp; moving.push(it);
      const st = add(scene, cyl(0.055, 0.075, 20, 10), stickMat, it.x, it.y - 10.36, it.z); it.stick = st;
    } else if (k === 'trap') { it.view = trapMesh(it, kit, stickMat); scene.add(it.view); moving.push(it); if (it.big) legs(b.at(new THREE.Matrix4()), it.x, it.z, it.y, it.w, it.l, it.yaw); }
    if (it.id % 9 === 8) tick && tick(it.id / C.items.length);
  }
  for (const k in still) scene.add(still[k].mesh());

  /* ---------- checkpoints: two cocktail sticks and a string of flags ---------- */
  const stick = new THREE.LatheGeometry([[0.0, 4.55], [0.020, 4.38], [0.066, 4.12], [0.072, 0.05], [0.115, 0.03], [0.125, 0]].map(p => new THREE.Vector2(...p)).reverse(), 14);
  const olive = new THREE.SphereGeometry(0.22, 28, 20); olive.scale(0.86, 1.12, 0.86); const pim = new THREE.SphereGeometry(0.075, 14, 10), tom = new THREE.SphereGeometry(0.21, 28, 20); tom.scale(1.02, 0.93, 1.02); const cube = sdfMesh((x, y, z) => { const a = Math.abs(x) - 0.13, b = Math.abs(y) - 0.13, c = Math.abs(z) - 0.13; let d = Math.max(Math.max(a, b), c); if (d > -0.05) d = len3(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - 0.022; for (const h of [[0.15, 0.05, 0.03, 0.045], [-0.15, -0.04, 0.05, 0.05], [0.04, -0.05, 0.155, 0.05], [-0.05, 0.05, -0.155, 0.045], [0.05, 0.15, -0.06, 0.04]]) d = smaxK(d, h[3] - len3(x - h[0], y - h[1], z - h[2]), 0.012); return d; }, [-0.18, -0.18, -0.18], [0.18, 0.18, 0.18], 0.016, () => CHEESE.face);
  W.gates = C.gates.map((ga, n) => {
    const grp = new THREE.Group(); grp.position.set(ga.x, ga.y, ga.z); grp.rotation.y = ga.yaw; scene.add(grp); const hw = ga.w / 2 - 0.28;
    for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.x = s * hw; p.rotation.z = -s * 0.035; grp.add(p); add(p, stick, stickMat);
      const kinds = n % 3 === 0 ? ['o', 't'] : n % 3 === 1 ? ['t', 'c'] : ['c', 'o']; kinds.forEach((t, i) => { const y = 3.74 - i * 0.46; if (t === 'o') { add(p, olive, oliveMat, 0, y, 0); add(p, pim, tomMat, 0, y - 0.02, 0.15); add(p, pim, tomMat, 0, y - 0.02, -0.15); } else if (t === 't') add(p, tom, tomMat, 0, y, 0); else { const m = add(p, cube, cheeseMat, 0, y, 0); m.rotation.y = 0.5; } }); }
    const nF = Math.round(hw * 2 / 0.44), sag = 0.34, yy = x => 4.02 - sag * (1 - (x / hw) ** 2), cv = []; for (let i = 0; i <= 24; i++) { const x = (i / 12 - 1) * hw; cv.push(V3(x, yy(x), 0)); }
    const str = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cv), 40, 0.011, 5), rope); str.castShadow = true; grp.add(str);
    const mk = (mat, sel) => { const l = []; for (let i = 0; i < nF; i++) if (!sel || i % 2 === sel - 1) l.push(i); const m = new THREE.InstancedMesh(flagGeo, mat, l.length); l.forEach((i, j) => { const x = ((i + 0.5) / nF * 2 - 1) * hw; m.setMatrixAt(j, M4(x, yy(x), 0, 0, 0, Math.atan(2 * sag * x / hw / hw) * 0.8)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grp.add(m); return m; };
    const off = mk(flagOff), on = mk(flagOn); on.visible = ga.on; off.visible = !ga.on;
    return { ga, on, off, grp };
  });
  tick && tick(0.7);

  /* ---------- crumbs to collect ---------- */
  { const ge = crumbGeometry(0.023), m = organic(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, emissive: new THREE.Color(0.30, 0.145, 0.015) }), { bump: 0.06, freq: 40, mottle: 0.08, leak: 0.8, leakCol: [1.15, 0.62, 0.16], thru: 0.2, amb: [1.1, 0.95, 0.72] });
    const im = new THREE.InstancedMesh(ge, m, C.crumbs.length); im.frustumCulled = false; im.castShadow = true; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); W.crumbs = im; }

  /* ---------- the finish: a mouse hole in a very big cheese ---------- */
  { const e = C.end, holes = [], r2 = makeRng(9); const R = 7.2, H = 5.4, half = 0.60;
    const sideP = (t, y, s) => [Math.cos(half) * t, y, Math.sin(half) * t * s];
    for (const s of [-1, 1]) for (let i = 0, tr = 0; i < 13 && tr < 300; tr++) { const t = 1.2 + r2() * 5.4, y = 0.4 + r2() * 4.7, rad = 0.22 + r2() ** 2 * 0.62; if (s < 0 && Math.abs(t - 3.9) < 1.75 + rad && y < 3.4 + rad) continue; const p = sideP(t, y, s); if (holes.some(h => len3(h[0] - p[0], h[1] - p[1], h[2] - p[2]) < h[3] + rad + 0.12)) continue; holes.push([...p, rad]); i++; }
    for (let i = 0; i < 9; i++) { const t = 1.5 + r2() * 5, a = (r2() - 0.5) * 1.0 * half * 2 * 0.8; holes.push([Math.cos(a) * t, H, Math.sin(a) * t, 0.25 + r2() * 0.45]); }
    /* arch straight through, at right angles to the near face */
    const cx = Math.cos(half) * 3.9, cz = -Math.sin(half) * 3.9, nx = -Math.sin(half), nz = -Math.cos(half);
    const tun = (d, x, y, z) => { const lx = (x - cx) * -nz + (z - cz) * nx, dep = -((x - cx) * nx + (z - cz) * nz); const dd = Math.max(y < 1.5 ? Math.abs(lx) - 1.25 : Math.hypot(lx, y - 1.5) - 1.25, dep - 2.6); return smaxK(d, -dd, 0.10); };
    const f = wedgeSdf(R, H, half, holes, 0.22, tun);
    const ge = sdfMesh(f, [-0.3, -0.02, -4.4], [7.4, 5.6, 4.4], 0.125, (x, y, z) => { const r = Math.hypot(x, z); const dep = -((x - cx) * nx + (z - cz) * nz), lx = (x - cx) * -nz + (z - cz) * nx; let c = mixc(CHEESE.face, CHEESE.rind, Math.max(sstep(R - 0.35, R - 0.12, r), sstep(H - 0.2, H - 0.02, y) * 0.4)); return mixc(c, CHEESE.deep, 0.6 * sstep(0.2, 1.4, dep) * sstep(1.4, 1.1, Math.abs(lx))); });
    const m = new THREE.Mesh(ge, cheeseMat); m.castShadow = m.receiveShadow = true; const grp = new THREE.Group(); grp.add(m);
    /* line the arch up with the way in */
    m.position.set(-cx, 0, -cz); const turn = new THREE.Group(); turn.add(grp); grp.rotation.y = -Math.atan2(nx, nz); turn.position.set(e.goal.x, e.y, e.goal.z); turn.rotation.y = e.goal.yaw; scene.add(turn);
    const glow = new THREE.PointLight(0xffb040, 5, 6, 1.6); glow.position.set(0, 1.5, -1.5); turn.add(glow); W.bigCheese = turn; }
  tick && tick(0.85);

  /* ---------- far away: cheese mountains and drifting balloons ---------- */
  { const r3 = makeRng(31), holes = []; for (let i = 0; i < 46; i++) { const s = r3() < 0.5 ? 1 : -1, t = 0.15 + r3() * 0.85, y = 0.1 + r3() * 0.6, rad = 0.02 + r3() ** 2 * 0.075; holes.push([Math.cos(0.5) * t, y, Math.sin(0.5) * t * s, rad]); } for (let i = 0; i < 12; i++) holes.push([0.2 + r3() * 0.7, 0.66, (r3() - 0.5) * 0.5, 0.03 + r3() * 0.05]);
    const pale = lin('#ffd34f'), top = lin('#ffbe34'), rind = lin('#f8b033'), nz = (x, y, z) => (noise3(x * 7 + 4, y * 7, z * 7) - 0.5) * 0.03;
    const f = wedgeSdf(1, 0.66, 0.5, holes, 0.03), wed = sdfMesh((x, y, z) => f(x + 0.6, y, z) + nz(x, y, z), [-0.66, -0.05, -0.55], [0.46, 0.72, 0.55], 0.023, (x, y, z) => mixc(pale, rind, sstep(0.90, 0.97, Math.hypot(x + 0.6, z))));
    const h2 = []; for (let i = 0; i < 70; i++) { const s = r3() < 0.5 ? 0.62 : -0.62, t = 0.1 + r3() * 0.85, on = r3() < 0.6; const a = on ? s : 0.75 + r3() * 4.8; h2.push([Math.cos(a) * t, on ? 0.06 + r3() * 0.42 : 0.55, Math.sin(a) * t, (on ? 0.03 : 0.02) + r3() ** 2 * 0.07]); }
    const whl = sdfMesh((x, y, z) => { const rr = Math.hypot(x, z), cut = Math.cos(0.62) * Math.abs(z) - Math.sin(0.62) * x; let d = smaxK(smaxK(rr - 1, Math.abs(y - 0.27) - 0.27, 0.07), -cut, 0.03); for (const h of h2) { const q = h[3] - len3(x - h[0], y - h[1], z - h[2]); if (q > d - 0.03) d = smaxK(d, q, 0.018); } return d + nz(x, y, z) * 0.7; }, [-1.06, -0.05, -1.06], [1.06, 0.62, 1.06], 0.031, (x, y, z) => mixc(mixc(pale, top, sstep(0.48, 0.53, y)), rind, sstep(0.93, 0.98, Math.hypot(x, z))));
    const farMat = organic(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), { bump: 0.05, freq: 24, mottle: 0.06, leak: 0.7, leakCol: [1.15, 0.78, 0.26], thru: 0.05, amb: [1.26, 1.0, 0.66] });
    const hills = (ge, l) => { const im = new THREE.InstancedMesh(ge, farMat, l.length); l.forEach(([x, z, s, a, k = 1, y = 0], i) => im.setMatrixAt(i, M4(x, CLOUD_Y - 5 + y - s * 0.08, z, 0, a, 0, s, s * k, s))); im.frustumCulled = false; im.receiveShadow = false; scene.add(im); };
    const to = (x, z, o) => Math.atan2(20 - x, -165 - z) + o, hN = Math.atan2(-Math.sin(0.5), Math.cos(0.5));
    hills(wed, [[-88, -96, 46, 0.3, 0.95], [150, -30, 60, -0.35, 0.8], [-150, -300, 84, 0.2, 0.8], [96, -372, 60, -0.3, 0.9], [-20, -455, 90, 0.35, 0.75], [250, -330, 110, -0.2, 0.7], [-120, 90, 70, 0.2, 0.9]].map(h => { h[3] = to(h[0], h[1], h[3] - hN); return h; }));
    hills(whl, [[128, -138, 44, 0.45, 0.9], [-78, -196, 36, -0.5, 1.0], [205, -205, 60, 0.4, 0.9], [-210, -170, 78, -0.4, 0.8], [40, -520, 80, 0.5, 0.8], [30, 130, 60, -0.4, 0.8]].map(h => { h[3] = to(h[0], h[1], h[3] - Math.PI / 2); return h; }));
    const env = [], N = 30; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; env.push(new THREE.Vector2(Math.max(0.12, Math.sin(a) ** 0.95 * (1 + 0.12 * Math.cos(a))), 1.12 * (1 - Math.cos(a)))); }
    W.drift = []; [[-32, 9, -40, 3.4, 2], [58, 14, -52, 4.2, 0], [-26, 16, -150, 4.6, 1], [112, 10, -190, 5, 3], [30, 20, -250, 5.2, 0], [-70, 12, -240, 4.4, 4], [10, 24, -360, 6, 2]].forEach(([x, y, z, s, c], i) => {
      const t = canvasTex(512, 64, (k, w, h) => { for (let j = 0; j < 12; j++) { k.fillStyle = j % 2 ? '#fff2d8' : TRIM[c]; k.fillRect(j * w / 12, 0, w / 12 + 1, h); } }); const b = new THREE.Group(); add(b, new THREE.LatheGeometry(env, 36), organic(new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, side: THREE.DoubleSide }), { leak: 0.3, leakCol: [1.05, 0.8, 0.6], thru: 0.3 }), 0, 0.75, 0, false); add(b, new THREE.BoxGeometry(0.34, 0.26, 0.34), stickMat, 0, 0.12, 0, false); for (const a of [-1, 1]) for (const e of [-1, 1]) { const m = add(b, cyl(0.008, 0.008, 0.62, 4), rope, a * 0.14, 0.52, e * 0.14, false); } b.scale.setScalar(s); b.position.set(x, y, z); scene.add(b); W.drift.push({ b, x, y, z, i }); }); }

  props(scene, C, { stickMat, oliveMat, tomMat, cheeseMat, cloth, add, cyl, kit, metal });

  sinkable(scene);

  /* ---------- per frame ---------- */
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), v = V3(), sc = V3();
  W.update = (dt, t, wheel) => {
    uT.value = t; W.clouds.U.time.value = t;
    for (const it of moving) {
      const o = it.view;
      if (it.kind === 'susan') o.rotation.y = it.yaw + it.a;
      else if (it.kind === 'lift') { o.position.set(it.x, it.y, it.z); o.rotation.y = it.yaw; it.bal.rotation.set(Math.sin(t * 0.9 + it.id) * 0.02, t * 0.08 + it.id, Math.cos(t * 0.7 + it.id) * 0.02); }
      else if (it.kind === 'seesaw') { const c = it.col; o.position.set(it.x, it.y, it.z); o.rotation.set(it.a, it.yaw, 0, 'YXZ'); }
      else if (it.kind === 'cracker') { const sh = it.t >= 0 && it.t < 0.75 ? it.t : 0; o.position.set(it.x + Math.sin(t * 70) * sh * 0.05, it.y - it.drop - sh * 0.05, it.z + Math.cos(t * 83) * sh * 0.05); o.rotation.x = it.drop * 0.05 * it.tw * 3; o.rotation.z = it.drop * 0.06 * it.tw * 4; const p = it.pop === undefined ? 1 : it.pop; o.scale.setScalar(it.drop > 60 ? 0.001 : 0.001 + p * (1 + Math.sin(p * Math.PI) * 0.12)); }
      else if (it.kind === 'trap') { const k = it.bar, e = k < 1 && it.t >= 0 ? k * k : k; o.userData.bar.rotation.x = -Math.PI * e; o.userData.plate.rotation.x = it.t >= 0 ? 0.16 : 0.0; }
    }
    /* crumbs spin and bob; far ones shrink away, eaten ones vanish */
    const im = W.crumbs; let nc = 0; C.crumbs.forEach((c, i) => {
      let x = c.x, y = c.y, z = c.z; if (c.ride) { x += c.ride.d[0] * c.ride.off; y += c.ride.d[1] * c.ride.off; z += c.ride.d[2] * c.ride.off; }
      if (c.got) c.s = Math.max(0, (c.s === undefined ? 1 : c.s) - dt * 7); else c.s = Math.min(1, (c.s || 0) + dt * 4);
      if (c.s <= 0 || (wheel && Math.hypot(x - wheel.p[0], z - wheel.p[2]) > 75)) return;
      eu.set(0.18, t * 1.7 + i * 0.7, 0.12); qt.setFromEuler(eu); const s = c.s * 1.05 * (c.got ? 1 + (1 - c.s) * 1.4 : 1); m4.compose(v.set(x, y + Math.sin(t * 2.4 + i * 0.6) * 0.07 + (c.got ? (1 - c.s) * 0.8 : 0), z), qt, sc.setScalar(Math.max(0.0001, s))); im.setMatrixAt(nc++, m4); }); im.count = nc; im.instanceMatrix.needsUpdate = true;
    for (const d of W.drift) d.b.position.set(d.x + Math.sin(t * 0.05 + d.i) * 6, d.y + Math.sin(t * 0.22 + d.i * 2) * 0.8, d.z + Math.cos(t * 0.04 + d.i) * 6);
    for (const G of W.gates) { G.on.visible = G.ga.on; G.off.visible = !G.ga.on; }
  };
  return W;
}

/* a cream cracker: wavy edge, docking holes, toasted bubbles */
function crackerMesh(n = 80) {
  const S = 1.75, p = [], u = [], c = [], ix = [], r = makeRng(12), bub = []; for (let i = 0; i < 60; i++) bub.push([(r() - 0.5) * 3.3, (r() - 0.5) * 3.3, 0.06 + r() * 0.17, r()]);
  const lt = lin('#eec98a'), md = lin('#d99c4e'), dk = lin('#a8622a');
  const H = (x, z) => { let h = 0; for (const b of bub) { const d = Math.hypot(x - b[0], z - b[1]) / b[2]; if (d < 1) h = Math.max(h, (1 - d * d) * 0.035 * (0.5 + b[3])); } const gx = ((x / 0.5 + 100.5) % 1 - 0.5) * 0.5, gz = ((z / 0.5 + 100.5) % 1 - 0.5) * 0.5, q = Math.hypot(gx, gz); const hole = sstep(0.058, 0.030, q); return [h * (1 - hole) - hole * 0.075, hole, h]; };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { let a = i / n * 2 - 1, b = j / n * 2 - 1; const ed = Math.max(Math.abs(a), Math.abs(b)), wav = 1 + 0.012 * Math.sin((Math.abs(a) > Math.abs(b) ? b : a) * 46), x = a * S * wav, z = b * S * wav; const [h, hole, bu] = H(x, z), y = h - sstep(0.955, 1, ed) * 0.07; p.push(x, y, z); u.push(a, b); const no = noise3(x * 2.2 + 9, 1, z * 2.2) * 0.6 + noise3(x * 7, 4, z * 7) * 0.4; let k = mixc(lt, md, clamp(no * 0.75 + bu * 13 + sstep(0.80, 1, ed) * 0.6 - 0.12, 0, 1)); k = mixc(k, dk, clamp(bu * 12 * no + sstep(0.93, 1, ed) * 0.35, 0, 0.8)); k = mixc(k, [0.10, 0.05, 0.02], hole * 0.85); c.push(...k); if (i < n && j < n) { const o = j * (n + 1) + i; ix.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const mat = organic(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), { bump: 0.22, freq: 34, mottle: 0.16, leak: 0.3, leakCol: [1.1, 0.7, 0.4] });
  const o = new THREE.Group(), top = new THREE.Mesh(g, mat); top.castShadow = top.receiveShadow = true; o.add(top);
  /* sides and base with the same wavy outline */
  const sp = [], sc = [], si = [], N = 200; for (let i = 0; i <= N; i++) { const t = i / N * 4, k = Math.floor(t) % 4, f = (t % 1) * 2 - 1, a = [f, 1, -f, -1][k], b = [-1, f, 1, -f][k], w = 1 + 0.012 * Math.sin(f * 46 * (k > 1 ? -1 : 1)); for (const [y, s, q] of [[-0.066, 1, md], [-0.15, 1.004, lt], [-0.21, 0.99, dk]]) { sp.push(a * S * w * s, y, b * S * w * s); sc.push(...q); } if (i < N) for (const e of [0, 1]) { const q = i * 3 + e; si.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.setIndex(si); sg.computeVertexNormals(); const sm = mat.clone(); organic(sm, { bump: 0.22, freq: 34, mottle: 0.16 }); sm.side = THREE.DoubleSide; const side = new THREE.Mesh(sg, sm); side.castShadow = side.receiveShadow = true; o.add(side);
  const base = new THREE.Mesh(new THREE.BoxGeometry(S * 1.97, 0.10, S * 1.97).translate(0, -0.155, 0), new THREE.MeshStandardMaterial({ color: '#b9742f', roughness: 0.9 })); base.castShadow = true; o.add(base);
  return o;
}

/* mousetrap: board, coil spring, hammer bar, bait plate. Fires toward -Z */
function trapMesh(it, kit, stickMat) {
  const g = new THREE.Group(), w = it.w, l = it.l, s = it.big ? 1 : 0.34, h = it.big ? 0.4 : 0.10, b = new Boards(kit), r = kit.rnd; g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw;
  const n = it.big ? 4 : 2, pw = w / n; for (let i = 0; i < n; i++) b.add((i - (n - 1) / 2) * pw, -h / 2, 0, pw / 2 - 0.005, h / 2, l / 2, WOOD, plankTint(r)); g.add(b.mesh());
  const st = metal(0xb9bfc6, 0.24), red = paintMat('#d8362f'), tube = (pts, rad, m, p = g, closed = false) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.12), pts.length * 9, rad, 9, closed), m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const R = 0.055 * (it.big ? 1 : 0.55), hw = w * 0.36, L = l * 0.40;
  const bar = new THREE.Group(); bar.position.set(0, R * 1.6, 0); g.add(bar);
  tube([V3(-hw, 0, 0), V3(-hw, 0.02 * s, L * 0.5), V3(-hw, 0.0, L * 0.96), V3(-hw * 0.93, 0, L), V3(0, 0, L), V3(hw * 0.93, 0, L), V3(hw, 0, L * 0.96), V3(hw, 0.02 * s, L * 0.5), V3(hw, 0, 0)], R, st, bar);
  const ax = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, w * 0.84, 10), st); ax.rotation.z = Math.PI / 2; ax.position.y = R * 1.6; ax.castShadow = true; g.add(ax);
  for (const e of [-1, 1]) { const c = [], T = 7, r0 = R * 2.1, x0 = e * hw * 0.80, x1 = e * hw * 0.34; for (let i = 0; i <= T * 10; i++) { const a = i / 10 * Math.PI * 2; c.push(V3(mix(x0, x1, i / (T * 10)), R * 1.6 + Math.cos(a) * r0, Math.sin(a) * r0)); } const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), T * 22, R * 0.62, 7), metal(0x8d949c, 0.3)); o.castShadow = o.receiveShadow = true; g.add(o); 
    const k = new THREE.Mesh(new THREE.BoxGeometry(R * 3, R * 2.4, R * 5), metal(0x6f757d, 0.45)); k.position.set(e * hw * 1.12, R, 0); k.castShadow = true; g.add(k); }
  const plate = new THREE.Group(); plate.position.set(0, 0.012, -l * 0.20); g.add(plate); const pl = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.02 + 0.02 * s, l * 0.22), red); pl.position.set(0, 0.03 * s + 0.01, -l * 0.02); pl.castShadow = pl.receiveShadow = true; plate.add(pl);
  if (it.big) { /* chevrons: this way */ const ch = new THREE.Shape(); ch.moveTo(-0.62, 0); ch.lineTo(0, 0.42); ch.lineTo(0.62, 0); ch.lineTo(0.62, 0.24); ch.lineTo(0, 0.66); ch.lineTo(-0.62, 0.24); const cg = new THREE.ShapeGeometry(ch); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(cg, paintMat('#ffc531', { polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.006, 2.95 - i * 0.62); m.receiveShadow = true; g.add(m); } }
  const bait = new THREE.Mesh(it.big ? crumbGeometry() : (trapMesh.b || (trapMesh.b = crumbGeometry())), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5 })); bait.scale.setScalar(it.big ? 1.5 : 0.8); bait.position.set(0, it.big ? 0.19 : 0.095, -l * 0.02); bait.castShadow = true; plate.add(bait);
  g.userData = { bar, plate };
  return g;
}

/* picnic things lying about the wide decks */
function props(scene, C, K) {
  const { add, stickMat, oliveMat, tomMat, cheeseMat, cloth } = K, r = makeRng(88);
  const local = (it, x, z, y = 0) => { const c = Math.cos(it.yaw), s = Math.sin(it.yaw); return [it.x + x * c + z * s, it.y + y, it.z - x * s + z * c]; };
  const solid = (p, rad, hh) => { const c = Phys.cyl(p[0], p[1] + hh, p[2], rad, hh); c.bounce = 0.35; c.own = { kind: 'prop' }; C.solids.push(c); };
  const grapeMat = organic(new THREE.MeshPhysicalMaterial({ color: '#6a2f6e', roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.25 }), { mottle: 0.25, freq: 14, leak: 0.7, leakCol: [1.1, 0.4, 0.7], thru: 0.35 });
  const grapes = (it, x, z, n = 17) => { const p = local(it, x, z), g = new THREE.Group(); g.position.set(...p); g.rotation.y = r() * 6; scene.add(g); const ge = new THREE.SphereGeometry(0.23, 22, 16), im = new THREE.InstancedMesh(ge, grapeMat, n); im.castShadow = im.receiveShadow = true; const pts = []; for (let i = 0, t = 0; i < n && t < 4000; t++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.62, q = [Math.cos(a) * d * 1.25, 0.22, Math.sin(a) * d]; for (let k = 0; k < 60; k++) { if (pts.some(o => len3(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < 0.405)) q[1] += 0.03; else break; } if (q[1] > 0.95) continue; pts.push(q); im.setMatrixAt(i, M4(...q, r() * 3, r() * 3, 0, 0.92 + r() * 0.16)); i++; } g.add(im); const s = add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.75, 0), V3(0.05, 1.02, 0.03), V3(0.22, 1.18, 0.02)]), 12, 0.032, 7), new THREE.MeshStandardMaterial({ color: '#7d8a3a', roughness: 0.8 })); solid(p, 0.78, 0.45); };
  const piles = [], stack = (it, x, z, n) => { const p = local(it, x, z); for (let i = 0; i < n; i++) piles.push(M4(p[0] + (r() - 0.5) * 0.12, p[1] + 0.088 + i * 0.094, p[2] + (r() - 0.5) * 0.12, 0, it.yaw + (r() - 0.5) * 0.6, 0, 0.42)); solid(p, 0.72, n * 0.047); piles.push(null); };
  const wedge = (it, x, z, a, s = 3.4) => { const p = local(it, x, z), m = add(scene, props.w || (props.w = crumbGeometry()), cheeseMat, p[0], p[1] + 0.078 * s, p[2]); m.scale.setScalar(s); m.rotation.y = it.yaw + a; solid([p[0], p[1], p[2]], 0.20 * s, 0.078 * s); };
  const olives = (it, x, z) => { const p = local(it, x, z); for (let i = 0; i < 3; i++) { const o = add(scene, props.o || (props.o = new THREE.SphereGeometry(0.21, 26, 18).scale(0.88, 0.88, 1.14)), oliveMat, p[0] + [0, 0.42, 0.14][i], p[1] + 0.185, p[2] + [0, 0.1, 0.46][i]); o.rotation.y = i * 1.4; const q = add(scene, props.q || (props.q = new THREE.SphereGeometry(0.075, 14, 10)), tomMat, 0, 0, 0); q.position.set(0, 0, 0.19).applyEuler(o.rotation).add(o.position); } solid([p[0] + 0.18, p[1], p[2] + 0.18], 0.46, 0.18); };
  const knife = (it, x, z, a) => { const p = local(it, x, z), g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); g.rotation.set(0.10, it.yaw + a, 0.16, 'YXZ'); scene.add(g); const s = new THREE.Shape(); s.moveTo(-0.02, -0.3); s.lineTo(0.30, 0.2); s.quadraticCurveTo(0.36, 1.2, 0.30, 2.2); s.lineTo(0.02, 2.2); s.lineTo(-0.04, 0.3); s.closePath(); const h = new THREE.Path(); h.absellipse(0.17, 0.95, 0.055, 0.12, 0, 6.3); s.holes.push(h); const h2 = new THREE.Path(); h2.absellipse(0.17, 1.4, 0.055, 0.12, 0, 6.3); s.holes.push(h2); const bl = add(g, new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.010, bevelSegments: 2, curveSegments: 18 }), metal(0xcfd5db, 0.16), 0, 0, -0.011); add(g, new THREE.CylinderGeometry(0.075, 0.085, 0.10, 20), metal(0xd9a441, 0.25), 0.16, 2.24, 0); const hd = new THREE.LatheGeometry([[0.085, 0], [0.105, 0.2], [0.095, 0.55], [0.125, 0.95], [0.10, 1.13], [0.0, 1.17]].map(q => new THREE.Vector2(...q)), 22); add(g, hd, paintMat('#d8362f'), 0.16, 2.28, 0); solid([p[0], p[1], p[2]], 0.26, 1.4); };
  /* cloth hung over a deck's side */
  const drape = (it, side, z, len = 2.6) => { const A = 26, B = 26, p = [], u = [], ix = [], hang = 1.35, over = 1.1; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = j / B * (hang + over), s = (i / A - 0.5) * len; let x, y; const f = Math.sin(s * 5.2 + side) * 0.06 + Math.sin(s * 11.3) * 0.025; if (t < over) { x = it.w / 2 - over + t; y = 0.022 + 0.012 * Math.sin(s * 9 + t * 6); } else { x = it.w / 2 + 0.05 + (f + 0.06) * sstep(0, 0.6, t - over); y = 0.02 - (t - over); } p.push(side * x, y, z + s * (1 + 0.04 * sstep(over, over + hang, t))); u.push(i / A * len * 0.62, t * 0.62); if (i < A && j < B) { const o = j * (A + 1) + i; ix.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = add(scene, g, props.cm || (props.cm = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.95, side: THREE.DoubleSide })), it.x, it.y, it.z); m.rotation.y = it.yaw; };

  const D = C.items.filter(i => i.kind === 'deck'), by = p => D.filter(i => i.part === p);
  const s = D[0]; drape(s, 1, -1.6, 3); grapes(s, -3.35, -0.4, 21); stack(s, 3.4, 2.1, 6); wedge(s, -3.4, -4.3, 0.7, 3.4); olives(s, 3.2, -4.9);
  olives(by(0)[1], -2.9, 1.5); knife(by(0)[3], 2.75, -3.2, 0.5); stack(by(1)[0], -2.7, 2.6, 7); drape(by(1)[0], 1, -1, 2.4);
  const c1 = by(1)[2]; grapes(c1, -3.1, -3.1, 21); wedge(c1, -3.2, 2.9, 2.2);
  olives(by(2)[0], 2.6, -2.7); const c2 = by(2).slice(-1)[0]; knife(c2, 3.3, -3.3, 2.4); wedge(c2, 3.2, 3.0, 1.2, 3.8);
  stack(by(3)[0], 2.6, 2.4, 9); drape(by(3)[0], -1, -1, 2.4); grapes(by(5)[0], -2.8, -2.9); const c5 = by(5).slice(-1)[0]; wedge(c5, 3.2, -3.2, 0.4, 4); drape(c5, 1, 0, 3);
  olives(by(6)[0], 2.6, 2.8); grapes(by(7)[0], 2.6, -2.9); const c7 = by(7).slice(-1)[0]; knife(c7, 3.4, -3.3, 0.8); stack(c7, 3.3, 3.2, 6);
  const L = by(9)[0]; if (L) { wedge(L, -3.6, -4.9, 0.6, 3.6); grapes(L, 3.6, 4.6); drape(L, -1, 2, 3); }
  const e = C.end; for (let i = 0; i < 4; i++) { const a = [0.8, 2.3, 3.9, 5.4][i], x = Math.cos(a) * 6.9, z = Math.sin(a) * 6.9; const q = { x: e.x, y: e.y, z: e.z, yaw: e.yaw }; if (i % 2) grapes(q, x, z, 24); else stack(q, x, z, 8); }
  const parts = crackerMesh(36).children; let from = 0; piles.forEach((q, to) => { if (q) return; const l = piles.slice(from, to); from = to + 1; for (const c of parts) { const im = new THREE.InstancedMesh(c.geometry, c.material, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; scene.add(im); } });
}
