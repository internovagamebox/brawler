// What the match server and the phones say to each other. No drawing and no browser calls: both sides use this same file.
// Every number becomes a whole number, and only the difference from last time is sent. Both sides count timers down by themselves, so a timer is only sent when it was set again.
export const SEND = 3, TICK = 1 / 60; // a picture of the fight every 3 steps: 20 a second
/* p place or speed, a angle, t timer running down, u time running up, r a moment that is still to come, n number, f fine number, i whole number, s word, w who, b yes or no */
const SEEN = 'p:x,y,z,vx,vy,vz,bx,bh,bz a:yaw,from,byaw u:t,bu t:beastT,tideT,genieT,wetT,inv,hurtT,shieldT,surgeT,quickT,slotT,fistT,soarT,clipT,bladeT,burnT,iceT,shockT,flyT,t2 n:dmg,gauge,guard,store,dealt,shield,ct s:st,kind,set,weapon,blade,slot,el,sign,style,spirit,bst i:bhp,bstep,idx,back,sky,armed,uses,wings,step,roller,full,held,lives,kos,falls,shots,zip,spin,rage w:bon,aim,victim,juggle,comes,bowlBy,grab r:bowlT b:grounded,air,glide,pit,hid,glow o:move'.split(' ');
const MINE = 't:chainT,bufT,noAtk,dodgeCd,climbCd,byT,guardWait,zapCd,skyCd,iceCd,shockCd,trapT,storeT,coyote,lag,stun,glideT,signT,bendT,chaseT,comboT,freshT,keepT r:parry,parryCd,ripT,leftT,rollT,saveT f:blen,bent,gx,gz,tapT,padT,swapT,zk,zl,cx,cy,cz,cb,tx,tz,hideT i:bq,bhit,bheld,tried,grd,chain,jumps,leap,airDodge,airDone,thru,driven,swapId,hits,taps w:ripBy,hurtBy,by,chase s:buf'.split(' ');
const read = l => l.flatMap(g => { const [k, v] = g.split(':'); return v.split(',').map(n => [n, k]); });
export const PUBLIC = read(SEEN), OWN = read(MINE), SCALE = { p: 200, a: 5000, t: 480, u: 480, r: 480, n: 30, f: 1000 };
const { round, max, abs, PI } = Math, turn = a => a - 2 * PI * round(a / (2 * PI));

