/* ------------------------------------------------------------------ *
 *  THE CHEESE - a golden wheel with real holes and a paper band.
 *  Axle along X, so rolling is a rotation about X.
 * ------------------------------------------------------------------ */
function wheelGeometry(cell = 0.0125) {
  const R = Phys.R - 0.004, HW = 0.205, ED = 0.075, rnd = makeRng(77), holes = [];
  for (const side of [-1, 1]) {
    const pts = [];
    for (let t = 0; t < 900 && pts.length < 19; t++) {
      const big = pts.length < 5, a = rnd() * 6.283, r = 0.19 + Math.sqrt(rnd()) * 0.31, s = big ? 0.062 + rnd() * 0.026 : 0.018 + rnd() * 0.032;
      const y = Math.cos(a) * r, z = Math.sin(a) * r;
      if (r + s > 0.535 || r - s < 0.175) continue;
      if (pts.some(p => Math.hypot(p[0] - y, p[1] - z) < p[2] + s + 0.018)) continue;
      pts.push([y, z, s]); const rad = s * (1.06 + rnd() * 0.25);
      holes.push([side * (HW + Math.sqrt(Math.max(0, rad * rad - s * s)) * (rnd() < 0.7 ? -1 : 0.6)), y, z, rad]);
    }
  }
  for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + rnd() * 0.25, s = i % 2 ? 1 : -1, r = 0.022 + rnd() * 0.026; holes.push([s * (0.150 + rnd() * 0.035), Math.cos(a) * (R + 0.006), Math.sin(a) * (R + 0.006), r]); }
  const body = (x, y, z) => { const r = Math.hypot(y, z), dx = Math.abs(x) - (HW - ED), dr = r - (R - ED); return Math.min(Math.max(dx, dr), 0) + Math.hypot(Math.max(dx, 0), Math.max(dr, 0)) - ED; };
  const sdf = (x, y, z) => {
    let d = body(x, y, z); if (Math.abs(d) > 0.12) return d;
    d += (noise3(x * 9 + 5, y * 9 + 5, z * 9 + 5) - 0.5) * 0.011;
    for (const h of holes) { const q = h[3] - len3(x - h[0], y - h[1], z - h[2]); if (q > d - 0.02) d = smaxK(d, q, 0.016); }
    return d;
  };
  return sdfMesh(sdf, [-0.24, -0.64, -0.64], [0.24, 0.64, 0.64], cell, (x, y, z) => {
    const r = Math.hypot(y, z), dep = clamp(-body(x, y, z) / 0.05, 0, 1), n = noise3(x * 6 + 9, y * 6, z * 6), m = noise3(x * 22, y * 22 + 3, z * 22);
    if (CHEESE.coat) { let c = mixc(CHEESE.rind, CHEESE.pale, CHEESE.name === 'brie' ? clamp((m - 0.45) * 1.4, 0, 0.8) : clamp((m - 0.7) * 0.4, 0, 0.1)); c = c.map(v => v * (0.90 + n * 0.2)); return mixc(c, mixc(CHEESE.face, CHEESE.deep, dep), sstep(0.10, 0.30, dep)); }     // skin all over, cheese in the holes
    const side = sstep(0.19, 0.205, Math.abs(x)) * (1 - sstep(0.5, 0.56, r)), rim = sstep(0.42, 0.60, r) * (1 - 0.5 * side);
    let c = mixc(CHEESE.face, CHEESE.rind, clamp(rim * 0.9 + (n - 0.5) * (CHEESE.vein ? 0.2 : 0.5), 0, 1));
    c = mixc(c, CHEESE.pale, clamp((m - 0.62) * 1.6, 0, 0.45) * (1 - dep));
    return veined(mixc(c, CHEESE.deep, dep * 0.85), x, y, z, 1.6, 0.35 + 0.65 * (1 - rim));
  });
}

