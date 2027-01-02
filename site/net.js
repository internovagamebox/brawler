// The phone's side of a match with real players. The server decides every hit. Your own fighter still answers at once: the phone works out its next steps itself,
// and when the server's answer comes it starts again from there and repeats the steps the server hasn't seen yet. Everyone else is drawn a moment late, so they move smoothly.
import * as S from './sim.js';
import { SEND, TICK, Table, Out, In, PUBLIC, OWN, unpack, pass, put, learn, drift, press, packInput } from './wire.js';
const KNOCK = ['light', 'heavy', 'jump', 'limit', 'sign', 'guard', 'charge']; // what is sent the moment it is pressed
const { round, min, max, abs, hypot, floor } = Math, AT = Object.fromEntries(PUBLIC.map(([k], i) => [k, i]));
/* What your phone shows and sounds by itself the moment you do it, so the server's copy is not played a second time. */
const MINE = new Set(['windup', 'limit', 'leap', 'save', 'jump', 'opener', 'tuck', 'dodge', 'glide', 'charge', 'charged', 'guard', 'swing', 'land', 'down', 'climb', 'pad', 'iceCrack', 'glow', 'vanish', 'appear', 'bend', 'toss', 'chase', 'flap', 'impale', 'summon', 'growl', 'gleam', 'pounce', 'swipe', 'well', 'brim', 'wish', 'aim', 'slam', 'boom', 'bless', 'lash', 'swell']);
export const LINE = { away: 20, slow: 180, ahead: 90 }; // seconds to find the way back; when the line counts as slow, in ms; steps the phone may run ahead of the server

