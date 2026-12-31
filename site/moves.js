// The preview of the five trial moves: a panel that plays each one from the side, and a practice with the real controls. The moves themselves are in sim.js.
import { Learn } from './learn.js'; import { SIGNS } from './sim.js';
const { sin, cos, tan, PI, max, min, hypot, random } = Math, OUT = PI / 4, EDGE = 9; // OUT: towards open sky, not the next island
const INFO = {
  rush: ['Running attack', 'Run, then tap Attack', 'Closes the gap and starts your combo. Miss, and you are open.'],
  trip: ['Low sweep', 'Hold back from a rival, tap Attack', 'Goes under a block and puts them on their back. A jump beats it.'],
  spike: ['Downward smash', 'Jump, then hold back and press Attack', 'Drives them straight down. Past the edge, there is no floor.'],
  counter: ['Counter', 'Block just before a hit lands, then tap Attack', 'No damage, they stagger, and you hit back. It also breaks a combo: press Block right after the third hit, not before.'],
  burst: ['Breakout', 'Block hits until you glow, then tap Attack', 'Sweeps everyone round you, then rises through them.'],
  grab: ['Grab and throw', 'Hold Block, then tap Attack', 'Takes hold of somebody who only blocks, leaps straight up and throws them into the ground. The stick picks which way they bounce. Held yourself? Tap fast to get loose.'],
  chase: ['Air chase', 'Land all five hits, then tap Jump as it flashes', 'Fly up after them, tap Attack for up to three hits, and slam them down. Chased yourself? Tap fast to get loose.'],
  sign: ['Signature move', 'Tap the coloured button', ''],
  bend: ['Bend your flight', 'Hold the stick to one side as you are thrown', 'Your path curves that way. Steer away from the nearest edge to live longer.'],
}, IDS = Object.keys(INFO), WEAPONS = { none: 'Hands', sword: 'Sword', hammer: 'Hammer', pike: 'Spear' };
const BASE = { comboT: 0, tried: 0, grd: 0, freshT: 0, keepT: 0, passT: -9, x: 0, y: 0, vx: 0, vy: 0, vz: 0, st: 'free', set: '', t: 0, stun: 0, grounded: true, inv: 0, gauge: 0, buf: '', bufT: 0, move: null, spin: 0, juggle: -1, idx: 0, chain: 0, chainT: 0, flyT: 0, air: 0, airDone: 0, glide: 0, glideT: 0, back: 0, ct: 0, full: 0, held: 0, jumps: 1, leap: 1, airDodge: 1, guard: 100, noAtk: 0, tripT: 0, lag: 0, hurtT: 0, lives: 3, store: 0, storeT: 0, parry: 0, parryCd: 0, ripT: 0, ripBy: -1, leftT: 0, prey: null, signT: 0, grab: -1, taps: 0, noGrab: 0, chase: -1, chaseT: 0, bendT: 0, bent: 0, juggleT: 0, swapT: 0, wings: 0 };
/* Puts both fighters on their marks for a move. Distances run along one line, from inside the arena towards the edge. */
function marks(w, M, id, weapon, watch) {
  const [a, b, ...more] = w.f, over = id === 'spike' && watch, q = over ? OUT : 0, at = d => ({ x: sin(q) * d, z: cos(q) * d }), [p, r] = id === 'rush' ? [-5, watch ? 1.2 : 3.2] : id === 'trip' || id === 'counter' ? [-.75, .75] : id === 'burst' ? [0, 1.45] : id === 'grab' || id === 'chase' ? [-.7, .75] : id === 'sign' ? w.f[0].sign === 'slam' ? [-.9, 1] : [-2.6, 1.4] : id === 'bend' ? [-1, 1.4] : watch ? [6.4, EDGE + 1.7] : [-.9, .9];
  w.weaponT = w.powerT = 1e9; w.items.length = 0; Object.assign(a, BASE, at(p), { yaw: q, dmg: 0, weapon, uses: 99, bot: null }); Object.assign(b, BASE, at(r), { yaw: q + PI, weapon: 'none', dmg: id === 'spike' ? 70 : 25, bot: null }); if (id === 'bend') { a.dmg = 90; b.sign = 'dash'; }
  more.forEach((f, i) => id === 'burst' ? Object.assign(f, BASE, { x: i ? 1.75 : -1.75, z: i && watch ? -.5 : .55, yaw: i ? -PI / 2 : PI / 2, weapon: 'none', dmg: 25, bot: null }) : Object.assign(f, BASE, { st: 'dead', lives: 0, x: 0, z: -60, bot: null }));
  if (over) Object.assign(b, { y: -1.4, vy: 14, grounded: false, jumps: 0, leap: 0, airDodge: 0 });
  w.f.forEach((f, i) => { const v = M[i]; v.px = v.x = f.x; v.py = v.y = f.y; v.pz = v.z = f.z; v.hold = 0; v.yaw = f.yaw; }); return q;
}
/* In the practice the rival stands on the ground, so the smash comes down on them [owner, Dec 30, 2026]. */
const CSS = `#mv{--end:12px;--arrow:polygon(var(--end) 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,var(--end) 100%,0 50%);--seg:polygon(0 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,0 100%,var(--end) 50%);--white:linear-gradient(#fff,#f7fafc 47%,#e4ebf2 53%,#f4f7fa);--gold:linear-gradient(90deg,#ffc400,#ffdf2b 45%,#ffee7a);position:absolute;left:0;right:0;bottom:0;z-index:4;color:#27313d;background:repeating-conic-gradient(#ffffff4d 0 25%,#c6d6e54d 0 50%) 0 0/110px 110px,#e6eff7f2;padding:14px calc(14px + var(--r)) calc(14px + var(--b)) calc(14px + var(--l));display:grid;gap:10px;touch-action:manipulation}
#mv[hidden],#mvT[hidden]{display:none}#mv>*{width:100%;max-width:620px;margin:0 auto}#mv button{min-height:46px;clip-path:var(--arrow);background:var(--white);color:#27313d;font:700 14px/1.15 Rubik,system-ui,sans-serif;padding:0 15px}#mv button:focus-visible{outline:0;background:#ffe98a}#mv [aria-pressed=true]{background:var(--gold)}
#mv .m{display:grid;grid-template-columns:1fr 1fr;gap:6px;filter:drop-shadow(0 2px 3px #17304a40)}#mv .m button{clip-path:polygon(0 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,0 100%);text-align:left;padding:4px 18px 4px 14px;min-height:48px;font:400 18px/1.05 "Lilita One",Rubik,sans-serif}#mv .m button:last-child:nth-child(odd){grid-column:span 2}
#mv p{margin:0;font:500 14px/1.35 Rubik,system-ui,sans-serif;min-height:59px;padding:0 4px}#mv p b{display:block;font-weight:700;margin-bottom:2px}#mv .w{display:grid;grid-template-columns:repeat(5,1fr);filter:drop-shadow(0 2px 3px #17304a40)}#mv .w button{clip-path:var(--seg);margin-right:-5px;padding:0 10px}
#mv .g{display:grid;grid-template-columns:1.5fr 1fr;gap:8px;filter:drop-shadow(0 3px 4px #17304a4d)}#mv .g #mvGo{background:var(--gold);font:400 22px "Lilita One",Rubik,sans-serif;min-height:54px}
#mvT{position:absolute;left:calc(16px + var(--l));top:calc(12px + var(--t));z-index:3;color:#fff;pointer-events:none;-webkit-text-stroke:4px #1d2b45;paint-order:stroke fill;margin:0;font-size:28px}
@media(max-height:520px) and (min-aspect-ratio:13/10){#mv{left:auto;top:0;width:min(52%,450px);align-content:center;gap:7px;overflow:auto}#mv .m{grid-template-columns:repeat(3,1fr)}#mv .m button{min-height:46px;font-size:15px;padding:4px 14px 4px 11px}#mv .m button:last-child:nth-child(odd){grid-column:auto}#mv p{font-size:13px;min-height:55px}#mv .g #mvGo{min-height:48px}}@media(max-width:380px){#mv .m button{font-size:16px;padding-left:11px}#mv .w button{font-size:12.5px;padding:0 6px}}`;
export class Moves {
  constructor(o) {
    Object.assign(this, o); this.id = 'rush'; this.weapon = 'none'; this.speed = 1; this.yaw = 0; this.look = null; const st = document.createElement('style'), box = this.box = document.createElement('div'), top = this.top = document.createElement('h1'); st.textContent = CSS; top.id = 'mvT'; top.textContent = 'More moves'; box.id = 'mv';
    box.innerHTML = `<div class="m" role="group" aria-label="Move">${IDS.map(k => `<button data-m="${k}">${INFO[k][0]}</button>`).join('')}</div><p id="mvP" role="status"></p><div class="w">${Object.entries(WEAPONS).map(([k, n]) => `<button data-w="${k}">${n}</button>`).join('')}<button id="mvS">Slow</button></div><div class="g"><button id="mvGo">Try it</button><button id="mvF">Free fight</button></div>`;
    document.head.append(st); document.body.append(top, box); const $ = i => document.getElementById(i);
    box.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.audioOn(); if (b.dataset.m) { this.id = b.dataset.m; this.look = null; this.reset(this.w, this.M); } else if (b.dataset.w) { this.weapon = b.dataset.w; this.reset(this.w, this.M); } else if (b.id === 'mvS') this.speed = this.speed < 1 ? 1 : .3; else if (b.id === 'mvF') return this.spar(); else { this.open(false); return this.go(IDS.indexOf(this.id)); } this.draw(); }; this.$ = $;
  }
  open(on) { this.box.hidden = this.top.hidden = !on; if (on) { this.look = null; this.draw(); } }
  draw() { for (const b of this.box.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === this.id); for (const b of this.box.querySelectorAll('[data-w]')) b.setAttribute('aria-pressed', b.dataset.w === this.weapon); this.$('mvS').setAttribute('aria-pressed', this.speed < 1); this.$('mvP').innerHTML = `<b>${INFO[this.id][1]}</b>${this.id === 'sign' ? (s => `${s.name}. ${s.text} Every fighter has a different one.`)(SIGNS[this.w?.f[0].sign || 'dash']) : INFO[this.id][2]}`; }
  reset(w, M) { this.w = w; this.M = M; this.n = -30; this.at = 0; this.dir = marks(w, M, this.id, this.weapon, true); }
  /* what the hands would be doing, one step at a time */
  input(w) {
    const [a, b] = w.f, n = this.n++, o = { mx: 0, mz: 0, target: 1 }, go = k => { o.mx = sin(this.dir) * k; o.mz = cos(this.dir) * k; }; a.uses = 99; w.weaponT = w.powerT = 1e9; if (n < 0) { if (this.id === 'spike') Object.assign(b, { y: -1.4, vy: 14 }); return o; } const tap = k => { if (n === k) o.light = 1; };
    if (this.id === 'rush') { if (n < 30) go(1); if (n >= 22 && (n - 22) % 6 === 0 && !this.fin) o.light = 1; if (n === 0) this.fin = 0; if (a.idx === 4) this.fin = 1; if (n > 210) this.reset(w, this.M); }
    if (this.id === 'trip') { tap(0); tap(12); if (n >= 40 && n < 58) go(-1); tap(42); if (n > 150) this.reset(w, this.M); }
    if (this.id === 'spike') { if (n < 14) go(1); if (n === 8) o.jump = 1; if (n >= 17 && n < 34) go(-1); tap(18); if (n > 38) go(-1); if (n > 38 && !a.grounded && a.vy < -3 && (a.jumps || a.leap) && n % 9 === 0) o.jump = 1; if (n > 135) this.reset(w, this.M); }
    if (this.id === 'counter') { if (n >= 27) o.guard = 1; if (n > 62) o.guard = 0; tap(46); if (n > 125) this.reset(w, this.M); }
    if (this.id === 'burst') { if (n === 0) a.store = 90; a.guard = 100; if (!this.at) o.guard = 1; if (a.store >= 100 && !this.at) this.at = n + 26; if (this.at && this.at === n) { o.light = 1; o.guard = 1; } if (this.at && n < this.at) o.guard = 1; if (n > (this.at || 240) + 110) this.reset(w, this.M); }
    if (this.id === 'grab') { if (n < 34) o.guard = 1; tap(24); if (n === 24) o.guard = 1; if (n > 34) { o.mx = sin(this.dir - 1.2); o.mz = cos(this.dir - 1.2); } if (n > 150) this.reset(w, this.M); }
    if (this.id === 'chase') { if (n === 0) this.fin = 0; if (a.chaseT > 0 && !this.fin) this.fin = n; if (!this.fin && n % 6 === 0 || a.st === 'chase' && n % 6 === 0) o.light = 1; if (this.fin && n === this.fin + 14) o.jump = 1; if (n > 210) this.reset(w, this.M); }
    if (this.id === 'sign') { if (n === 4) o.sign = 1; if (n > 130) this.reset(w, this.M); }
    if (this.id === 'bend') { if (n > 20) { o.mx = sin(this.dir + PI / 2); o.mz = cos(this.dir + PI / 2); } if (a.st === 'free' && n > 60) o.mx = o.mz = 0; if (n <= 34 && a.st === 'free') o.mx = o.mz = 0; if (n > 140) this.reset(w, this.M); }
    return o;
  }
  rival() {
    if (this.id === 'grab') return { guard: this.n < 40 ? 1 : 0, target: 0 }; if (this.id === 'bend') return { sign: this.n === 9 ? 1 : 0, target: 0 }; if (this.id === 'counter') return { heavy: this.n === 9 ? 1 : 0, target: 0 }; if (this.id === 'burst') return { light: this.n > 4 && !this.at && this.n % 6 === 0 ? 1 : 0, target: 0 };
    return this.id === 'trip' && this.n < 60 ? { guard: 1, target: 0 } : {}; }
  camera(cam, M, dt, shake) {
    const W = innerWidth, H = innerHeight, r = this.box.getBoundingClientRect(), side = r.width < W * .6, fw = side ? W - r.width : W, fh = side ? H : H - r.height, [a, b] = M, q = this.dir, wide = this.id === 'rush' ? 5.4 : this.id === 'burst' ? 6 : this.id === 'spike' ? 6 : 3.6; cam.fov = 42;
    const k = 2 * tan(cam.fov * PI / 360), along = v => v.x * sin(q) + v.z * cos(q), mid = this.id === 'spike' ? EDGE + .1 : max(-3.4, min((along(a) + along(b)) / 2, 6)), dist = max((this.id === 'spike' ? 6.4 : this.id === 'burst' ? 5 : 3.9) / (k * fh / H), wide / (k * fw / H)), turn = q + (this.id === 'spike' ? 1.35 : 1.15), h = this.id === 'spike' ? 1.5 : 1.45, s = this.calm ? 0 : shake * shake * 1.2, p = [sin(q) * mid, h, cos(q) * mid];
    if (!this.look) this.look = p; const e = 1 - Math.exp(-7 * dt), l = this.look = this.look.map((v, i) => v + (p[i] - v) * e), c = cos(.15) * dist; this.yaw = turn;
    cam.position.set(l[0] - sin(turn) * c + (random() - .5) * s, l[1] + sin(.15) * dist + (random() - .5) * s, l[2] - cos(turn) * c); cam.lookAt(l[0], l[1], l[2]); cam.setViewOffset(W, H, side ? r.width / 2 : 0, side ? 0 : r.height / 2, W, H); cam.updateProjectionMatrix();
  }
}
/* The practice: the game's own lesson, with these five moves. A few good ones each and the next comes. */
const STEPS = [
  { id: 'rush', name: 'Running attack', on: ['bA', 'stick'], how: 'tap', n: 3, pad: 'Run at them, tap', key: 'Run at them, tap A', caps: ['↑', 'A'] },
  { id: 'trip', name: 'Low sweep', on: ['bA', 'stick'], how: 'tap', n: 3, pad: 'Hold back, tap Attack', key: 'Hold ↓, tap A', caps: ['↓', 'A'] },
  { id: 'spike', name: 'Downward smash', on: ['bJ', 'bA', 'stick'], how: 'hold', n: 3, pad: 'Jump, hold back + Attack', key: 'Jump, hold ↓ + A', caps: ['Space', '↓', 'A'] },
  { id: 'counter', name: 'Counter', on: ['bG', 'bA'], how: 'tap', n: 3, pad: 'Block as the fist comes', key: 'S as the fist comes', caps: ['S', 'A'] },
  { id: 'burst', name: 'Breakout', on: ['bG', 'bA'], how: 'hold', n: 2, pad: 'Hold Block until you glow', key: 'Hold S until you glow', caps: ['S', 'A'] },
  { id: 'grab', name: 'Grab and throw', on: ['bG', 'bA'], how: 'hold', n: 3, pad: 'Hold Block, tap Attack', key: 'Hold S, tap A', caps: ['S', 'A'] },
  { id: 'chase', name: 'Air chase', on: ['bA', 'bJ'], how: 'tap', n: 2, pad: 'Five hits, then tap Jump', key: 'Five hits, then Space', caps: ['A', 'Space'] },
  { id: 'sign', name: 'Signature move', on: ['bS'], how: 'tap', n: 3, pad: 'Tap the coloured button', key: 'Press W', caps: ['W'] },
  { id: 'bend', name: 'Bend your flight', on: ['stick'], how: 'drag', n: 2, pad: 'Stick to one side as you fly', key: 'Hold ← or → as you fly', caps: ['←', '→'] },
];
export class Practice extends Learn {
  constructor(o) { super({ steps: STEPS, outro: 'Try them in a real fight.', ...o }); }
  place() { const w = this.world(); this.n = this.won = this.wait = this.t = 0; this.back = 0; this.tip = ''; this.hud.dataset.step = this.step.id; this.stand(w); this.beat = -70; this.draw(); }
  pick() { const a = this.world().f[0]; if (this.step.id === 'spike') return a.grounded ? 0 : 1; if (this.step.id === 'chase') return a.chaseT > 0 && a.st !== 'chase' ? 1 : 0; return this.ready(a) ? 1 : 0; }
  ready(a) { return this.step.id === 'counter' && a.ripT > this.world().t || this.step.id === 'burst' && a.store >= 100; }
  say(t) { if (t !== this.tip) { this.tip = t; this.draw(); } }
  stand(w) { this.back = 0; this.beat = 0; this.tip = ''; this.draw(); this.face(marks(w, this.M, this.step.id, this.weapon, false)); }
  rival() { const id = this.step.id; if (this.back || this.won) return {}; if (id === 'counter') { const go = this.beat % 130 < 60 && this.reach(1); if (go) return go; const t = this.beat; this.beat += 1; return { heavy: t % 130 === 60 ? 1 : 0, target: 0 }; } if (id === 'bend') { const go = this.beat % 130 < 60 && this.reach(1); if (go) return go; const t = this.beat; this.beat += 1; this.world().f[1].signT = 0; return { sign: t % 130 === 60 ? 1 : 0, target: 0 }; } return (id === 'trip' || id === 'grab') && !this.won ? { guard: 1, target: 0 } : {}; }
  /* Breakout: all three walk in and take turns. Quick while you block, slow while you don't, so there is always time to raise it */
  rivals() {
    if (this.step.id !== 'burst') return super.rivals(); const a = this.world().f[0], o = {}; if (this.back || this.won) return o; const t = this.beat++, quick = a.st === 'guard', turn = 1 + (t / 36 | 0) % 3;
    for (let i = 1; i < 4; i++) o[i] = this.reach(i) || { light: t > 40 && i === turn && a.store < 100 && t % (quick ? 9 : 36) === 0 ? 1 : 0, target: 0 }; return o;
  }
  fight() { this.spar(); }
  event(e) {
    if (e.type === 'spawn') { if (!this.end) this.stand(this.world()); return; } if (this.won || this.end) return; const id = this.step.id; if (id === 'counter' && e.type === 'block' && e.id === 0) this.say('Too early. Wait for the fist'); if (id === 'counter' && e.type === 'hit' && e.id === 0) { this.say('Too late. A bit sooner'); this.back = 1.5; } if (id === 'burst' && e.type === 'hit' && e.id === 0) this.say('Keep holding Block'); if (id === 'bend' && e.type === 'bend' && e.id === 0) { this.back = 1.5; this.count(this.n + 1); } if (e.by !== 0) return;
    const a_ = this.world().f[0], m = a_.move; if (e.type === 'hit' && (this.step.id === 'rush' && m?.rush || this.step.id === 'trip' && m?.trip || this.step.id === 'spike' && m?.spike || id === 'counter' && a_.set === 'heavy' && a_.kind === 'fin' || id === 'burst' && m?.burst === 2 && !this.back || id === 'grab' && e.kind === 'throw' || id === 'chase' && e.kind === 'chase' || id === 'sign' && e.kind === 'sign' && !this.back)) { this.world().f[1].wings = 0; this.back = this.step.id === 'rush' ? 1.5 : 1.35; this.count(this.n + 1); }
  }
  tick(dt) {
    if (this.end) return; const w = this.world(), [a] = w.f; a.uses = 99; if (this.step.id === 'counter' || this.step.id === 'burst') { a.guard = 100; a.dmg = 0; if (this.ready(a)) this.say(this.pad() ? 'Now tap Attack' : 'Now tap A'); else if (/^Now/.test(this.tip)) this.say(''); } if (this.step.id === 'sign') a.signT = min(a.signT, 1.5); if (this.step.id === 'bend') a.dmg = a.st === 'free' ? 90 : a.dmg; this.t += dt; if (this.won) { if ((this.won -= dt) <= 0) this.next(); return; }
    if (this.back && (this.back -= dt) <= 0) this.stand(w); else if (!this.back && this.step.id === 'rush' && a.grounded && a.st === 'free' && hypot(a.x - w.f[1].x, a.z - w.f[1].z) < 2.2 && (this.wait += dt) > 1.6) { this.wait = 0; this.stand(w); } // too close to run: back to the mark
    this.point();
  }
}
