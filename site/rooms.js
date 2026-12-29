// Which arena each player goes to. No drawing and no browser calls, so the match server can run this file unchanged.
// Times are in seconds. Numbers follow arena_match_flow.md and country_links_scoring.md.
export const ROOM = { size: 24, squads: 8, squad: 3, sameCountry: 2, few: 4, gather: 15, late: 45, hardStop: 210, keep: 86400, next: 8 };

const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789'; // no vowels, so no words; no lookalikes such as 0 and O
export const readCode = text => { const t = String(text || '').trim(), m = t.match(/[?&]room=([^&#\s]+)/i); const c = (m ? m[1] : t).toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z0-9]{5}$/.test(c) ? c : ''; };

export const HOSTS = ['us', 'ng', 'gh', 'jm', 'br', 'jp', 'fr', 'de']; // the pool computer teams' countries are drawn from
/* Who fights for whom. teams: up to 8 of { flag, seats: [fighter or nothing, …] }. Computer fighters take the empty places in a country's team, and
   countries nobody is playing for fill the empty teams. pool: the flags to draw those from. Two teams of one country become A and B. */
export function fillTeams(teams, { pool, level, size = ROOM.squad, total = ROOM.squads, rng = Math.random }) {
  const used = new Set(teams.flatMap(t => [t.flag, ...t.seats.map(s => s?.flag)]).filter(Boolean)), left = pool.filter(f => !used.has(f)), all = teams.map(t => ({ ...t }));
  while (all.length < total) all.push({ flag: '', seats: [] }); for (const t of all) t.flag ||= left.splice(rng() * left.length | 0, 1)[0];
  const n = f => all.filter(t => t.flag === f).length, seen = {};
  return all.flatMap((t, team) => { const tag = n(t.flag) > 1 ? 'ABCDEFGH'[seen[t.flag] = (seen[t.flag] ?? -1) + 1] : ''; return Array.from({ length: Math.max(size, t.seats.length) }, (_, i) => ({ team, flag: t.flag, bot: level, ...(t.seats[i] || { cpu: 1 }), ...(tag ? { tag } : {}) })); });
}

export class Lobby {
  constructor({ rng = Math.random } = {}) { this.rng = rng; this.t = 0; this.rooms = new Map(); this.players = new Map(); this.rallies = new Map(); this.n = 0; }

  /* A code belongs to a rally room: it outlives one match, and can run several arenas at once when many friends arrive. */
  newCode() { let c; do c = Array.from({ length: 5 }, () => LETTERS[this.rng() * LETTERS.length | 0]).join(''); while (this.rallies.has(c)); return c; }
  create(code = this.newCode()) {
    const r = { id: ++this.n, code, phase: 'gathering', startsAt: this.t + ROOM.gather, startedAt: 0, squads: Array.from({ length: ROOM.squads }, () => ({ flag: '', players: [], out: 0 })) };
    this.rooms.set(r.id, r); this.rallies.set(code, this.t); return r;
  }
  count(r) { return r.squads.reduce((s, q) => s + q.players.length, 0); }
  open(r) { return r.phase === 'gathering' || r.phase === 'fighting' && this.t - r.startedAt < ROOM.late; }
  /* One team of 3 per country [owner, Dec 29, 2026], so you never fight your own flag. A second team, B, only when the arena has fewer than `few` countries,
     or for friends who came with a link. `first`: only a place in the country's first team will do. */
  seat(r, flag, friend, first) { // seats beside someone who sent an invite are kept for friends while the arena gathers
    const own = r.squads.find(q => q.flag === flag && (friend || !q.held || r.phase !== 'gathering') && q.players.length + q.out < ROOM.squad); if (own) return own;
    const teams = r.squads.filter(q => q.flag === flag).length; if (teams && (first || teams >= ROOM.sameCountry || !friend && new Set(r.squads.map(q => q.flag).filter(Boolean)).size >= ROOM.few)) return;
    return r.squads.find(q => !q.players.length && !q.out);
  }
  /* Gathering arenas before running ones, fullest first, so arenas fill up instead of spreading players thinly. */
  best(flag, ok = () => true, friend = false) {
    const at = first => [...this.rooms.values()].filter(r => ok(r) && this.open(r) && this.seat(r, flag, friend, first)).sort((a, b) => (a.phase === 'fighting') - (b.phase === 'fighting') || this.count(b) - this.count(a) || a.id - b.id)[0];
    return at(true) || at(false);
  }
  /* One way in. room: chosen from the list. code: from a link or typed. Neither: the best open arena, or a new one. */
  enter(id, { flag, room, code, avoid } = {}) {
    let note = '', stay = '', r = this.rooms.get(room);
    if (r) { stay = r.code; if (!this.open(r) || !this.seat(r, flag)) { r = null; note = 'full'; } }
    if (!r && (stay || code)) {
      const c = stay || readCode(code);
      if (c && this.rallies.has(c)) { stay = c; const was = [...this.rooms.values()].some(q => q.code === c && q.id !== avoid && this.open(q)); r = this.best(flag, q => q.code === c && q.id !== avoid, true); if (!r) { r = this.create(c); if (was) note = 'full'; } }
      else note = 'closed';
    }
    r ||= this.best(flag, q => q.id !== avoid) || this.create(); this.leave(id);
    const q = this.seat(r, flag, !!stay) || this.seat(r, flag, true); if (!q.players.length) q.flag = flag; q.players.push(id); this.players.set(id, { room: r.id, flag, stay }); this.rallies.set(r.code, this.t);
    return { room: r, note };
  }
  /* The player shared this room's link, so they stay with it from match to match. */
  share(id) { const p = this.players.get(id), r = p && this.rooms.get(p.room); if (r) { p.stay = r.code; r.squads.find(q => q.players.includes(id)).held = true; } return r?.code; }
  /* out: they had lost every life, so nobody can take their place. */
  leave(id, out = false) {
    const p = this.players.get(id), r = p && this.rooms.get(p.room); this.players.delete(id); if (!r) return;
    const q = r.squads.find(s => s.players.includes(id)); q.players.splice(q.players.indexOf(id), 1); if (out && r.phase === 'fighting') q.out++; else if (!q.players.length && !q.out) { q.flag = ''; q.held = false; }
    if (!this.count(r)) this.rooms.delete(r.id);
  }
  finish(r) { r.phase = 'over'; }
  /* Straight into another arena: back to the friends' room if they came with one, otherwise the best open arena. */
  next(id, flag, out = false) { const p = this.players.get(id); this.leave(id, out); return this.enter(id, { flag: flag || p?.flag, code: p?.stay, avoid: p?.room }); }
  tick(dt) {
    this.t += dt;
    for (const r of this.rooms.values()) {
      if (r.phase === 'gathering' && (this.t >= r.startsAt || this.count(r) >= ROOM.size)) { r.phase = 'fighting'; r.startedAt = this.t; }
      else if (r.phase === 'fighting' && this.t - r.startedAt > ROOM.hardStop) this.finish(r);
      this.rallies.set(r.code, this.t);
    }
    for (const [c, t] of this.rallies) if (this.t - t > ROOM.keep) this.rallies.delete(c);
  }
  /* Arenas this flag can still get into, soonest to start first. */
  list(flag) {
    return [...this.rooms.values()].filter(r => this.open(r) && this.seat(r, flag)).map(r => ({ id: r.id, code: r.code, phase: r.phase, players: this.count(r), flags: [...new Set(r.squads.filter(q => q.flag).map(q => q.flag))], seconds: Math.max(0, r.phase === 'gathering' ? r.startsAt - this.t : ROOM.late - (this.t - r.startedAt)) }))
      .sort((a, b) => (a.phase === 'fighting') - (b.phase === 'fighting') || b.players - a.players);
  }
}
