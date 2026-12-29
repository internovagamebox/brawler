// The Cloudflare side: one small server (a Durable Object) for each arena code, opened near the first player who joins.
import { DurableObject } from 'cloudflare:workers';
import { Arena } from './arena.js';
const NEAR = { AF: 'afr', AS: 'apac', EU: 'weur', NA: 'enam', SA: 'sam', OC: 'oc' }, GULF = ['AE', 'SA', 'QA', 'KW', 'BH', 'OM', 'IL', 'JO', 'LB', 'IQ', 'YE'];
const near = cf => GULF.includes(cf?.country) ? 'me' : cf?.continent === 'NA' && +cf.longitude < -100 ? 'wnam' : cf?.continent === 'EU' && +cf.longitude > 20 ? 'eeur' : NEAR[cf?.continent];
export default {
  async fetch(req, env) {
    const u = new URL(req.url), code = u.pathname.match(/^\/arena\/([A-Z0-9]{5})$/)?.[1]; if (!code) return new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('This address is for the game', { status: 426 }); const from = req.headers.get('Origin'); if (!from || new URL(from).host !== u.host) return new Response('Not from here', { status: 403 });
    const hint = near(req.cf); return env.ARENA.get(env.ARENA.idFromName(code), hint ? { locationHint: hint } : {}).fetch(req);
  },
};
export class ArenaRoom extends DurableObject {
  async fetch(req) {
    const code = new URL(req.url).pathname.slice(-5), [phone, ws] = Object.values(new WebSocketPair()); ws.binaryType = 'arraybuffer'; ws.accept();
    const A = this.arena ||= new Arena({ code, send: (c, d) => { try { c.send(d); } catch {} }, close: (c, why) => { try { c.close(1000, why); } catch {} this.leave(c); } });
    ws.addEventListener('message', e => A.message(ws, e.data)); ws.addEventListener('close', () => this.leave(ws)); ws.addEventListener('error', () => this.leave(ws));
    if (!this.timer) { this.was = Date.now(); this.timer = setInterval(() => this.beat(), 8); } this.since = Date.now(); return new Response(null, { status: 101, webSocket: phone });
  }
  leave(ws) { this.arena?.gone(ws); }
  beat() { const now = Date.now(), dt = Math.max(0, (now - this.was) / 1000); this.was = now; const A = this.arena; A.run(dt); if (A.busy) this.since = now; else if (now - this.since > 25000) { clearInterval(this.timer); this.timer = this.arena = null; } } // nobody for 25 s: the arena closes and costs nothing
}
