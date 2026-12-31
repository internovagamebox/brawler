// Which arena each player goes to. No drawing and no browser calls, so the match server can run this file unchanged.
// Times are in seconds. Numbers follow arena_match_flow.md and country_links_scoring.md.
import { NEAR, LIST } from './flags-data.js';
export const ROOM = { size: 24, squads: 8, squad: 3, few: 4, spare: 2, gather: 15, late: 45, hardStop: 210, keep: 86400, next: 8, busy: 2 };
/* Who meets whom [owner, Dec 31, 2026]. A player's first fights are with other newcomers and easier computer fighters. After that everyone is together,
   and only when `busy` arenas' worth of players come within one gathering do the stronger and the less strong ones get arenas of their own. Nobody ever waits longer for it. */
export const FRESH = 5, freshman = n => Number.isInteger(n) && n < FRESH;

export const HOSTS = ['us', 'ng', 'gh', 'jm', 'br', 'jp', 'fr', 'de']; // the flags around the island
export const POOL = NEAR; // computer teams play for any of these, drawn when the fight starts, never before
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789'; // no vowels, so no words; no lookalikes such as 0 and O
export const readCode = text => { const t = String(text || '').trim(), m = t.match(/[?&]room=([^&#\s]+)/i); const c = (m ? m[1] : t).toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z0-9]{5}$/.test(c) ? c : ''; };

/* Who fights for whom. teams: up to 8 of { flag, seats: [fighter or nothing, …] }. Computer fighters take the empty places in a country's team, and
   countries nobody is playing for fill the empty teams. pool: the flags to draw those from. Several teams of one country are told apart by a colour, the flag's own first: Nigeria Green, Nigeria Gold. Never White or Black, which could be read as being about people. */
export const TEAM_COLOURS = { Gold: '#f6c81f', Blue: '#2a5bc0', Red: '#d8343c', Purple: '#7b46c9', Orange: '#f07a1e', Green: '#0a8a4f', Silver: '#b9c4d0', Pink: '#ff6fae' };
const named = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b), h = 60 * (!d ? 0 : hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d); return d < .15 ? '' : h < 14 ? h < -60 ? 'Purple' : 'Red' : h < 36 ? 'Orange' : h < 68 ? 'Gold' : h < 170 ? 'Green' : h < 255 ? 'Blue' : 'Purple'; };
const OWN = Object.fromEntries(LIST.map(([id, , a, b]) => [id, [named(a), named(b)].filter(Boolean)]));
export const teamNames = flag => [...new Set([...(OWN[flag] || []), ...Object.keys(TEAM_COLOURS)])];
/* The colour names for a list of teams' flags, in order: '' where a country has one team only. */
export const tagsOf = flags => { const seen = {}; return flags.map(f => flags.filter(q => q === f).length > 1 ? teamNames(f)[seen[f] = (seen[f] ?? -1) + 1] : ''); };
export function fillTeams(teams, { pool, level, size = ROOM.squad, total = ROOM.squads, rng = Math.random }) {
  const used = new Set(teams.flatMap(t => [t.flag, ...t.seats.map(s => s?.flag)]).filter(Boolean)), left = pool.filter(f => !used.has(f)), all = teams.map(t => ({ ...t }));
  while (all.length < total) all.push({ flag: '', seats: [] }); for (const t of all) t.flag ||= left.splice(rng() * left.length | 0, 1)[0];
  const tags = tagsOf(all.map(t => t.flag));
  return all.flatMap((t, team) => { const tag = tags[team]; return Array.from({ length: Math.max(size, t.seats.length) }, (_, i) => ({ team, flag: t.flag, bot: level, ...(t.seats[i] || { cpu: 1 }), ...(tag ? { tag } : {}) })); });
}

export class Lobby {
  constructor({ rng = Math.random, first = '' } = {}) { this.rng = rng; this.first = first; this.t = 0; this.rooms = new Map(); this.players = new Map(); this.rallies = new Map(); this.n = 0; this.lately = []; }

  /* A code belongs to a rally room: it outlives one match, and can run several arenas at once when many friends arrive. */
  newCode() { let c; do c = this.first + Array.from({ length: 5 - this.first.length }, () => LETTERS[this.rng() * LETTERS.length | 0]).join(''); while (this.rallies.has(c)); return c; }
  create(code = this.newCode(), { fresh = false, band = 0 } = {}) {
    const r = { id: ++this.n, code, fresh, band, phase: 'gathering', startsAt: this.t + ROOM.gather, startedAt: 0, squads: Array.from({ length: ROOM.squads }, () => ({ flag: '', players: [], out: 0 })) };
    this.rooms.set(r.id, r); this.rallies.set(code, this.t); return r;
  }
  /* 0: too quiet to tell players apart. Otherwise 1 for the less strong half of those who came lately, and 2 for the stronger half. */
  band(skill) {
    const l = this.lately = this.lately.filter(e => this.t - e.t < ROOM.gather); if (skill === undefined) return 0; l.push({ t: this.t, skill }); if (l.length > 2000) l.splice(0, 1000);
    if (l.length < ROOM.busy * ROOM.size) return 0; const s = l.map(e => e.skill).sort((a, b) => a - b), mid = s[s.length >> 1]; return s[0] === s[s.length - 1] ? 0 : skill < mid ? 1 : 2;
  }
  count(r) { return r.squads.reduce((s, q) => s + q.players.length, 0); }
  open(r) { return r.phase === 'gathering' || r.phase === 'fighting' && this.t - r.startedAt < ROOM.late; }
  /* Anyone from anywhere can come in, and no country is chosen beforehand: an empty team is for whoever comes first. At most 3 players from one country,
     unless too few countries are playing [owner, Dec 29, 2026]: with fewer than `few` in the arena, a 4th player from a country starts a second team there, so real
     people meet instead of being spread over arenas full of computer fighters. `spare` teams always stay open for other countries. */
  seat(r, flag, friend) { // seats beside someone who sent an invite are kept for friends while the arena gathers
    const own = r.squads.find(q => q.flag === flag && (friend || !q.held || r.phase !== 'gathering') && q.players.length + q.out < ROOM.squad); if (own) return own;
    const free = r.squads.filter(q => !q.players.length && !q.out);
    if (this.extra(r, flag) && (new Set(r.squads.map(q => q.flag).filter(Boolean)).size >= ROOM.few || free.length <= ROOM.spare)) return; return free[0];
  }
  extra(r, flag) { const l = r.squads.filter(q => q.flag === flag); return l.length > 0 && l.every(q => q.players.length + q.out >= ROOM.squad || q.held); } // would they need another team of a country that is already there?
  /* Gathering arenas before running ones, then those where the country's cap holds, fullest first, so arenas fill up instead of spreading players thinly. */
  best(flag, ok = () => true, friend = false) {
    return [...this.rooms.values()].filter(r => ok(r) && this.open(r) && this.seat(r, flag, friend)).sort((a, b) => (a.phase === 'fighting') - (b.phase === 'fighting') || this.extra(a, flag) - this.extra(b, flag) || this.count(b) - this.count(a) || a.id - b.id)[0];
  }
  /* One way in. room: chosen from the list. code: from a link or typed. Neither: the best open arena, or a new one. */
  enter(id, { flag, room, code, avoid, fresh = false, skill } = {}) {
    let note = '', stay = '', r = this.rooms.get(room); const no = q => q.id === avoid || !!q.seen?.has(id); // seen: who has already been in that fight. Nobody gets a second set of hearts
    if (r) { stay = r.code; if (!this.open(r) || !this.seat(r, flag)) { r = null; note = 'full'; } }
    if (!r && (stay || code)) {
      const c = stay || readCode(code);
      if (c && this.rallies.has(c)) { stay = c; const was = [...this.rooms.values()].some(q => q.code === c && !no(q) && this.open(q)); r = this.best(flag, q => q.code === c && !no(q), true); if (!r) { r = this.create(c, { fresh }); if (was) note = 'full'; } }
      else note = 'closed';
    }
    if (!r) { const band = fresh ? 0 : this.band(skill); r = this.best(flag, q => !no(q) && q.fresh === fresh && (!q.band || !band || q.band === band)) || this.create(undefined, { fresh, band }); } this.leave(id);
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
