/* ------------------------------------------------------------------ *
 *  THEMES - five skies and five cheeses, all plain numbers.
 *  sun: where the light comes from. lamp: where the sun or moon hangs.
 * ------------------------------------------------------------------ */
const THEMES = {
  morning: { sun: [-0.60, 0.62, 0.40], light: [1, 0.86, 0.66], power: 4.1, zenith: [0.07, 0.20, 0.54], mid: [0.22, 0.46, 0.84], horizon: [0.72, 0.84, 0.96], glow: [1, 0.83, 0.62],
    cloudLow: [0.20, 0.31, 0.50], cloudHigh: [0.60, 0.70, 0.86], cloudLit: [1, 0.87, 0.70], floorA: [0.62, 0.70, 0.82], floorB: [1, 0.90, 0.78],
    disc: [9, 8.1, 6.48], size: [0.99935, 0.99975], streak: [1.02, 0.99, 0.95], wisps: 0.42, tint: [1, 1, 1], tune: {} },
  sunset: { sun: [-0.52, 0.40, -0.75], lamp: [-0.40, 0.115, -0.91], light: [1, 0.60, 0.32], power: 4.8, glare: [1, 0.55, 0.26], zenith: [0.13, 0.14, 0.40], mid: [0.48, 0.30, 0.52], horizon: [1, 0.58, 0.38], glow: [1.15, 0.58, 0.22], haze: [1, 0.96, 0.98], fog: 0.0034,
    cloudLow: [0.30, 0.18, 0.36], cloudHigh: [0.72, 0.46, 0.55], cloudLit: [1, 0.56, 0.32], floorA: [0.78, 0.50, 0.58], floorB: [1.05, 0.62, 0.40],
    disc: [11, 6.6, 2.9], size: [0.9985, 0.9989], streak: [1.15, 0.62, 0.42], wisps: 0.62, tint: [1, 0.84, 0.74], shade: [1.02, 0.96, 1.08], shine: [1.03, 1.0, 0.94], expo: 1.06,
    air: { n: 150, size: 0.035, vel: [0.25, 0.10, 0.12], wob: 0.5, col: [1.6, 1.05, 0.45], glow: 0.55 }, tune: { beat: 104, shift: -2 } },
  snow: { sun: [0.50, 0.50, 0.52], light: [1, 0.93, 0.86], power: 3.1, zenith: [0.20, 0.36, 0.62], mid: [0.44, 0.62, 0.83], horizon: [0.84, 0.90, 0.96], glow: [1, 0.93, 0.85], haze: [1, 1, 1.01], fog: 0.0050,
    cloudLow: [0.42, 0.52, 0.68], cloudHigh: [0.78, 0.85, 0.93], cloudLit: [0.95, 0.93, 0.92], floorA: [0.74, 0.82, 0.92], floorB: [0.98, 0.95, 0.92],
    disc: [4, 3.8, 3.4], size: [0.9985, 0.9998], streak: [0.98, 0.98, 1], wisps: 0.72, tint: [1, 1, 1.02], shade: [0.94, 1, 1.08], shine: [1.0, 1.0, 1.0], sat: 1.14, expo: 0.98, snow: 1,
    air: { n: 1500, size: 0.050, vel: [-0.7, -1.7, 0.4], wob: 0.55, col: [1, 1, 1.03], glow: 0 }, tune: { beat: 100, shift: 5, soft: true } },
  night: { sun: [0.45, 0.62, -0.60], lamp: [0.30, 0.135, -0.94], light: [0.60, 0.72, 1], power: 2.3, glare: [0.13, 0.17, 0.26], zenith: [0.006, 0.010, 0.044], mid: [0.020, 0.038, 0.115], horizon: [0.070, 0.115, 0.235], glow: [0.17, 0.24, 0.42], haze: [0.94, 0.97, 1.02], fog: 0.0034,
    cloudLow: [0.012, 0.022, 0.060], cloudHigh: [0.060, 0.096, 0.195], cloudLit: [0.235, 0.32, 0.52], floorA: [0.10, 0.15, 0.27], floorB: [0.24, 0.32, 0.48],
    disc: [1.55, 1.42, 1.02], moon: 0.066, stars: 1, streak: [0.14, 0.19, 0.32], wisps: 0.35, tint: [0.30, 0.36, 0.52], shade: [0.90, 0.98, 1.14], shine: [1.04, 1, 0.93], expo: 1.35, lanterns: 1,
    air: { n: 120, size: 0.055, vel: [0.05, 0.06, 0.03], wob: 1.4, col: [1.9, 1.7, 0.55], glow: 1 }, tune: { beat: 88, shift: -5, minor: true, soft: true } },
  storm: { sun: [0.16, 0.44, 0.88], light: [1, 0.55, 0.30], power: 4.2, glare: [0.85, 0.30, 0.10], zenith: [0.020, 0.022, 0.055], mid: [0.085, 0.065, 0.115], horizon: [0.50, 0.170, 0.095], glow: [0.95, 0.36, 0.12], haze: [0.90, 0.88, 0.98], fog: 0.0036,
    cloudLow: [0.030, 0.028, 0.058], cloudHigh: [0.150, 0.118, 0.185], cloudLit: [0.62, 0.235, 0.120], floorA: [0.24, 0.17, 0.23], floorB: [0.62, 0.30, 0.19],
    disc: [8, 4.0, 1.7], size: [0.9985, 0.9989], streak: [0.115, 0.080, 0.125], wisps: 0.92, tint: [0.62, 0.48, 0.48], shade: [0.94, 0.96, 1.14], shine: [1.05, 1, 0.92], expo: 1.22, sat: 1.12, bolts: 1,
    air: { n: 260, size: 0.032, vel: [3.4, 0.35, -1.6], wob: 0.7, col: [2.2, 0.80, 0.25], glow: 0.85 }, tune: { beat: 132, shift: -3, minor: true } },
};

