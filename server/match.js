// The doorman: everyone who taps Fight waits here, and the same lobby as in the game (site/rooms.js) decides who fights with whom.
// When an arena is full or its time is up, the doorman books a fight server for it and sends each phone there. It never runs a fight itself.
// Nothing here belongs to one hosting company: worker.js runs it on Cloudflare and local.mjs on any computer.
import { Lobby, ROOM } from '../site/rooms.js';
import { MATCH, isMatch } from '../site/custom.js';
import { guest, change, past } from './guest.js';
export const DOOR = { talk: 20, book: 8, land: 8, rooms: 5000 }; // messages a phone may send in a second; seconds to find a fight server before everyone is asked again; and from then until a fight has loaded and everyone has landed; codes remembered at once
const KEY = /^[\w-]{8,40}$/, word = (v, ok, or) => typeof v === 'string' && ok.test(v) ? v : or;

export class Doorman {
  /* send, close: to one phone. book(code, order): opens a fight server, a promise. join(code, player): a place in a fight that is already on, a promise of true or false. */
  constructor({ send, close, book, join = () => false, rng = Math.random }) { Object.assign(this, { send, close, book, join, rng, all: new Map(), conns: new Map(), sec: 0, taken: new Set(), lobby: new Lobby({ rng, first: MATCH }) }); }
  get busy() { return this.all.size > 0; }

  /* where: the part of the world this phone is in, as the host knows it. */
  message(conn, data, where = '') {
    if (typeof data !== 'string' || data.length > 600) return this.close(conn, 'talk'); let m; try { m = JSON.parse(data); } catch { return this.close(conn, 'talk'); } if (!m || typeof m !== 'object') return this.close(conn, 'talk');
    const p = this.conns.get(conn); if (!p) return m.t === 'hi' ? this.hello(conn, m, where) : this.close(conn, 'hello'); if (++p.said > DOOR.talk) return this.close(conn, 'talk');
    if (m.t === 'share' && this.lobby.players.has(p.key)) this.lobby.share(p.key); if (m.t === 'look') Object.assign(p, change(m)); if (m.t === 'bye') { this.gone(conn); this.close(conn, 'bye'); }
  }
  hello(conn, m, where) {
    const key = word(m.key, KEY, ''), L = this.lobby; if (!key) return this.close(conn, 'hello');
    const old = this.all.get(key); if (old) { this.drop(old); this.send(old.conn, JSON.stringify({ t: 'moved' })); this.close(old.conn, 'moved'); }
    const p = { key, conn, where, ...guest(m), ...past(m), said: 0 }; this.all.set(key, p); this.conns.set(conn, p);
    const code = word(m.code, /^[A-Z0-9]{5}$/, ''); if (isMatch(code) && !L.rallies.has(code) && L.rallies.size < DOOR.rooms) L.rallies.set(code, L.t); // a friend's link still works after the doorman has been asleep
    this.place(p, code);
  }
  /* A waiting room, or straight into a fight that has just begun. */
  place(p, code, note = '') { const e = this.lobby.enter(p.key, { flag: p.flag, code, fresh: p.fresh, skill: p.skill }); p.note = note || e.note; if (e.room.phase === 'fighting') this.slip(p, e.room, code); else this.tell(e.room); }
  /* The fight server has the last word: it knows which fighters are still up and how long it has been going. A no closes that fight to newcomers, and the next place is tried. */
  async slip(p, r, code) {
    const { key, flag, look, fit, cape, prize, name, by } = p, beside = r.squads.find(q => q.players.includes(key)).players.find(k => k !== key) || '', fine = await this.within(() => this.join(r.fight, { key, flag, look, fit, cape, prize, name, by, beside }));
    if (this.all.get(key) !== p) return; if (!fine) { this.shut(r); return this.place(p, code, code ? 'full' : ''); }
    r.seen.add(key); this.off(p, { t: 'meet', code: r.fight, stay: this.lobby.players.get(key)?.stay || '', late: 1 });
  }
  /* This many seconds for a fight server to answer. */
  async within(ask) { let timer; const v = await Promise.race([Promise.resolve().then(ask).catch(() => false), new Promise(no => { timer = setTimeout(() => no(false), DOOR.book * 1000); })]); clearTimeout(timer); return v; }
  /* On to the fight. Their place in the lobby is kept while newcomers can still come, so the teams stay right. */
  off(p, m) { this.all.delete(p.key); this.conns.delete(p.conn); this.send(p.conn, JSON.stringify(m)); this.close(p.conn, m.t); }
  shut(r) { const L = this.lobby; for (const q of r.squads) for (const k of q.players) if (L.players.get(k)?.room === r.id) L.players.delete(k); L.rooms.delete(r.id); }
  drop(p) { const r = this.lobby.rooms.get(this.lobby.players.get(p.key)?.room); this.lobby.leave(p.key); this.all.delete(p.key); this.conns.delete(p.conn); return r; }
  gone(conn) { const p = this.conns.get(conn); if (!p) return; const r = this.drop(p); if (r && this.lobby.rooms.has(r.id)) this.tell(r); }
  /* Everyone in a waiting room sees the same teams. Phones count down by themselves in between. */
  tell(r) {
    if (r.phase !== 'gathering') return; const teams = r.squads.map(q => [q.flag, q.players.length]);
    r.squads.forEach((q, team) => { for (const k of q.players) { const p = this.all.get(k); if (p) this.send(p.conn, JSON.stringify({ t: 'spot', id: r.id, code: r.code, left: Math.max(0, r.startsAt - this.lobby.t), teams, team, note: p.note, stay: this.lobby.players.get(k).stay })); } });
  }
  run(dt) {
    if ((this.sec += dt) >= 1) { this.sec = 0; for (const p of this.all.values()) p.said = 0; }
    this.lobby.tick(dt); for (const r of [...this.lobby.rooms.values()]) if (r.phase === 'fighting' && !r.booked) this.start(r); else if (r.fight && this.lobby.t - r.startedAt > ROOM.late) this.shut(r);
  }
  /* Time to fight. Only the players on this list can get into that server, each with the country and the team they had here. */
  async start(r) {
    r.booked = true; r.phase = 'booking'; let code; do code = this.lobby.newCode(); while (this.taken.has(code)); this.taken.add(code);
    const list = r.squads.flatMap(q => q.players).map(k => this.all.get(k)).filter(Boolean), n = {}; for (const p of list) if (p.where) n[p.where] = (n[p.where] || 0) + 1;
    const order = { place: r.id % 3, ...(r.fresh ? { easy: 1 } : {}), teams: r.squads.filter(q => q.players.length).map(q => ({ flag: q.flag, players: q.players.map(k => this.all.get(k)).filter(Boolean).map(({ key, look, fit, cape, prize, name, by }) => ({ key, look, fit, cape, prize, name, by })) })) };
    const near = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; // the fight runs where most of its players are
    const fine = await this.within(async () => { await this.book(code, order, near); return true; });
    if (fine) Object.assign(r, { phase: 'fighting', fight: code, seen: new Set(list.map(p => p.key)), startedAt: this.lobby.t + DOOR.land });
    for (const p of list) { if (this.all.get(p.key) !== p) continue; this.off(p, fine ? { t: 'meet', code, stay: this.lobby.players.get(p.key)?.stay || '' } : { t: 'busy' }); }
    if (!fine || !this.lobby.count(r)) this.shut(r); setTimeout(() => this.taken.delete(code), 600000).unref?.();
  }
}
