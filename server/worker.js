// The Cloudflare side: one small server (a Durable Object) for each arena code, opened near the first player who joins.
import { DurableObject } from 'cloudflare:workers';
import { Arena } from './arena.js';
import { Doorman } from './match.js';
import { read, words, allowed, Totals, HOMES } from './tally.js'; import { account, Keeper } from './account.js'; import { Ranks } from './ranks.js'; import { buy, Till, shopOn, modeOf } from './buy.js'; import { pals, Pals } from './pals.js'; import { card } from './card.js';
const NEAR = { AF: 'afr', AS: 'apac', EU: 'weur', NA: 'enam', SA: 'sam', OC: 'oc' }, GULF = ['AE', 'SA', 'QA', 'KW', 'BH', 'OM', 'IL', 'JO', 'LB', 'IQ', 'YE'];
const near = cf => GULF.includes(cf?.country) ? 'me' : cf?.continent === 'NA' && +cf.longitude < -100 ? 'wnam' : cf?.continent === 'EU' && +cf.longitude > 20 ? 'eeur' : NEAR[cf?.continent];
export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (u.pathname === '/count' || ['/totals.json', '/fault', '/faults'].includes(u.pathname)) return totals(req, env, u); if (u.pathname.startsWith('/account/')) return players(req, env); if (u.pathname.startsWith('/buy/')) return shop(req, env, u); if (u.pathname === '/ranks') return ranks(req, env); if (u.pathname.startsWith('/pals/')) return friends(req, env); if (/^\/[icu]\//.test(u.pathname)) return card(req.url);
    const code = u.pathname.match(/^\/arena\/([A-Z0-9]{5})$/)?.[1], fight = u.pathname === '/fight'; if (!code && !fight) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game', { status: 426 }); const from = req.headers.get('Origin'); if (!from || !URL.canParse(from) || new URL(from).host !== u.host) return new Response('Not from here', { status: 403 });
    const who = req.headers.get('CF-Connecting-IP') || ''; if (env.GATE && who && !(await env.GATE.limit({ key: who })).success) return new Response('Too many tries. Wait a minute.', { status: 429 }); // one address, and a whole mobile network can share one, so the limit is generous
    const hint = near(req.cf); if (fight) { const r = new Request(req); r.headers.set('x-near', hint || ''); return env.DOOR.get(env.DOOR.idFromName('world')).fetch(r); } return env.ARENA.get(env.ARENA.idFromName(code), hint ? { locationHint: hint } : {}).fetch(req);
  },
};
/* The daily totals live in a Door of their own, so they need no new kind of server and never slow the real door. */
async function totals(req, env, u) {
  const who = req.headers.get('CF-Connecting-IP') || '', T = env.DOOR.get(env.DOOR.idFromName('totals')); if (env.GATE && who && !(await env.GATE.limit({ key: 'totals ' + who })).success) return new Response(null, { status: 429 });
  if (u.pathname === '/totals.json') return await allowed(req.headers.get('x-key'), env.TOTALS_KEY) ? Response.json(await T.totals(), { headers: { 'Cache-Control': 'no-store' } }) : new Response(env.TOTALS_KEY ? 'Wrong key' : 'No key set', { status: env.TOTALS_KEY ? 403 : 404 });
  if (u.pathname === '/faults') return new Response(await T.faults(), { headers: { 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
  const from = req.headers.get('Origin'), host = URL.canParse(from) && new URL(from).host; if (req.method !== 'POST' || host !== u.host && !HOMES.includes(host) || +(req.headers.get('Content-Length') || 0) > 1500) return new Response(null, { status: 403 });
  if (u.pathname === '/fault') { await T.broke(words(await req.text())); return new Response(null, { status: 204 }); }
  const l = read(await req.text()); if (l.length) await T.tally(l); return new Response(null, { status: 204 });
}
/* The world ranking, for everyone to read. */
async function ranks(req, env) {
  const who = req.headers.get('CF-Connecting-IP') || ''; if (env.GATE && who && !(await env.GATE.limit({ key: 'ranks ' + who })).success) return new Response(null, { status: 429 });
  return Response.json(await env.DOOR.get(env.DOOR.idFromName('ranks')).ranks(), { headers: { 'Cache-Control': 'no-store' } });
}
/* Every player's account is a small storage of its own, named by a fingerprint of their Google number. It wakes for a moment when they save. */
async function players(req, env) {
  const who = req.headers.get('CF-Connecting-IP') || ''; if (env.GATE && who && !(await env.GATE.limit({ key: 'account ' + who })).success) return new Response(null, { status: 429 });
  return account(req, env, name => keeper(env, name), undefined, who => list(env).forget(who));
}
const keeper = (env, name) => { const D = env.DOOR.get(env.DOOR.idFromName('player ' + name)); return Object.fromEntries(['ticket', 'enter', 'keep', 'out', 'erase', 'known', 'buys'].map(k => [k, (...a) => D.player(k, ...a)])); };
/* Friends: one more Door, with one list for everybody. */
const list = env => { const D = env.DOOR.get(env.DOOR.idFromName('pals')); return Object.fromEntries(['do', 'came', 'forget'].map(k => [k, (...a) => D.pals(k, ...a)])); };
async function friends(req, env) {
  const who = req.headers.get('CF-Connecting-IP') || ''; if (env.GATE && who && !(await env.GATE.limit({ key: 'pals ' + who })).success) return new Response(null, { status: 429 });
  return pals(req, name => keeper(env, name), list(env));
}
/* Buying passes and coins. The shop's own storage is one more Door. */
async function shop(req, env, u) {
  const who = req.headers.get('CF-Connecting-IP') || ''; if (u.pathname !== '/buy/hook' && env.GATE && who && !(await env.GATE.limit({ key: 'buy ' + who })).success) return new Response(null, { status: 429 });
  return buy(req, env, name => keeper(env, name), { ready: at => env.DOOR.get(env.DOOR.idFromName('shop ' + modeOf(env))).till(at) });
}
/* Only an account with a pass can open a room of its own, once it is sold for money. */
const mayHost = env => shopOn(env) ? async k => { const [name, key] = String(k || '').split('.'); if (!/^[0-9a-f]{40}$/.test(name) || !/^[0-9a-f]{48}$/.test(key || '')) return false; const K = keeper(env, name), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map(x => x.toString(16).padStart(2, '0')).join(''); return await K.known(h, Date.now()) && !!(await K.buys('pass', modeOf(env))).on; } : null;
/* A phone says who it is at once. One that does not is hung up on, or it would keep a server awake for nothing. */
const HELLO = 10000, speak = (ws, known) => setTimeout(() => { if (!known()) try { ws.close(1000, 'hello'); } catch {} }, HELLO);
export class ArenaRoom extends DurableObject {
  make(code) {
    if (!this.timer) { this.was = Date.now(); this.timer = setInterval(() => this.beat(), 8); } this.since = Date.now();
    return this.arena ||= new Arena({ code, may: mayHost(this.env), won: flag => this.ctx.waitUntil(this.env.DOOR.get(this.env.DOOR.idFromName('ranks')).won(flag).catch(() => {})), came: (ref, id) => this.ctx.waitUntil(list(this.env).came(ref, id).catch(() => {})), send: (c, d) => { try { c.send(d); } catch {} }, close: (c, why) => { try { c.close(1000, why); } catch {} this.leave(c); } });
  }
  async fetch(req) {
    const code = new URL(req.url).pathname.slice(-5), [phone, ws] = Object.values(new WebSocketPair()); ws.binaryType = 'arraybuffer'; ws.accept();
    const A = this.make(code); speak(ws, () => !!A.find(ws));
    ws.addEventListener('message', e => A.message(ws, e.data)); ws.addEventListener('close', () => this.leave(ws)); ws.addEventListener('error', () => this.leave(ws));
    return new Response(null, { status: 101, webSocket: phone });
  }
  /* Only our own doorman can call this: phones reach nothing but fetch. */
  book(code, order) { this.make(code).expect(order); }
  join(code, player) { return !!this.arena?.late(player); } // the same: only the doorman
  leave(ws) { this.arena?.gone(ws); }
  beat() { const now = Date.now(), dt = Math.max(0, (now - this.was) / 1000); this.was = now; const A = this.arena; A.run(dt); if (A.busy) this.since = now; else if (now - this.since > 25000) { clearInterval(this.timer); this.timer = this.arena = null; } } // nobody for 25 s: the arena closes and costs nothing
}
/* The doorman: one for the whole world while there are few players, so they all meet. Each fight still runs near most of its own players. */
export class Door extends DurableObject {
  async fetch(req) {
    const [phone, ws] = Object.values(new WebSocketPair()), where = req.headers.get('x-near') || ''; ws.accept();
    const D = this.door ||= new Doorman({ send: (c, d) => { try { c.send(d); } catch {} }, close: (c, why) => { try { c.close(1000, why); } catch {} this.door.gone(c); }, book: (code, order, at) => this.env.ARENA.get(this.env.ARENA.idFromName(code), at ? { locationHint: at } : {}).book(code, order), join: (code, player) => this.env.ARENA.get(this.env.ARENA.idFromName(code)).join(code, player) });
    speak(ws, () => D.conns.has(ws)); ws.addEventListener('message', e => D.message(ws, e.data, where)); ws.addEventListener('close', () => D.gone(ws)); ws.addEventListener('error', () => D.gone(ws));
    if (!this.timer) { this.was = Date.now(); this.timer = setInterval(() => this.beat(), 200); } return new Response(null, { status: 101, webSocket: phone });
  }
  tally(l) { (this.sums ||= new Totals(this.ctx.storage.sql)).add(l); } // these two only run in the Door called totals
  broke(t) { (this.sums ||= new Totals(this.ctx.storage.sql)).broke(t); }
  faults() { return (this.sums ||= new Totals(this.ctx.storage.sql)).faults(); }
  totals() { return (this.sums ||= new Totals(this.ctx.storage.sql)).all(); }
  won(flag) { (this.board ||= new Ranks(this.ctx.storage.sql)).won(flag); } // these two only in the Door called ranks
  ranks() { return (this.board ||= new Ranks(this.ctx.storage.sql)).top(); }
  till(at) { return (this.shop ||= new Till(this.ctx.storage.sql, this.env)).ready(at); } // this one in the Door called shop
  pals(what, ...a) { return (this.friends ||= new Pals(this.ctx.storage.sql))[what](...a); } // in the Door called pals
  player(what, ...a) { return (this.keeper ||= new Keeper(this.ctx.storage.sql))[what](...a); } // and this one only in a player's own
  beat() { const now = Date.now(), dt = Math.max(0, (now - this.was) / 1000); this.was = now; this.door.run(dt); if (this.door.busy) this.since = now; else if (now - (this.since ||= now) > 60000) { clearInterval(this.timer); this.timer = null; this.since = 0; } } // nobody waiting: rest, but remember the friends' codes
}
