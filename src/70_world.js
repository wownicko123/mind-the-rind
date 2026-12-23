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
  const U = { tN: { value: noise.texture }, IVP: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, time: { value: 0 }, steps: { value: 44 }, DISC: { value: v3() }, STREAK: { value: v3() }, SIZE: { value: new THREE.Vector4() }, STARS: { value: 0 }, BOLT: { value: new THREE.Vector4(1, 0, 0, 0) } };
  const mat = FS.mat(`
    uniform sampler2D tN; uniform mat4 IVP; uniform vec3 cam, DISC, STREAK, CLO, CHI, CLIT; uniform vec4 SIZE, BOLT; uniform float time, steps, STARS; varying vec2 vUv;
    /* the moon is a cheese, of course */
    vec4 moon(vec3 rd){
      vec3 X = normalize(cross(vec3(0.,1.,0.), LAMP)), Y = cross(LAMP, X); vec2 p = vec2(dot(rd, X), dot(rd, Y)) / SIZE.z; float r = length(p); if (r > 1.1 || dot(rd, LAMP) < 0.) return vec4(0.);
      float hole = 0., lip = 0.; for (int i = 0; i < 9; i++) { float f = float(i); vec2 c = vec2(cos(f * 2.4 + .7), sin(f * 2.4 + .7)) * sqrt((f + .35) / 9.6); float q = .075 + .115 * h11(f + 4.), d = length((p - c) * vec2(1., 1.06)) / q; hole = max(hole, 1. - smoothstep(.82, 1., d)); lip = max(lip, (1. - smoothstep(.82, 1., d)) * smoothstep(-.4, .9, dot(normalize(p - c + 1e-4), vec2(-.6, .8)) * d)); }
      float m = vn2(p * 3.1 + 7.) * .6 + vn2(p * 8.) * .4; vec3 k = DISC * (.80 + .34 * m) * mix(.72, 1., sqrt(max(0., 1. - r * r))); k *= mix(vec3(1.), vec3(.70,.60,.46), hole * .85); k *= 1. - lip * .30;
      return vec4(k, 1. - smoothstep(.965, 1.0, r)); }
    const float Y0 = ${(CLOUD_Y - 13).toFixed(1)}, Y1 = ${(CLOUD_Y + 4.5).toFixed(1)};
    float top(vec2 p, float lod){
      vec4 a = textureLod(tN, p * .0036 + vec2(time * .00035, 0.), lod), b = textureLod(tN, p * .0125 + vec2(.3, time * .0007), max(0., lod - .6));
      float big = smoothstep(.30, .90, a.r) * (.45 + .85 * a.a);
      return mix(Y0, Y1, clamp(big * .74 + (b.g - .45) * .42, 0., 1.)); }
    float fine(vec2 p, float y, float lod){ return textureLod(tN, p * .043 + vec2(y * .034 + time * .001, y * -.041), lod).b; }
    void main(){
      vec4 q = IVP * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(q.xyz / q.w - cam);
      float sd = max(dot(rd, LAMP), 0.);
      vec3 col = skyCol(rd);
      /* high thin streaks and the sun itself */
      if (STARS > 0. && rd.y > 0.) { vec3 q = rd * 105., i = floor(q); float h = h31(i); if (h > .955) { vec3 o = normalize(i + .5 + (h33(i) - .5) * .5); float d = length(rd - o) * 105.; col += mix(vec3(.75,.85,1.2), vec3(1.2,1.0,.75), h31(i + 7.)) * smoothstep(.26, .0, d) * (.35 + 1.5 * pow(h31(i + 3.), 3.)) * (.75 + .25 * sin(time * 1.7 + h * 900.)) * smoothstep(.02, .20, rd.y) * STARS; } }
      vec4 mo = SIZE.z > 0. ? moon(rd) : vec4(0.); col = mix(col, mo.rgb, mo.a);
      if (rd.y > 0.01) { vec2 s = rd.xz / (rd.y + .12); float c = textureLod(tN, s * vec2(.05, .13) + .2, 1.).a * .6 + textureLod(tN, s * vec2(.16, .40), 1.).a * .4; c = smoothstep(.50, .82, c) * smoothstep(.02, .25, rd.y); col = mix(col, STREAK + SUNCOL * pow(sd, 8.) * .6, c * SIZE.w); }
      float bolt = BOLT.w > 0. ? BOLT.w * pow(max(0., dot(normalize(vec3(rd.x, rd.y * 1.6, rd.z)), BOLT.xyz)), 26.) : 0.; col += vec3(.62,.60,1.05) * bolt * (.35 + .9 * textureLod(tN, rd.xz * .6 + rd.y, 2.).a);
      if (SIZE.z <= 0.) col += DISC * smoothstep(SIZE.x, SIZE.y, dot(rd, LAMP));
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
            vec3 amb = mix(CLO, CHI, smoothstep(.05, .90, hh));
            vec3 c = amb * .82 + vec3(.62,.60,1.05) * bolt * (.25 + hh) + CLIT * lit * (.66 + .9 * pow(sd, 6.) * (1. - smoothstep(0., 4., d) * .6));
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
  const vp = new THREE.Matrix4(); let storm = 0;
  return { mat, U, quad,
    theme(t) { U.DISC.value.set(...t.disc); U.STREAK.value.set(...t.streak); U.SIZE.value.set(...(t.size || [2, 3]), t.moon || 0, t.wisps); U.STARS.value = t.stars || 0; U.BOLT.value.w = 0; storm = t.bolts ? 4 : 0; },
    /* far-off lightning: one soft glow inside the clouds now and then */
    weather(dt, yaw) { if (!storm) return 0; const b = U.BOLT.value; b.w *= Math.exp(-dt * 3.2); if (b.w < 0.004) b.w = 0; storm -= dt; if (storm > 0) return 0; storm = 7 + Math.random() * 9; const a = yaw + (Math.random() - 0.5) * 1.5; b.set(-Math.sin(a) * 0.995, 0.02 + Math.random() * 0.08, -Math.cos(a) * 0.995, 0.75 + Math.random() * 0.5); return b.w; },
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
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.9 }); m.userData.snow = { value: 0 };
  const vert = s => s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 bv, iHalf, iCol; attribute vec4 iMisc; attribute vec2 iOrg; varying vec3 vLP, vLN, vHalf, vCol, vWP; varying vec4 vMisc; varying vec2 vOrg; varying mat3 vNMx;`)
    .replace('#include <begin_vertex>', `float bvl = min(.014, min(iHalf.x, min(iHalf.y, iHalf.z)) * .5); vec3 transformed = position * (iHalf - bvl) + bv * bvl;
      vLP = transformed; vLN = normal; vHalf = iHalf; vCol = iCol; vMisc = iMisc; vOrg = iOrg; vNMx = normalMatrix * mat3(instanceMatrix); vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
  m.onBeforeCompile = s => {
    s.uniforms.tA = { value: tex.a }; s.uniforms.tN = { value: tex.n }; s.uniforms.uSnow = m.userData.snow;
    vert(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tA, tN; uniform float uSnow; varying vec3 vLP, vLN, vHalf, vCol, vWP; varying vec4 vMisc; varying vec2 vOrg; varying mat3 vNMx; vec3 gGrad, gSnow; float gRough;`)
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
        gSnow = vec3(0.); if (uSnow > 0. && sty < 3. && vLN.y > .5) { vec2 sp = vWP.xz; float lift = (sty > .5 ? .13 : 0.) + .08 * (1. - smoothstep(0., .03, e2)), a = snowH(sp) + lift + (vn2(sp * 9.) - .5) * .035, k = smoothstep(.615, .640, a); vec2 e = vec2(.05, 0.); float h0 = smoothstep(.61, .74, a); vec2 gs = (vec2(smoothstep(.61, .74, snowH(sp + e.xy) + lift), smoothstep(.61, .74, snowH(sp + e.yx) + lift)) - smoothstep(.61, .74, snowH(sp) + lift)) / e.x;
            c = mix(c * mix(1., .78, smoothstep(.575, .615, a)), vec3(.90,.94,1.0) * (.95 + .05 * vn2(sp * 60.)), k); gRough = mix(gRough, .90, k); gr *= 1. - k; gSnow = vec3(gs.x * .16, 0., gs.y * .16) * k + (vec3(vn2(sp * 19.), .5, vn2(sp * 19. + 9.)) - .5) * .10 * k; }
        diffuseColor.rgb = c; gGrad = (lt * gr.x + lb * gr.y) * bump; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - vNMx * gGrad * 1.15 - (viewMatrix * vec4(gSnow, 0.)).xyz);')
    .replace('void main() {', 'float snowH(vec2 p){ return vn2(p * .50) * .55 + vn2(p * 1.5 + 3.) * .28 + vn2(p * 5.) * .17; }\nvoid main() {');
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
    const n = this.l.length, g = new THREE.BufferGeometry(), src = this.k.geo; for (const k in src.attributes) g.setAttribute(k, src.attributes[k].clone()); g.setIndex(src.index.clone());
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
  if (!o.bare) for (let c = 0; c < nc; c++) {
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
  const two = w < 3, hit = b.k.below || (() => false), free = {};
  for (const a of two ? [0] : [-1, 1]) for (const e of [-1, 1]) { const q = P(a * px, e * pz); if (hit(q[0], q[1], y)) { free[e] = true; continue; } b.add(q[0], y - 0.42 - H, q[1], two ? 0.13 : 0.12, H, 0.12, FRAME, f, { ry: yaw + ry }); }
  if (!two) for (const e of [-1, 1]) for (const k of [0, 1]) { if (free[e]) continue; const q = P(0, e * pz), L = Math.hypot(px * 2, 3.2) / 2; b.at(M4(q[0], y - 2.4 - k * 3.4, q[1], 0, yaw, 0)); b.add(0, 0, (k ? 1 : -1) * 0.13, 0.07, L, 0.035, FRAME, f, { rz: (k ? 1 : -1) * Math.atan2(px * 2, 3.2) }); }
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
  const f = wedgeSdf(0.35, 0.155, 0.46, holes, 0.022), g = sdfMesh((x, y, z) => f(x + 0.21, y + 0.078, z), [-0.24, -0.1, -0.2], [0.18, 0.1, 0.2], cell, (x, y, z) => { const r = Math.hypot(x + 0.21, z); return veined(mixc(CHEESE.pale, CHEESE.rind, Math.max(sstep(0.325, 0.345, r), CHEESE.coat * sstep(0.070, 0.076, Math.abs(y)))), x, y, z, 3.2); });
  return g;
}

