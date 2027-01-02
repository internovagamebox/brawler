// One arena: who is in it, the fight itself, and what each phone is told. It decides every hit; phones only send what the thumbs do.
// Nothing here belongs to one hosting company: worker.js runs it on Cloudflare and local.mjs on any computer.
import * as S from '../site/sim.js';
import { fillTeams, tagsOf, POOL, ROOM } from '../site/rooms.js';
import { SEATS, clean, sides, canStart, filled, isRoom, isMatch, isParty, nextMap, seatsOf, worldRules } from '../site/custom.js';
import { guest, change } from './guest.js';
import { SEND, Table, Out, In, PUBLIC, OWN, pack, whole_, pass, news, tidy, readInput } from '../site/wire.js';
export const RULE = { players: 2, count: 3, drop: 4.85, cover: 1.5, back: 12, talk: 90, late: 12, again: 18, wait: 600, slow: 12, tap: 6, played: 8, bot: 'normal', first: 'easy' };
/* players: real people in one arena. count: seconds before the fight. drop: everyone falls out of the sky first, and nothing moves until they have landed. cover: a silent phone's fighter is taken over by a bot after this. back: steps of history kept. late: a hit may land on where the rival stood up to this many steps ago (0.1 s to draw them, 0.1 s of travel). wait: an empty-handed waiting room closes after this. slow: a host's Start waits this long for phones still loading. tap: a frozen fighter's taps count this many steps apart at most, so a tapping program gets out no sooner than quick thumbs. played: seconds of moving or fighting before a win counts for a country, so a phone left lying there, or a program that only connects, wins it nothing (tests/cheat.mjs). */
const { min, max, ceil } = Math, MAPS = ['arena', 'arena', 'tower'], CAST = ['tarn', 'sable', 'rook', 'juno'];
const word = (v, ok, or) => typeof v === 'string' && ok.test(v) ? v : or;

