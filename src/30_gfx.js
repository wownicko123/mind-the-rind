/* ------------------------------------------------------------------ *
 *  RENDERER, LIGHT AND POST
 *  One sun, one sky function shared by the background, the haze and
 *  the reflections, soft contact shadows, then AO + bloom + grade.
 *  The sky is a set of numbers (see THEMES) that every shader shares,
 *  so a new level only has to change the numbers.
 * ------------------------------------------------------------------ */
const CLOUD_Y = -17;                       // average top of the cloud sea
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
/* SUN is where the light comes from, LAMP is where the sun or moon is seen */
const SKY = { SUN: { value: v3(0, 1, 0) }, LAMP: { value: v3(0, 1, 0) }, SUNCOL: { value: v3(1, 1, 1) }, SKYZ: { value: v3() }, SKYM: { value: v3() }, SKYH: { value: v3() }, SKYG: { value: v3() }, HAZE: { value: v3(1, 1, 1) }, CLO: { value: v3() }, CHI: { value: v3() }, CLIT: { value: v3() } };
const SUN = SKY.SUN.value;

const GLSL_COMMON = /* glsl */`
uniform vec3 SUN, LAMP, SUNCOL, SKYZ, SKYM, SKYH, SKYG, HAZE;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
/* sky seen in direction d, without the sun disc */
vec3 skyCol(vec3 d){
  float h = max(d.y, 0.0), s = max(dot(d, LAMP), 0.0);
  vec3 c = mix(SKYH, SKYM, 1.0 - exp(-h * 4.4));
  c = mix(c, SKYZ, 1.0 - exp(-h * 1.3));
  c = mix(c, SKYG, 0.62 * pow(s, 3.0) * exp(-h * 3.2));
  c += SUNCOL * (0.16 * pow(s, 5.0) + 0.45 * pow(s, 60.0));
  return c;
}
/* what far things fade into */
vec3 hazeCol(vec3 d){ return skyCol(normalize(vec3(d.x, 0.03, d.z))) * HAZE; }
`;

/* -- replace three's shadow filter: blocker search + rotated disc = soft far, crisp near -- */
{
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const a = src.indexOf('float getShadow(');
  const fn = /* glsl */`
	vec2 vdisk( int i, float n, float a ) { float r = sqrt( ( float( i ) + 0.5 ) / n ), t = float( i ) * 2.39996323 + a; return r * vec2( cos( t ), sin( t ) ); }
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		vec2 e = abs( shadowCoord.xy - 0.5 );
		float edge = max( e.x, e.y );
		if ( edge > 0.5 || shadowCoord.z > 1.0 ) return 1.0;
		vec2 tx = 1.0 / shadowMapSize;
		float a = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		float bz = 0.0, bn = 0.0;
		for ( int i = 0; i < 6; i ++ ) {
			float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + vdisk( i, 6.0, a ) * 5.0 * tx ) );
			if ( d < shadowCoord.z ) { bz += d; bn += 1.0; }
		}
		if ( bn < 0.5 ) return 1.0;
		float pen = clamp( ( shadowCoord.z - bz / bn ) * shadowRadius, 1.1, 7.0 );
		float s = 0.0;
		for ( int i = 0; i < 14; i ++ ) s += step( shadowCoord.z, unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + vdisk( i, 14.0, a ) * pen * tx ) ) );
		return mix( s / 14.0, 1.0, smoothstep( 0.42, 0.5, edge ) );
	}
`;
  // cut exactly the getShadow function by matching braces
  let i = src.indexOf('{', a), depth = 0; for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') { depth--; if (!depth) break; } }
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, a) + fn + src.slice(i + 1);
}
/* -- haze: distance fades to the sky, depth fades into cloud -- */
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; uniform float fogDensity; uniform sampler2D tCloud; uniform vec2 cloudRes;\n${GLSL_COMMON}\n#endif`;
THREE.ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
{
  vec3 wv = - ( vViewPosition * mat3( viewMatrix ) );
  float wd = length( wv ); vec3 wdir = wv / wd; float wy = wv.y + cameraPosition.y;
  float hz = 1.0 - exp( - wd * wd * fogDensity * fogDensity );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeCol( wdir ), hz * 0.92 );
  float sink = smoothstep( ${(CLOUD_Y + 5).toFixed(1)}, ${(CLOUD_Y - 3).toFixed(1)}, wy + ( vn3( vec3( wv.xz + cameraPosition.xz, wy ) * 0.35 ) - 0.5 ) * 4.0 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, texture2D( tCloud, gl_FragCoord.xy / cloudRes ).rgb, sink );
}
#endif`;