/* rind: outside, face: cut side, deep: inside the holes, pale: flecks. coat: the rind covers everything but the holes */
const RINDS = {
  cheddar: { rind: '#e58a18', face: '#f5ab25', deep: '#e58a22', pale: '#ffcf62', hill: ['#ffd34f', '#ffbe34', '#f8b033'], amb: [1.10, 0.93, 0.70], leakCol: [1.15, 0.62, 0.16], words: 'EXTRA MATURE', rough: 0.44, coatk: 0.35 },
  leicester: { rind: '#d8611f', face: '#f68d38', deep: '#dc6a20', pale: '#ffbb78', hill: ['#ffb066', '#fb9046', '#e87a32'], amb: [1.08, 0.94, 0.78], leakCol: [1.12, 0.60, 0.22], words: 'RED LEICESTER', rough: 0.44, coatk: 0.35 },
  brie: { rind: '#f2ede2', face: '#f7e8c0', deep: '#ecca80', pale: '#fffdf7', hill: ['#f8ebc6', '#fbf8f1', '#efe6d4'], amb: [1.0, 0.99, 0.97], leakCol: [1.02, 0.93, 0.76], words: 'BRIE ENCOUNTER', rough: 0.82, coatk: 0.02, coat: 1 },
  stilton: { rind: '#9b8257', face: '#f0e4c0', deep: '#d5c48f', pale: '#fcf6e2', vein: '#33566f', hill: ['#f6eecb', '#e9dfb8', '#b5a77c'], amb: [1.04, 1, 0.94], leakCol: [1.05, 0.95, 0.72], words: 'STILTON ROLLING', rough: 0.60, coatk: 0.12 },
  edam: { rind: '#b80f1b', face: '#f9c747', deep: '#f0ae2c', pale: '#ffdf86', hill: ['#f7c445', '#c41c26', '#ad121c'], amb: [1.06, 0.95, 0.80], leakCol: [1.15, 0.35, 0.14], words: 'EDAM FAST', rough: 0.24, coatk: 0.75, coat: 1 },
};
/* the cheese in use now; every paint function reads it */
const CHEESE = { rind: [1, 1, 1], face: [1, 1, 1], deep: [1, 1, 1], pale: [1, 1, 1], hill: [], vein: null, coat: 0, name: '' };
function setCheese(name) { const r = RINDS[name]; for (const k of ['rind', 'face', 'deep', 'pale']) CHEESE[k] = lin(r[k]); CHEESE.hill = r.hill.map(lin); CHEESE.vein = r.vein ? lin(r.vein) : null; CHEESE.coat = r.coat || 0; CHEESE.name = name; }
/* blue veins, for the one cheese that has them */
const veined = (c, x, y, z, f = 1, much = 1) => { if (!CHEESE.vein) return c; const a = noise3(x * 5 * f + 3, y * 5 * f, z * 5 * f), b = noise3(x * 13 * f, y * 13 * f + 7, z * 13 * f), n = a * 0.72 + b * 0.28, v = 1 - sstep(0.012, 0.060, Math.abs(n - 0.5)), q = sstep(0.40, 0.62, noise3(x * 2.3 * f + 20, y * 2.3 * f, z * 2.3 * f)); return mixc(c, CHEESE.vein, clamp(v * (0.25 + q) * 0.85 * much, 0, 0.9)); };
const GOLD = { rind: '#e58a18', face: '#f5ab25', deep: '#e58a22', pale: '#ffcf62' };
setCheese('cheddar');
