// The Cloudflare side: one small server (a Durable Object) for each arena code, opened near the first player who joins.
import { DurableObject } from 'cloudflare:workers';
import { Arena } from './arena.js';
import { Doorman } from './match.js';
const NEAR = { AF: 'afr', AS: 'apac', EU: 'weur', NA: 'enam', SA: 'sam', OC: 'oc' }, GULF = ['AE', 'SA', 'QA', 'KW', 'BH', 'OM', 'IL', 'JO', 'LB', 'IQ', 'YE'];
const near = cf => GULF.includes(cf?.country) ? 'me' : cf?.continent === 'NA' && +cf.longitude < -100 ? 'wnam' : cf?.continent === 'EU' && +cf.longitude > 20 ? 'eeur' : NEAR[cf?.continent];
export default {
  async fetch(req, env) {
    const u = new URL(req.url), code = u.pathname.match(/^\/arena\/([A-Z0-9]{5})$/)?.[1], fight = u.pathname === '/fight'; if (!code && !fight) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game', { status: 426 }); const from = req.headers.get('Origin'); if (!from || !URL.canParse(from) || new URL(from).host !== u.host) return new Response('Not from here', { status: 403 });
    const who = req.headers.get('CF-Connecting-IP') || ''; if (env.GATE && who && !(await env.GATE.limit({ key: who })).success) return new Response('Too many tries. Wait a minute.', { status: 429 }); // one address, and a whole mobile network can share one, so the limit is generous
    const hint = near(req.cf); if (fight) { const r = new Request(req); r.headers.set('x-near', hint || ''); return env.DOOR.get(env.DOOR.idFromName('world')).fetch(r); } return env.ARENA.get(env.ARENA.idFromName(code), hint ? { locationHint: hint } : {}).fetch(req);
  },
};
/* A phone says who it is at once. One that does not is hung up on, or it would keep a server awake for nothing. */
const HELLO = 10000, speak = (ws, known) => setTimeout(() => { if (!known()) try { ws.close(1000, 'hello'); } catch {} }, HELLO);
export class ArenaRoom extends DurableObject {
  make(code) {
    if (!this.timer) { this.was = Date.now(); this.timer = setInterval(() => this.beat(), 8); } this.since = Date.now();
    return this.arena ||= new Arena({ code, send: (c, d) => { try { c.send(d); } catch {} }, close: (c, why) => { try { c.close(1000, why); } catch {} this.leave(c); } });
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
  beat() { const now = Date.now(), dt = Math.max(0, (now - this.was) / 1000); this.was = now; this.door.run(dt); if (this.door.busy) this.since = now; else if (now - (this.since ||= now) > 60000) { clearInterval(this.timer); this.timer = null; this.since = 0; } } // nobody waiting: rest, but remember the friends' codes
}
