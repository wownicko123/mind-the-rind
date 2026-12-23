// GET  /api/scores?level=cheddar&player=<id>   the top ten, and where this player stands
// POST /api/scores  {level, time, crumbs, falls, name, player}
// Every score is its own entry and the entry's key holds the whole score, so
// two people finishing at once can never overwrite each other.
import { getStore } from '@netlify/blobs';

const HOMES = ['https://wownicko123.github.io', 'https://mind-the-rind.netlify.app'];
/* fastest believable time in seconds, crumbs on the course */
const LEVELS = { cheddar: [50, 121], leicester: [32, 106], brie: [34, 93], stilton: [40, 95], edam: [40, 95] };
const SHOW = 10, KEEP = 300;

const rot = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
const RUDE = 'shpx fuvg phag avttre avttn snttbg ergneq fcnfgvp jnax gjng ovgpu fyhg juber encvfg cnxv puvax xvxr genaal uvgyre anmv cravf intvan'.split(' ').map(rot);
export function tidy(raw) {
  const s = String(raw || '').normalize('NFKC').replace(/[^\p{L}\p{N} .,'!?&_-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
  const flat = s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/[01345$@!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's' })[c] || c);
  return !s || RUDE.some(w => flat.includes(w)) ? 'A mouse' : s;
}
const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('');

function limits(level, now) {
  if (Object.hasOwn(LEVELS, level)) return LEVELS[level];
  const m = /^daily-(\d{4})(\d\d)(\d\d)$/.exec(level); if (!m) return null;
  const off = (now - Date.UTC(+m[1], m[2] - 1, +m[3])) / 864e5;
  return Number.isFinite(off) ? [22, 200, off] : null;                      // off: days since that daily began
}
/* names go in as base64url: keys travel in web addresses, and this way nothing on the road can change them */
const pack = s => [s.level, String(s.ms).padStart(7, '0'), String(999 - s.crumbs).padStart(3, '0'), s.falls, s.who, Buffer.from(s.name).toString('base64url')].join('/');
const unpack = key => { const [level, ms, c, falls, who, name] = key.split('/'); return { key, level, ms: +ms, crumbs: 999 - c, falls: +falls, who, name: Buffer.from(name, 'base64url').toString() }; };

async function board(store, level) {
  const { blobs } = await store.list({ prefix: level + '/' }), best = new Map();
  for (const s of blobs.map(b => unpack(b.key)).sort((a, b) => a.key < b.key ? -1 : 1)) if (!best.has(s.who)) best.set(s.who, s);   // fastest first, then most crumbs
  return [...best.values()];
}
const show = (rows, who) => ({ top: rows.slice(0, SHOW).map(s => ({ name: s.name, time: s.ms / 1000, crumbs: s.crumbs, falls: s.falls, you: s.who === who })), riders: rows.length, rank: rows.findIndex(s => s.who === who) + 1 });

export async function handle(req, store, now = Date.now()) {
  const from = req.headers.get('origin'), head = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin' };
  if (HOMES.includes(from)) { head['access-control-allow-origin'] = from; head['access-control-allow-headers'] = 'content-type'; head['access-control-allow-methods'] = 'GET, POST'; }
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: head });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });

  if (req.method === 'GET') {
    const q = new URL(req.url).searchParams, level = q.get('level') || ''; if (!limits(level, now)) return reply({ error: 'No such level' }, 400);
    return reply(show(await board(store, level), q.get('player') ? await hash(q.get('player')) : ''));
  }
  if (req.method !== 'POST') return reply({ error: 'Use GET or POST' }, 405);
  if (!HOMES.includes(from)) return reply({ error: 'Scores come from the game page' }, 403);

  let b; try { const t = await req.text(); if (t.length > 600) throw 0; b = JSON.parse(t); } catch { return reply({ error: 'Could not read that score' }, 400); }
  const lim = limits(String(b.level), now); if (!lim) return reply({ error: 'No such level' }, 400);
  const time = Number(b.time), crumbs = Number(b.crumbs), falls = Number(b.falls);
  if (!(time >= lim[0] && time < 3600) || !(Number.isInteger(crumbs) && crumbs >= 0 && crumbs <= lim[1]) || !(Number.isInteger(falls) && falls >= 0 && falls < 1000)) return reply({ error: 'That score does not look right' }, 422);
  if (lim[2] !== undefined && (lim[2] < -0.6 || lim[2] > 1.6)) return reply({ error: 'That daily has closed' }, 422);      // any time zone's today
  if (!/^[\w-]{8,64}$/.test(String(b.player))) return reply({ error: 'Missing player' }, 400);

  const who = await hash(b.player), score = { level: b.level, ms: Math.round(time * 1000), crumbs, falls, who, name: tidy(b.name) }, key = pack(score);
  const rows = await board(store, b.level), old = rows.find(s => s.who === who);
  if (!old || key < old.key || old.name !== score.name && key === old.key) {
    await store.set(key, '1'); if (old && old.key !== key) await store.delete(old.key);
    for (const s of rows.slice(KEEP)) await store.delete(s.key);
  } else if (old.name !== score.name) { await store.set(pack({ ...old, name: score.name }), '1'); await store.delete(old.key); }    // slower ride, new name
  return reply(show(await board(store, b.level), who));
}

export default req => handle(req, getStore({ name: 'scores', consistency: 'strong' }));
export const config = { path: '/api/scores', rateLimit: { windowSize: 60, windowLimit: 40, aggregateBy: ['ip', 'domain'] } };
