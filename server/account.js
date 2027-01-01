// Accounts: who a player is, and the progress they keep. The only thing we ever learn about a person is an ID number from Google, and even that is stored only as a fingerprint.
// Off to Google and back: the phone makes a secret, sends its fingerprint along, and must show the secret itself to use what comes back. So a link from somebody else can't sign you in to their account.
import { tidy, merge, empty } from '../site/saves.js'; import { HOMES } from './tally.js'; import { Bought, shopOn, modeOf } from './buy.js'; import { fair } from './fair.js';
export const GOOGLE = { ask: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token' }, RULE = { ticket: 120000, away: 900000, phones: 10, idle: 400 * 864e5, size: 1500000 };
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), hash = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s))), secret = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => atob(s.replace(/-/g, '+').replace(/_/g, '/')), sign = async (s, key) => { const k = await crypto.subtle.importKey('raw', enc.encode('state ' + key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s))); }, same = async (a, b) => await hash('x' + a) === await hash('x' + b);
const go = to => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });

/* One player's account, in a storage of its own. sql: exec(words, ...values) gives rows. */
export class Keeper {
  constructor(sql) { this.sql = sql; }
  get here() { return [...this.sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'save'")].length > 0; }
  /* Only a real answer from Google gets here, so only then is anything stored. */
  ticket(h, c, now = Date.now()) { this.sql.exec('CREATE TABLE IF NOT EXISTS save (id INTEGER PRIMARY KEY, data TEXT)'); this.sql.exec('CREATE TABLE IF NOT EXISTS phones (h TEXT PRIMARY KEY, seen INTEGER)'); this.sql.exec('CREATE TABLE IF NOT EXISTS tickets (h TEXT PRIMARY KEY, c TEXT, until INTEGER)'); this.sql.exec('DELETE FROM tickets WHERE until < ?', now); this.sql.exec('INSERT INTO tickets VALUES (?, ?, ?)', h, c, now + RULE.ticket); }
  read() { const r = [...this.sql.exec('SELECT data FROM save WHERE id = 1')][0]; return r ? JSON.parse(r.data) : null; }
  write(s) { this.sql.exec('INSERT INTO save VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', JSON.stringify(s)); return s; }
  enter(h, c, k, save, now = Date.now(), real = false) {
    if (!this.here) return null; const t = [...this.sql.exec('SELECT c, until FROM tickets WHERE h = ?', h)][0]; this.sql.exec('DELETE FROM tickets WHERE h = ?', h); if (!t || t.c !== c || t.until < now) return null;
    this.sql.exec('INSERT INTO phones VALUES (?, ?)', k, now); this.sql.exec('DELETE FROM phones WHERE h NOT IN (SELECT h FROM phones ORDER BY seen DESC LIMIT ?)', RULE.phones); const was = this.read(), mine = fair(tidy(save), was, real); return this.write(was ? merge(was, mine, true) : mine);
  }
  known(k, now) { if (!this.here) return false; const p = [...this.sql.exec('SELECT seen FROM phones WHERE h = ?', k)][0]; if (!p || now - p.seen > RULE.idle) return false; if (now - p.seen > 864e5) this.sql.exec('UPDATE phones SET seen = ? WHERE h = ?', now, k); return true; }
  /* A phone brings what is new. It gets the whole save back only when the account has something it hasn't. */
  keep(k, m, now = Date.now(), real = false) { if (!this.known(k, now)) return null; const was = this.read() || empty(), next = merge(was, fair(tidy(m.save), was, real)); if (JSON.stringify(next) !== JSON.stringify(was)) this.write(next); return m.all || next.log.length !== m.have || next.at > (+m.save?.at || 0) ? { save: next } : { ok: 1 }; }
  /* Only a phone that is signed in can delete the account, and then nothing is left: every other phone is simply signed out. */
  erase(k, now = Date.now()) { if (!this.known(k, now)) return false; for (const t of ['save', 'phones', 'tickets', 'bought']) this.sql.exec('DROP TABLE IF EXISTS ' + t); return true; }
  /* What they bought: buy.js. */
  buys(what, ...a) { return new Bought(this.sql)[what](...a); }
  out(k) { if (this.here) this.sql.exec('DELETE FROM phones WHERE h = ?', k); return true; }
}

/* open(name): that player's Keeper, or something that answers like it. google: other addresses, for the tests. gone(who): the account was deleted, so whatever else is kept about it goes too. Answers null when the request is not about accounts. */
export async function account(req, env, open, google = GOOGLE, gone = () => {}) {
  const u = new URL(req.url), what = u.pathname.match(/^\/account\/(google|back|enter|save|out|delete)$/)?.[1]; if (!what) return new Response('Not found', { status: 404 }); const ready = env.GOOGLE_ID && env.GOOGLE_SECRET, home = to => (to === 'site' ? 'https://' + HOMES[0] : u.origin) + '/#hi=';
  if (what === 'google') {
    const c = u.searchParams.get('c') || '', to = u.searchParams.get('to') === 'site' ? 'site' : ''; if (req.method !== 'GET' || !/^[0-9a-f]{64}$/.test(c)) return new Response('Not from here', { status: 400 }); if (!ready) return go(home(to) + 'off');
    const n = secret(), s = b64(JSON.stringify({ c, to, n, t: Date.now() })), q = new URLSearchParams({ client_id: env.GOOGLE_ID, redirect_uri: u.origin + '/account/back', response_type: 'code', scope: 'openid', state: s + '.' + await sign(s, env.GOOGLE_SECRET), nonce: n, prompt: 'select_account' }); return go(google.ask + '?' + q);
  }
  if (what === 'back') {
    const [s, mac] = (u.searchParams.get('state') || '').split('.'); if (req.method !== 'GET' || !ready || !s || !mac || s.length > 600 || !await same(mac, await sign(s, env.GOOGLE_SECRET))) return go(home('') + 'no'); const st = JSON.parse(un64(s)), code = u.searchParams.get('code'); if (!code || Date.now() - st.t > RULE.away) return go(home(st.to) + 'no');
    try {
      const r = await fetch(google.token, { method: 'POST', body: new URLSearchParams({ code, client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRET, redirect_uri: u.origin + '/account/back', grant_type: 'authorization_code' }) }); if (!r.ok) { console.log('google said', r.status, (await r.json().catch(() => ({}))).error); return go(home(st.to) + 'no'); }
      const id = JSON.parse(un64((await r.json()).id_token.split('.')[1])); if (id.aud !== env.GOOGLE_ID || !['https://accounts.google.com', 'accounts.google.com'].includes(id.iss) || id.exp * 1000 < Date.now() || id.nonce !== st.n || !/^\d{5,40}$/.test(id.sub)) return go(home(st.to) + 'no'); // it comes straight from Google over a safe line, so its seal needs no second check
      const who = (await hash('google ' + id.sub)).slice(0, 40), t = secret(); await open(who).ticket(await hash(t), st.c); return go(home(st.to) + who + '.' + t);
    } catch (e) { console.log('sign-in', e.message); return go(home(st.to) + 'no'); }
  }
  const from = req.headers.get('Origin') || '', host = URL.canParse(from) ? new URL(from).host : ''; if (req.method !== 'POST' || host !== u.host && !HOMES.includes(host) || +(req.headers.get('Content-Length') || 0) > RULE.size) return new Response(null, { status: 403 }); const say = (d, status = 200) => Response.json(d, { status, headers: { 'Access-Control-Allow-Origin': from, Vary: 'Origin', 'Cache-Control': 'no-store' } });
  let m; try { const t = await req.text(); if (t.length > RULE.size) return say({}, 413); m = JSON.parse(t); } catch { return say({}, 400); } const [who, key] = String((what === 'enter' ? m?.t : m?.k) || '').split('.'); if (!/^[0-9a-f]{40}$/.test(who) || !/^[0-9a-f]{48}$/.test(key || '')) return say({}, 403); const K = open(who), h = await hash(key);
  const real = shopOn(env) && modeOf(env) === 'live', pass = async () => shopOn(env) ? { pass: await K.buys('pass', modeOf(env)), coins: await K.buys('coins', modeOf(env)) } : {};
  if (what === 'enter') { if (!/^[0-9a-f]{64}$/.test(m.v || '')) return say({}, 403); const k = secret(), save = await K.enter(h, await hash(m.v), await hash(k), m.save || {}, Date.now(), real); return save ? say({ k: who + '.' + k, save, ...await pass() }) : say({}, 403); }
  if (what === 'save') { const r = await K.keep(h, { save: m.save, all: m.all ? 1 : 0, have: +m.have || 0 }, Date.now(), real); return r ? say({ ...r, ...await pass() }) : say({}, 403); } if (what === 'out') { await K.out(h); return say({ ok: 1 }); } if (!await K.erase(h)) return say({}, 403); await gone(who); return say({ ok: 1 });
}
