// Draws every course from above into docs/course-N.svg: node tools/map.js
const fs = require('fs'), path = require('path');
const { Phys } = require('../src/10_physics.js'), { LEVELS, buildCourse } = require('../src/25_courses.js');
const COL = ['#f4b41a', '#2f86c4', '#d8362f', '#4f9f58', '#8a4f98'], n = v => v.toFixed(2), deg = r => (-r * 180 / Math.PI).toFixed(2);
function draw(C) {
  const flat = C.items.filter(i => (i.w || i.r) && !['pin', 'swing', 'ball', 'boulder'].includes(i.kind));
  const x0 = Math.min(...flat.map(i => i.x)) - 16, x1 = Math.max(...flat.map(i => i.x)) + 44, z0 = Math.min(...flat.map(i => i.z)) - 16, z1 = Math.max(...flat.map(i => i.z)) + 14;
  const shape = i => { const fill = i.skin === 'butter' ? '#ffe27a' : i.skin === 'ice' ? '#bfe6f5' : i.kind === 'cracker' ? '#e2b066' : i.kind === 'trap' || i.kind === 'toast' ? '#8d949c' : i.kind === 'blink' ? '#fff' : COL[i.trim || 0], st = 'stroke="#0b334d" stroke-width=".15"';
    if (i.r) return `<circle cx="${n(i.x)}" cy="${n(i.z)}" r="${i.r}" fill="${fill}" ${st}/>`;
    const l = i.l * Math.cos(i.pitch || 0); return `<rect x="${n(-i.w / 2)}" y="${n(-l / 2)}" width="${n(i.w)}" height="${n(l)}" fill="${fill}" ${st} transform="translate(${n(i.x)} ${n(i.z)}) rotate(${deg(i.yaw)})"/>`; };
  const extra = C.items.map(i => i.kind === 'pin' ? `<path d="M${n(-i.hl)} 0H${n(i.hl)}" stroke="#7a3d12" stroke-width=".8" transform="translate(${n(i.host.x)} ${n(i.host.z)}) rotate(${deg(i.yaw)})"/>` : i.kind === 'swing' ? `<circle cx="${n(i.x)}" cy="${n(i.z)}" r=".9" fill="#7a3d12"/>` : i.kind === 'boulder' ? `<polyline points="${i.pts.map(p => n(p[0]) + ',' + n(p[2])).join(' ')}" fill="none" stroke="#c0202a" stroke-width=".7" stroke-dasharray="2 1"/>` : '').join('');
  const labels = C.gates.map(g => `<text x="${n(g.x + 7)}" y="${n(g.z + 1)}" font-size="5" font-family="Georgia,serif" font-weight="bold" fill="#0b334d">${g.i + 1}. ${g.name}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(z0)} ${n(x1 - x0)} ${n(z1 - z0)}" width="420"><rect x="${n(x0)}" y="${n(z0)}" width="100%" height="100%" fill="#e6eef6"/>\n${flat.map(shape).join('\n')}\n${extra}${C.crumbs.map(c => `<circle cx="${n(c.x)}" cy="${n(c.z)}" r=".45" fill="#0b334d"/>`).join('')}\n${labels}\n</svg>\n`;
}
LEVELS.forEach((L, i) => { if (L.dip) return; fs.writeFileSync(path.join(__dirname, `../docs/course-${i + 1}.svg`), draw(buildCourse(Phys, i))); console.log(`docs/course-${i + 1}.svg  ${L.name}`); });
module.exports = { draw };