export class Arena {
  constructor({ code, send, close, may = null, won = null, came = null, rng = Math.random }) { Object.assign(this, { code, send, close, may, won, came, rng, all: new Map(), phase: 'wait', n: 0, t: 0, owed: 0, w: null, idle: 0 }); }
  get here() { return [...this.all.values()].filter(p => p.conn); }
  get seats() { return this.rules ? seatsOf(this.code) : RULE.players; }
  /* Quick fight: the friend who made the link chooses whether the two fight each other or together [owner, Dec 29, 2026]. */
  get chooser() { return !this.rules && !this.teams && (this.here.find(p => p.key === this.first) || this.here[0]); }
  /* The room's owner decides. If they leave, the friend who has been here longest does, so nobody is stuck. */
  get host() { return this.rules && (this.here.find(p => p.key === this.owner) || this.here[0]); }
  get level() { return this.rules && this.rules.rivals !== 'none' ? this.rules.rivals : this.easy ? RULE.first : RULE.bot; }
  set(p) { return p.ready === this.n && (!this.rules || p.at === this.rules.map); }
  get busy() { return this.here.length > 0; }
  /* A Fight, booked by the doorman (match.js): who is coming, and for which country. Nobody else gets in, and whoever is late or lost is played by a computer until they are here.
     n is the place, so every phone shows the same one. */
  expect({ place = 0, teams = [], easy = 0 }) {
    this.n = place; this.easy = !!easy; this.teams = []; let id = 0;
    for (const t of teams.slice(0, ROOM.squads)) this.teams.push(t.players.slice(0, ROOM.squad).map(q => this.book(q, t.flag, id++)));
  }
  book(q, flag, id) { const p = { key: q.key, id, conn: null, flag, look: q.look, fit: q.fit, cape: q.cape, prize: q.prize || '', name: q.name || '', by: q.by || '', ready: -1, at: '', queue: [], held: null, quiet: 99, seq: 0, said: 0 }; this.all.set(p.key, p); return p; }
  /* Somebody new for a Fight that is already on: they take over a computer fighter, with the hearts and damage it has, in the first 45 seconds [owner, Dec 30, 2026]. Never a real person's.
     On their own country's team if it has a computer fighter; otherwise a team of computers fights for their country from now on. False: no place, or too late. beside: the friend they came to. */
  late(q) {
    if (!this.teams || this.over || this.all.has(q.key)) return false; const id = Math.max(-1, ...[...this.all.values()].map(p => p.id)) + 1;
    if (this.phase === 'wait') { let l = this.teams.find(l => l.some(p => p.key === q.beside) && l.length < ROOM.squad) || this.teams.find(l => l[0].flag === q.flag && l.length < ROOM.squad); if (!l) { if (this.teams.length >= ROOM.squads) return false; this.teams.push(l = []); } l.push(this.book(q, q.flag, id)); this.tell(); return true; }
    const w = this.w; if (this.phase !== 'fight' || w.t >= ROOM.late) return false;
    const mine = new Map([...this.all.values()].map(p => [p.seat, p])), T = Array.from({ length: Math.max(...this.crew.map(c => c.team)) + 1 }, (_, t) => { const l = w.f.filter(f => f.team === t); return { t, flag: this.crew[l[0].id].flag, real: l.filter(f => mine.has(f.id)), free: l.filter(f => !mine.has(f.id) && f.lives > 0) }; }).filter(t => t.free.length), hearts = t => t.free.reduce((n, f) => n + f.lives, 0);
    const own = T.filter(t => t.flag === q.flag), to = own.find(t => t.real.some(f => mine.get(f.id).key === q.beside)) || own.sort((a, b) => b.real.length - a.real.length)[0] || T.filter(t => !t.real.length).sort((a, b) => hearts(b) - hearts(a))[0]; if (!to) return false;
    const seat = to.free.sort((a, b) => b.lives - a.lives || a.dmg - b.dmg)[0].id, was = this.crew.map(c => JSON.stringify(c)); for (const c of this.crew) if (c.team === to.t) c.flag = q.flag;
    const { hero } = this.crew[seat]; this.crew[seat] = { team: to.t, flag: q.flag, bot: null, hero: q.look || hero, ...(q.fit ? { fit: q.fit } : {}), ...(q.cape ? { cape: q.cape } : {}), ...(q.prize ? { prize: q.prize } : {}), ...(q.name ? { name: q.name } : {}) };
    w.f[seat].sign = S.signOf(this.crew[seat].hero); w.f[seat].style = S.styleOf(this.crew[seat].hero);
    const flags = []; for (const c of this.crew) flags[c.team] = c.flag; const tags = tagsOf(flags); for (const c of this.crew) if (tags[c.team]) c.tag = tags[c.team]; else delete c.tag;
    Object.assign(this.book(q, q.flag, id), { seat, late: true, own: new Int32Array(OWN.length), last: 0, ack: 0, fresh: true, low: 99, lowT: 0, again: false });
    const s = JSON.stringify({ t: 'swap', crew: this.crew.map((c, i) => [i, c]).filter(([i, c]) => JSON.stringify(c) !== was[i]) }); for (const p of this.here) this.send(p.conn, s); return true;
  }
  /* Their phone is ready: they drop in beside their team, on solid ground, and nobody can hit them for a moment. */
  arrive(p, f) {
    p.late = false; const w = this.w; if (f.st === 'dead' || w.over) return; const keep = Object.fromEntries(['dmg', 'gauge', 'weapon', 'blade', 'uses', 'lives', 'kos', 'falls', 'dealt', 'el', 'shots', 'shield', 'store', 'wings'].map(k => [k, f[k]]));
    if (w.t > 1) { S.comeBack(w, f, true); Object.assign(f, keep); w.events.push({ type: 'spawn', id: f.id }); } f.inv = max(f.inv, S.RULES.spawnInv); f.easyT = w.t + S.GENTLE.time; w.events.push({ type: 'join', id: f.id });
  }

  /* A global Fight is won: one more for that country, if a real player of the winning team is still here and took part in it (ranks.js). */
  score() { const t = this.w.winner; if (this.won && this.here.some(p => this.crew[p.seat]?.team === t && p.acts >= RULE.played)) this.won(this.crew.find(c => c.team === t).flag); }

  /* Somebody who came by a friend's link has fought to the end and taken part: the friend is thanked (pals.js). */
  thank() { for (const p of this.here) if (p.by && p.acts >= RULE.played) { this.came?.(p.by, p.key); p.by = ''; } }