export class Net {
  /* on: { room(r), go(crew, map, n), swap(list), lost(), back(), end(why) } */
  constructor({ url, key, hi, on }) { Object.assign(this, { url, key, hi, on, room: null, me: 0, playing: false, lag: 0, off: { x: 0, y: 0, z: 0 }, shut: false, lostAt: 0 }); this.open(); }
  open() {
    const ws = this.ws = new WebSocket(this.url); ws.binaryType = 'arraybuffer';
    ws.onopen = () => { if (ws === this.ws) ws.send(JSON.stringify({ t: 'hi', key: this.key, ...this.hi() })); };
    ws.onmessage = e => { if (ws !== this.ws) return; if (typeof e.data === 'string') this.note(JSON.parse(e.data)); else this.picture(e.data); };
    ws.onclose = () => { if (ws !== this.ws || this.shut) return; const now = performance.now(); if (!this.lostAt) { this.lostAt = now; this.on.lost(); } if (now - this.lostAt > LINE.away * 1000) return this.end('lost'); this.retry = setTimeout(() => this.open(), 700); };
  }
  end(why) { if (this.shut) return; this.shut = true; clearTimeout(this.retry); this.ws.onclose = null; this.ws.close(); this.playing = false; this.on.end(why); }
  close() { if (this.shut) return; this.say({ t: 'bye' }); this.shut = true; clearTimeout(this.retry); const ws = this.ws; setTimeout(() => ws.close(), 300); this.playing = false; }
  say(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  note(m) {
    if (this.lostAt) { this.lostAt = 0; this.on.back(); }
    if (['full', 'pass', 'moved', 'closed', 'idle', 'done'].includes(m.t)) return this.end(m.t);
    if (m.t === 'room') { this.room = m; this.on.room(m); }
    if (m.t === 'go') this.go(m); if (m.t === 'swap' && this.playing) { const l = m.crew.map(([i, c]) => [this.who(i), { ...c, team: this.team(c.team) }]); if (this.world) this.on.swap?.(l); else this.swaps.push(l); } // somebody new has joined
  }
  /* A fight begins, or goes on after a lost line. On every phone you are fighter 0 of squad 0, so fighter and squad numbers change places here. */
  go(m) {
    const team = m.crew[m.you].team, back = this.playing && this.n === m.n; this.me = m.you; this.who = i => i === m.you ? 0 : i === 0 ? m.you : i; this.team = t => t === team ? 0 : t === 0 ? team : t;
    const crew = m.crew.map((_, i) => { const c = m.crew[this.who(i)]; return { ...c, team: this.team(c.team), bot: i ? c.bot : null }; }); delete crew[0].hero; delete crew[0].fit;
    Object.assign(this, { fall: m.fall || 0, goAt: performance.now(), at: m.at || [], n: m.n, words: new Table(), pub: null, snaps: [], evs: [], wait: [], seq: 0, gone: 0, knock: 0, rush: false, batch: [], sent: new Map(), swaps: [], srv: 0, shake: 0, R: 0, ackd: 0, late: [] }); this.words.list = ['']; this.playing = true; if (!back) { this.world = null; this.on.go(crew, m.map, m.n, m.rules, m.pair); }
  }
  /* The game has built its world for this fight. */
  begin(w) { this.world = w; w.f.forEach((f, i) => { const a = this.at[this.who(i)]; if (a) [f.x, f.y, f.z, f.yaw] = a; }); w.solo = 0; w.items = []; w.shots = []; w.events.length = 0; this.off = { x: 0, y: 0, z: 0 }; if (this.late.length >= 200) { this.late = []; return this.ws.close(); } for (const b of this.late.splice(0)) this.picture(b); for (const l of this.swaps.splice(0)) this.on.swap?.(l); } // took too long to load: ask for the whole picture again

  /* ---------- a picture of the fight arrives ---------- */
  picture(data) {
    const w = this.world; if (!this.playing) return; if (!w) { if (this.late.length < 200) this.late.push(data); return; } if (w.over && this.done) return;
    const q = new In(data); if (q.byte() !== 1) return; const all = q.byte(), tick = q.count(), ack = q.count(), n = w.f.length;
    if (all) { this.pub = w.f.map(() => new Int32Array(PUBLIC.length)); this.own = new Int32Array(OWN.length); this.snaps = []; this.srv = 0; this.ackd = 0; } if (!this.pub) return;
    if (!all) pass(this.own, OWN, SEND); unpack(q, OWN, this.own); for (let i = 0; i < n; i++) { if (!all) pass(this.pub[i], PUBLIC, SEND); unpack(q, PUBLIC, this.pub[i]); }
    const t = q.text(), m = t ? JSON.parse(t) : {}; if (m.s) this.words.add(m.s); if (m.w) learn(w, m.w, this, all);
    const gap = tick - this.srv; if (!this.srv || abs(gap) > 20) { this.srv = tick; this.R = 0; } else { this.srv += gap * .1; this.shake = this.shake * .95 + abs(gap) * .05; }
    this.snaps.push({ tick, f: this.pub.map(a => a.slice()) }); if (this.snaps.length > 30) this.snaps.shift();
    for (const e of m.e || []) this.event(e, tick);
    for (const [s, at] of this.sent) { if (s > ack) break; this.sent.delete(s); if (s === ack || s > this.ackd) this.lag += (performance.now() - at - this.lag) * (this.lag ? .08 : 1); } this.ackd = ack;
    this.settle(tick, ack); if (w.over) this.done = true;
  }
  event(e, tick) {
    for (const k of ['id', 'by', 'on', 'via']) if (typeof e[k] === 'number' && e[k] >= 0) e[k] = this.who(e[k]); if (e.kind === 'bolt' && e.type === 'elem') e.from = this.who(e.from); if (e.who) e.who = e.who.map(this.who); if (e.team !== undefined) e.team = this.team(e.team);
    if (e.id === 0 && MINE.has(e.type)) return; if (e.type === 'cast') { const s = this.world.shots.find(q => q.id === e.shot.id); e.shot = s || e.shot; }
    if (e.id === undefined || e.id === 0 || e.by === 0) this.evs.push(e); else this.wait.push([tick, e]); // what you did or felt shows at once; the rest when that moment is drawn
  }
  /* Your own fighter: what the server says, then the steps it hasn't seen yet once more. */
  settle(tick, ack) {
    const w = this.world, f = w.f[0], was = { x: f.x, y: f.y, z: f.z, st: f.st }, now = tick * TICK; put(f, PUBLIC, this.pub[this.me], now, this.words, this.who); put(f, OWN, this.own, now, this.words, this.who);
    const n = f.hits; f.hit = { size: n, has: () => true, add() {} }; f.pit = f.pit ? S.isleAt(w, f.x, f.z, f.y).pit || null : null; w.t = now; while (this.batch.length && this.batch[0].seq <= ack) this.batch.shift();
    const e = w.events.length; for (const b of this.batch) { f.wind = b.wind; S.step(w, { 0: b.inp }); } w.events.length = e;
    const o = this.off, dx = was.x - f.x, dy = was.y - f.y, dz = was.z - f.z; if (hypot(dx, dy, dz) > 5 || was.st === 'dead' || f.st === 'dead') o.x = o.y = o.z = 0; else { o.x += dx; o.y += dy; o.z += dz; } this.slip = hypot(dx, dy, dz); this.from = was.st;
  }

  /* ---------- one step of your own fighter ---------- */
  tick(input) {
    const w = this.world, f = w.f[0]; if (!w || !this.pub || w.over) return; drift(w, S); if (this.batch.length >= LINE.ahead) return; // the line is gone: hold still
    const inp = press(input), b = { seq: ++this.seq, inp, wind: f.wind }; this.batch.push(b); if (this.ws.readyState === 1) this.sent.set(b.seq, performance.now()); S.step(w, { 0: { ...inp } });
    const n = KNOCK.reduce((a, k) => a | (inp[k] ? 1 << KNOCK.indexOf(k) : 0), 0); if (n & ~this.knock) this.rush = true; this.knock = n;
  }
  /* Once per drawn frame, after its steps. Movement goes out three steps at a time; a press or a block goes out at once. A slow phone, which works out several steps per picture, leaves none of them lying until the next one. */
  flush() { const left = this.seq - this.gone; if (left >= SEND || left && this.rush) this.send(); }
  send() { const l = this.batch.filter(b => b.seq > this.gone); this.rush = false; if (this.ws.readyState !== 1 || !l.length) return; this.gone = this.seq; const o = new Out(); o.byte(2).count(l[0].seq).count(max(0, round(this.R) - l.length + 1)).count(l.length); for (const b of l) packInput(o, b.inp, i => i < 0 ? -1 : this.who(i)); this.ws.send(o.done()); }

  /* ---------- everyone else, once per drawn frame ---------- */
  frame(dt) {
    const w = this.world; if (!w || !this.playing || !this.snaps?.length || w.over && this.done && !this.wait.length && this.evs.length === 0) return; this.srv += dt * 60;
    const last = this.snaps.at(-1).tick, want = this.srv - min(14, max(4, 3.5 + this.shake * 2.5)); this.R = this.R && abs(want - this.R) < 20 ? max(this.R, this.R + dt * 60 + (want - this.R) * .08) : want; const R = min(this.R, last + 2);
    let k = this.snaps.length - 1; while (k > 0 && this.snaps[k].tick > R) k--; const a = this.snaps[k], b = this.snaps[k + 1], q = b ? max(0, min(1, (R - a.tick) / (b.tick - a.tick))) : 0, late = max(0, R - a.tick), now = R * TICK;
    for (let i = 1; i < w.f.length; i++) {
      const f = w.f[i], s = this.who(i), A = a.f[s], B = b?.f[s]; put(f, PUBLIC, A, now, this.words, this.who, late); f.pit = f.pit ? S.isleAt(w, f.x, f.z, f.y).pit || null : null;
      if (B && hypot(B[AT.x] - A[AT.x], B[AT.z] - A[AT.z]) < 1400 && B[AT.lives] === A[AT.lives]) { f.x += (B[AT.x] - A[AT.x]) / 200 * q; f.y += (B[AT.y] - A[AT.y]) / 200 * q; f.z += (B[AT.z] - A[AT.z]) / 200 * q; f.yaw += S.wrap((B[AT.yaw] - A[AT.yaw]) / 5000) * q; }
      else if (!b && late < 3) { f.x += f.vx * late * TICK; f.z += f.vz * late * TICK; if (!f.grounded) f.y += f.vy * late * TICK; }
    }
    while (this.wait.length && this.wait[0][0] <= R) this.evs.push(this.wait.shift()[1]); if (this.evs.length) w.events.push(...this.evs.splice(0));
  }
  /* A correction slides in over a few frames instead of jumping. */
  ease(dt) { const o = this.off, k = Math.exp(-dt * 14); o.x *= k; o.y *= k; o.z *= k; }
  shift(M, s) { const o = this.off, w = this.world; if (!w || w.over) return; for (const p of [w.f[0]]) { p.x += o.x * s; p.y += o.y * s; p.z += o.z * s; } M[0].px += o.x * s; M[0].py += o.y * s; M[0].pz += o.z * s; if (s > 0) for (let i = 1; i < M.length; i++) { const f = w.f[i]; M[i].px = f.x; M[i].py = f.y; M[i].pz = f.z; } }
}

/* The wait for a Fight: the doorman on the server says who you are with, then where the fight is. on: { spot(m), meet(m), end(why) }
   A lost line comes back by itself to the same arena, as long as it is still filling. */
export class Queue {
  constructor({ url, key, code = '', hi, on }) { Object.assign(this, { url, key, code, hi, on, shut: false, tries: 0 }); this.open(); }
  open() {
    const ws = this.ws = new WebSocket(this.url); clearTimeout(this.slow); this.slow = setTimeout(() => ws.close(), 5000);
    ws.onopen = () => { if (ws === this.ws) ws.send(JSON.stringify({ t: 'hi', key: this.key, code: this.code, ...this.hi() })); };
    ws.onmessage = e => { if (ws !== this.ws || this.shut) return; const m = JSON.parse(e.data); clearTimeout(this.slow); if (m.t === 'spot') { this.tries = 0; this.code = m.code; this.on.spot(m); } else if (m.t === 'meet') { this.stop(); this.on.meet(m); } else if (m.t === 'moved') this.fail('moved'); else if (m.t === 'busy') { this.code = ''; ws.close(); } };
    ws.onclose = () => { if (ws !== this.ws || this.shut) return; clearTimeout(this.slow); if (++this.tries > 5) return this.fail('lost'); this.retry = setTimeout(() => this.open(), 700); };
  }
  say(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  share() { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'share' })); }
  fail(why) { this.stop(); this.on.end(why); }
  stop() { if (this.shut) return; this.shut = true; clearTimeout(this.retry); clearTimeout(this.slow); const ws = this.ws; if (ws.readyState === 1) ws.send('{"t":"bye"}'); ws.close(); }
}
