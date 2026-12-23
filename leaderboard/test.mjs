// npm test : first the rules against a pretend store, then the packed file that really goes live,
// copied somewhere with nothing installed, against Netlify's own storage server running on this computer
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BlobsServer } from '@netlify/blobs/server';
import { handle, tidy } from './src/scores.mjs';
const m = new Map(), store = { list: async ({ prefix }) => ({ blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }), set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); } };
const now = Date.UTC(2026, 11, 23, 17), HOME = 'https://wownicko123.github.io', P = 'https://x/api/scores';
const post = async (b, origin = HOME) => { const r = await handle(new Request(P, { method: 'POST', headers: { origin }, body: JSON.stringify(b) }), store, now); return { status: r.status, body: await r.json(), cors: r.headers.get('access-control-allow-origin') }; };
const get = async q => (await handle(new Request(P + q, { headers: { origin: HOME } }), store, now)).json();
const ride = (player, name, time, o = {}) => ({ level: 'cheddar', player, name, time, crumbs: 80, falls: 1, ...o });

let r = await post(ride('player-one', 'Nibbles', 120.4)); assert.equal(r.status, 200); assert.equal(r.cors, HOME); assert.deepEqual([r.body.rank, r.body.top[0].name, r.body.top[0].time, r.body.top[0].crumbs, r.body.top[0].you], [1, 'Nibbles', 120.4, 80, true]);
r = await post(ride('player-two', 'Brie Larceny', 99.9)); assert.deepEqual([r.body.rank, r.body.riders, r.body.top.map(s => s.name).join()], [1, 2, 'Brie Larceny,Nibbles']);
r = await post(ride('player-one', 'Nibbles', 130)); assert.equal(r.body.top[1].time, 120.4, 'a slower ride does not replace the best'); assert.equal(m.size, 2);
r = await post(ride('player-one', 'Nibbles', 90)); assert.equal(r.body.rank, 1); assert.equal(m.size, 2, 'one entry per player');
r = await post(ride('player-one', 'Sir Nibbles', 200)); assert.deepEqual([r.body.top[0].name, r.body.top[0].time], ['Sir Nibbles', 90], 'can rename without a faster ride'); assert.equal(m.size, 2);
assert.equal((await post(ride('player-x', 'Cheat', 3))).status, 422); assert.equal((await post(ride('player-x', 'Cheat', 90, { crumbs: 500 }))).status, 422); assert.equal((await post(ride('player-x', 'x', 90, { level: 'nope' }))).status, 400); assert.equal((await post(ride('player-x', 'x', 90, { level: 'constructor' }))).status, 400);
assert.equal((await post(ride('player-x', 'x', 90), 'https://evil.example')).status, 403); assert.equal((await post(ride('../../x', 'x', 90))).status, 400);
assert.equal((await post(ride('player-x', 'Daily Dora', 60, { level: 'daily-20261223' }))).status, 200); assert.equal((await post(ride('player-x', 'Late', 60, { level: 'daily-20261220' }))).status, 422); assert.equal((await post(ride('player-x', 'Early', 60, { level: 'daily-20261225' }))).status, 422);
assert.equal(tidy('  <b>Bob</b>  '), 'bBobb'); assert.equal(tidy('sh1t head'), 'A mouse'); assert.equal(tidy(''), 'A mouse'); assert.equal(tidy('Émilie 🐭'), 'Émilie'); assert.equal(tidy('a/b/c'), 'abc');
for (let i = 0; i < 14; i++) await post(ride('crowd-player-' + i, 'Rider ' + i, 100 + i)); r = await get('?level=cheddar&player=crowd-player-13'); assert.equal(r.top.length, 10); assert.equal(r.rank, 16); assert.equal(r.riders, 16);
assert.equal((await get('?level=brie')).top.length, 0);
console.log('rules: all checks passed');

const was = readFileSync('netlify/functions/scores.mjs', 'utf8'); execFileSync(process.execPath, ['pack.mjs']); assert.equal(readFileSync('netlify/functions/scores.mjs', 'utf8'), was, 'packed file is out of date: run "npm run pack"');
const dir = mkdtempSync(join(tmpdir(), 'rind-')), server = new BlobsServer({ directory: join(dir, 'store'), token: 'secret' }), { port } = await server.start(), url = `http://localhost:${port}`;
globalThis.netlifyBlobsContext = Buffer.from(JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, token: 'secret', siteID: 'site', deployID: 'deploy' })).toString('base64');
copyFileSync('netlify/functions/scores.mjs', join(dir, 'scores.mjs')); const live = (await import(join(dir, 'scores.mjs')));
assert.equal(live.config.path, '/api/scores');
const call = async (q, body, origin = HOME) => { const r = await live.default(new Request(P + q, body ? { method: 'POST', headers: { origin }, body: JSON.stringify(body) } : { headers: { origin } })); return { status: r.status, body: await r.json(), cors: r.headers.get('access-control-allow-origin') }; };
let l = await call('?level=stilton&player=player-one'); assert.deepEqual([l.status, l.cors, l.body], [200, HOME, { top: [], riders: 0, rank: 0 }]);
l = await call('', ride('player-one', 'Brie & Co, 100%', 101.2, { level: 'stilton' })); assert.deepEqual([l.status, l.body.rank, l.body.top[0].name], [200, 1, 'Brie & Co, 1']);
l = await call('', ride('player-two', 'Émilie', 99.5, { level: 'stilton' })); l = await call('', ride('player-one', 'Nib', 95.5, { level: 'stilton' })); l = await call('?level=stilton&player=player-two');
assert.deepEqual(l.body, { top: [{ name: 'Nib', time: 95.5, crumbs: 80, falls: 1, you: false }, { name: 'Émilie', time: 99.5, crumbs: 80, falls: 1, you: true }], riders: 2, rank: 2 });
await Promise.all(Array.from({ length: 12 }, (_, i) => call('', ride('rush-player-' + i, 'Rush ' + i, 110 + i, { level: 'edam' })))); l = await call('?level=edam&player=rush-player-11'); assert.deepEqual([l.body.riders, l.body.rank, l.body.top.length], [12, 12, 10], 'twelve people finishing at once all count');
assert.equal((await call('', ride('player-x', 'x', 90), 'https://evil.example')).status, 403);
for (let i = 0; i < 3; i++) l = await call('', ride('player-twice', 'Zoë B. Mouse', 88.8, { level: 'brie' })); assert.deepEqual([l.body.riders, l.body.top[0].name, l.body.top[0].time], [1, 'Zoë B. Mouse', 88.8], 'sending the same score again keeps it');
await server.stop(); console.log('packed file with real storage: all checks passed');
