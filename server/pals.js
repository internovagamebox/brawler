// Friends, and thanks for bringing them [owner, Dec 31, 2026: "Build 1 to 6"]. One storage for everybody who signed in and opened the friends page.
// Made with children in mind. Nobody can be searched for or suggested. Two ways to become friends: ask someone whose own friend link you have, and they say yes; or come to a fight they invited you to [owner, Dec 31, 2026: a fight link makes you friends at once, nobody has to ask].
// There are no messages of any kind.
// A friend sees your player name, your fighter, and whether you are online or in a fight. Never a time, a place or an account.
import { cleanName } from '../site/names.js'; import { isRef, lookOf } from '../site/links.js'; import { HOMES } from './tally.js';
export const PALS = { most: 60, asks: 20, here: 75000, call: 120000, again: 15000, gone: 400 * 864e5, open: 864e5, party: 23, rooms: 20 }; // an invitation to a room makes friends for a day, of at most this many people, and at most this many rooms at a time; friends each; unanswered requests each; online if heard from in this time; an invitation to a fight lasts this long; and one to the same friend at most this often
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789', fresh = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ABC[b % ABC.length]).join('');
export class Pals {
  constructor(sql) {
    this.sql = sql; for (const t of ['me (who TEXT PRIMARY KEY, ref TEXT UNIQUE, name TEXT, look TEXT, at TEXT, seen INTEGER, hide INTEGER, brought INTEGER)', 'tie (a TEXT, b TEXT, st TEXT, at INTEGER, PRIMARY KEY (a, b)) WITHOUT ROWID', 'ring (b TEXT, a TEXT, code TEXT, at INTEGER, PRIMARY KEY (b, a)) WITHOUT ROWID', 'came (id TEXT PRIMARY KEY, at INTEGER) WITHOUT ROWID', 'host (a TEXT, code TEXT, at INTEGER, PRIMARY KEY (a, code)) WITHOUT ROWID', 'guest (a TEXT, code TEXT, b TEXT, at INTEGER, PRIMARY KEY (a, code, b)) WITHOUT ROWID']) sql.exec('CREATE TABLE IF NOT EXISTS ' + t);
    sql.exec('CREATE INDEX IF NOT EXISTS tie_b ON tie (b, st)');
  }
  all(q, ...v) { return [...this.sql.exec(q, ...v)]; }
  one(q, ...v) { return this.all(q, ...v)[0]; }
  st(a, b) { return this.one('SELECT st FROM tie WHERE a = ? AND b = ?', a, b)?.st || ''; }
  put(a, b, st, now) { this.sql.exec('INSERT INTO tie VALUES (?, ?, ?, ?) ON CONFLICT (a, b) DO UPDATE SET st = excluded.st, at = excluded.at', a, b, st, now); }
  cut(a, b) { this.sql.exec('DELETE FROM tie WHERE a = ? AND b = ?', a, b); }
  count(a, st) { return this.one('SELECT COUNT(*) n FROM tie WHERE a = ? AND st = ?', a, st).n; }
  /* Who is asking, and what they are doing: every request carries it. */
  meet(who, m, now) {
    let r = this.one('SELECT * FROM me WHERE who = ?', who); if (!r) { let ref; do ref = fresh(); while (this.one('SELECT 1 FROM me WHERE ref = ?', ref)); this.sql.exec('INSERT INTO me VALUES (?, ?, ?, ?, ?, ?, 0, 0)', who, ref, '', '', '', now); }
    this.sql.exec('UPDATE me SET name = ?, look = ?, at = ?, seen = ? WHERE who = ?', cleanName(m.name), lookOf(m.look), ['menu', 'fight', 'off'].includes(m.at) ? m.at : 'menu', now, who);
  }
  /* what: see · host (I invited people to the room code) · pair (I came to the room code by to's invitation) · ask · yes · no · drop · block · free · ring · hush · hide. to: the other one's code. Always answers with everything the friends page shows. */
  do(who, what, m = {}, now = Date.now()) {
    this.meet(who, m, now); let said = ''; const t = isRef(m.to) ? this.one('SELECT who FROM me WHERE ref = ?', m.to)?.who : '';
    if (what === 'hide') this.sql.exec('UPDATE me SET hide = ? WHERE who = ?', m.on ? 1 : 0, who);
    else if (what === 'host') { if (/^[A-Z0-9]{5}$/.test(m.code || '')) { for (const q of ['host', 'guest']) this.sql.exec(`DELETE FROM ${q} WHERE at < ?`, now - PALS.open); if (this.one('SELECT COUNT(*) n FROM host WHERE a = ?', who).n < PALS.rooms) this.sql.exec('INSERT INTO host VALUES (?, ?, ?) ON CONFLICT (a, code) DO NOTHING', who, m.code, now); } }
    else if (what === 'see') ; else if (!t || t === who) said = 'none';
    else if (what === 'ask') { const mine = this.st(who, t), his = this.st(t, who); if (mine === 'pal') said = 'already'; else if (mine === 'block') said = 'blocked'; else if (his === 'ask') said = this.join(who, t, now); else if (this.count(who, 'ask') >= PALS.asks || this.count(who, 'pal') >= PALS.most) said = 'full'; else { if (his !== 'block' && this.one("SELECT COUNT(*) n FROM tie WHERE b = ? AND st = 'ask'", t).n >= PALS.asks) said = 'full'; else { this.put(who, t, 'ask', now); said = 'asked'; } } } // someone who blocked you looks the same as someone who has not answered
    else if (what === 'pair') said = this.pair(who, t, String(m.code || ''), now);
    else if (what === 'yes') said = this.st(t, who) === 'ask' && this.st(who, t) !== 'block' ? this.join(who, t, now) : 'none';
    else if (what === 'no') { if (this.st(t, who) === 'ask') this.cut(t, who); if (this.st(who, t) === 'ask') this.cut(who, t); }
    else if (what === 'drop') { if (this.st(who, t) === 'pal') { this.cut(who, t); this.cut(t, who); this.quiet(who, t); } }
    else if (what === 'block') { if (this.st(t, who) !== 'block') this.cut(t, who); this.put(who, t, 'block', now); this.quiet(who, t); }
    else if (what === 'free') { if (this.st(who, t) === 'block') this.cut(who, t); }
    else if (what === 'ring') { const old = this.one('SELECT at, code FROM ring WHERE b = ? AND a = ?', t, who); if (this.st(who, t) !== 'pal' || !/^[A-Z0-9]{5}$/.test(m.code || '')) said = 'none'; else if (old && now - old.at < PALS.again && old.code === m.code) said = 'rung'; else { this.sql.exec('INSERT INTO ring VALUES (?, ?, ?, ?) ON CONFLICT (b, a) DO UPDATE SET code = excluded.code, at = excluded.at', t, who, m.code, now); said = 'rung'; } }
    else if (what === 'hush') this.sql.exec('DELETE FROM ring WHERE b = ? AND a = ?', who, t);
    return { ...(said ? { said } : {}), ...this.view(who, now) };
  }
  /* The one who invited has to have invited to that very room, today. Each person once for a room, so a friend you removed does not come back by the same link. */
  pair(who, t, code, now) {
    if (this.st(who, t) === 'pal') return 'already'; if (this.st(who, t) === 'block' || this.st(t, who) === 'block') return 'none'; if (!this.one('SELECT 1 FROM host WHERE a = ? AND code = ? AND at > ?', t, code, now - PALS.open)) return 'none';
    if (this.one('SELECT 1 FROM guest WHERE a = ? AND code = ? AND b = ?', t, code, who) || this.one('SELECT COUNT(*) n FROM guest WHERE a = ? AND code = ?', t, code).n >= PALS.party) return 'no'; const said = this.join(who, t, now); if (said === 'friends') this.sql.exec('INSERT INTO guest VALUES (?, ?, ?, ?)', t, code, who, now); return said;
  }
  join(a, b, now) { if (this.count(a, 'pal') >= PALS.most || this.count(b, 'pal') >= PALS.most) return 'full'; this.put(a, b, 'pal', now); this.put(b, a, 'pal', now); return 'friends'; }
  quiet(a, b) { this.sql.exec('DELETE FROM ring WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', a, b, b, a); }
  view(who, now) {
    const r = this.one('SELECT * FROM me WHERE who = ?', who), card = q => ({ ref: q.ref, name: cleanName(q.name), look: q.look }), on = q => q.hide || q.at === 'off' || now - q.seen > PALS.here ? 0 : q.at === 'fight' ? 2 : 1; this.sql.exec('DELETE FROM ring WHERE at < ?', now - PALS.call);
    return { ref: r.ref, hide: r.hide, brought: r.brought,
      pals: this.all("SELECT m.* FROM tie t JOIN me m ON m.who = t.b WHERE t.a = ? AND t.st = 'pal'", who).map(q => ({ ...card(q), on: on(q) })).sort((a, b) => (b.on === 1) - (a.on === 1) || b.on - a.on || (a.name || '~').localeCompare(b.name || '~')),
      asks: this.all("SELECT m.* FROM tie t JOIN me m ON m.who = t.a WHERE t.b = ? AND t.st = 'ask' ORDER BY t.at", who).filter(q => this.st(who, q.who) !== 'block').map(card), sent: this.all("SELECT m.ref FROM tie t JOIN me m ON m.who = t.b WHERE t.a = ? AND t.st = 'ask'", who).map(q => q.ref),
      blocked: this.all("SELECT m.* FROM tie t JOIN me m ON m.who = t.b WHERE t.a = ? AND t.st = 'block'", who).map(card), rings: this.all('SELECT m.*, g.code FROM ring g JOIN me m ON m.who = g.a WHERE g.b = ? ORDER BY g.at DESC', who).filter(q => this.st(who, q.who) === 'pal').map(q => ({ ...card(q), code: q.code })) };
  }
  /* A new player who came by this link has finished a first fight. Only the fight server says so (arena.js), once for each newcomer. */
  came(ref, id, now = Date.now()) { if (!isRef(ref) || !/^[\w-]{8,40}$/.test(id || '') || this.one('SELECT 1 FROM came WHERE id = ?', id)) return false; if (!this.one('SELECT 1 FROM me WHERE ref = ?', ref)) return false; this.sql.exec('INSERT INTO came VALUES (?, ?)', id, now); this.sql.exec('UPDATE me SET brought = brought + 1 WHERE ref = ?', ref); this.sql.exec('DELETE FROM came WHERE at < ?', now - 90 * 864e5); return true; }
  /* The account is deleted: nothing of it stays here, nor on anybody's list. */
  forget(who) { this.sql.exec('DELETE FROM me WHERE who = ?', who); this.sql.exec('DELETE FROM tie WHERE a = ? OR b = ?', who, who); this.sql.exec('DELETE FROM ring WHERE a = ? OR b = ?', who, who); this.sql.exec('DELETE FROM host WHERE a = ?', who); this.sql.exec('DELETE FROM guest WHERE a = ? OR b = ?', who, who); return true; }
}
/* open(who): that player's account (account.js). list: do and forget of the one Pals. */
export async function pals(req, open, list) {
  const u = new URL(req.url), what = u.pathname.match(/^\/pals\/(see|host|pair|ask|yes|no|drop|block|free|ring|hush|hide)$/)?.[1], from = req.headers.get('Origin') || '', host = URL.canParse(from) ? new URL(from).host : ''; if (!what) return new Response('Not found', { status: 404 });
  if (req.method !== 'POST' || host !== u.host && !HOMES.includes(host) || +(req.headers.get('Content-Length') || 0) > 600) return new Response(null, { status: 403 }); const say = (d, status = 200) => Response.json(d, { status, headers: { 'Access-Control-Allow-Origin': from, Vary: 'Origin', 'Cache-Control': 'no-store' } });
  let m; try { const t = await req.text(); if (t.length > 600) return say({}, 413); m = JSON.parse(t); } catch { return say({}, 400); } const [who, key] = String(m?.k || '').split('.'); if (!/^[0-9a-f]{40}$/.test(who) || !/^[0-9a-f]{48}$/.test(key || '')) return say({}, 403);
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map(x => x.toString(16).padStart(2, '0')).join(''); if (!await open(who).known(h, Date.now())) return say({}, 403); return say(await list.do(who, what, { name: m.name, look: m.look, at: m.at, to: m.to, code: m.code, on: m.on }));
}