  /* ---------- who is here ---------- */
  hello(conn, m, sure) {
    const key = word(m.key, /^[\w-]{8,40}$/, ''); if (!key) return this.close(conn, 'hello'); let p = this.all.get(key); const own = isRoom(this.code); if (isMatch(this.code) && (!this.teams || !p)) { this.send(conn, JSON.stringify({ t: 'closed' })); return this.close(conn, 'closed'); }
    if (own && !this.rules) { if (!m.make) { this.send(conn, JSON.stringify({ t: 'closed' })); return this.close(conn, 'closed'); } if (this.may && !sure && !isParty(this.code)) return void this.may(m.k).catch(() => false).then(y => { if (conn.readyState > 1) return; if (y) return this.hello(conn, m, true); this.send(conn, JSON.stringify({ t: 'pass' })); this.close(conn, 'pass'); }); this.rules = clean(isParty(this.code) ? {} : m.make); this.owner = key; }
    if (!p) { if (this.all.size >= this.seats) { this.send(conn, JSON.stringify({ t: 'full' })); return this.close(conn, 'full'); } let id = 0; while ([...this.all.values()].some(q => q.id === id)) id++; p = { key, id }; this.all.set(key, p); this.first ||= key; }
    else if (p.conn && p.conn !== conn) { const old = p.conn; p.conn = null; this.send(old, JSON.stringify({ t: 'moved' })); this.close(old, 'moved'); }
    Object.assign(p, { conn, ...(this.teams ? {} : guest(m)), hold: 0, ready: -1, at: '', again: false, queue: [], held: null, fresh: true, quiet: p.late ? 99 : 0, /* a newcomer's fighter goes on by itself until their phone is ready */ seq: 0, said: 0 });
    this.tell(); if (this.phase === 'fight' && p.seat !== undefined) this.send(conn, this.go(p)); return p;
  }
  find(conn) { for (const p of this.all.values()) if (p.conn === conn) return p; }
  gone(conn) { const p = this.find(conn); if (!p) return; p.conn = null; p.quiet = 99; if (this.teams) return; if (this.phase !== 'fight' || p.seat === undefined) { this.all.delete(p.key); if (this.phase === 'count' && !(this.rules && canStart(this.rules, this.all.size))) this.phase = 'wait'; if (!this.rules || !canStart(this.rules, this.here.length)) this.wanted = 0; } this.tell(); }
  tell() { const s = JSON.stringify({ t: 'room', code: this.code, n: this.n, phase: this.phase, left: this.left || 0, ...(this.teams ? { match: 1 } : this.rules ? {} : { pals: this.pals ? 1 : 0, host: this.chooser?.id ?? -1 }), ...(this.rules ? { rules: this.rules, host: this.host?.id ?? -1, go: this.wanted ? 1 : 0 } : {}), players: [...this.all.values()].map(p => ({ id: p.id, flag: p.flag, look: p.look, fit: p.fit, ...(p.prize ? { prize: p.prize } : {}), ...(p.name ? { name: p.name } : {}), here: !!p.conn, ...(p.hold ? { hold: 1 } : {}), ...(this.rules ? { ok: this.set(p) } : {}) })) }); for (const p of this.here) this.send(p.conn, s.slice(0, -1) + `,"you":${p.id}}`); }

