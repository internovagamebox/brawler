// The doorman: everyone who taps Fight waits here, and the same lobby as in the game (site/rooms.js) decides who fights with whom.
// When an arena is full or its time is up, the doorman books a fight server for it and sends each phone there. It never runs a fight itself.
// Nothing here belongs to one hosting company: worker.js runs it on Cloudflare and local.mjs on any computer.
import { Lobby, ROOM } from '../site/rooms.js';
import { MATCH, isMatch } from '../site/custom.js';
export const DOOR = { talk: 20, book: 8, rooms: 5000 }; // messages a phone may send in a second; seconds to find a fight server before everyone is asked again; codes remembered at once
const KEY = /^[\w-]{8,40}$/, LOOK = /^(@[a-z0-9-]{1,59}|[a-z]{2,12})$/, word = (v, ok, or) => typeof v === 'string' && ok.test(v) ? v : or;

export class Doorman {
  /* send, close: to one phone. book(code, order): opens a fight server, a promise. */
  constructor({ send, close, book, rng = Math.random }) { Object.assign(this, { send, close, book, rng, all: new Map(), conns: new Map(), sec: 0, taken: new Set(), lobby: new Lobby({ rng, first: MATCH }) }); }
  get busy() { return this.all.size > 0; }

  /* where: the part of the world this phone is in, as the host knows it. */
  message(conn, data, where = '') {
    if (typeof data !== 'string' || data.length > 600) return this.close(conn, 'talk'); let m; try { m = JSON.parse(data); } catch { return this.close(conn, 'talk'); } if (!m || typeof m !== 'object') return this.close(conn, 'talk');
    const p = this.conns.get(conn); if (!p) return m.t === 'hi' ? this.hello(conn, m, where) : this.close(conn, 'hello'); if (++p.said > DOOR.talk) return this.close(conn, 'talk');
    if (m.t === 'share' && this.lobby.players.has(p.key)) this.lobby.share(p.key); if (m.t === 'bye') { this.gone(conn); this.close(conn, 'bye'); }
  }
  hello(conn, m, where) {
    const key = word(m.key, KEY, ''), flag = word(m.flag, /^[a-z]{2}$/, 'us'), L = this.lobby; if (!key) return this.close(conn, 'hello');
    const old = this.all.get(key); if (old) { this.drop(old); this.send(old.conn, JSON.stringify({ t: 'moved' })); this.close(old.conn, 'moved'); }
    const p = { key, conn, flag, where, look: word(m.look, LOOK, ''), fit: word(m.fit, /^[a-z]{1,12}$/, ''), cape: m.cape ? 1 : 0, prize: word(m.prize, /^[a-z]{1,12}$/, ''), said: 0 }; this.all.set(key, p); this.conns.set(conn, p);
    const code = word(m.code, /^[A-Z0-9]{5}$/, ''); if (isMatch(code) && !L.rallies.has(code) && L.rallies.size < DOOR.rooms) L.rallies.set(code, L.t); // a friend's link still works after the doorman has been asleep
    p.note = L.enter(key, { flag, code }).note; this.tell(L.rooms.get(L.players.get(key).room));
  }
  drop(p) { const r = this.lobby.rooms.get(this.lobby.players.get(p.key)?.room); this.lobby.leave(p.key); this.all.delete(p.key); this.conns.delete(p.conn); return r; }
  gone(conn) { const p = this.conns.get(conn); if (!p) return; const r = this.drop(p); if (r && this.lobby.rooms.has(r.id)) this.tell(r); }
  /* Everyone in a waiting room sees the same teams. Phones count down by themselves in between. */
  tell(r) {
    if (r.phase !== 'gathering') return; const teams = r.squads.map(q => [q.flag, q.players.length]);
    r.squads.forEach((q, team) => { for (const k of q.players) { const p = this.all.get(k); if (p) this.send(p.conn, JSON.stringify({ t: 'spot', id: r.id, code: r.code, left: Math.max(0, r.startsAt - this.lobby.t), teams, team, note: p.note, stay: this.lobby.players.get(k).stay })); } });
  }
  run(dt) {
    if ((this.sec += dt) >= 1) { this.sec = 0; for (const p of this.all.values()) p.said = 0; }
    this.lobby.tick(dt); for (const r of [...this.lobby.rooms.values()]) if (r.phase === 'fighting' && !r.booked) this.start(r);
  }
  /* Time to fight. Only the players on this list can get into that server, each with the country and the team they had here. */
  async start(r) {
    r.booked = true; let code; do code = this.lobby.newCode(); while (this.taken.has(code)); this.taken.add(code);
    const list = r.squads.flatMap(q => q.players).map(k => this.all.get(k)).filter(Boolean), n = {}; for (const p of list) if (p.where) n[p.where] = (n[p.where] || 0) + 1;
    const order = { place: r.id % 3, teams: r.squads.filter(q => q.players.length).map(q => ({ flag: q.flag, players: q.players.map(k => this.all.get(k)).filter(Boolean).map(({ key, look, fit, cape, prize }) => ({ key, look, fit, cape, prize })) })) };
    const near = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; // the fight runs where most of its players are
    let timer; const fine = await Promise.race([Promise.resolve().then(() => this.book(code, order, near)).then(() => true, () => false), new Promise(no => { timer = setTimeout(() => no(false), DOOR.book * 1000); })]); clearTimeout(timer);
    for (const p of list) { if (this.all.get(p.key) !== p) continue; const stay = this.lobby.players.get(p.key)?.stay || ''; this.drop(p); this.send(p.conn, JSON.stringify(fine ? { t: 'meet', code, stay } : { t: 'busy' })); this.close(p.conn, fine ? 'meet' : 'busy'); }
    this.lobby.rooms.delete(r.id); setTimeout(() => this.taken.delete(code), 600000).unref?.();
  }
}
