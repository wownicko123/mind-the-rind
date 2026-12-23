// Sends robot riders round the whole course using the real physics.
// They only press what a player can press, so if they finish, the gaps are fair.
//   npm test                 four skill levels, six rides each
//   node test/run.js 20 0.5  twenty rides at skill 0.5 (1 = steady hands, 0 = very wobbly)
//   add -v for section times and where each fall happened
const { Phys: P } = require('../src/10_physics.js');
const { buildCourse } = require('../src/20_level.js');
const { makeBot } = require('./robot.js');

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const DT = 1 / 240;

function ride(skill, seed) {
  const C = buildCourse(P), w = P.makeWheel(), inp = { thr: 0, steer: 0, jump: false, jumpHit: false }, ev = w.ev;
  C.t = seed * 0.37;                                           // moving decks start somewhere new each time
  w.p = [C.start.x, C.start.y + P.R, C.start.z];
  const bot = makeBot(P, C, { skill, rnd: seeded(seed * 7919 + 13) }); bot.i = 0;
  const falls = [], splits = [0]; let cp = 0, t = 0;
  const respawn = () => { const g = C.gates[cp]; Object.assign(w, { p: [g.x, g.y + P.R + 0.1, g.z], v: [0, 0, 0], yaw: g.yaw, spin: 0, lean: 0, leanV: 0, noControl: 0 }); C.reset(); bot.reset(w); };
  for (let n = 0; n < 240 * 420; n++) {
    if (n % 4 === 0) bot.drive(w, inp, 1 / 60);
    P.step(w, inp, DT, C.solids); C.update(DT, w, ev); ev.length = 0; t += DT;
    for (const g of C.gates) if (!g.on && g.i > cp && Math.hypot(g.x - w.p[0], g.z - w.p[2]) < g.w / 2 && Math.abs(w.p[1] - g.y) < 2) { g.on = true; cp = g.i; splits[cp] = t; }
    if (w.p[1] < C.parts[cp].kill) { falls.push({ part: C.parts[cp].name, t }); if (falls.length > 60) break; respawn(); }
    const e = C.end.goal; if (Math.hypot(e.x - w.p[0], e.z - w.p[2]) < 1.8 && Math.abs(w.p[1] - e.y) < 2) return { done: true, t, falls, splits };
  }
  return { done: false, t, falls, splits, stuck: C.parts[cp].name };
}

const verbose = process.argv.includes('-v'), args = process.argv.slice(2).filter(a => a !== '-v').map(Number);
const plan = args.length ? [[args[1] === undefined ? 1 : args[1], args[0]]] : [[1, 6], [0.6, 6], [0.3, 6], [0, 6]];
let bad = 0;
for (const [skill, rides] of plan) {
  let done = 0, time = 0; const where = {};
  for (let s = 1; s <= rides; s++) {
    const r = ride(skill, s);
    if (r.done) { done++; time += r.t; } else { bad++; console.log(`  ride ${s} got stuck at ${r.stuck}`); }
    r.falls.forEach(f => { where[f.part] = (where[f.part] || 0) + 1; });
    if (verbose) { console.log(`  ride ${s}: ${r.t.toFixed(1)}s, section times ${r.splits.map(x => x.toFixed(0)).join(' ')}`); r.falls.forEach(f => console.log(`    fell at ${f.part}, ${f.t.toFixed(1)}s`)); }
  }
  console.log(`skill ${skill}: ${done}/${rides} finished, average ${(time / Math.max(1, done)).toFixed(1)}s, falls ${JSON.stringify(where)}`);
}
process.exit(bad ? 1 : 0);
