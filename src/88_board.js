/* ------------------------------------------------------------------ *
 *  LEADERBOARD - one best ride per player per course.
 *  On the public page scores go to the shared board. Anywhere else, or
 *  when that cannot be reached, they stay on this device.
 * ------------------------------------------------------------------ */
const BOARD_URL = 'https://mind-the-rind.netlify.app/api/scores', BOARD_HOMES = ['https://wownicko123.github.io'];
function makeBoard(store) {
  const online = BOARD_HOMES.includes(location.origin), cache = {};
  let id = store.get('player', ''); if (!/^[\w-]{8,64}$/.test(id)) { id = (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')); store.set('player', id); }
  const clean = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
  const better = (a, b) => a.time < b.time || a.time === b.time && a.crumbs > b.crumbs;

  /* this device: the best ride of every name used on it */
  const here = level => { const l = store.get('here', {})[level] || []; return { top: l.slice(0, 10).map(r => Object.assign({}, r, { you: r.name === B.name })), riders: l.length, rank: l.findIndex(r => r.name === B.name) + 1, shared: false }; };
  function keep(level, r) {
    const all = store.get('here', {}), l = all[level] || (all[level] = []), old = l.find(x => x.name === r.name); if (old && !better(r, old)) return; if (old) l.splice(l.indexOf(old), 1); l.push(r); l.sort((a, b) => better(a, b) ? -1 : 1); l.length = Math.min(l.length, 20);
    const days = Object.keys(all).filter(k => k.startsWith('daily-')).sort(); for (const k of days.slice(0, -3)) delete all[k]; store.set('here', all);
  }
  async function ask(url, o = {}) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(url, Object.assign({ signal: c.signal }, o)), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error || r.status), { said: r.status < 500 && r.status !== 429 }); return Object.assign(j, { shared: true }); } finally { clearTimeout(t); } }
  const send = (level, r) => ask(BOARD_URL, { method: 'POST', body: JSON.stringify({ level, time: r.time, crumbs: r.crumbs, falls: r.falls, name: B.name, player: id }) });   // plain text, so browsers need no extra round trip
  /* rides that could not be sent wait here and go with the next one */
  const waiting = { all: () => store.get('unsent', {}), add(level, r) { const u = waiting.all(); if (!u[level] || better(r, u[level])) { u[level] = r; store.set('unsent', u); } }, drop(level) { const u = waiting.all(); delete u[level]; store.set('unsent', u); } };

  /* what is up on the shared board under this name, so a new name can follow */
  const sent = (level, r) => { const s = store.get('sent', {}); if (!s[level] || better(r, s[level])) { s[level] = r; for (const k of Object.keys(s).filter(k => k.startsWith('daily-')).sort().slice(0, -1)) delete s[k]; store.set('sent', s); } };

  const B = {
    online, name: clean(store.get('name', '')),
    async rename(n) { n = clean(n); if (!n || n === B.name) return; const was = B.name; B.name = n; store.set('name', n); const all = store.get('here', {}); for (const k in all) { const mine = all[k].find(r => r.name === was); if (mine && !all[k].some(r => r.name === n)) mine.name = n; } store.set('here', all); if (!online || !was) return; const up = store.get('sent', {}); for (const k in up) { delete cache[k]; try { cache[k] = { at: Date.now(), d: await send(k, up[k]) }; } catch (e) {} } },
    async look(level) {
      if (!online) return here(level); const c = cache[level]; if (c && Date.now() - c.at < 20000) return c.d;
      try { const d = await ask(`${BOARD_URL}?level=${encodeURIComponent(level)}&player=${id}`); cache[level] = { at: Date.now(), d }; return d; } catch (e) { return Object.assign(here(level), { lost: true }); }
    },
    async post(level, ride) {
      const r = { name: B.name, time: Math.round(ride.time * 1000) / 1000, crumbs: ride.crumbs, falls: ride.falls }; keep(level, r); if (!online) return here(level);
      const w = waiting.all()[level], out = w && better(w, r) ? w : r;
      try { const d = await send(level, out); cache[level] = { at: Date.now(), d }; waiting.drop(level); sent(level, out); B.flush(level); return d; }
      catch (e) { if (!e.said) waiting.add(level, r); return Object.assign(here(level), { lost: true }); }
    },
    async flush(but) { if (!online || !B.name) return; const u = waiting.all(); for (const k in u) if (k !== but) { try { await send(k, u[k]); waiting.drop(k); sent(k, u[k]); delete cache[k]; } catch (e) { if (e.said) waiting.drop(k); else return; } } },
  };
  return B;
}