  message(conn, data) {
    const p = this.find(conn);
    if (typeof data === 'string') {
      if (data.length > 600) return this.close(conn, 'size'); let m; try { m = JSON.parse(data); } catch { return this.close(conn, 'talk'); } if (!m || typeof m !== 'object') return this.close(conn, 'talk');
      if (!p) return m.t === 'hi' ? void this.hello(conn, m) : this.close(conn, 'hello'); if (++p.said > RULE.talk) return this.close(conn, 'talk');
      if (m.t === 'ready' && m.n === this.n) { const was = this.set(p); p.ready = this.n; p.at = word(m.at, /^[a-z]{1,8}$/, ''); if (this.rules && !was && this.set(p)) this.tell(); }
      /* Choosing a fighter in the waiting room: a quick fight waits for them, a room waits as long as for a slow phone, and a big Fight goes on [owner, Dec 30, 2026]. */
      if (m.t === 'hold' && !this.teams && !p.hold && (this.phase === 'wait' || this.phase === 'count' && !this.rules)) { p.hold = 1; p.ready = -1; this.phase = 'wait'; this.left = 0; this.tell(); }
      if (m.t === 'look' && this.phase !== 'fight') { Object.assign(p, change(m), { hold: 0 }); this.tell(); }
      if (m.t === 'pals' && p === this.chooser && this.phase !== 'fight' && !!m.on !== !!this.pals) { this.pals = !!m.on; this.phase = 'wait'; this.left = 0; this.idle = 0; this.tell(); } // counts down afresh, so nobody is surprised
      if (this.rules && this.phase === 'wait' && p === this.host) { if (m.t === 'rules' && !isParty(this.code)) { this.rules = clean({ ...this.rules, ...(typeof m.rules === 'object' ? m.rules : {}) }); this.wanted = 0; this.idle = 0; this.tell(); } if (m.t === 'start' && !this.wanted && canStart(this.rules, this.here.length)) { this.wanted = 1; this.idle = 0; this.tell(); } } if (m.t === 'again') p.again = true; if (m.t === 'bye') { this.gone(conn); this.close(conn, 'bye'); if (this.phase === 'fight') { if (this.w?.f[p.seat]) this.w.f[p.seat].bot = this.level; this.all.delete(p.key); } } return;
    }
    if (!p || data.byteLength > 400 || ++p.said > RULE.talk) return this.close(conn, 'talk'); if (this.phase !== 'fight') return;
    try { const q = new In(data); if (q.byte() !== 2) return; const first = q.count(), view = q.count(), n = min(30, q.count()); for (let i = 0; i < n; i++) { const g = readInput(q, this.w.f.length); if (first + i > p.last) { p.last = first + i; g.seq = first + i; g.view = view + i; p.queue.push(g); } } p.quiet = 0; } catch { this.close(conn, 'talk'); }
  }

