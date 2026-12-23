// Draws the course from above as docs/course-map.svg: node tools/map.js
const fs = require('fs'), path = require('path');
const { Phys } = require('../src/10_physics.js'), { buildCourse } = require('../src/20_level.js');
const C = buildCourse(Phys), COL = ['#f4b41a', '#2f86c4', '#d8362f', '#4f9f58', '#8a4f98'];
const x0 = Math.min(...C.items.map(i => i.x)) - 14, x1 = Math.max(...C.items.map(i => i.x)) + 40, z0 = Math.min(...C.items.map(i => i.z)) - 14, z1 = Math.max(...C.items.map(i => i.z)) + 12;
const deg = r => (-r * 180 / Math.PI).toFixed(2), n = v => v.toFixed(2);
const shape = i => { const fill = i.kind === 'cracker' ? '#e2b066' : i.kind === 'trap' ? '#8d949c' : COL[i.trim || 0], st = 'stroke="#0b334d" stroke-width=".15"';
  if (i.r) return `<circle cx="${n(i.x)}" cy="${n(i.z)}" r="${i.r}" fill="${fill}" ${st}/>`;
  const l = i.l * Math.cos(i.pitch || 0); return `<rect x="${n(-i.w / 2)}" y="${n(-l / 2)}" width="${n(i.w)}" height="${n(l)}" fill="${fill}" ${st} transform="translate(${n(i.x)} ${n(i.z)}) rotate(${deg(i.yaw)})"/>`; };
const seen = new Set(), labels = C.gates.filter(g => !seen.has(g.i) && seen.add(g.i)).map(g => `<text x="${n(g.x + 7)}" y="${n(g.z + 1)}" font-size="5" font-family="Georgia,serif" font-weight="bold" fill="#0b334d">${g.i + 1}. ${g.name}</text>`);
fs.writeFileSync(path.join(__dirname, '../docs/course-map.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(z0)} ${n(x1 - x0)} ${n(z1 - z0)}" width="420"><rect x="${n(x0)}" y="${n(z0)}" width="100%" height="100%" fill="#e6eef6"/>\n${C.items.map(shape).join('\n')}\n${C.crumbs.map(c => `<circle cx="${n(c.x)}" cy="${n(c.z)}" r=".45" fill="#0b334d"/>`).join('')}\n${labels.join('\n')}\n</svg>\n`);
console.log(`docs/course-map.svg written: ${C.items.length} pieces, ${C.crumbs.length} crumbs`);
