// Sends robot riders round the courses using the real physics.
// They only press what a player can press, so if they finish, the course is fair.
//   npm test                     every course at four skill levels, plus a run of Lucky Dips
//   node test/run.js 2 20 0.5    course 2, twenty rides at skill 0.5 (1 = steady hands, 0 = very wobbly)
//   node test/run.js dip 200     two hundred different Lucky Dips
//   add -v to see where each fall happened
const { Phys: P } = require('../src/10_physics.js');
const { LEVELS, buildCourse, tangled } = require('../src/25_courses.js');
const { testRide } = require('../src/27_robot.js');

const verbose = process.argv.includes('-v'), args = process.argv.slice(2).filter(a => a !== '-v'), DIP = LEVELS.findIndex(l => l.dip);
let bad = 0;

function rides(level, n, skill) {
  let done = 0, time = 0, crumbs = 0, total = 0; const where = {};
  for (let s = 1; s <= n; s++) {
    const C = buildCourse(P, level), r = testRide(P, C, { skill, seed: s }); total = C.crumbs.length;
    if (r.done) { done++; time += r.t; crumbs += r.crumbs; } else { bad++; console.log(`  ride ${s} got stuck at ${r.stuck}`); }
    r.falls.forEach(f => { where[f.name] = (where[f.name] || 0) + 1; });
    if (verbose) { console.log(`  ride ${s}: ${r.t.toFixed(1)}s, section times ${r.splits.map(x => x.toFixed(0)).join(' ')}`); r.falls.forEach(f => console.log(`    ${f.why === 'flattened' ? 'flattened' : 'fell off the ' + f.why} at ${f.name}, ${f.t.toFixed(1)}s`)); }
  }
  console.log(`${LEVELS[level].name.padEnd(22)} skill ${String(skill).padEnd(3)} ${done}/${n} finished, average ${(time / Math.max(1, done)).toFixed(1)}s, crumbs ${(crumbs / Math.max(1, done)).toFixed(0)}/${total}, falls ${JSON.stringify(where)}`);
}
/* the game throws away dips that overlap or that the robot cannot finish, so only the share kept matters */
function dips(n) {
  let kept = 0, tangle = 0, stuck = 0, time = 0; const at = {};
  for (let s = 1; s <= n; s++) { const C = buildCourse(P, DIP, s); if (tangled(C)) { tangle++; continue; } const r = testRide(P, C, { skill: 0.9, seed: s, maxFalls: 6, limit: 220 }); if (r.done) { kept++; time += r.t; } else { stuck++; at[r.stuck] = (at[r.stuck] || 0) + 1; } }
  console.log(`${'Lucky Dip'.padEnd(22)} ${n} seeds: ${kept} good, average ${(time / Math.max(1, kept)).toFixed(0)}s, ${tangle} overlapped, ${stuck} too hard ${JSON.stringify(at)}`);
  if (kept < n * 0.5) bad++;
}

if (args[0] === 'dip') dips(+args[1] || 100);
else if (args.length) rides(args[0] - 1, +args[1] || 6, args[2] === undefined ? 1 : +args[2]);
else { LEVELS.forEach((l, i) => { if (!l.dip) for (const s of [1, 0.6, 0.3, 0]) rides(i, 4, s); }); dips(40); }
process.exit(bad ? 1 : 0);