  /* ---------- the fight ---------- */
  begin() {
    this.wanted = 0; if (this.rules) return this.beginRoom(); this.phase = 'fight'; this.left = 0; const P = [...this.all.values()], map = MAPS[this.n % 3], pick = i => CAST[((i / ROOM.squad | 0) + i % ROOM.squad) % 4], crew = this.cast(this.teams ? this.teams.map(l => l.filter(p => this.all.has(p.key))).filter(l => l.length) : this.pals ? [P] : P.map(p => [p]), this.pals && !this.teams ? { total: ROOM.size + 1 - P.length } : {}, pick);
    const w = S.createWorld({ fighters: crew, map, tune: { ...S.DEFAULT_TUNE }, orbs: {}, rng: this.rng }); if (P[1] && !this.teams && !this.pals) this.neighbours(w, 0, 1); this.open(w, crew, P);
  }
  /* Every team fights for a country: its first friend's. Computer fighters fill the gaps, and the countries nobody plays for [owner, Dec 29, 2026]. */
  cast(teams, o, pick) {
    const mates = {}; return fillTeams(teams.map(l => ({ flag: l[0].flag, seats: l.map(p => ({ p, flag: p.flag, bot: null })) })), { pool: POOL, level: this.level, rng: this.rng, ...o }).map(({ p, ...c }, i, all) => { if (p) p.seat = i; const has = mates[c.team] ||= new Set(all.filter(q => q.team === c.team && q.p).map(q => q.p.look)); let hero = p?.look || pick(i); if (!p) { if (has.has(hero)) hero = CAST.find(k => !has.has(k)) || hero; has.add(hero); } /* nobody gets a computer team-mate who looks like them */ return { ...c, hero, ...(p?.fit ? { fit: p.fit } : {}), ...(p?.cape ? { cape: p.cape } : {}), ...(p?.prize ? { prize: p.prize } : {}), ...(p?.name ? { name: p.name } : {}) }; });
  }
  /* A custom room: the host's rules, and the friends in the squads those rules give them. */
  beginRoom() {
    this.phase = 'fight'; this.left = 0; const r = this.rules, P = [...this.all.values()], team = sides(r, P.length), alone = r.rivals === 'none', used = Math.max(...team) + 1, { size, total } = filled(r, used), pick = i => CAST[((i / size | 0) + i % size) % 4];
    const crew = this.cast(Array.from({ length: used }, (_, t) => P.filter((_, i) => team[i] === t)), alone ? { size: 0, total: used } : { level: r.rivals, size, total }, pick);
    this.open(S.createWorld({ fighters: crew, map: r.map === 'tower' ? 'tower' : 'arena', tune: { ...S.DEFAULT_TUNE }, ...worldRules(r, crew.length), near: Array.from({ length: used }, (_, t) => t), rng: this.rng }), crew, P);
  }
  open(w, crew, P) {
    this.w = w;
    Object.assign(this, { crew, hold: RULE.drop, T: new Table(), pub: w.f.map(() => new Int32Array(PUBLIC.length)), known: new Map(), tick: 0, evs: [], past: [], lag: new Map() });
    for (const p of P) Object.assign(p, { own: new Int32Array(OWN.length), queue: [], held: null, last: 0, ack: 0, fresh: true, low: 99, lowT: 0, again: false });
    w.late = f => (this.lag.get(f.id) || 0) * S.DT;
    w.seenAt = (f, e) => { const l = this.lag.get(f.id); return l ? this.past[(this.tick - l + RULE.back + 1) % (RULE.back + 1)]?.[e.id] || e : e; };
    for (const p of this.here) this.send(p.conn, this.go(p));
  }
  /* Two friends start on the same island, on opposite sides, so they meet. */
  neighbours(w, a, b) {
    const of = t => w.f.filter(f => f.team === t), mid = t => of(t)[0], me = mid(a), d = t => Math.hypot(mid(t).x - me.x, mid(t).z - me.z, (mid(t).y - me.y) * 3); let best = b; for (let t = 0; t < ROOM.squads; t++) if (t !== a && d(t) < d(best)) best = t; if (best === b) return;
    of(b).forEach((f, i) => { const o = of(best)[i]; for (const k of ['x', 'y', 'z', 'yaw']) [f[k], o[k]] = [o[k], f[k]]; }); [w.home[b], w.home[best]] = [w.home[best], w.home[b]];
  }
  go(p) { p.fresh = true; return JSON.stringify({ t: 'go', n: this.n, map: this.w.tall ? 'tower' : 'arena', pair: this.w.pair, you: p.seat, crew: this.crew, ...(this.rules ? { rules: this.rules } : {}), fall: this.hold, at: this.w.f.map(f => [f.x, f.y, f.z, f.yaw].map(v => Math.round(v * 1000) / 1000)) }); }
  /* The next thing this player's thumbs did. A late one repeats the last; when they pile up, two are joined so nobody falls behind. */
  input(p) {
    const Q = p.queue; p.low = min(p.low, Q.length); /* steps that always lie waiting are pure delay: two or more go soon, a single one a little later [Jan 1, 2027] */ if (++p.lowT > 60) { if ((p.low > 1 || p.low && (p.ones = (p.ones || 0) + 1) > 2) && Q.length > 1) { this.join(Q); p.ones = 0; } else if (!p.low) p.ones = 0; p.low = 99; p.lowT = 0; } while (Q.length > 12) this.join(Q);
    if (Q.length) { p.held = Q.shift(); p.ack = p.held.seq; this.lag.set(p.seat, max(0, min(RULE.late, this.tick - p.held.view))); return p.held; }
    return p.held ? { ...p.held, light: 0, heavy: 0, jump: 0, limit: 0, sign: 0 } : {};
  }
  join(Q) { const [a, b] = Q; for (const k of ['light', 'heavy', 'jump', 'limit', 'sign']) b[k] |= a[k]; Q.shift(); }
  step() {
    const w = this.w, inp = {}; this.tick++;
    for (const p of this.all.values()) { const f = w.f[p.seat]; if (!f) continue; p.quiet += S.DT; const away = !p.conn || p.quiet > RULE.cover; if (away !== !!f.bot) { f.bot = away ? this.level : null; if (!away) { p.queue.length = 0; if (p.late) this.arrive(p, f); } } if (!away) { const i = inp[p.seat] = { ...this.input(p) }, tap = i.light || i.heavy || i.jump || i.limit || i.sign; if (tap && (f.iceT > 0 || f.st === 'held')) { if (this.tick - (p.tapAt || -99) < RULE.tap) i.light = i.heavy = i.jump = i.limit = i.sign = 0; else p.tapAt = this.tick; } if (f.lives > 0 && (tap || i.charge || i.guard || Math.hypot(i.mx || 0, i.mz || 0) > .3)) p.acts = (p.acts || 0) + S.DT; } else { while (p.queue.length) p.ack = p.queue.shift().seq; this.lag.delete(p.seat); } }
    S.step(w, inp); this.past[this.tick % (RULE.back + 1)] = w.f.map(f => ({ x: f.x, y: f.y, z: f.z })); if (w.events.length) { this.evs.push(...w.events.map(tidy)); w.events.length = 0; }
    if (this.tick % SEND === 0) this.show();
  }
  show() {
    const w = this.w, T = this.T, all = new Out(), changed = news(w, this.known), P = this.here.filter(p => p.seat !== undefined), mine = new Map(); let whole = null, tail = null;
    w.f.forEach((f, i) => { pass(this.pub[i], PUBLIC, SEND); pack(all, f, PUBLIC, this.pub[i], w.t, T); });
    for (const p of this.all.values()) if (p.own) { const o = new Out(); pass(p.own, OWN, SEND); pack(o, w.f[p.seat], OWN, p.own, w.t, T); mine.set(p, o); }
    const words = T.list.slice(T.told); T.told = T.list.length; const text = JSON.stringify({ ...(words.length ? { s: words } : {}), ...(changed ? { w: changed } : {}), ...(this.evs.length ? { e: this.evs } : {}) }); this.evs = [];
    for (const p of P) {
      const o = new Out(); o.byte(1).byte(p.fresh ? 1 : 0).count(this.tick).count(p.ack);
      if (p.fresh) { p.fresh = false; whole_(o, p.own); if (!whole) { whole = new Out(); for (const m of this.pub) whole_(whole, m); tail = JSON.stringify({ s: T.list.slice(1), w: news(w, null, true) }); } o.add(whole).text(tail); }
      else o.add(mine.get(p)).add(all).text(text === '{}' ? '' : text);
      this.send(p.conn, o.done());
    }
  }