/* ---------- the library: materials and shapes that live as long as the page ---------- */
function makeLibrary(g, q, tick = () => {}) {
  const { renderer } = g, tex = bakeWood(renderer, q.wood), bm = boardMaterial(tex), made = {};
  const hold = o => { if (o.isObject3D) o.traverse(m => { if (m.geometry) m.geometry.userData.keep = true; if (m.material) m.material.userData.keep = true; }); else o.userData.keep = true; return o; };
  const L = { g, q, tex, T: { value: 0 }, wheelAt: { value: V3() }, clouds: makeClouds(g), snow: bm.mat.userData.snow, kit: { geo: boardGeometry(), mat: hold(bm.mat), depth: bm.depth, rnd: makeRng(4242) }, cheesy: [] };
  L.keep = (k, fn) => made[k] || (made[k] = hold(fn()));
  /* a shape whose colours follow the cheese of the level */
  L.cheese = (k, fn) => L.keep(k, () => { const o = fn(); L.cheesy.push(o); return o; });
  const S = o => new THREE.MeshStandardMaterial(o), Ph = o => new THREE.MeshPhysicalMaterial(o), cloth = ginghamTex(4); cloth.userData.keep = true;
  const wave = m => { m.onBeforeCompile = s => { s.uniforms.uT = L.T; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec4 wq = modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.); float fy = -position.y; transformed.z += (sin(uT * 3.4 + wq.x * 2.1 + wq.z * 2.1 + fy * 6.) * .18 + .10) * fy; }`); }; return m; };
  const M = {
    stick: () => organic(S({ color: '#e3c08c', roughness: 0.7 }), { bump: 0.05, freq: 24, mottle: 0.14 }),
    olive: () => organic(Ph({ color: '#7f9a2c', roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }), { bump: 0.05, freq: 18, mottle: 0.18, leak: 0.4, leakCol: [0.9, 1.1, 0.3], thru: 0.1 }),
    tomato: () => organic(Ph({ color: '#d5281c', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }), { mottle: 0.06, freq: 6, leak: 0.5, leakCol: [1.2, 0.35, 0.15], thru: 0.12 }),
    cheese: () => organic(Ph({ vertexColors: true, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.5 }), { bump: 0.10, freq: 34, mottle: 0.10, leak: 0.85, leakCol: [1.15, 0.62, 0.16], thru: 0.15, amb: [1.1, 0.95, 0.72] }),
    crumb: () => organic(Ph({ vertexColors: true, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, emissive: new THREE.Color(0.30, 0.145, 0.015) }), { bump: 0.06, freq: 40, mottle: 0.08, leak: 0.8, leakCol: [1.15, 0.62, 0.16], thru: 0.2, amb: [1.1, 0.95, 0.72] }),
    hill: () => organic(S({ vertexColors: true, roughness: 0.7 }), { bump: 0.05, freq: 24, mottle: 0.06, leak: 0.7, leakCol: [1.15, 0.78, 0.26], thru: 0.05, amb: [1.26, 1.0, 0.66] }),
    rope: () => S({ color: 0xb99b6b, roughness: 1 }), iron: () => metal(0x4a4a50, 0.5), brass: () => metal(0xd9a441, 0.28), steel: () => metal(0xcfd5db, 0.16), chrome: () => metal(0xb4bac3, 0.09),
    under: () => organic(S({ color: '#6b3f22', roughness: 0.7 }), { bump: 0.05, freq: 10, mottle: 0.25 }), ped: () => organic(S({ color: '#7a4a2a', roughness: 0.6, side: THREE.DoubleSide }), { bump: 0.04, freq: 10, mottle: 0.25 }), dark: () => S({ color: 0x120a06, roughness: 1 }),
    flagOn: () => wave(S({ map: cloth, side: THREE.DoubleSide, roughness: 0.9 })), flagOff: () => wave(S({ color: '#f3ead8', side: THREE.DoubleSide, roughness: 0.9 })), cloth: () => S({ map: cloth, roughness: 0.95, side: THREE.DoubleSide }),
    grape: () => organic(Ph({ color: '#6a2f6e', roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.25 }), { mottle: 0.25, freq: 14, leak: 0.7, leakCol: [1.1, 0.4, 0.7], thru: 0.35 }), stem: () => S({ color: '#7d8a3a', roughness: 0.8 }),
    turned: () => turnedWood(tex, 0.42), provolone: () => organic(Ph({ color: '#f2c365', emissive: 0x7a4a12, emissiveIntensity: 0.7, roughness: 0.40, clearcoat: 0.35, clearcoatRoughness: 0.35 }), { bump: 0.10, freq: 9, mottle: 0.16, leak: 0.7, leakCol: [1.15, 0.68, 0.26], thru: 0.12 }),
    bakelite: () => Ph({ color: 0x17110f, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }), coil: () => S({ color: 0x1c0a05, emissive: new THREE.Color(1.0, 0.24, 0.04), emissiveIntensity: 1.5, roughness: 1 }), bread: breadMaterial,
    wax: () => organic(Ph({ vertexColors: true, roughness: 0.26, clearcoat: 0.55, clearcoatRoughness: 0.22 }), { bump: 0.05, freq: 7, mottle: 0.05, leak: 0.35, leakCol: [1.15, 0.45, 0.2], thru: 0.05 }), label: () => Ph({ map: edamLabel(), roughness: 0.6, clearcoat: 0.2, side: THREE.DoubleSide }),
    ice: () => iceMaterial(bakeIce(renderer)), butter: () => organic(Ph({ color: '#f4cf5c', roughness: 0.34, clearcoat: 0.32, clearcoatRoughness: 0.30 }), { bump: 0.34, freq: 4.6, streak: 0.16, mottle: 0.10, leak: 0.9, leakCol: [1.12, 0.86, 0.38], thru: 0.12, amb: [1.08, 1.0, 0.80] }),
    foil: () => organic(S({ color: '#efe3bd', metalness: 0.9, roughness: 0.34 }), { bump: 0.9, freq: 6, mottle: 0.05 }), icicle: () => organic(Ph({ color: '#cfe6f2', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }), { leak: 0.6, leakCol: [0.8, 1.0, 1.15], thru: 0.6, bump: 0.10, freq: 9 }),
    snow: () => organic(S({ color: '#f3f7fc', roughness: 0.88 }), { bump: 0.30, freq: 26, mottle: 0.03, leak: 0.7, leakCol: [0.90, 0.95, 1.05], thru: 0.08 }), china: () => Ph({ color: '#f7f3ea', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }), tea: () => Ph({ color: '#7a3510', roughness: 0.05, clearcoat: 1 }),
    glass: () => Ph({ color: '#000000', roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.3 }), jam: () => organic(Ph({ color: '#a3122a', roughness: 0.12, clearcoat: 1 }), { mottle: 0.3, freq: 9, leak: 0.6, leakCol: [1.3, 0.25, 0.3], thru: 0.3 }), sprig: () => organic(S({ vertexColors: true, roughness: 0.75 }), { leak: 0.4, leakCol: [0.8, 1.1, 0.5], thru: 0.2 }),
    window: () => S({ color: 0x000000, emissive: new THREE.Color(1.0, 0.50, 0.15), emissiveIntensity: 2.6 }), paper: () => S({ color: '#ffb45e', emissive: new THREE.Color(1.0, 0.44, 0.12), emissiveIntensity: 2.3, roughness: 0.9 }), candle: () => organic(Ph({ map: canvasTex(512, 64, (c, w, h) => { const im = c.createImageData(w, h), a = [247, 234, 210], b = [207, 47, 42]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = sstep(0, 6, x) * (1 - sstep(w * 0.42 - 6, w * 0.42, x)) * (1 - sstep(0.36, 0.64, 1 - (y + 0.5) / h)), o = (y * w + x) * 4; for (let j = 0; j < 3; j++) im.data[o + j] = mix(a[j], b[j], k); im.data[o + 3] = 255; } c.putImageData(im, 0, 0); }, { repeat: true }), roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }), { bump: 0.05, freq: 1.6, mottle: 0.05, leak: 0.9, leakCol: [1.1, 0.8, 0.6], thru: 0.15, amb: [1.05, 0.98, 0.92] }), wick: () => S({ color: 0x1a120c, roughness: 1 }),
    sock: () => S({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), brolly: () => organic(S({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), { leak: 0.4, leakCol: [1.1, 0.8, 0.6], thru: 0.4 }),
  };
  L.mat = k => L.keep('m:' + k, M[k]); L.paint = hex => L.keep('p:' + hex, () => paintMat(hex));
  L.flag = L.keep('flag', () => { const s = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 4; i++) { const y = j / 5, w = 0.17 * (1 - y * 0.98); p.push((i / 4 - 0.5) * 2 * w, -y * 0.40, 0); u.push((i / 4 - 0.5) * w * 4 + 0.5, -y * 0.8); if (i < 4 && j < 5) { const o = j * 5 + i; ix.push(o, o + 5, o + 1, o + 1, o + 5, o + 6); } } s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); s.setIndex(ix); s.computeVertexNormals(); return s; });
  tick(0.4);

  /* striped balloon skins */
  L.balloon = trim => L.keep('m:bal' + trim, () => { const cream = '#fff2d8', col = TRIM[trim], bt = canvasTex(1024, 512, (c, w, hh) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? cream : col; c.fillRect(i * w / 16, 0, w / 16 + 1, hh); } c.fillStyle = cream; c.fillRect(0, hh * 0.42, w, hh * 0.16); c.fillStyle = col; for (let i = 0; i < 8; i++) { c.beginPath(); const x = (i + 0.5) * w / 8; c.moveTo(x - 44, hh * 0.53); c.quadraticCurveTo(x, hh * 0.40, x + 40, hh * 0.45); c.lineTo(x + 40, hh * 0.55); c.closePath(); c.fill(); } c.globalAlpha = 0.16; c.fillStyle = '#000'; for (let i = 0; i < 32; i++) c.fillRect(i * w / 32 - 1, 0, 2, hh); }, { repeat: true });
    return organic(S({ map: bt, emissiveMap: bt, emissive: 0xffc890, emissiveIntensity: 0, roughness: 0.62, side: THREE.DoubleSide }), { leak: 0.3, leakCol: [1.05, 0.8, 0.6], thru: 0.30 }); });
  L.balloonFar = c => L.keep('m:far' + c, () => { const t = canvasTex(512, 64, (k, w, h) => { for (let j = 0; j < 12; j++) { k.fillStyle = j % 2 ? '#fff2d8' : TRIM[c]; k.fillRect(j * w / 12, 0, w / 12 + 1, h); } }); return organic(S({ map: t, emissiveMap: t, emissive: 0xffc890, emissiveIntensity: 0, roughness: 0.7, side: THREE.DoubleSide }), { leak: 0.3, leakCol: [1.05, 0.8, 0.6], thru: 0.3 }); });

  /* the finish: a mouse hole in a very big cheese */
  const R = 7.2, H = 5.4, half = 0.60, cx = Math.cos(half) * 3.9, cz = -Math.sin(half) * 3.9, nx = -Math.sin(half), nz = -Math.cos(half); L.hole = { cx, cz, nx, nz };
  L.finish = () => L.cheese('finish', () => { const holes = [], r2 = makeRng(9), sideP = (t, y, s) => [Math.cos(half) * t, y, Math.sin(half) * t * s];
    for (const s of [-1, 1]) for (let i = 0, tr = 0; i < 13 && tr < 300; tr++) { const t = 1.2 + r2() * 5.4, y = 0.4 + r2() * 4.7, rad = 0.22 + r2() ** 2 * 0.62; if (s < 0 && Math.abs(t - 3.9) < 1.75 + rad && y < 3.4 + rad) continue; const p = sideP(t, y, s); if (holes.some(h => len3(h[0] - p[0], h[1] - p[1], h[2] - p[2]) < h[3] + rad + 0.12)) continue; holes.push([...p, rad]); i++; }
    for (let i = 0; i < 9; i++) { const t = 1.5 + r2() * 5, a = (r2() - 0.5) * 1.0 * half * 2 * 0.8; holes.push([Math.cos(a) * t, H, Math.sin(a) * t, 0.25 + r2() * 0.45]); }
    /* arch straight through, at right angles to the near face */
    const tun = (d, x, y, z) => { const lx = (x - cx) * -nz + (z - cz) * nx, dep = -((x - cx) * nx + (z - cz) * nz); const dd = Math.max(y < 1.5 ? Math.abs(lx) - 1.25 : Math.hypot(lx, y - 1.5) - 1.25, dep - 2.6); return smaxK(d, -dd, 0.10); };
    return sdfMesh(wedgeSdf(R, H, half, holes, 0.22, tun), [-0.3, -0.02, -4.4], [7.4, 5.6, 4.4], 0.125, (x, y, z) => { const r = Math.hypot(x, z); const dep = -((x - cx) * nx + (z - cz) * nz), lx = (x - cx) * -nz + (z - cz) * nx; let c = mixc(CHEESE.face, CHEESE.rind, Math.max(sstep(R - 0.35, R - 0.12, r), sstep(H - 0.2, H - 0.02, y) * (CHEESE.coat ? 1 : 0.4))); return veined(mixc(c, CHEESE.deep, 0.6 * sstep(0.2, 1.4, dep) * sstep(1.4, 1.1, Math.abs(lx))), x, y, z, 0.22); }); });
  /* far away: cheese mountains */
  { const r3 = makeRng(31), holes = []; for (let i = 0; i < 46; i++) { const s = r3() < 0.5 ? 1 : -1, t = 0.15 + r3() * 0.85, y = 0.1 + r3() * 0.6, rad = 0.02 + r3() ** 2 * 0.075; holes.push([Math.cos(0.5) * t, y, Math.sin(0.5) * t * s, rad]); } for (let i = 0; i < 12; i++) holes.push([0.2 + r3() * 0.7, 0.66, (r3() - 0.5) * 0.5, 0.03 + r3() * 0.05]);
    const rough = (x, y, z) => (noise3(x * 7 + 4, y * 7, z * 7) - 0.5) * 0.03, f = wedgeSdf(1, 0.66, 0.5, holes, 0.03);
    L.hillWedge = L.cheese('hillW', () => sdfMesh((x, y, z) => f(x + 0.6, y, z) + rough(x, y, z), [-0.66, -0.05, -0.55], [0.46, 0.72, 0.55], 0.023, (x, y, z) => veined(mixc(CHEESE.hill[0], CHEESE.hill[2], Math.max(sstep(0.90, 0.97, Math.hypot(x + 0.6, z)), CHEESE.coat * sstep(0.60, 0.65, y))), x, y, z, 1.4)));
    const h2 = []; for (let i = 0; i < 70; i++) { const s = r3() < 0.5 ? 0.62 : -0.62, t = 0.1 + r3() * 0.85, on = r3() < 0.6; const a = on ? s : 0.75 + r3() * 4.8; h2.push([Math.cos(a) * t, on ? 0.06 + r3() * 0.42 : 0.55, Math.sin(a) * t, (on ? 0.03 : 0.02) + r3() ** 2 * 0.07]); }
    L.hillWheel = L.cheese('hillO', () => sdfMesh((x, y, z) => { const rr = Math.hypot(x, z), cut = Math.cos(0.62) * Math.abs(z) - Math.sin(0.62) * x; let d = smaxK(smaxK(rr - 1, Math.abs(y - 0.27) - 0.27, 0.07), -cut, 0.03); for (const h of h2) { const q = h[3] - len3(x - h[0], y - h[1], z - h[2]); if (q > d - 0.03) d = smaxK(d, q, 0.018); } return d + rough(x, y, z) * 0.7; }, [-1.06, -0.05, -1.06], [1.06, 0.62, 1.06], 0.031, (x, y, z) => veined(mixc(mixc(CHEESE.hill[0], CHEESE.hill[1], sstep(0.48, 0.53, y)), CHEESE.hill[2], sstep(0.93, 0.98, Math.hypot(x, z))), x, y, z, 1.4)));
    const env = [], N = 30; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; env.push([Math.max(0.12, Math.sin(a) ** 0.95 * (1 + 0.12 * Math.cos(a))), 1.12 * (1 - Math.cos(a))]); } L.farBag = L.keep('farBag', () => turned(env, 36)); }
  tick(0.8);

  /* a few real lamps that hurry to wherever the nearest lantern is */
  L.lamps = Array.from({ length: q.lamps || 3 }, () => { const p = new THREE.PointLight(0xffa040, 0, 10, 1.7); g.scene.add(p); return { p, src: null, k: 0 }; });
  L.light = (list, at, dt, t) => {
    const lamps = L.lamps.filter(l => l.p.visible), near = list.map(s => [s, Math.hypot(s.x - at[0], (s.y - at[1]) * 0.7, s.z - at[2]) - (s.big || 0)]).filter(e => e[1] < 26).sort((a, b) => a[1] - b[1]).slice(0, lamps.length).map(e => e[0]);
    for (const l of lamps) { if (l.src && !near.includes(l.src)) { l.k -= dt * 5; if (l.k <= 0) { l.k = 0; l.src = null; } } else if (l.src) l.k = Math.min(1, l.k + dt * 5); }
    for (const s of near) if (!lamps.some(l => l.src === s)) { const f = lamps.find(l => !l.src); if (f) { f.src = s; f.k = 0; f.p.color.setRGB(...s.col); f.p.distance = s.far; } }
    for (const l of lamps) { if (!l.src) { l.p.intensity = 0; continue; } const s = l.src; l.p.position.set(s.x, s.y, s.z); l.p.intensity = s.power * l.k * (1 + (s.flick || 0) * (Math.sin(t * 9 + s.x) * 0.5 + Math.sin(t * 23 + s.z) * 0.3)); }
  };
  L.dark = () => { for (const l of L.lamps) { l.src = null; l.k = 0; l.p.intensity = 0; } };
  /* put on the clothes of a level */
  L.dress = (sky, cheese) => {
    const t = THEMES[sky], r = RINDS[cheese]; L.lamps.forEach((l, i) => { l.p.visible = !i || !!t.lanterns; }); g.setSky(t); L.clouds.theme(t); L.snow.value = t.snow || 0;
    if (cheese !== CHEESE.name || !L.dressed) { setCheese(cheese); if (L.dressed || cheese !== 'cheddar') for (const o of L.cheesy) repaint(o); L.dressed = true; }
    tune(L.mat('cheese'), { leakCol: r.leakCol, amb: r.amb, thru: r.coat ? 0.08 : 0.15 }); L.mat('cheese').clearcoat = r.coatk * 0.6; L.mat('cheese').roughness = 0.4 + r.rough * 0.25; tune(L.mat('hill'), cheese === 'cheddar' ? { leakCol: [1.15, 0.78, 0.26], amb: [1.26, 1.0, 0.66] } : { leakCol: r.leakCol, amb: r.amb });
    for (let i = 0; i < 5; i++) { L.balloon(i).emissiveIntensity = t.lanterns ? 0.75 : 0; L.balloonFar(i).emissiveIntensity = t.lanterns ? 0.9 : 0; }
  };
  return L;
}

/* ---------- one level, drawn ---------- */
function buildWorld(L, C) {
  const { scene } = L.g, th = THEMES[C.sky], root = new THREE.Group(), kit = L.kit, rnd = kit.rnd = makeRng(4242), W = { root, glows: [], socks: [] }, moving = [], first = C.id === 'cheddar';
  scene.add(root);
  const still = {}, bin = p => still[p] || (still[p] = new Boards(kit));
  const cyl = (r0, r1, h, s = 14) => new THREE.CylinderGeometry(r0, r1, h, s, 1), add = (p, ge, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
  const local = (it, x, z, y = 0) => { const c = Math.cos(it.yaw), s = Math.sin(it.yaw), k = Math.cos(it.pitch || 0), q = Math.sin(it.pitch || 0); return [it.x + x * c + z * k * s, it.y - z * q + y, it.z - x * s + z * k * c]; };
  const instanced = (ge, m, list, cast = true) => { if (!list.length) return null; const im = new THREE.InstancedMesh(ge, m, list.length); list.forEach((q, i) => im.setMatrixAt(i, q)); im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true; root.add(im); return im; };
  const stickMat = L.mat('stick'), cheeseMat = L.mat('cheese'), rope = L.mat('rope'), frost = { ice: [], mound: [] }, posts = [], shades = [], caps = [];
  const kerbs = C.candle ? C.candle : null;
  /* would a leg at x z, hanging from height y, come down on a lower board? */
  const boards = C.items.filter(i => i.w && !['swing', 'ball', 'boulder', 'pin'].includes(i.kind) || i.r > 2); kit.below = (x, z, y) => boards.some(i => { if (i.y > y - 1.6) return false; const dx = x - i.x, dz = z - i.z; if (i.r) return Math.hypot(dx, dz) < i.r + 0.9; const c = Math.cos(i.yaw), q = Math.sin(i.yaw); return Math.abs(dx * c - dz * q) < i.w / 2 + 1.0 && Math.abs(dx * q + dz * c) < i.l / 2 + 1.0; });

  /* ---------- decks ---------- */
  const slab = it => {                                                   // a block of ice or butter on a wooden tray
    const ice = it.skin === 'ice', H = 0.34, b = bin(it.part), ge = rbox(it.w - 0.04, H, it.l - 0.02, ice ? 0.05 : 0.09, 4); ge.translate(0, -H / 2, 0); halves(ge, it.w / 2, it.l / 2);
    const o = add(root, ge, L.mat(it.skin), it.x, it.y, it.z); o.rotation.set(it.pitch, it.yaw, 0, 'YXZ');
    if (!ice) { const f = rbox(it.w + 0.03, 0.21, it.l + 0.03, 0.05, 2); f.translate(0, -0.245, 0); const m = add(root, f, L.mat('foil'), it.x, it.y, it.z); m.rotation.copy(o.rotation); }
    b.at(M4(it.x, it.y, it.z, it.pitch, it.yaw, 0).multiply(M4(0, -H, 0))); deckBoards(b, it.w, it.l, it.trim, { bare: true });
  };
  for (const it of C.items) {
    const b = bin(it.part), k = it.kind;
    if (k === 'deck' || k === 'beam' || k === 'ramp') {
      if (it.skin) slab(it); else { b.at(M4(it.x, it.y, it.z, it.pitch, it.yaw, 0)); deckBoards(b, it.w, it.l, it.trim, { bw: k === 'beam' ? 0.13 : 0.15 }); }
      if (!it.pitch) legs(b, it.x, it.z, it.y - (it.skin ? 0.3 : 0), it.w, it.l, it.yaw); else legs(b, it.x, it.z, it.y - Math.abs(Math.sin(it.pitch)) * it.l * 0.42 - (it.skin ? 0.3 : 0), it.w, it.l * 0.8, it.yaw);
    } else if (k === 'slat') {
      b.at(M4(it.x, it.y, it.z, it.pitch, it.yaw, 0)); const wi = it.w - 0.30, n = 2, pw = it.l / n;
      for (let i = 0; i < n; i++) b.add(0, -0.045, (i - 0.5) * pw, pw / 2 - 0.006, 0.045, wi / 2 - 0.006, WOOD, plankTint(rnd), { ry: Math.PI / 2 });
      for (const s of [-1, 1]) { b.add(s * (it.w / 2 - 0.075), -0.062, 0, 0.073, 0.062, it.l / 2, PAINT, TRIM[it.trim]); }
      b.add(0, -0.17, 0, it.l / 2 - 0.05, 0.075, it.w / 2 - 0.16, FRAME, [0.40, 0.235, 0.155], { ry: Math.PI / 2 });
      if (kerbs && it.pitch) { const dx = kerbs.x - it.x, dz = kerbs.z - it.z, d = Math.hypot(dx, dz), arm = d - it.w / 2 - kerbs.R * 0.60; b.at(M4(it.x + dx / d * (it.w / 2 + arm / 2), it.y - 0.20, it.z + dz / d * (it.w / 2 + arm / 2), 0, Math.atan2(dx, dz), 0)); b.add(0, 0, 0, 0.09, 0.09, arm / 2 + 0.3, FRAME, [0.40, 0.235, 0.155]); b.add(0, -0.42, arm * 0.10, 0.06, 0.06, arm * 0.40, FRAME, [0.34, 0.20, 0.135], { rx: 0.42 }); }   // each step is pegged into the candle
      else if (it.id % 2 === 0) legs(b, it.x, it.z, it.y + 0.15, 1, 0.5, it.yaw);
    } else if (k === 'round' || k === 'susan' || k === 'finish') {
      const grp = new THREE.Group(); grp.position.set(it.x, it.y, it.z); grp.rotation.y = it.yaw; root.add(grp); it.view = grp;
      const bb = new Boards(kit), r = it.r, ri = r - 0.13, pw = 0.56, n = Math.ceil(r * 2 / pw);
      if (it.skin) add(grp, halves(turned([[r - 0.15, -0.25], [r - 0.15, -0.02], [r - 0.17, 0], [0.001, 0]], 72), r - 0.15, -1), L.mat(it.skin));
      else for (let c = 0; c < n; c++) { const x = (c - (n - 1) / 2) * pw, near = Math.max(0, Math.abs(x) - pw / 2); const Q0 = Math.sqrt(Math.max(0, ri * ri - near * near)); if (Q0 < 0.12) continue; let z = -Q0, len = 1.2 + rnd() * 2; while (z < Q0 - 0.01) { let Q = Math.min(len, Q0 - z); if (Q0 - z - Q < 0.6) Q = Q0 - z; if (Q > 3.95) Q = 3.95; const cz = z + Q / 2; bb.add(x, -0.045, cz, pw / 2 - 0.007, 0.045, Q / 2 - 0.007, WOOD, plankTint(rnd), { clip: ri, org: [x, cz] }); z += Q; len = 2.4 + rnd() * 1.3; } }
      const pts = [[r - 0.16, -0.17], [r - 0.16, -0.012], [r - 0.148, 0], [r - 0.022, 0], [r - 0.006, -0.006], [r, -0.022], [r, -0.155], [r - 0.012, -0.17], [r - 0.10, -0.17], [r - 0.10, -0.40], [r - 0.13, -0.43], [0, -0.43]];
      add(grp, turned(pts.slice(0, 9).reverse(), Math.round(40 + r * 10)), L.paint(TRIM[it.trim])); add(grp, turned(pts.slice(8).reverse(), Math.round(40 + r * 10)), L.mat('under'));
      const dk = add(grp, new THREE.CircleGeometry(r - 0.14, 48), L.mat('dark'), 0, it.skin ? -0.26 : -0.10, 0, false); dk.rotation.x = -Math.PI / 2;
      if (bb.l.length) grp.add(bb.mesh());
      /* turned pedestal */
      add(root, turned([[0.0, -0.40], [Math.min(1.5, r * 0.45), -0.42], [Math.min(1.4, r * 0.42), -0.60], [0.34, -0.95], [0.30, -1.3], [0.46, -1.55], [0.46, -1.75], [0.28, -2.1], [0.36, -4.5], [0.44, -7], [0.30, -7.3], [0.46, -7.7], [0.34, -8.2], [0.40, -24 - Math.max(0, it.y)]], 28), L.mat('ped'), it.x, it.y, it.z);
      if (k === 'susan') { add(grp, L.keep('knob', () => turned([[0.17, 0.0], [0.15, 0.03], [0.10, 0.05], [0.0, 0.055]], 24)), L.mat('brass'));
        const at = canvasTex(1024, 1024, (c, w) => { c.translate(w / 2, w / 2); if (it.spin > 0) c.scale(1, -1); c.strokeStyle = c.fillStyle = TRIM[it.trim]; const R = w * 0.375; c.lineWidth = w * 0.05; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI * 2 / 3); c.beginPath(); c.arc(0, 0, R, 0.12, 1.42); c.stroke(); c.rotate(1.42); c.beginPath(); c.moveTo(R - w * 0.062, 0); c.lineTo(R + w * 0.062, 0); c.lineTo(R + w * 0.004, w * 0.105); c.closePath(); c.fill(); c.restore(); } c.lineWidth = w * 0.010; c.beginPath(); c.arc(0, 0, w * 0.475, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, w * 0.17, 0, 7); c.stroke();
          c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; const q = makeRng(it.id * 97 + 5); for (let i = 0; i < 900; i++) { c.globalAlpha = 0.25 + q() * 0.6; c.beginPath(); c.ellipse(q() * w, q() * w, 1 + q() * 3, 3 + q() * 20, 0, 0, 7); c.fill(); } c.globalAlpha = 1; for (let x = 0; x < 14; x++) c.fillRect((x + 0.5) * w * 0.56 / (2 * r - 0.4) + w * 0.018, 0, 3, w); });
        const dec = add(grp, new THREE.CircleGeometry(r - 0.18, 64), new THREE.MeshStandardMaterial({ map: at, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, 0.004, 0, false); dec.rotation.x = -Math.PI / 2; moving.push(it); }
    } else if (k === 'lift' || k === 'seesaw') {
      const grp = new THREE.Group(); root.add(grp); it.view = grp; moving.push(it); const bb = new Boards(kit); deckBoards(bb, it.w, it.l, it.trim); grp.add(bb.mesh());
      if (k === 'lift') {
        const h = it.w / 2 - 0.2, topY = 5.2, bal = new THREE.Group(); grp.add(bal); it.bal = bal;
        for (const a of [-1, 1]) for (const e of [-1, 1]) { const p = [V3(a * h, 0.02, e * h), V3(a * 0.42, topY, e * 0.42)]; add(grp, new THREE.TubeGeometry(new THREE.LineCurve3(...p), 1, 0.022, 6), rope); add(grp, L.keep('ring', () => new THREE.TorusGeometry(0.075, 0.018, 8, 16)), L.mat('iron'), a * h, 0.05, e * h); }
        const ge = L.keep('bag', () => { const prof = []; for (let i = 0; i <= 34; i++) { const t = i / 34, a = t * Math.PI; const rr = Math.sin(a) ** 0.92 * 2.7 * (1 + 0.10 * Math.cos(a)); prof.push([Math.max(0.001, i === 0 ? 0.45 : t < 0.12 ? Math.max(0.45, rr) : rr), topY + 0.35 + (1 - Math.cos(a)) * 3.05]); } const e = turned(prof, 48), p = e.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + 0.022 * Math.abs(Math.cos(a * 8)) - 0.02; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } e.computeVertexNormals(); return e; });
        add(bal, ge, L.balloon(it.trim)); if (th.lanterns) W.glows.push({ it, x: it.x, y: it.y + 4.9, z: it.z, dy: 4.9, col: [1, 0.66, 0.34], power: 26, far: 12, flick: 0.12 });
      } else {                                                           // a cheese wedge for a pivot
        const ge = L.cheese('pivot', () => sdfMesh(wedgeSdf(1.5, 2.8, 0.62, [[0.9, 0.5, 0.55, 0.22], [1.2, 1.4, 0.6, 0.26], [0.85, 2.1, 0.5, 0.2], [0.8, 0.9, -0.55, 0.24], [1.2, 1.9, -0.7, 0.24], [1.1, 0.4, -0.7, 0.15]], 0.06), [-0.1, -0.1, -1], [1.6, 2.9, 1], 0.055, (x, y, z) => veined(mixc(CHEESE.face, CHEESE.rind, sstep(1.4, 1.48, Math.hypot(x, z))), x, y, z, 0.6)));
        const m = add(root, ge, cheeseMat, it.x, it.y - 0.44, it.z); m.rotation.set(0, it.yaw, 0, 'YXZ'); m.rotateZ(-Math.PI / 2); m.rotateX(Math.PI / 2); m.position.addScaledVector(V3(Math.cos(it.yaw), 0, -Math.sin(it.yaw)), -1.4);
        add(root, cyl(0.24, 0.30, 24, 16), L.mat('ped'), it.x, it.y - 13.6, it.z);
      }
    } else if (k === 'cracker') {
      const grp = new THREE.Group(); grp.add(L.keep('cracker', () => crackerMesh()).clone()); grp.rotation.y = it.yaw + (it.id % 4) * Math.PI / 2; root.add(grp); it.view = grp; moving.push(it);
      it.stick = add(root, L.keep('crStick', () => cyl(0.055, 0.075, 24, 10)), stickMat, it.x, it.y - 12.36, it.z);
    } else if (k === 'trap') { it.view = trapMesh(it, kit, stickMat, L); root.add(it.view); moving.push(it); if (it.big) legs(b.at(new THREE.Matrix4()), it.x, it.z, it.y, it.w, it.l, it.yaw);
    } else if (k === 'pin') { it.view = pinMesh(L, it); root.add(it.view); moving.push(it);
    } else if (k === 'swing') {
      it.view = swingMesh(L, it); it.view.position.set(it.x, it.y, it.z); root.add(it.view); moving.push(it);
      /* a tall frame, wide enough for the swing */
      const span = 4.55, f = [0.36, 0.21, 0.14]; b.at(M4(it.x, it.y + 0.12, it.z, 0, it.yaw, 0)); b.add(0, 0, 0, 0.13, 0.13, span + 0.55, PAINT, TRIM[(it.host.trim + 1) % 5], { ry: Math.PI / 2 }); b.add(0, -0.30, 0, 0.05, 0.05, span, FRAME, f, { ry: Math.PI / 2 });
      for (const s of [-1, 1]) { b.add(s * span, -9.6, 0, 0.14, 9.55, 0.14, FRAME, f); b.add(s * (span - 0.75), -0.88, 0, 0.07, 1.05, 0.07, FRAME, f, { rz: -s * 0.80 }); if (th.lanterns) { const p = local(it, s * (span - 0.05), 0); shades.push(M4(p[0], p[1] - 0.62, p[2], 0, 0, 0, 1.15)); caps.push(M4(p[0], p[1] - 0.62, p[2], 0, 0, 0, 1.15)); } }
      if (th.lanterns) W.glows.push({ x: it.x, y: it.y - 0.8, z: it.z, col: [1, 0.62, 0.30], power: 34, far: 13, flick: 0.1 });
    } else if (k === 'toast') { it.view = toasterMesh(L, it); root.add(it.view); moving.push(it); add(root, cyl(0.55, 0.42, 30, 18), L.mat('ped'), it.x, it.y - 17.5, it.z);
    } else if (k === 'blink') { it.view = lightPlank(L, it); root.add(it.view); moving.push(it);
    } else if (k === 'ball' || k === 'boulder') {
      const o = new THREE.Group(), spin = new THREE.Group(), big = k === 'boulder'; add(spin, L.keep(big ? 'edamBig' : 'edam', () => edamGeometry(big ? 0.032 : 0.06)), L.mat('wax')); add(spin, L.keep('edamBand', edamBand), L.mat('label')); o.add(spin); o.scale.setScalar(it.r); o.visible = false; root.add(o); it.view = o; it.spin3 = spin; moving.push(it);
    }
    if ((k === 'deck' || k === 'ramp' || k === 'beam') && it.w > 2.2) {
      if (th.snow) { for (const s of [-1, 1]) for (let z = -it.l / 2 + 0.3; z < it.l / 2 - 0.2; z += 0.22 + rnd() * 0.5) if (rnd() < 0.62) { const p = local(it, s * (it.w / 2 - 0.05), z, -0.42 - (it.skin ? 0.3 : 0)); frost.ice.push(M4(...p, 0, rnd() * 6, 0, 0.6 + rnd() * 0.9, 0.12 + rnd() ** 2 * 0.75)); }
        for (const s of [-1, 1]) if (s !== -it.exit) for (let i = 0; i < 3; i++) if (rnd() < 0.75) { const p = local(it, s * (it.w / 2 - 0.12 - rnd() * 0.12), (rnd() - 0.5) * (it.l - 1.2)); frost.mound.push(M4(p[0], p[1] - 0.02, p[2], 0, it.yaw + rnd() * 0.4, 0, 0.18 + rnd() * 0.16, 0.10 + rnd() * 0.12, 0.35 + rnd() * 0.75)); } }
      if (th.lanterns && !it.pitch) for (const [s, z] of [[1, it.l / 2 - 1.0], [-1, -it.l / 2 + 1.0]]) if (s !== -it.exit) { const p = local(it, s * (it.w / 2 + 0.14), -z); posts.push(M4(p[0], p[1], p[2], 0, it.yaw + (s > 0 ? Math.PI : 0), 0)); const q = local(it, s * (it.w / 2 - 0.16), -z); shades.push(M4(q[0], q[1] + 1.92, q[2], 0, rnd() * 3, 0)); caps.push(shades[shades.length - 1]); W.glows.push({ x: q[0], y: q[1] + 1.75, z: q[2], col: [1, 0.60, 0.27], power: 11, far: 10, flick: 0.1 }); }
    }
  }
  for (const k in still) if (still[k].l.length) root.add(still[k].mesh());
  if (th.snow) { instanced(L.keep('icicle', () => { const c = turned([[0.001, -1], [0.012, -0.86], [0.020, -0.6], [0.034, -0.3], [0.05, 0]], 7); return c; }), L.mat('icicle'), frost.ice, false); instanced(L.keep('mound', () => { const s = new THREE.SphereGeometry(1, 20, 10, 0, 7, 0, Math.PI / 2), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const f = 0.82 + noise3(p.getX(i) * 2.1 + 5, p.getY(i) * 2, p.getZ(i) * 2.1) * 0.36; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } s.computeVertexNormals(); return s; }), L.mat('snow'), frost.mound); }
  if (th.lanterns) { instanced(L.keep('lPost', () => mergeGeo([{ g: turned([[0.05, -0.6], [0.046, 0.5], [0.040, 2.35], [0.001, 2.40]], 10) }, { g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 2.28, 0), V3(0.10, 2.42, 0), V3(0.24, 2.42, 0), V3(0.30, 2.30, 0), V3(0.30, 2.22, 0)]), 16, 0.020, 6) }])), L.mat('ped'), posts);
    instanced(L.keep('shade', () => { const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18, y = -0.24 + a * 0.48; p.push([0.105 + 0.125 * Math.sqrt(Math.max(0, 1 - ((a - 0.5) * 1.92) ** 2)) + (i % 2 ? 0.007 : 0), y]); } return turned(p, 22); }), L.mat('paper'), shades, false); instanced(L.keep('lCap', () => mergeGeo([{ g: turned([[0.10, 0.235], [0.115, 0.25], [0.115, 0.285], [0.03, 0.31], [0.02, 0.36]], 16) }, { g: turned([[0.03, -0.32], [0.10, -0.285], [0.112, -0.26], [0.10, -0.235]], 16) }])), L.mat('bakelite'), caps); }

  /* ---------- the giant candle the spiral climbs ---------- */
  if (C.candle) {
    const steps = C.items.filter(i => i.kind === 'slat' && i.pitch), top = Math.max(...steps.map(i => i.y)) + 3.4, R = C.candle.R * 0.60, N = 96, M = 60, y0 = CLOUD_Y - 8, P = [], K = [], I = [], r = makeRng(3), drips = Array.from({ length: 17 }, (_, i) => ({ a: i / 17 * TAU + r() * 0.3, w: 0.07 + r() * 0.07, l: 1.2 + r() ** 2 * 7, h: 0.22 + r() * 0.22 }));
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, y = mix(y0, top, 1 - (1 - v) ** 1.5), a = i / N * TAU; let q = R * (1 + (noise3(Math.cos(a) * 3 + 5, y * 0.25, Math.sin(a) * 3) - 0.5) * 0.02), dr = 0; for (const d of drips) { let e = Math.abs(((a - d.a + 9.42478) % TAU) - Math.PI) / d.w, k = top - y; if (e > 3) continue; const f = k < d.l ? 1 : Math.max(0, 1 - ((k - d.l) / 0.45) ** 2); dr = Math.max(dr, d.h * Math.exp(-e * e) * f * (0.75 + 0.45 * sstep(d.l - 0.9, d.l, k))); } q += dr; const rim = sstep(top - 0.45, top, y); q -= rim * rim * 0.35;
      P.push(Math.cos(a) * q, y, Math.sin(a) * q); K.push(i / N * 3 + y * 0.085, 0.16 + 0.68 * Math.max(sstep(0.03, 0.15, dr), rim)); if (i < N && j < M) { const o = j * (N + 1) + i; I.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(K, 2)); ge.setIndex(I); ge.computeVertexNormals(); const x = C.candle.x, z = C.candle.z; add(root, ge, L.mat('candle'), x, 0, z);
    const pool = turned([[R - 0.33, top + 0.005], [R - 0.8, top - 0.32], [R * 0.4, top - 0.42], [0.001, top - 0.40]], 60); { const u = pool.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.7, 0.84); } add(root, pool, L.mat('candle'), x, 0, z);
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, top - 0.6, 0), V3(0.02, top + 0.2, 0), V3(0.10, top + 0.75, 0.05), V3(0.26, top + 0.98, 0.08)]), 16, 0.13, 8), L.mat('wick'), x, 0, z); const fl = flameMesh(L, 4.2); fl.position.set(x + 0.2, top + 0.45, z); root.add(fl);
    W.glows.push({ x, y: top + 2.4, z, big: 14, col: [1, 0.58, 0.24], power: 420, far: 34, flick: 0.10 }); const c = Phys.cyl(x, (top + y0) / 2, z, R, (top - y0) / 2); c.own = { kind: 'prop' }; c.bounce = 0.3; C.solids.push(c);
  }
  /* ---------- windsocks ---------- */
  for (const z of C.zones.filter(q => q.kind === 'wind')) for (const it of C.items) if (it.kind === 'deck' && it.part === z.part) {
    const p = local(it, (z.push > 0 ? 1 : -1) * (it.w / 2 + 0.18), -it.l / 2 + 0.8), g = new THREE.Group(); g.position.set(...p); g.rotation.y = it.yaw + (z.push > 0 ? 0 : Math.PI); root.add(g); add(g, L.keep('sPole', () => turned([[0.06, -0.8], [0.05, 1], [0.04, 3.3], [0.001, 3.35]], 12)), stickMat); add(g, L.keep('sKnob', () => new THREE.SphereGeometry(0.09, 16, 12)), L.mat('brass'), 0, 3.38, 0);
    const s = new THREE.Group(); s.position.set(0, 3.12, 0); g.add(s); add(s, L.keep('sock', () => { const N = 20, t = turned(Array.from({ length: N + 1 }, (_, i) => [mix(0.27, 0.13, i / N), i / N * 1.7]), 20), c = new Float32Array(t.attributes.position.count * 3), a = lin('#d8362f'), b = lin('#fff2d8'); for (let i = 0; i < c.length / 3; i++) (Math.floor(t.attributes.position.getY(i) / 1.701 * 5) % 2 ? b : a).forEach((v, j) => { c[i * 3 + j] = v; }); t.setAttribute('color', new THREE.BufferAttribute(c, 3)); t.rotateZ(-Math.PI / 2); return t; }), L.mat('sock')); W.socks.push({ s, z, n: it.id });
  }

  /* ---------- checkpoints: two cocktail sticks and a string of flags ---------- */
  const stick = L.keep('gStick', () => turned([[0.0, 4.55], [0.020, 4.38], [0.066, 4.12], [0.072, 0.05], [0.115, 0.03], [0.125, 0]].reverse(), 14)), olive = L.keep('gOlive', () => new THREE.SphereGeometry(0.22, 28, 20).scale(0.86, 1.12, 0.86)), pim = L.keep('gPim', () => new THREE.SphereGeometry(0.075, 14, 10)), tom = L.keep('gTom', () => new THREE.SphereGeometry(0.21, 28, 20).scale(1.02, 0.93, 1.02));
  const cube = L.cheese('gCube', () => sdfMesh((x, y, z) => { const a = Math.abs(x) - 0.13, b = Math.abs(y) - 0.13, c = Math.abs(z) - 0.13; let d = Math.max(Math.max(a, b), c); if (d > -0.05) d = len3(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - 0.022; for (const h of [[0.15, 0.05, 0.03, 0.045], [-0.15, -0.04, 0.05, 0.05], [0.04, -0.05, 0.155, 0.05], [-0.05, 0.05, -0.155, 0.045], [0.05, 0.15, -0.06, 0.04]]) d = smaxK(d, h[3] - len3(x - h[0], y - h[1], z - h[2]), 0.012); return d; }, [-0.18, -0.18, -0.18], [0.18, 0.18, 0.18], 0.016, (x, y, z) => veined(CHEESE.face, x, y, z, 2)));
  W.gates = C.gates.map((ga, n) => {
    const grp = new THREE.Group(); grp.position.set(ga.x, ga.y, ga.z); grp.rotation.y = ga.yaw; root.add(grp); const hw = ga.w / 2 - 0.28;
    for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.x = s * hw; p.rotation.z = -s * 0.035; grp.add(p); add(p, stick, stickMat);
      const kinds = n % 3 === 0 ? ['o', 't'] : n % 3 === 1 ? ['t', 'c'] : ['c', 'o']; kinds.forEach((t, i) => { const y = 3.74 - i * 0.46; if (t === 'o') { add(p, olive, L.mat('olive'), 0, y, 0); add(p, pim, L.mat('tomato'), 0, y - 0.02, 0.15); add(p, pim, L.mat('tomato'), 0, y - 0.02, -0.15); } else if (t === 't') add(p, tom, L.mat('tomato'), 0, y, 0); else { const m = add(p, cube, cheeseMat, 0, y, 0); m.rotation.y = 0.5; } }); }
    const nF = Math.round(hw * 2 / 0.44), sag = 0.34, yy = x => 4.02 - sag * (1 - (x / hw) ** 2), cv = []; for (let i = 0; i <= 24; i++) { const x = (i / 12 - 1) * hw; cv.push(V3(x, yy(x), 0)); }
    add(grp, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cv), 40, 0.011, 5), rope);
    const mk = mat => { const m = new THREE.InstancedMesh(L.flag, mat, nF); for (let i = 0; i < nF; i++) { const x = ((i + 0.5) / nF * 2 - 1) * hw; m.setMatrixAt(i, M4(x, yy(x), 0, 0, 0, Math.atan(2 * sag * x / hw / hw) * 0.8)); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grp.add(m); return m; };
    const off = mk(L.mat('flagOff')), on = mk(L.mat('flagOn')); on.visible = ga.on; off.visible = !ga.on; if (th.lanterns) W.glows.push({ x: ga.x, y: ga.y + 3.0, z: ga.z, col: [1, 0.70, 0.40], power: 13, far: 10 });
    return { ga, on, off, grp };
  });

  /* ---------- crumbs to collect, always golden ---------- */
  { const im = new THREE.InstancedMesh(L.keep('crumbGold', () => { const was = CHEESE.name; setCheese('cheddar'); const o = crumbGeometry(0.023); setCheese(was); return o; }), L.mat('crumb'), C.crumbs.length); im.frustumCulled = false; im.castShadow = true; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(im); W.crumbs = im; }

  /* ---------- the finish, its arch lined up with the way in ---------- */
  { const e = C.end, { cx, cz, nx, nz } = L.hole, grp = new THREE.Group(), turn = new THREE.Group(); add(grp, L.finish(), cheeseMat, -cx, 0, -cz); turn.add(grp); grp.rotation.y = -Math.atan2(nx, nz); turn.position.set(e.goal.x, e.y, e.goal.z); turn.rotation.y = e.goal.yaw; root.add(turn);
    W.glows.push({ x: e.goal.x + Math.sin(e.goal.yaw) * -1.5, y: e.y + 1.5, z: e.goal.z + Math.cos(e.goal.yaw) * -1.5, col: [1, 0.55, 0.16], power: th.lanterns ? 20 : 5, far: th.lanterns ? 7.5 : 6 }); if (th.lanterns) W.glows.push({ x: e.goal.x + Math.sin(e.goal.yaw) * 4.4, y: e.y + 3.4, z: e.goal.z + Math.cos(e.goal.yaw) * 4.4, col: [1, 0.72, 0.42], power: 24, far: 11 }); W.bigCheese = turn; }

  /* ---------- mountains and drifting balloons ---------- */
  { const hills = (ge, l) => { if (!l.length) return; const im = new THREE.InstancedMesh(ge, L.mat('hill'), l.length); l.forEach(([x, z, s, a, k = 1], i) => im.setMatrixAt(i, M4(x, CLOUD_Y - 5 - s * 0.08, z, 0, a, 0, s, s * k, s))); im.frustumCulled = false; im.receiveShadow = false; root.add(im); };
    const hN = Math.atan2(-Math.sin(0.5), Math.cos(0.5)); let far;
    if (first) { const to = (x, z, o) => Math.atan2(20 - x, -165 - z) + o;
      hills(L.hillWedge, [[-88, -96, 46, 0.3, 0.95], [150, -30, 60, -0.35, 0.8], [-150, -300, 84, 0.2, 0.8], [96, -372, 60, -0.3, 0.9], [-20, -455, 90, 0.35, 0.75], [250, -330, 110, -0.2, 0.7], [-120, 90, 70, 0.2, 0.9]].map(h => { h[3] = to(h[0], h[1], h[3] - hN); return h; }));
      hills(L.hillWheel, [[128, -138, 44, 0.45, 0.9], [-78, -196, 36, -0.5, 1.0], [205, -205, 60, 0.4, 0.9], [-210, -170, 78, -0.4, 0.8], [40, -520, 80, 0.5, 0.8], [30, 130, 60, -0.4, 0.8]].map(h => { h[3] = to(h[0], h[1], h[3] - Math.PI / 2); return h; }));
      far = [[-32, 9, -40, 3.4, 2], [58, 14, -52, 4.2, 0], [-26, 16, -150, 4.6, 1], [112, 10, -190, 5, 3], [30, 20, -250, 5.2, 0], [-70, 12, -240, 4.4, 4], [10, 24, -360, 6, 2]];
    } else {                                                             // stand them along whatever way the course goes
      const r = makeRng(C.level * 131 + (C.seed | 0) * 7 + 17), way = C.items.filter(i => i.w > 4 || i.r > 2.4), H = [], room = (x, z, s) => way.every(i => Math.hypot(i.x - x, i.z - z) > s * 1.15 + 26) && H.every(h => Math.hypot(h[0] - x, h[1] - z) > (h[2] + s) * 0.85);
      const end = way[way.length - 1], st = way[0], fwd = ahead(end.yaw || 0); for (const [it, d, sd] of [[end, 175, 50], [end, 190, -75], [st, 150, 62], [st, 190, -85]]) { const s = 46 + r() * 34, f = ahead(it.yaw || 0), a = aside(it.yaw || 0), x = it.x + f[0] * d + a[0] * sd, z = it.z + f[1] * d + a[1] * sd; if (room(x, z, s)) H.push([x, z, s, it]); }
      for (let t = 0; t < 400 && H.length < 15; t++) { const it = way[r() * way.length | 0], a = aside(it.yaw || 0), f = ahead(it.yaw || 0), sd = (r() < 0.5 ? -1 : 1) * (62 + r() ** 1.5 * 190), al = (r() - 0.4) * 120, s = 30 + r() * 26 + Math.abs(sd) * 0.22, x = it.x + a[0] * sd + f[0] * al, z = it.z + a[1] * sd + f[1] * al; if (room(x, z, s)) H.push([x, z, s, it]); }
      const lit = []; const lay = (l, off) => l.map(h => [h[0], h[1], h[2], Math.atan2(h[3].x - h[0], h[3].z - h[1]) + (r() - 0.5) * 0.8 - off, 0.75 + r() * 0.25]); const A = lay(H.filter((_, i) => i % 2 === 0), hN), B = lay(H.filter((_, i) => i % 2), Math.PI / 2); hills(L.hillWedge, A); hills(L.hillWheel, B);
      if (th.lanterns) { for (const [l, an, dx, top] of [[A, 0.5, 0.6, 0.50], [B, 0.62, 0, 0.40]]) for (const [x, z, s, a, k] of l) { const m = M4(x, CLOUD_Y - 5 - s * 0.08, z, 0, a, 0, s, s * k, s); for (let i = 0; i < 9; i++) { const t = 0.30 + r() * 0.58, sd = r() < 0.5 ? -1 : 1, y = 0.20 + r() * (top - 0.20), p = V3(Math.cos(an) * t - dx - Math.sin(an) * 0.004, y, sd * (Math.sin(an) * t + Math.cos(an) * 0.004)).applyMatrix4(m); lit.push(M4(p.x, p.y, p.z, 0, a - sd * an + (sd > 0 ? 0 : Math.PI), 0, 0.42 + r() * 0.35, 0.62 + r() * 0.4, 0.42)); } } instanced(L.keep('window', () => { const g = new THREE.SphereGeometry(1, 10, 8); return g; }), L.mat('window'), lit, false).frustumCulled = false; }
      far = []; for (let i = 0; i < 8; i++) { const it = way[Math.floor((i + 0.3 + r() * 0.5) / 8 * way.length)], a = aside(it.yaw || 0), sd = (i % 2 ? -1 : 1) * (24 + r() * 42); far.push([it.x + a[0] * sd, it.y + 5 + r() * 14, it.z + a[1] * sd, 3.2 + r() * 2.2, i % 5]); }
    }
    W.drift = far.map(([x, y, z, s, c], i) => { const b = new THREE.Group(); add(b, L.farBag, L.balloonFar(c), 0, 0.75, 0, false); add(b, L.keep('farBox', () => new THREE.BoxGeometry(0.34, 0.26, 0.34)), stickMat, 0, 0.12, 0, false); for (const a of [-1, 1]) for (const e of [-1, 1]) add(b, L.keep('farRope', () => cyl(0.008, 0.008, 0.62, 4)), rope, a * 0.14, 0.52, e * 0.14, false); b.scale.setScalar(s); b.position.set(x, y, z); root.add(b); return { b, x, y, z, i }; }); }

  props(L, root, C, add);
  sinkable(root);

  /* ---------- per frame ---------- */
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), v = V3(), sc = V3();
  W.update = (dt, t, wheel) => {
    L.T.value = t; L.clouds.U.time.value = t; if (wheel) { L.wheelAt.value.set(...wheel.p); L.light(W.glows, wheel.p, dt, t); }
    for (const it of moving) {
      const o = it.view, k = it.kind;
      if (k === 'susan') o.rotation.y = it.yaw + it.a;
      else if (k === 'lift') { o.position.set(it.x, it.y, it.z); o.rotation.y = it.yaw; it.bal.rotation.set(Math.sin(t * 0.9 + it.id) * 0.02, t * 0.08 + it.id, Math.cos(t * 0.7 + it.id) * 0.02); }
      else if (k === 'seesaw') { o.position.set(it.x, it.y, it.z); o.rotation.set(it.a, it.yaw, 0, 'YXZ'); }
      else if (k === 'cracker') { const hold = it.chain ? 0.95 : 0.75, sh = it.t >= 0 && it.t < hold ? it.t : 0; o.position.set(it.x + Math.sin(t * 70) * sh * 0.05, it.y - it.drop - sh * 0.05, it.z + Math.cos(t * 83) * sh * 0.05); o.rotation.x = it.drop * 0.05 * it.tw * 3; o.rotation.z = it.drop * 0.06 * it.tw * 4; const p = it.pop === undefined ? 1 : it.pop; o.scale.setScalar(it.drop > 60 ? 0.001 : 0.001 + p * (1 + Math.sin(p * Math.PI) * 0.12)); }
      else if (k === 'trap') { const q = it.bar, e = q < 1 && it.t >= 0 ? q * q : q; o.userData.bar.rotation.x = -Math.PI * e; o.userData.plate.rotation.x = it.t >= 0 ? 0.16 : 0.0; }
      else if (k === 'pin') { o.position.set(it.x, it.y, it.z); o.rotation.y = it.yaw; o.userData.spin.rotation.x = -it.roll; }
      else if (k === 'swing') o.rotation.set(0, it.yaw, it.th, 'YXZ');
      else if (k === 'toast') { const p = it.pop; o.userData.pad.position.y = p < 0 ? p * 0.13 : Math.sin(Math.min(1, p) * Math.PI * 0.5) * 0.95; o.userData.lever.position.y = p < 0 ? -0.55 + p * 0.75 : -0.55; }
      else if (k === 'blink') { const u = o.material.uniforms; u.uK.value = it.show; u.uWarn.value = it.warn || 0; }
      else if (k === 'ball') { o.visible = it.live; if (it.live) { o.position.set(it.x, it.y, it.z); o.rotation.y = it.yaw; it.spin3.rotation.x = it.roll; } }
      else if (k === 'boulder') { o.visible = it.on; if (it.on) { o.position.set(it.x, it.y, it.z); o.rotation.y = Math.atan2(-it.dir[0], -it.dir[2]); it.spin3.rotation.x = -it.roll; } }
    }
    for (const s of W.glows) if (s.it) { s.x = s.it.x; s.y = s.it.y + s.dy; s.z = s.it.z; }
    if (W.socks.length) { const f = C.gust(C.t); for (const { s, n } of W.socks) { s.rotation.z = -1.25 + f * 1.18 + Math.sin(t * 9 + n) * 0.05 * f; s.rotation.y = Math.sin(t * 5 + n * 2) * 0.10; s.scale.x = 0.86 + f * 0.14; } }
    /* crumbs spin and bob; far ones shrink away, eaten ones vanish */
    const im = W.crumbs; let nc = 0; C.crumbs.forEach((c, i) => {
      let x = c.x, y = c.y, z = c.z; if (c.ride) { x += c.ride.d[0] * c.ride.off; y += c.ride.d[1] * c.ride.off; z += c.ride.d[2] * c.ride.off; }
      if (c.got) c.s = Math.max(0, (c.s === undefined ? 1 : c.s) - dt * 7); else c.s = Math.min(1, (c.s || 0) + dt * 4);
      if (c.s <= 0 || (wheel && Math.hypot(x - wheel.p[0], z - wheel.p[2]) > 75)) return;
      eu.set(0.18, t * 1.7 + i * 0.7, 0.12); qt.setFromEuler(eu); const s = c.s * 1.05 * (c.got ? 1 + (1 - c.s) * 1.4 : 1); m4.compose(v.set(x, y + Math.sin(t * 2.4 + i * 0.6) * 0.07 + (c.got ? (1 - c.s) * 0.8 : 0), z), qt, sc.setScalar(Math.max(0.0001, s))); im.setMatrixAt(nc++, m4); }); im.count = nc; im.instanceMatrix.needsUpdate = true;
    for (const d of W.drift) d.b.position.set(d.x + Math.sin(t * 0.05 + d.i) * 6, d.y + Math.sin(t * 0.22 + d.i * 2) * 0.8, d.z + Math.cos(t * 0.04 + d.i) * 6);
    for (const G of W.gates) { G.on.visible = G.ga.on; G.off.visible = !G.ga.on; }
  };
  /* give the memory back, except for what the library keeps */
  W.dispose = () => { L.dark(); scene.remove(root); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); for (const m of o.material ? [].concat(o.material) : []) if (!m.userData.keep) { if (m.map && !m.map.userData.keep) m.map.dispose(); m.dispose(); } }); };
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
function trapMesh(it, kit, stickMat, L) {
  const g = new THREE.Group(), w = it.w, l = it.l, s = it.big ? 1 : 0.34, h = it.big ? 0.4 : 0.10, b = new Boards(kit), r = kit.rnd; g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw;
  const n = it.big ? 4 : 2, pw = w / n; for (let i = 0; i < n; i++) b.add((i - (n - 1) / 2) * pw, -h / 2, 0, pw / 2 - 0.005, h / 2, l / 2, WOOD, plankTint(r)); g.add(b.mesh());
  const st = L.keep('m:trap', () => metal(0xb9bfc6, 0.24)), red = L.paint('#d8362f'), coilMat = L.keep('m:trapCoil', () => metal(0x8d949c, 0.3)), clip = L.keep('m:trapClip', () => metal(0x6f757d, 0.45)), tube = (pts, rad, m, p = g, closed = false) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.12), pts.length * 9, rad, 9, closed), m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const R = 0.055 * (it.big ? 1 : 0.55), hw = w * 0.36, A = l * 0.40;
  const bar = new THREE.Group(); bar.position.set(0, R * 1.6, 0); g.add(bar);
  tube([V3(-hw, 0, 0), V3(-hw, 0.02 * s, A * 0.5), V3(-hw, 0.0, A * 0.96), V3(-hw * 0.93, 0, A), V3(0, 0, A), V3(hw * 0.93, 0, A), V3(hw, 0, A * 0.96), V3(hw, 0.02 * s, A * 0.5), V3(hw, 0, 0)], R, st, bar);
  const ax = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, w * 0.84, 10), st); ax.rotation.z = Math.PI / 2; ax.position.y = R * 1.6; ax.castShadow = true; g.add(ax);
  for (const e of [-1, 1]) { const c = [], T = 7, r0 = R * 2.1, x0 = e * hw * 0.80, x1 = e * hw * 0.34; for (let i = 0; i <= T * 10; i++) { const a = i / 10 * Math.PI * 2; c.push(V3(mix(x0, x1, i / (T * 10)), R * 1.6 + Math.cos(a) * r0, Math.sin(a) * r0)); } const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), T * 22, R * 0.62, 7), coilMat); o.castShadow = o.receiveShadow = true; g.add(o); 
    const k = new THREE.Mesh(new THREE.BoxGeometry(R * 3, R * 2.4, R * 5), clip); k.position.set(e * hw * 1.12, R, 0); k.castShadow = true; g.add(k); }
  const plate = new THREE.Group(); plate.position.set(0, 0.012, -l * 0.20); g.add(plate); const pl = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.02 + 0.02 * s, l * 0.22), red); pl.position.set(0, 0.03 * s + 0.01, -l * 0.02); pl.castShadow = pl.receiveShadow = true; plate.add(pl);
  if (it.big) { /* chevrons: this way */ const ch = new THREE.Shape(); ch.moveTo(-0.62, 0); ch.lineTo(0, 0.42); ch.lineTo(0.62, 0); ch.lineTo(0.62, 0.24); ch.lineTo(0, 0.66); ch.lineTo(-0.62, 0.24); const cg = new THREE.ShapeGeometry(ch); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(cg, L.keep('m:chevron', () => paintMat('#ffc531', { polygonOffset: true, polygonOffsetFactor: -2 }))); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.006, 2.95 - i * 0.62); m.receiveShadow = true; g.add(m); } }
  const bait = new THREE.Mesh(L.cheese('wedge', () => crumbGeometry()), L.mat('cheese')); bait.scale.setScalar(it.big ? 1.5 : 0.8); bait.position.set(0, it.big ? 0.19 : 0.095, -l * 0.02); bait.castShadow = true; plate.add(bait);
  g.userData = { bar, plate };
  return g;
}

/* picnic things lying about the wide decks. Solid ones get a collider */
function props(L, root, C, add) {
  const stickMat = L.mat('stick'), cheeseMat = L.mat('cheese'), tomMat = L.mat('tomato'), r = makeRng(88);
  const local = (it, x, z, y = 0) => { const c = Math.cos(it.yaw), s = Math.sin(it.yaw); return [it.x + x * c + z * s, it.y + y, it.z - x * s + z * c]; };
  const solid = (p, rad, hh) => { const c = Phys.cyl(p[0], p[1] + hh, p[2], rad, hh); c.bounce = 0.35; c.own = { kind: 'prop' }; C.solids.push(c); };
  const grapes = (it, x, z, n = 17) => { const p = local(it, x, z), g = new THREE.Group(); g.position.set(...p); g.rotation.y = r() * 6; root.add(g); const im = new THREE.InstancedMesh(L.keep('grape', () => new THREE.SphereGeometry(0.23, 22, 16)), L.mat('grape'), n); im.castShadow = im.receiveShadow = true; const pts = []; for (let i = 0, t = 0; i < n && t < 4000; t++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.62, q = [Math.cos(a) * d * 1.25, 0.22, Math.sin(a) * d]; for (let k = 0; k < 60; k++) { if (pts.some(o => len3(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < 0.405)) q[1] += 0.03; else break; } if (q[1] > 0.95) continue; pts.push(q); im.setMatrixAt(i, M4(...q, r() * 3, r() * 3, 0, 0.92 + r() * 0.16)); i++; } g.add(im); add(g, L.keep('gStem', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.75, 0), V3(0.05, 1.02, 0.03), V3(0.22, 1.18, 0.02)]), 12, 0.032, 7)), L.mat('stem')); solid(p, 0.78, 0.45); };
  const piles = [], stack = (it, x, z, n) => { const p = local(it, x, z); for (let i = 0; i < n; i++) piles.push(M4(p[0] + (r() - 0.5) * 0.12, p[1] + 0.088 + i * 0.094, p[2] + (r() - 0.5) * 0.12, 0, it.yaw + (r() - 0.5) * 0.6, 0, 0.42)); solid(p, 0.72, n * 0.047); piles.push(null); };
  const wedge = (it, x, z, a, s = 3.4) => { const p = local(it, x, z), m = add(root, L.cheese('wedge', () => crumbGeometry()), cheeseMat, p[0], p[1] + 0.078 * s, p[2]); m.scale.setScalar(s); m.rotation.y = it.yaw + a; solid([p[0], p[1], p[2]], 0.20 * s, 0.078 * s); };
  const olives = (it, x, z) => { const p = local(it, x, z); for (let i = 0; i < 3; i++) { const o = add(root, L.keep('olive', () => new THREE.SphereGeometry(0.21, 26, 18).scale(0.88, 0.88, 1.14)), L.mat('olive'), p[0] + [0, 0.42, 0.14][i], p[1] + 0.185, p[2] + [0, 0.1, 0.46][i]); o.rotation.y = i * 1.4; const q = add(root, L.keep('gPim', () => new THREE.SphereGeometry(0.075, 14, 10)), tomMat, 0, 0, 0); q.position.set(0, 0, 0.19).applyEuler(o.rotation).add(o.position); } solid([p[0] + 0.18, p[1], p[2] + 0.18], 0.46, 0.18); };
  const knife = (it, x, z, a) => { const p = local(it, x, z), g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); g.rotation.set(0.10, it.yaw + a, 0.16, 'YXZ'); root.add(g); add(g, L.keep('blade', () => { const s = new THREE.Shape(); s.moveTo(-0.02, -0.3); s.lineTo(0.30, 0.2); s.quadraticCurveTo(0.36, 1.2, 0.30, 2.2); s.lineTo(0.02, 2.2); s.lineTo(-0.04, 0.3); s.closePath(); const h = new THREE.Path(); h.absellipse(0.17, 0.95, 0.055, 0.12, 0, 6.3); s.holes.push(h); const h2 = new THREE.Path(); h2.absellipse(0.17, 1.4, 0.055, 0.12, 0, 6.3); s.holes.push(h2); return new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.010, bevelSegments: 2, curveSegments: 18 }); }), L.mat('steel'), 0, 0, -0.011); add(g, L.keep('collar', () => new THREE.CylinderGeometry(0.075, 0.085, 0.10, 20)), L.mat('brass'), 0.16, 2.24, 0); add(g, L.keep('handle', () => turned([[0.085, 0], [0.105, 0.2], [0.095, 0.55], [0.125, 0.95], [0.10, 1.13], [0.0, 1.17]], 22)), L.paint('#d8362f'), 0.16, 2.28, 0); solid([p[0], p[1], p[2]], 0.26, 1.4); };
  /* cloth hung over a deck's side */
  const drape = (it, side, z, len = 2.6) => { const A = 26, B = 26, p = [], u = [], ix = [], hang = 1.35, over = 1.1; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const t = j / B * (hang + over), s = (i / A - 0.5) * len; let x, y; const f = Math.sin(s * 5.2 + side) * 0.06 + Math.sin(s * 11.3) * 0.025; if (t < over) { x = it.w / 2 - over + t; y = 0.022 + 0.012 * Math.sin(s * 9 + t * 6); } else { x = it.w / 2 + 0.05 + (f + 0.06) * sstep(0, 0.6, t - over); y = 0.02 - (t - over); } p.push(side * x, y, z + s * (1 + 0.04 * sstep(over, over + hang, t))); u.push(i / A * len * 0.62, t * 0.62); if (i < A && j < B) { const o = j * (A + 1) + i; ix.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = add(root, g, L.mat('cloth'), it.x, it.y, it.z); m.rotation.y = it.yaw; };
  const group = (it, x, z, a = 0) => { const p = local(it, x, z), g = new THREE.Group(); g.position.set(...p); g.rotation.y = it.yaw + a; root.add(g); g.at = p; return g; };
  const more = {
    jam(it, x, z) { const g = group(it, x, z, r() * 6), jar = [[0.001, 0.02], [0.46, 0.02], [0.52, 0.07], [0.53, 0.18], [0.53, 0.86], [0.50, 0.97], [0.43, 1.03], [0.43, 1.10]]; add(g, L.keep('jam', () => turned([[0.001, 0.05], [0.44, 0.05], [0.485, 0.12], [0.49, 0.84], [0.44, 0.90], [0.001, 0.90]], 36)), L.mat('jam')); const gl = add(g, L.keep('jar', () => turned(jar, 36)), L.mat('glass')); gl.castShadow = false; gl.renderOrder = 3;
      add(g, L.keep('jamLid', () => { const N = 60, P = [], U = [], I = []; const rows = [[0.001, 1.17], [0.25, 1.17], [0.45, 1.155], [0.49, 1.10], [0.55, 0.98], [0.64, 0.90]]; rows.forEach(([q, y], j) => { for (let i = 0; i <= N; i++) { const a = i / N * TAU, f = j > 3 ? (1 + 0.09 * (j - 3) * Math.sin(a * 11)) : 1, x = Math.cos(a) * q * f, z = Math.sin(a) * q * f; P.push(x, y - (j > 4 ? 0.05 * Math.sin(a * 11 + 1) : 0), z); U.push(x * 0.9, z * 0.9); if (i < N && j < rows.length - 1) { const o = j * (N + 1) + i; I.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); } } }); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); c.setIndex(I); c.computeVertexNormals(); return c; }), L.mat('cloth')); add(g, L.keep('jamTie', () => new THREE.TorusGeometry(0.492, 0.022, 8, 40).rotateX(Math.PI / 2)), L.mat('rope'), 0, 1.09, 0); solid(g.at, 0.56, 0.58); },
    toasts(it, x, z) { const g = group(it, x, z, r() * 6), n = 3 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const o = add(g, L.keep('slice', () => breadGeometry(0.62, 0.17)), L.mat('bread'), (r() - 0.5) * 0.14, 0.17 * (i + 1) + 0.004, (r() - 0.5) * 0.14); o.rotation.y = (r() - 0.5) * 1.1; } solid(g.at, 0.66, n * 0.085); },
    tea(it, x, z) { const g = group(it, x, z, r() * 6); add(g, L.keep('saucer', () => turned([[0.001, 0.0], [0.34, 0.0], [0.62, 0.09], [0.80, 0.15], [0.80, 0.17], [0.60, 0.125], [0.30, 0.055], [0.001, 0.055]], 44)), L.mat('china')); add(g, L.keep('cup', () => turned([[0.001, 0.07], [0.24, 0.07], [0.27, 0.11], [0.42, 0.24], [0.54, 0.46], [0.585, 0.74], [0.60, 0.78], [0.57, 0.78], [0.545, 0.72], [0.50, 0.46], [0.38, 0.27], [0.001, 0.20]], 44)), L.mat('china')); const t = add(g, L.keep('tea', () => new THREE.CircleGeometry(0.535, 40).rotateX(-Math.PI / 2)), L.mat('tea'), 0, 0.665, 0, false); add(g, L.keep('cupEar', () => new THREE.TorusGeometry(0.19, 0.045, 10, 26, Math.PI * 1.25).rotateZ(-Math.PI * 0.62)), L.mat('china'), 0.60, 0.48, 0); add(g, L.keep('cupRing', () => new THREE.TorusGeometry(0.565, 0.016, 8, 48).rotateX(Math.PI / 2)), L.paint(TRIM[1]), 0, 0.62, 0); solid(g.at, 0.72, 0.38); },
    sprig(it, x, z) { const g = group(it, x, z, r() * 6); add(g, L.keep('sprig', () => { const l = [], q = makeRng(21), lo = lin('#3f5d3a'), hi = lin('#86a57a'), white = [0.86, 0.92, 0.97]; l.push({ g: new THREE.CylinderGeometry(0.018, 0.045, 1.95, 7), m: M4(0, 0.97, 0), c: lin('#6a4a2c') }); const needle = new THREE.ConeGeometry(0.030, 1, 4); needle.translate(0, 0.5, 0); for (let i = 0; i < 210; i++) { const f = i / 210, y = 0.16 + f * 1.78, a = i * 2.39996, len = (0.62 * (1 - f) + 0.13) * (0.85 + q() * 0.3), k = mixc(lo, hi, q()); l.push({ g: needle, m: M4(Math.cos(a) * 0.02, y, Math.sin(a) * 0.02, 0, -a, -(1.32 - f * 0.65), 1, len, 1), c: q() < 0.34 ? white : k }); } return mergeGeo(l); }), L.mat('sprig')).scale.setScalar(0.85 + r() * 0.5); solid(g.at, 0.26, 0.9); },
    cloche(it, x, z) { const g = group(it, x, z, r() * 6); add(g, L.keep('clPlate', () => turned([[0.001, 0], [0.74, 0], [0.80, 0.035], [0.80, 0.09], [0.76, 0.115], [0.001, 0.115]], 48)), L.mat('under')); const m = add(g, L.cheese('wedge', () => crumbGeometry()), cheeseMat, 0, 0.115 + 0.078 * 2.4, 0); m.scale.setScalar(2.4); const d = add(g, L.keep('clGlass', () => turned([[0.655, 0.12], [0.665, 0.14], [0.655, 0.55], [0.60, 0.78], [0.47, 0.96], [0.27, 1.06], [0.001, 1.09]], 48)), L.mat('glass')); d.castShadow = false; d.renderOrder = 3; add(g, L.keep('knob2', () => turned([[0.04, 1.07], [0.045, 1.12], [0.10, 1.18], [0.10, 1.24], [0.05, 1.29], [0.001, 1.30]], 24)), L.mat('brass')); solid(g.at, 0.78, 0.6); },
    edams(it, x, z) { const g = group(it, x, z, r() * 6), R = 0.36; for (const [a, b, c] of [[-R, R, R * 0.58], [R, R, R * 0.58], [0, R, -R * 1.15], [0, R * 2.62, 0]]) { const o = new THREE.Group(); add(o, L.keep('edam', () => edamGeometry(0.06)), L.mat('wax')); add(o, L.keep('edamBand', edamBand), L.mat('label')); o.scale.setScalar(R); o.position.set(a, b, c); o.rotation.set(r() * 6, r() * 6, 0); g.add(o); } solid(g.at, 0.76, 0.5); },
    brolly(it, x, z) { const g = group(it, x, z, r() * 6); g.rotation.x = 0.12; add(g, L.keep('brStick', () => turned([[0.045, 0], [0.045, 2.05], [0.001, 2.32]], 10)), stickMat); add(g, L.keep('brolly', () => { const N = 64, M = 9, P = [], K = [], I = [], a1 = lin('#d8362f'), a2 = lin('#fff2d8'), a3 = lin('#f4b41a'); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, a = i / N * TAU, rib = Math.abs(Math.cos(a * 4)), q = 1.05 * v * (1 - 0.05 * (1 - rib) * v), y = 2.08 - 0.55 * v ** 1.35 + 0.05 * (1 - rib) * v; P.push(Math.cos(a) * q, y, Math.sin(a) * q); const s = Math.floor(i / N * 8) % 2; K.push(...(v > 0.80 && v < 0.93 ? a3 : s ? a2 : a1)); if (i < N && j < M) { const o = j * (N + 1) + i; I.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1); } } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); c.setIndex(I); c.computeVertexNormals(); return c; }), L.mat('brolly')); solid(g.at, 0.14, 1.0); },
  };

  const D = C.items.filter(i => i.kind === 'deck'), by = p => D.filter(i => i.part === p), e = C.end, q = { x: e.x, y: e.y, z: e.z, yaw: e.yaw };
  if (C.id === 'cheddar') {                                              // the first course was laid by hand
    const s = D[0]; drape(s, 1, -1.6, 3); grapes(s, -3.35, -0.4, 21); stack(s, 3.4, 2.1, 6); wedge(s, -3.4, -4.3, 0.7, 3.4); olives(s, 3.2, -4.9);
    olives(by(0)[1], -2.9, 1.5); knife(by(0)[3], 2.75, -3.2, 0.5); stack(by(1)[0], -2.7, 2.6, 7); drape(by(1)[0], 1, -1, 2.4);
    const c1 = by(1)[2]; grapes(c1, -3.1, -3.1, 21); wedge(c1, -3.2, 2.9, 2.2);
    olives(by(2)[0], 2.6, -2.7); const c2 = by(2).slice(-1)[0]; knife(c2, 3.3, -3.3, 2.4); wedge(c2, 3.2, 3.0, 1.2, 3.8);
    stack(by(3)[0], 2.6, 2.4, 9); drape(by(3)[0], -1, -1, 2.4); grapes(by(5)[0], -2.8, -2.9); const c5 = by(5).slice(-1)[0]; wedge(c5, 3.2, -3.2, 0.4, 4); drape(c5, 1, 0, 3);
    olives(by(6)[0], 2.6, 2.8); grapes(by(7)[0], 2.6, -2.9); const c7 = by(7).slice(-1)[0]; knife(c7, 3.4, -3.3, 0.8); stack(c7, 3.3, 3.2, 6);
    const l = by(9)[0]; if (l) { wedge(l, -3.6, -4.9, 0.6, 3.6); grapes(l, 3.6, 4.6); drape(l, -1, 2, 3); }
  } else {                                                               // the others lay themselves, well clear of the way through
    const set = { morning: ['grapes', 'stack', 'wedge', 'olives', 'knife'], sunset: ['jam', 'toasts', 'wedge', 'knife', 'grapes', 'jam', 'toasts'], snow: ['sprig', 'tea', 'sprig', 'wedge', 'stack', 'sprig', 'tea'], night: ['cloche', 'grapes', 'wedge', 'cloche', 'olives', 'stack'], storm: ['edams', 'brolly', 'wedge', 'edams', 'stack', 'olives', 'brolly'] }[C.sky];
    const size = { grapes: 0.95, stack: 0.8, wedge: 0.85, olives: 0.7, knife: 0.45, jam: 0.65, toasts: 0.75, tea: 0.85, sprig: 0.6, cloche: 0.85, edams: 0.85, brolly: 0.5 };
    const busy = new Set(C.hazards.map(h => h.host)), chased = new Set(C.items.filter(i => i.kind === 'boulder').map(i => i.part)), put = []; let k = Math.floor(r() * set.length), n = 0;
    const clear = (p, rad) => { for (let i = 0; i < C.nav.length - 1; i++) { const a = C.nav[i], b = C.nav[i + 1], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = clamp(((p[0] - a.x) * dx + (p[2] - a.z) * dz) / L2, 0, 1); if (Math.hypot(p[0] - a.x - dx * t, p[2] - a.z - dz * t) < rad + 1.30) return false; } return C.solids.every(c => !c.own || c.own.kind !== 'post' || Math.hypot(c.c[0] - p[0], c.c[2] - p[2]) > rad + 0.45) && put.every(o => Math.hypot(o[0] - p[0], o[2] - p[2]) > rad + 1.5); };
    for (const it of D) {
      if (it.skin || it.w < 6.3 || it.l < 6.5 || busy.has(it) || chased.has(it.part) && it.w < 7.9 || n > 26) continue; let here = 0;
      for (const [s, z] of [[-1, -it.l / 2 + 1.25], [1, it.l / 2 - 3.0], [1, -it.l / 2 + 1.25], [-1, it.l / 2 - 3.0], [-1, 0]]) { if (here >= (it.l > 11 ? 4 : 2) || s === -it.exit) continue; const t = set[k % set.length], x = s * (it.w / 2 - 0.35 - size[t] * 0.75), p = local(it, x, z); if (!clear(p, size[t])) continue; put.push(p); here++; n++; k++;
        if (t === 'grapes') grapes(it, x, z, 18); else if (t === 'stack') stack(it, x, z, 5 + (r() * 5 | 0)); else if (t === 'wedge') wedge(it, x, z, r() * 6, 3.2 + r() * 0.6); else if (t === 'olives') olives(it, x, z); else if (t === 'knife') knife(it, x, z, r() * 6); else more[t](it, x, z); }
      if (r() < 0.45) { const s = r() < 0.5 ? -1 : 1; if (s !== -it.exit) drape(it, s, (r() - 0.5) * (it.l - 4.5), 2.2 + r() * 0.8); }
    }
    more.jam && [0.8, 2.3, 3.9, 5.4].forEach((a, i) => { const x = Math.cos(a) * 6.9, z = Math.sin(a) * 6.9, t = set[(k + i) % set.length]; if (more[t]) more[t](q, x, z); });
  }
  for (let i = 0; i < 4; i++) { if (C.id !== 'cheddar') break; const a = [0.8, 2.3, 3.9, 5.4][i], x = Math.cos(a) * 6.9, z = Math.sin(a) * 6.9; if (i % 2) grapes(q, x, z, 24); else stack(q, x, z, 8); }
  const parts = L.keep('crackerLow', () => crackerMesh(36)).children; let from = 0; piles.forEach((q, to) => { if (q) return; const l = piles.slice(from, to); from = to + 1; for (const c of parts) { const im = new THREE.InstancedMesh(c.geometry, c.material, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; root.add(im); } });
}
