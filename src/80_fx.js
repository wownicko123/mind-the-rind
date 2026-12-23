/* ------------------------------------------------------------------ *
 *  EFFECTS - crumbs, dust, cloud splashes, confetti, landing ring
 * ------------------------------------------------------------------ */
function makeFx(scene) {
  const R = Math.random, N1 = 150, N2 = 90, N3 = 260;
  const mk = (n, geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; scene.add(m); return m; };
  const bitGeo = new THREE.IcosahedronGeometry(0.05, 0); { const p = bitGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.7 + noise3(p.getX(i) * 40 + 9, p.getY(i) * 40, p.getZ(i) * 40) * 0.6; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } bitGeo.computeVertexNormals(); }
  const bits = mk(N1, bitGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 })); bits.castShadow = true; bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N1 * 3), 3);
  const conf = mk(N3, new THREE.PlaneGeometry(0.11, 0.075), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5 })); conf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N3 * 3), 3);
  /* soft puffs, always facing the camera */
  const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]);
  const pa = new THREE.InstancedBufferAttribute(new Float32Array(N2 * 4), 4), pb = new THREE.InstancedBufferAttribute(new Float32Array(N2 * 4), 4); pa.setUsage(THREE.DynamicDrawUsage); pb.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('a', pa); pg.setAttribute('b', pb); pg.instanceCount = 0;
  const puffM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 a, b; varying vec2 v; varying vec4 vb; varying float s; void main(){ v = position.xy; vb = b; s = a.x * 3.1 + a.z * 7.7; vec4 p = viewMatrix * vec4(a.xyz, 1.); p.xy += position.xy * a.w; gl_Position = projectionMatrix * p; }',
    fragmentShader: GLSL_COMMON + 'varying vec2 v; varying vec4 vb; varying float s; void main(){ float r = length(v); float n = vn2(v * 2.2 + s) * .6 + vn2(v * 5. + s) * .4; float al = smoothstep(1., .15, r + (n - .5) * .7) * vb.w; if (al < .01) discard; gl_FragColor = vec4(vb.rgb * (.86 + .22 * v.y), al); }' });
  const puffs = new THREE.Mesh(pg, puffM); puffs.frustumCulled = false; puffs.renderOrder = 5; scene.add(puffs);
  /* landing ring: shows where the wheel will come down */
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { k: { value: 0 }, s: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; uniform float k, s; void main(){ float r = length(v * vec2(1., .72)); float a = smoothstep(.62, .10, r) * .42; float e = .52 + .40 * s; float w = fwidth(r) + .022; float g = 1. - smoothstep(w, w * 1.8, abs(length(v) - e)); vec3 c = mix(vec3(.05,.02,.01), vec3(1.6,1.25,.55), g); gl_FragColor = vec4(c, max(a, g * .95) * k); }' }));
  ring.rotation.order = 'YXZ'; ring.renderOrder = 4; ring.visible = false; scene.add(ring);

  const B = [], P = [], F = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const cheese = ['#ffcf4a', '#f5ab25', '#e58a18'], party = ['#f4b41a', '#2f86c4', '#d8362f', '#4f9f58', '#fff2d8', '#8a4f98'];
  const bit = (x, y, z, vx, vy, vz, c, k = 1, floor = -99) => { if (B.length >= N1) B.shift(); B.push({ p: [x, y, z], v: [vx, vy, vz], r: [R() * 6, R() * 6], w: [(R() - 0.5) * 20, (R() - 0.5) * 20], t: 0, life: 0.9 + R() * 0.8, k: k * (0.5 + R() * 0.9), c: col.set(c).toArray(), floor }); };
  const puff = (x, y, z, vx, vy, vz, k, c, a, life) => { if (P.length >= N2) P.shift(); P.push({ p: [x, y, z], v: [vx, vy, vz], k, c, a, t: 0, life }); };
  const DUST = [0.80, 0.70, 0.58], MIST = [0.93, 0.95, 1.0];
  return {
    ring,
    land(x, y, z, f, vx, vz) { const n = Math.min(12, 2 + f * 0.9 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), k = 0.5 + f * 0.11; puff(x + Math.cos(a) * 0.2, y + 0.06, z + Math.sin(a) * 0.2, Math.cos(a) * k * 1.7 + vx * 0.25, 0.35 + R() * 0.5, Math.sin(a) * k * 1.7 + vz * 0.25, 0.10 + f * 0.012, DUST, Math.min(0.42, 0.10 + f * 0.030), 0.45 + R() * 0.3); }
      if (f > 6) for (let i = 0; i < f; i++) bit(x, y + 0.05, z, (R() - 0.5) * 4 + vx * 0.4, 1.4 + R() * 2.6, (R() - 0.5) * 4 + vz * 0.4, cheese[i % 3], 0.6, y); },
    skid(x, y, z, vx, vz) { puff(x + (R() - 0.5) * 0.2, y + 0.05, z + (R() - 0.5) * 0.2, vx * 0.3 + (R() - 0.5), 0.5 + R() * 0.5, vz * 0.3 + (R() - 0.5), 0.09, DUST, 0.28, 0.45); if (R() < 0.4) bit(x, y + 0.05, z, vx * 0.5 + (R() - 0.5) * 2, 1 + R() * 2, vz * 0.5 + (R() - 0.5) * 2, cheese[R() * 3 | 0], 0.5, y); },
    munch(x, y, z) { for (let i = 0; i < 9; i++) { const a = R() * 6.28, k = 1 + R() * 1.8; bit(x, y, z, Math.cos(a) * k, 1.5 + R() * 2.2, Math.sin(a) * k, cheese[i % 3], 0.65); } },
    bump(x, y, z, nx, nz) { for (let i = 0; i < 12; i++) bit(x, y, z, nx * 2 + (R() - 0.5) * 4, 1 + R() * 3, nz * 2 + (R() - 0.5) * 4, cheese[i % 3], 0.8); },
    cracker(x, y, z) { for (let i = 0; i < 26; i++) bit(x + (R() - 0.5) * 3.2, y - 0.1, z + (R() - 0.5) * 3.2, (R() - 0.5) * 3, R() * 3, (R() - 0.5) * 3, ['#eec98a', '#d99c4e', '#b9742f'][i % 3], 1.2); },
    splash(x, y, z) { for (let i = 0; i < 34; i++) { const a = R() * 6.28, k = 1.5 + R() * 4; puff(x + Math.cos(a) * 0.6, y + R(), z + Math.sin(a) * 0.6, Math.cos(a) * k, 2 + R() * 6, Math.sin(a) * k, 0.7 + R() * 0.9, MIST, 0.5, 1 + R() * 0.8); } },
    party(x, y, z, n = 60, up = 7, spread = 3) { for (let i = 0; i < n; i++) { if (F.length >= N3) F.shift(); const a = R() * 6.28, k = R() * spread; F.push({ p: [x, y, z], v: [Math.cos(a) * k, up * (0.55 + R() * 0.7), Math.sin(a) * k], r: [R() * 6, R() * 6, R() * 6], w: [(R() - 0.5) * 14, (R() - 0.5) * 9, (R() - 0.5) * 14], t: 0, life: 3 + R() * 2.2, c: col.set(party[R() * 6 | 0]).toArray(), s: R() * 6 }); } },
    clear() { B.length = P.length = 0; },
    update(dt, t) {
      let n = 0; for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; b.t += dt; if (b.t > b.life) { B.splice(i, 1); continue; } b.v[1] -= 13 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; if (b.p[1] < b.floor + 0.03) { b.p[1] = b.floor + 0.03; b.v[1] *= -0.35; b.v[0] *= 0.6; b.v[2] *= 0.6; b.w[0] *= 0.6; } b.r[0] += b.w[0] * dt; b.r[1] += b.w[1] * dt; const k = b.k * Math.min(1, (b.life - b.t) * 5); q.setFromEuler(e.set(b.r[0], b.r[1], 0)); m.compose(v.set(...b.p), q, s.setScalar(k)); bits.setMatrixAt(n, m); bits.instanceColor.setXYZ(n, ...b.c); n++; } bits.count = n; bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
      n = 0; for (let i = P.length - 1; i >= 0; i--) { const b = P[i]; b.t += dt; if (b.t > b.life) { P.splice(i, 1); continue; } const d = Math.exp(-dt * 3); for (let k = 0; k < 3; k++) { b.v[k] *= d; b.p[k] += b.v[k] * dt; } const f = b.t / b.life; pa.setXYZW(n, ...b.p, b.k * (1 + f * 2.2)); pb.setXYZW(n, ...b.c, b.a * (1 - f) * Math.min(1, f * 12)); n++; } pg.instanceCount = n; pa.needsUpdate = pb.needsUpdate = true;
      n = 0; for (let i = F.length - 1; i >= 0; i--) { const b = F[i]; b.t += dt; if (b.t > b.life) { F.splice(i, 1); continue; } const d = Math.exp(-dt * 1.9); b.v[0] *= d; b.v[2] *= d; b.v[1] = b.v[1] * d - 5.2 * dt; b.p[0] += (b.v[0] + Math.sin(t * 5 + b.s) * 0.5) * dt; b.p[1] += b.v[1] * dt; b.p[2] += (b.v[2] + Math.cos(t * 4 + b.s) * 0.5) * dt; for (let k = 0; k < 3; k++) b.r[k] += b.w[k] * dt; q.setFromEuler(e.set(...b.r)); m.compose(v.set(...b.p), q, s.setScalar(Math.min(1, (b.life - b.t) * 3))); conf.setMatrixAt(n, m); conf.instanceColor.setXYZ(n, ...b.c); n++; } conf.count = n; conf.instanceMatrix.needsUpdate = conf.instanceColor.needsUpdate = true;
    },
  };
}
/* highest surface straight below a point; null when there is only cloud */
function groundBelow(solids, x, y, z) {
  let best = null, by = -1e9;
  for (const b of solids) {
    if (!b.on || (b.own && (b.own.kind === 'post' || b.own.kind === 'prop'))) continue; const dx = x - b.c[0], dz = z - b.c[2]; if (dx * dx + dz * dz > (b.rad + 0.1) ** 2) continue;
    if (b.shape === 'cyl') { if (dx * dx + dz * dz > b.r * b.r) continue; const h = b.c[1] + b.hh; if (h < y && h > by) { by = h; best = { y: h, n: [0, 1, 0], b }; } continue; }
    const n = b.ay, d = b.h[1], h = b.c[1] + (d - n[0] * dx - n[2] * dz) / n[1]; const ox = dx, oy = h - b.c[1], oz = dz;
    if (Math.abs(ox * b.ax[0] + oy * b.ax[1] + oz * b.ax[2]) > b.h[0] || Math.abs(ox * b.az[0] + oy * b.az[1] + oz * b.az[2]) > b.h[2]) continue;
    if (h < y && h > by) { by = h; best = { y: h, n, b }; }
  }
  return best;
}