  /* Called often with the seconds that have gone by. */
  run(dt) {
    this.t += dt; if ((this.sec = (this.sec || 0) + dt) >= 1) { this.sec = 0; for (const p of this.all.values()) p.said = 0; }
    const P = this.here;
    if (this.phase === 'wait' && this.teams) { this.idle += dt; if (P.length && (P.length === this.all.size && P.every(p => p.ready === this.n) || this.idle > RULE.slow)) { this.idle = 0; this.begin(); } }
    else if (this.phase === 'wait') { this.idle += dt; if (this.wanted) this.wanted += dt; if (this.rules ? this.wanted && (P.every(p => this.set(p)) || this.wanted > RULE.slow) : P.length === RULE.players && P.every(p => p.ready === this.n)) { this.phase = 'count'; this.left = RULE.count; this.idle = 0; this.tell(); } else if (this.idle > RULE.wait) for (const p of P) { this.send(p.conn, JSON.stringify({ t: 'idle' })); this.close(p.conn, 'idle'); } }
    else if (this.phase === 'count') { const was = ceil(this.left); this.left -= dt; if (this.left <= 0) this.begin(); else if (ceil(this.left) !== was) this.tell(); }
    else if (this.phase === 'fight' && this.hold > 0) this.hold -= dt;
    else if (this.phase === 'fight') {
      this.owed = min(this.owed + dt, .25); while (this.owed >= S.DT && !this.over) { this.owed -= S.DT; this.step(); if (this.w.over) { this.over = 1; if (this.teams) this.score(); this.thank(); } }
      if (this.over) { this.over += dt; if (this.over < 2.5) { while (this.owed >= S.DT) { this.owed -= S.DT; this.step(); } } else if (this.over > RULE.again || P.every(p => p.again || p.seat === undefined)) { // on to the next arena
        if (this.teams) { this.phase = 'done'; for (const p of P) { this.send(p.conn, JSON.stringify({ t: 'done' })); this.close(p.conn, 'done'); } return; }
        for (const [k, p] of this.all) if (!p.conn) this.all.delete(k); else p.seat = undefined; this.w = null; this.over = 0; this.n++; if (isParty(this.code)) this.rules = { ...this.rules, map: nextMap(this.rules.map) }; this.phase = 'wait'; this.idle = 0; this.tell(); } }
    }
  }
}