/* Words and moves are sent once in full, and by number after that. */
export class Table {
  constructor() { this.list = ['']; this.at = new Map([['', 0]]); this.seen = new WeakMap(); this.told = 1; }
  word(s) { let n = this.at.get(s); if (n === undefined) { n = this.list.length; this.list.push(s); this.at.set(s, n); } return n; }
  move(m) { if (!m) return 0; let n = this.seen.get(m); if (n === undefined) { n = this.word('{' + JSON.stringify(m).slice(1)); this.seen.set(m, n); } return n; }
  add(l) { this.list.push(...l.map(s => s[0] === '{' ? JSON.parse(s) : s)); }
}
export class Out {
  constructor() { this.b = new Uint8Array(4096); this.n = 0; }
  byte(v) { if (this.n + 12 > this.b.length) { const b = new Uint8Array(this.b.length * 2); b.set(this.b); this.b = b; } this.b[this.n++] = v; return this; }
  count(v) { while (v > 127) { this.byte(v % 128 + 128); v = Math.floor(v / 128); } return this.byte(v); }
  num(v) { return this.count(v < 0 ? -v * 2 - 1 : v * 2); }
  text(s) { const t = new TextEncoder().encode(s); this.count(t.length); for (const c of t) this.byte(c); return this; }
  add(o) { for (let i = 0; i < o.n; i++) this.byte(o.b[i]); return this; }
  done() { return this.b.slice(0, this.n); }
}
export class In {
  constructor(b) { this.b = new Uint8Array(b); this.n = 0; }
  get left() { return this.b.length - this.n; }
  byte() { if (this.n >= this.b.length) throw Error('short'); return this.b[this.n++]; }
  count() { let v = 0, k = 1, c; do { c = this.byte(); v += (c & 127) * k; k *= 128; } while (c > 127 && k < 2 ** 49); return v; }
  num() { const v = this.count(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  text() { const n = this.count(); if (n > this.left) throw Error('short'); const s = new TextDecoder().decode(this.b.subarray(this.n, this.n + n)); this.n += n; return s; }
}

/* One fighter as whole numbers. `now` is the arena's clock. */
function whole(f, [k, t], now, T) {
  const v = k === 'hits' ? f.hit?.size || 0 : f[k]; if (t === 's') return T.word(v || ''); if (t === 'o') return T.move(v); if (t === 'b') return v ? 1 : 0; if (t === 'w') return v === undefined ? -1 : v; if (!v) return 0;
  return t === 'i' ? round(v) : t === 't' ? round(max(0, v) * 480) : t === 'r' ? round(max(0, v - now) * 480) : round((t === 'a' ? turn(v) : v) * SCALE[t]);
}
/* Moves the last numbers on by n steps, as time does. Both sides do this, so it never has to be sent. */
export function pass(m, F, n) { for (let i = 0; i < F.length; i++) { const t = F[i][1]; if (t === 't' || t === 'r') m[i] = max(0, m[i] - 8 * n); else if (t === 'u') m[i] += 8 * n; } }
/* Writes what changed in fighter f since m, and brings m up to date. */
export function pack(o, f, F, m, now, T) {
  const bytes = Math.ceil(F.length / 8), mask = new Uint8Array(bytes), vals = []; let any = 0;
  for (let i = 0; i < F.length; i++) { const v = whole(f, F[i], now, T), d = v - m[i], t = F[i][1]; if (!d || (t === 't' || t === 'u' || t === 'r') && abs(d) <= 4 && !v === !m[i]) continue; mask[i >> 3] |= 1 << (i & 7); vals.push(d); m[i] = v; }
  for (let i = 0; i < bytes; i++) if (mask[i]) any |= 1 << i; o.count(any); for (const b of mask) if (b) o.byte(b); for (const v of vals) o.num(v);
}
/* The same for somebody who has nothing yet: all of m. */
export function whole_(o, m) { const bytes = Math.ceil(m.length / 8), mask = new Uint8Array(bytes); let any = 0; m.forEach((v, i) => { if (v) mask[i >> 3] |= 1 << (i & 7); }); for (let i = 0; i < bytes; i++) if (mask[i]) any |= 1 << i; o.count(any); for (const b of mask) if (b) o.byte(b); for (const v of m) if (v) o.num(v); }
export function unpack(q, F, m) { const bytes = Math.ceil(F.length / 8), any = q.count(), mask = []; for (let i = 0; i < bytes; i++) mask.push(Math.floor(any / 2 ** i) % 2 ? q.byte() : 0); for (let i = 0; i < F.length; i++) if (mask[i >> 3] >> (i & 7) & 1) m[i] += q.num(); }
/* Puts the numbers m, taken `late` steps ago, into fighter f. who: turns the server's numbering into this phone's. */
export function put(f, F, m, now, T, who, late = 0) {
  for (let i = 0; i < F.length; i++) {
    const [k, t] = F[i], v = m[i];
    f[k] = t === 's' ? T.list[v] ?? '' : t === 'o' ? v ? T.list[v] : null : t === 'b' ? v > 0 : t === 'w' ? who(v) : t === 't' ? max(0, v / 480 - late * TICK) : t === 'r' ? v ? now + v / 480 : 0 : t === 'u' ? v / 480 + late * TICK : t === 'i' ? v : v / SCALE[t];
  }
}

/* The arena itself: islands, things lying about, shots in the air, and what the arena throws at you. Each is sent whole when it changes in a way the phone can't foresee. */
const cut = v => typeof v === 'number' ? round(v * 1e3) / 1e3 : v instanceof Set ? undefined : Array.isArray(v) ? v.map(cut) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).flatMap(([k, q]) => { q = cut(q); return q === undefined ? [] : [[k, q]]; })) : v;
export function things(w) {
  const o = new Map(), add = (k, sig, v) => o.set(k, [String(sig), v]);
  add('m', [w.phase, w.over, w.winner, w.places, w.push], { phase: w.phase, over: w.over, winner: w.winner, places: w.places, push: w.push });
  w.isles.forEach((i, k) => add('i' + k, [i.state, round((i.r || 0) * 10)], { state: i.state, t: i.t || 0, r: i.r }));
  for (const i of w.items) add('o' + i.id, [i.kind, i.uses, i.not, i.drawn ? round(i.x * 3) + '/' + round(i.z * 3) : ''], i);
  for (const s of w.shots) add('s' + s.id, round(s.yaw * 12), s);
  const h = { storm: q => [q.n, q.broke], ram: q => [q.isle, q.side, q.n, !!q.out], slip: q => [q.kind, q.x, q.on], roll: q => q.t, vent: q => [q.isle, q.on], wyrm: q => [q.isle, q.n, !!q.out, q.lit] };
  for (const k in h) if (w[k]) add(k, h[k](w[k]), w[k]); return o;
}
export function news(w, old, all) { const now = things(w), o = {}; let n = 0; for (const [k, [s, v]] of now) if (all || old.get(k) !== s) { if (!all) old.set(k, s); o[k] = cut(v); n++; } if (!all) for (const k of old.keys()) if (!now.has(k)) { old.delete(k); o[k] = 0; n++; } return n ? o : null; }
export const tidy = e => cut(e.item ? { ...e, item: e.item } : e);
/* Phone side: put news in place, then let time run on it between two pieces of news. */
export function learn(w, o, { who, team }, clear) {
  if (clear) { w.items = []; w.shots = []; for (const k of ['storm', 'ram', 'slip', 'roll', 'vent', 'wyrm']) w[k] = null; }
  for (const k in o) {
    const v = o[k], n = +k.slice(1);
    if (k === 'm') { Object.assign(w, v, { winner: team(v.winner), places: v.places.map(team) }); }
    else if (k[0] === 'i' && n >= 0) Object.assign(w.isles[n], v);
    else if (k[0] === 'o' && n >= 0) { const at = w.items.findIndex(i => i.id === n); if (v && v.not >= 0) v.not = who(v.not); if (!v) { if (at >= 0) w.items.splice(at, 1); } else if (at >= 0) Object.assign(w.items[at], v); else w.items.push(v); }
    else if (k[0] === 's' && n >= 0) { const at = w.shots.findIndex(i => i.id === n); if (v) { v.by = who(v.by); v.on = who(v.on); } if (!v) { if (at >= 0) w.shots.splice(at, 1); } else if (at >= 0) Object.assign(w.shots[at], v); else w.shots.push(v); }
    else { w[k] = v || null; if (v && k !== 'storm') v.hit = new Set(); if (k === 'slip') for (const i of w.isles) i.pit = null; if (k === 'slip' && v?.kind === 'vault' && v.on) w.isles[v.isle].pit = { x: v.x, z: v.z, h: v.h }; }
  }
}
export function drift(w, S) {
  const D = TICK, { storm, ram, slip, vent, wyrm } = w;
  for (const i of w.isles) if (i.state === 'warn') i.t -= D;
  for (const i of w.items) if (i.wait > 0) i.wait -= D; else if (i.life > 0) i.life -= D;
  for (const s of w.shots) { const v = S.ORB[s.kind].speed; s.x += Math.sin(s.yaw) * v * D; s.z += Math.cos(s.yaw) * v * D; s.y += s.rise * D; }
  if (storm) { storm.t += D; for (const o of storm.stones) o.t -= D; storm.stones = storm.stones.filter(o => o.t > 0); }
  if (ram) { if (ram.out) ram.out += D; else ram.t += D; }
  if (slip) { slip.t += D; if (slip.kind === 'log') slip.a += S.logTurn(slip) * slip.side * D; const p = slip.kind === 'vault' && w.isles[slip.isle]; if (p?.pit && slip.t >= S.VAULT.warn + S.VAULT.open) p.pit = null; }
  if (vent) vent.t += D; if (wyrm) { if (wyrm.out) wyrm.out += D; else wyrm.t += D; }
}

/* What a thumb does in one step, in five bytes. */
const KEYS = ['light', 'heavy', 'charge', 'jump', 'hold', 'limit', 'guard', 'sign'];
export const press = i => ({ ...Object.fromEntries(KEYS.map(k => [k, i[k] ? 1 : 0])), mx: round((i.mx || 0) * 127) / 127, mz: round((i.mz || 0) * 127) / 127, target: i.target ?? -1 });
export function packInput(o, i, who) { o.byte(KEYS.reduce((a, k, n) => a | (i[k] ? 1 << n : 0), 0)).byte(round(i.mx * 127) + 127).byte(round(i.mz * 127) + 127).byte(who(i.target) + 1); }
export function readInput(q, n) { const b = q.byte(), mx = (q.byte() - 127) / 127, mz = (q.byte() - 127) / 127, target = q.byte() - 1, i = { mx: max(-1, Math.min(1, mx)), mz: max(-1, Math.min(1, mz)), target: target < n ? target : -1 }; KEYS.forEach((k, j) => i[k] = b >> j & 1); return i; }