const uCloud = { t: { value: null }, r: { value: new THREE.Vector2(1, 1) } };
/* every lit material gets the cloud picture for that fade */
function sinkable(root) {
  root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) {
    if (m.userData.sink || !m.isMeshStandardMaterial) continue; m.userData.sink = true;
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => { prev.call(m, s, r); s.uniforms.tCloud = uCloud.t; s.uniforms.cloudRes = uCloud.r; Object.assign(s.uniforms, SKY); };
    m.customProgramCacheKey = () => key;
  } });
}

const FS = (() => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const cam = new THREE.Camera(), scene = new THREE.Scene(), mesh = new THREE.Mesh(geo, null);
  mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  return {
    geo,
    mat(fs, uniforms = {}, extra = {}) { return new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: GLSL_COMMON + fs, uniforms: Object.assign(uniforms, SKY), depthTest: false, depthWrite: false, toneMapped: false }, extra)); },
    draw(renderer, mat, target) { mesh.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); },
  };
})();

function makeGfx(canvas, opt = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.0030);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.12, 900);

  const sun = new THREE.DirectionalLight(0xffffff, 4);
  sun.castShadow = true;
  const SH = 17, SFAR = 70;
  sun.shadow.mapSize.set(opt.shadow || 2048, opt.shadow || 2048);
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: SFAR });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.022;
  sun.shadow.radius = (SFAR - 1) * 0.045 / (2 * SH / (opt.shadow || 2048));   // penumbra in texels per unit of depth
  scene.add(sun, sun.target);
  /* keep the shadow box around the player, snapped to texels so edges do not crawl */
  const sx = new THREE.Vector3(), sy = new THREE.Vector3();
  function aimSun(p) {
    const texel = 2 * SH / sun.shadow.mapSize.x;
    sx.set(0, 1, 0).cross(SUN).normalize(); sy.copy(SUN).cross(sx);
    const u = Math.round(p.dot(sx) / texel) * texel, v = Math.round(p.dot(sy) / texel) * texel, w = p.dot(SUN);
    sun.target.position.set(0, 0, 0).addScaledVector(sx, u).addScaledVector(sy, v).addScaledVector(SUN, w);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 34);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }

  /* reflections and ambient from the same sky, clouds as a bright floor */
  const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), FLOOR = { FLA: { value: v3() }, FLB: { value: v3() } }; let envMap = null;
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: Object.assign(FLOOR, SKY),
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: GLSL_COMMON + `uniform vec3 FLA, FLB; varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = skyCol(n) + SUNCOL * 5.0 * smoothstep(0.985, 0.997, dot(n, SUN));
      vec3 fl = mix(FLA, FLB, 0.5 + 0.5 * dot(normalize(vec3(n.x,0.001,n.z)), normalize(vec3(SUN.x,0.,SUN.z))));
      c = mix(c, fl * 0.80, smoothstep(0.03, -0.10, n.y)); gl_FragColor = vec4(c, 1.); }` })));
  /* change the time of day */
  function setSky(t) {
    SUN.set(...t.sun).normalize(); SKY.LAMP.value.set(...(t.lamp || t.sun)).normalize();
    for (const [k, v] of [['SUNCOL', t.glare || t.light], ['SKYZ', t.zenith], ['SKYM', t.mid], ['SKYH', t.horizon], ['SKYG', t.glow], ['HAZE', t.haze || [0.97, 0.98, 1]], ['CLO', t.cloudLow], ['CHI', t.cloudHigh], ['CLIT', t.cloudLit]]) SKY[k].value.set(...v);
    FLOOR.FLA.value.set(...(t.floorA || t.cloudHigh)); FLOOR.FLB.value.set(...(t.floorB || t.cloudLit));
    sun.color.setRGB(...t.light); sun.intensity = t.power; scene.fog.density = t.fog || 0.0030; uFin.expo.value = t.expo || 1.02; uFin.sat.value = t.sat || 1.10; uFin.cool.value.set(...(t.shade || [0.96, 1.0, 1.07])); uFin.warm.value.set(...(t.shine || [1.03, 1.0, 0.95]));
    const was = envMap; envMap = pm.fromScene(env, 0.02); scene.environment = envMap.texture; scene.environmentIntensity = 1; if (was) was.dispose();
  }

  /* ---------------- render targets ---------------- */
  const T = {};
  const HF = THREE.HalfFloatType;
  const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, o));
  const LV = 5;
  let W = 0, H = 0;
  function size(w, h, q) {
    W = w; H = h;
    for (const k in T) { const t = T[k]; (Array.isArray(t) ? t : [t]).forEach(x => { x.depthTexture && x.depthTexture.dispose(); x.dispose(); }); }
    T.main = mk(w, h, { samples: q.msaa, depthBuffer: true });
    T.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    T.ao = mk(w / 2, h / 2); T.ao2 = mk(w / 2, h / 2);
    T.cloud = mk(w * q.cloud, h * q.cloud); 
    T.down = []; T.up = [];
    for (let i = 0; i < LV; i++) { T.down.push(mk(w >> (i + 1), h >> (i + 1))); T.up.push(mk(w >> (i + 1), h >> (i + 1))); }
  }

  const uProj = { value: new THREE.Matrix4() }, uInv = { value: new THREE.Matrix4() }, px = { value: new THREE.Vector2() };
  const mAO = FS.mat(`
    uniform sampler2D tD; uniform mat4 P, I; uniform vec2 px; varying vec2 vUv;
    vec3 vp(vec2 uv){ float z = texture2D(tD, uv).x; vec4 p = I * vec4(vec3(uv, z) * 2. - 1., 1.); return p.xyz / p.w; }
    void main(){
      vec2 uv = (floor(vUv / px - .25) + .5) * px;                    // stay on texel centres
      vec3 p = vp(uv);
      if (-p.z > 60.) { gl_FragColor = vec4(1.); return; }
      vec3 r = vp(uv + vec2(px.x,0.)) - p, l = p - vp(uv - vec2(px.x,0.)), u = vp(uv + vec2(0.,px.y)) - p, d = p - vp(uv - vec2(0.,px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
      float R = 0.42, a = ign(gl_FragCoord.xy) * 6.2831853, s = 0.;
      float rs = min(R * P[1][1] / -p.z * 0.5, 0.18);
      for (int i = 0; i < 11; i++) {
        float k = (float(i) + .5) / 11., t = a + float(i) * 2.39996;
        vec2 o = vec2(cos(t), sin(t)) * k * rs; o.x *= P[0][0] / P[1][1];
        vec3 v = vp(uv + o) - p; float vv = dot(v, v);
        s += max(0., dot(v, n) - 0.022 + p.z * 0.0012) / (vv + 0.02) * smoothstep(R * R * 1.6, 0., vv);
      }
      float ao = max(0.22, 1. - s * 0.105);
      if (isnan(ao)) ao = 1.;
      gl_FragColor = vec4(mix(ao, 1., smoothstep(35., 60., -p.z)), clamp(-p.z / 60., 0., 1.), 0., 1.);
    }`, { tD: { value: null }, P: uProj, I: uInv, px });
  const mBlur = FS.mat(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
    void main(){ vec2 c = texture2D(t, vUv).xy; float s = c.x, w = 1.;
      for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, vUv + d * float(i)).xy; float k = exp(-abs(q.y - c.y) * 900.) * (1. - abs(float(i)) * .2); s += q.x * k; w += k; }
      gl_FragColor = vec4(s / w, c.y, 0., 1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  const mDown = FS.mat(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
    vec3 g(vec2 o){ vec3 c = texture2D(t, vUv + o * px).rgb; if (first > .5) { if (any(isnan(c)) || any(isinf(c))) return vec3(0.); c = clamp(c, 0., 12.); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 2.2, l); } return c; }
    void main(){ vec3 c = g(vec2(0.)) * 4.; c += g(vec2(1.,1.)) + g(vec2(-1.,1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,-1.)); gl_FragColor = vec4(c / 8., 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const mUp = FS.mat(`uniform sampler2D t, b; uniform vec2 px; uniform float k; varying vec2 vUv;
    void main(){ vec3 c = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * .7853982; c += texture2D(t, vUv + vec2(cos(a), sin(a)) * px * 1.4).rgb; } gl_FragColor = vec4(texture2D(b, vUv).rgb + c / 8. * k, 1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.8 } });
  const uFin = { t: { value: null }, tA: { value: null }, tB: { value: null }, res: { value: new THREE.Vector2() }, ao: { value: 1 }, blur: { value: 0 }, time: { value: 0 }, fade: { value: 0 }, iris: { value: new THREE.Vector3(0.5, 0.5, 2) }, expo: { value: 1.02 }, sat: { value: 1.10 }, warm: { value: v3(1, 1, 1) }, cool: { value: v3(1, 1, 1) } };
  const mFin = FS.mat(`
    uniform sampler2D t, tA, tB; uniform vec2 res; uniform float ao, blur, time, fade, expo, sat; uniform vec3 iris, warm, cool; varying vec2 vUv;
    /* Uchimura curve: straight middle, soft shoulder, keeps yellows yellow */
    vec3 tone(vec3 x){ const float P = 1., a = 1., m = .22, l = .4, c = 1.28, b = 0.; float l0 = ((P - m) * l) / a, S0 = m + l0, S1 = m + a * l0, C2 = (a * P) / (P - S1), CP = -C2 / P;
      vec3 w0 = 1. - smoothstep(vec3(0.), vec3(m), x), w2 = step(vec3(m + l0), x), w1 = 1. - w0 - w2;
      return (m * pow(x / m, vec3(c)) + b) * w0 + (m + a * (x - m)) * w1 + (P - (P - S1) * exp(CP * (x - S0))) * w2; }
    void main(){
      vec2 uv = vUv; vec3 c = texture2D(t, uv).rgb; if (any(isnan(c))) c = vec3(0.);
      if (blur > 0.001) { vec2 d = (uv - vec2(.5, .46)) * blur; vec3 s = c; float w = 1.; float j = ign(gl_FragCoord.xy); for (int i = 1; i < 7; i++) { float k = (float(i) - j) / 6.; s += texture2D(t, uv - d * k).rgb; w += 1.; } c = mix(c, s / w, smoothstep(.12, .5, length((uv - vec2(.5,.46)) * vec2(res.x / res.y, 1.)))); }
      float A = texture2D(tA, uv).x; float l = dot(c, vec3(.3,.6,.1));
      c *= mix(vec3(1.), pow(vec3(A), vec3(.86, 1., 1.06)), ao * (1. - .45 * smoothstep(.35, 1.2, l)));
      c += texture2D(tB, uv).rgb * 0.085;
      c *= expo;
      c = tone(max(c, 0.));
      float g = dot(c, vec3(.3,.59,.11));
      c = mix(vec3(g), c, sat);
      c = mix(c, c * warm, smoothstep(.3, .9, g)); c = mix(c, c * cool, 1. - smoothstep(0., .4, g));
      vec2 q = uv - .5; c *= 1. - dot(q, q) * .42;
      c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
      /* the wipe is a hole in the cheese */
      vec2 ip = (gl_FragCoord.xy - iris.xy * res) / res.y; float an = atan(ip.y, ip.x); float r = iris.z * (1. + .035 * sin(an * 3. + 1.) + .025 * sin(an * 5.));
      float dd = length(ip) - r; float aa = 1.5 / res.y;
      vec3 ch = mix(vec3(.93,.62,.13), vec3(1.0,.79,.27), smoothstep(0., .05, dd)); ch *= .97 + .05 * vn2(gl_FragCoord.xy * .02);
      c = mix(c * mix(1., smoothstep(0., -.10, dd) * .6 + .4, step(iris.z, 1.9)), ch, smoothstep(-aa, aa, dd));
      c += (h21(gl_FragCoord.xy + fract(time) * 61.) - .5) / 200.;
      gl_FragColor = vec4(c, 1.);
    }`, uFin);

  const V2 = new THREE.Vector2();
  function render(q, clouds) {
    renderer.info.reset();
    camera.updateMatrixWorld();
    if (clouds) { clouds.prepare(camera, T.cloud); FS.draw(renderer, clouds.mat, T.cloud); clouds.show(T.cloud.texture, W, H); uCloud.t.value = T.cloud.texture; uCloud.r.value.set(W, H); }
    renderer.setRenderTarget(T.main); renderer.clear(true, true, false);
    renderer.render(scene, camera);
    if (q.ao) {
      uProj.value.copy(camera.projectionMatrix); uInv.value.copy(camera.projectionMatrixInverse); px.value.set(1 / W, 1 / H);
      mAO.uniforms.tD.value = T.main.depthTexture; FS.draw(renderer, mAO, T.ao);
      mBlur.uniforms.t.value = T.ao.texture; mBlur.uniforms.d.value.set(2 / W, 0); FS.draw(renderer, mBlur, T.ao2);
      mBlur.uniforms.t.value = T.ao2.texture; mBlur.uniforms.d.value.set(0, 2 / H); FS.draw(renderer, mBlur, T.ao);
    }
    let src = T.main.texture, w = W, h = H;
    for (let i = 0; i < LV; i++) { mDown.uniforms.t.value = src; mDown.uniforms.px.value.set(1 / w, 1 / h); mDown.uniforms.first.value = i ? 0 : 1; FS.draw(renderer, mDown, T.down[i]); src = T.down[i].texture; w >>= 1; h >>= 1; }
    src = T.down[LV - 1].texture;
    for (let i = LV - 2; i >= 0; i--) { const d = T.down[i]; mUp.uniforms.t.value = src; mUp.uniforms.b.value = d.texture; mUp.uniforms.px.value.set(1 / d.width, 1 / d.height); FS.draw(renderer, mUp, T.up[i]); src = T.up[i].texture; }
    uFin.t.value = T.main.texture; uFin.tA.value = T.ao.texture; uFin.tB.value = src; uFin.ao.value = q.ao ? 1 : 0; uFin.res.value.set(W, H);
    FS.draw(renderer, mFin, null);
  }
  return { renderer, scene, camera, sun, aimSun, setSky, size, render, uFin, T, get W() { return W; }, get H() { return H; } };
}