function bandTexture(text) {
  return canvasTex(4096, 256, (g, w, h) => {
    g.fillStyle = '#12486a'; g.fillRect(0, 0, w, h);
    const rnd = makeRng(5); g.globalAlpha = 0.05; for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? '#fff' : '#000'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 26, 1 + rnd() * 2); } g.globalAlpha = 1;
    g.fillStyle = '#ffeec2'; g.fillRect(0, 15, w, 7); g.fillRect(0, h - 22, w, 7);
    g.fillStyle = '#d3242e'; g.fillRect(0, 0, w, 11); g.fillRect(0, h - 11, w, 11);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    const words = ['MIND THE RIND', text];
    for (let i = 0; i < 4; i++) {
      const x = w * (i + 0.5) / 4;
      g.fillStyle = '#ffeec2'; g.font = '150px Caprasimo, "Cooper Black", Georgia, serif';
      const t = words[i % 2], m = g.measureText(t).width, k = Math.min(1, 800 / m);
      g.save(); g.translate(x, h / 2 + 8); g.scale(k, 1); g.fillText(t, 0, 0); g.restore();
      wedgeIcon(g, w * i / 4, h / 2, 62); if (i === 0) wedgeIcon(g, w, h / 2, 62);
    }
  });
}
/* the little cheese used on labels and in the menus */
function wedgeIcon(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 60, s / 60);
  g.fillStyle = '#ffc531'; g.beginPath(); g.moveTo(-56, 6); g.quadraticCurveTo(-10, -44, 46, -36); g.lineTo(54, 8); g.closePath(); g.fill();
  g.fillStyle = '#f39a1c'; g.beginPath(); g.moveTo(-56, 6); g.lineTo(54, 8); g.lineTo(54, 42); g.lineTo(-52, 38); g.closePath(); g.fill();
  g.fillStyle = '#b45f0e'; for (const [a, b, r] of [[-26, 24, 9], [8, 28, 6], [34, 22, 9]]) { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); }
  g.fillStyle = '#e08a16'; for (const [a, b, r, q] of [[12, -20, 11, 6], [32, -8, 7, 4], [-16, -8, 8, 4]]) { g.beginPath(); g.ellipse(a, b, r, q, -0.2, 0, 7); g.fill(); }
  g.restore();
}
function sealTexture() {
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2; g.translate(c, c);
    g.fillStyle = '#12486a'; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill();
    g.fillStyle = '#ffeec2'; g.beginPath(); g.arc(0, 0, c * 0.92, 0, 7); g.fill();
    g.fillStyle = '#d3242e'; g.beginPath(); g.arc(0, 0, c * 0.87, 0, 7); g.fill();
    g.fillStyle = '#ffeec2'; g.beginPath(); g.arc(0, 0, c * 0.56, 0, 7); g.fill();
    g.fillStyle = '#ffeec2'; g.font = '62px Caprasimo, "Cooper Black", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const arc = (t, a0, dir) => { const step = 0.265; t.split('').forEach((ch, i) => { const a = a0 + dir * (i - (t.length - 1) / 2) * step; g.save(); g.rotate(a); g.translate(0, -dir * c * 0.715); g.fillText(ch, 0, 0); g.restore(); }); };
    arc('BIG CHEESE', 0, 1); arc('SINCE LUNCH', 0, -1);
    wedgeIcon(g, 0, 6, 98);
  });
}
function makeWheelMesh() {
  const grp = new THREE.Group(), spin = new THREE.Group(); grp.add(spin);
  const mat = organic(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.44, clearcoat: 0.35, clearcoatRoughness: 0.42, envMapIntensity: 0.9 }), { bump: 0.16, freq: 46, mottle: 0.13, leak: 0.85, leakCol: [1.15, 0.62, 0.16], thru: 0.10, amb: [1.10, 0.93, 0.70] });
  const body = new THREE.Mesh(wheelGeometry(), mat); body.castShadow = body.receiveShadow = true; spin.add(body);
  /* paper band, slightly wavy at the edges */
  const seg = 160, r = Phys.R + 0.0035, hw = 0.118, p = [], n = [], u = [], ix = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), wob = (noise3(c * 3 + 7, s * 3 + 7, 1) - 0.5) * 0.007;
    for (const [x, rr, v, ny] of [[-hw + wob, r - 0.006, 0, -0.6], [-hw + 0.005 + wob, r, 0.02, 0], [hw - 0.005 + wob, r, 0.98, 0], [hw + wob, r - 0.006, 1, 0.6]]) { p.push(x, c * rr, s * rr); const l = Math.hypot(1, ny); n.push(ny / l, c / l, s / l); u.push(1 - i / seg, 1 - v); }
    if (i < seg) for (let k = 0; k < 3; k++) { const o = i * 4 + k; ix.push(o, o + 4, o + 1, o + 1, o + 4, o + 5); }
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); bg.setIndex(ix);
  const band = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ map: bandTexture(RINDS.cheddar.words), roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.5, side: THREE.DoubleSide })); band.receiveShadow = true; spin.add(band);
  const st = sealTexture();
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.148, 48), new THREE.MeshPhysicalMaterial({ map: st, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.x = s * 0.2085; m.rotation.y = s * Math.PI / 2; m.receiveShadow = true; spin.add(m);
  }
  grp.userData.spin = spin;
  /* the same wheel, another cheese */
  let now = 'cheddar';
  grp.userData.dress = name => { if (name === now) return; now = name; const r = RINDS[name]; repaint(body.geometry); mat.roughness = r.rough; mat.clearcoat = r.coatk; tune(mat, { leakCol: r.leakCol, amb: r.amb, bump: r.coat && name !== 'brie' ? 0.07 : 0.16, leak: name === 'edam' ? 0.35 : 0.85 }); const old = band.material.map; band.material.map = bandTexture(r.words); old.dispose(); };
  return grp;
}
