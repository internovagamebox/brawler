// The preview of the ten-hit Limit Breaks: watch each style from close by, against one rival or a crowd, then use it with the real controls. The moves are in sim.js (TEN).
const { sin, cos, tan, PI, max, min, random } = Math;
const SETS = {
  none: ['Hands', ['Jab', 'Cross', 'Body blow', 'High kick', 'Back kick', 'Knee lift', 'Jab', 'Cross', 'Axe kick', 'Fireball']],
  sword: ['Sword', ['Slash', 'Slash', 'Spin cut', 'Rising cut', 'Wide cut', 'Thrust', 'Slash', 'Slash', 'Double spin', 'Lightning']],
  hammer: ['Hammer', ['Swing', 'Back swing', 'Ground pound', 'Upswing', 'Overhead', 'Full spin', 'Spin', 'Spin', 'Launch', 'Eruption']],
  pike: ['Spear', ['Jab', 'Thrust', 'Low spin', 'Heave', 'Backhand', 'Dash', 'Jab', 'Jab', 'Drive', 'Spear throw']],
  gun: ['Stun gun', ['Laser', 'Laser', 'Laser', 'Power shot', 'Laser', 'Laser', 'Laser', 'Power shot', 'Power shot', 'Lightning dome']],
}, KINDS = Object.keys(SETS);
const BASE = { x: 0, y: 0, vx: 0, vy: 0, vz: 0, st: 'free', set: '', t: 0, stun: 0, grounded: true, inv: 0, gauge: 0, buf: '', bufT: 0, move: null, kind: '', spin: 0, juggle: -1, idx: 0, chain: 0, chainT: 0, flyT: 0, air: 0, airDone: 0, glide: 0, glideT: 0, back: 0, ct: 0, full: 0, held: 0, jumps: 1, leap: 1, airDodge: 1, guard: 100, noAtk: 0, lag: 0, hurtT: 0, lives: 3, store: 0, victim: -1, step: 0, wings: 0, driven: 0, coyote: 0 };
const CROWD = [[0, 1.0], [1.7, 1.9], [-1.8, 1.7], [.7, 3.0], [-3.3, 3.6]];
const CSS = `#lm{--end:11px;--arrow:polygon(var(--end) 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,var(--end) 100%,0 50%);--seg:polygon(0 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,0 100%,var(--end) 50%);--white:linear-gradient(#fff,#f7fafc 47%,#e4ebf2 53%,#f4f7fa);--gold:linear-gradient(90deg,#ffc400,#ffdf2b 45%,#ffee7a);position:absolute;left:0;right:0;bottom:0;z-index:4;color:#27313d;background:repeating-conic-gradient(#ffffff4d 0 25%,#c6d6e54d 0 50%) 0 0/110px 110px,#e6eff7f2;padding:12px calc(14px + var(--r)) calc(12px + var(--b)) calc(14px + var(--l));display:grid;gap:9px;touch-action:manipulation}
#lm[hidden],#lmT[hidden],#lmB[hidden]{display:none}#lm>*{width:100%;max-width:640px;margin:0 auto;filter:drop-shadow(0 2px 3px #17304a40)}#lm button{min-height:46px;clip-path:var(--arrow);background:var(--white);color:#27313d;font:700 14px/1.15 Rubik,system-ui,sans-serif;padding:0 14px}#lm button:focus-visible{outline:0;background:#ffe98a}#lm [aria-pressed=true]{background:var(--gold)}
#lm .w{display:grid;grid-template-columns:repeat(5,1fr)}#lm .w button{clip-path:var(--seg);margin-right:-5px;padding:0 9px}
#lm ol{list-style:none;padding:0;display:grid;grid-template-columns:repeat(5,1fr);row-gap:4px}#lm li{clip-path:var(--seg);margin-right:-5px;background:#ffffffb3;padding:3px 11px 4px 13px;text-align:center;font:500 12px/1.08 Rubik,system-ui,sans-serif;min-height:40px;display:grid;place-content:center}#lm li.did{background:#ffeeb0}#lm li.on{background:linear-gradient(#ffb300,#ffcb1f)}#lm li:last-child{font-weight:700}#lm li:last-child.on,#lm li:last-child.did{background:linear-gradient(#e2321c,#ff6a2a);color:#fff}
#lm .c{display:grid;grid-template-columns:1fr 1fr auto;gap:7px}#lm .g{display:grid;grid-template-columns:1.5fr 1fr;gap:8px}#lm .g #lmGo{background:var(--gold);font:400 21px "Lilita One",Rubik,sans-serif;min-height:52px}
#lmT{position:absolute;left:calc(16px + var(--l));top:calc(12px + var(--t));z-index:3;color:#fff;pointer-events:none;-webkit-text-stroke:4px #1d2b45;paint-order:stroke fill}#lmT h1{margin:0;font-size:28px}#lmT p{margin:3px 0 0;font:700 16px Rubik,system-ui,sans-serif;min-height:20px}
#lmB{position:absolute;z-index:6;left:57%;top:calc(10px + var(--t));transform:translateX(-50%);display:flex;gap:6px;pointer-events:auto;touch-action:manipulation}#lmB button{min-width:44px;min-height:44px;padding:0 13px;border-radius:12px;background:#fffdf6;color:#27313d;font:700 14px Rubik,system-ui,sans-serif;box-shadow:0 3px 0 #b9a77a,0 5px 9px #0b0a1666;white-space:nowrap}#lmB button:focus-visible{outline:3px solid #ffdf2b}.tall #lmB{left:50%;top:calc(66px + var(--t))}
@media(max-height:520px) and (min-aspect-ratio:13/10){#lm{left:auto;top:0;width:min(46%,400px);align-content:center;gap:7px;overflow:auto}#lm li{font-size:10.5px;padding:3px 9px 4px 12px;min-height:36px}#lm button{font-size:13px;padding:0 10px;min-height:44px}#lm .g #lmGo{min-height:46px}}@media(max-width:400px){#lm li{font-size:10.5px;padding:3px 8px 4px 12px}#lm .w button{font-size:13px;padding:0 6px}}`;
export class Limits {
  constructor(o) {
    Object.assign(this, o); this.weapon = 'none'; this.crowd = false; this.speed = 1; this.night = false; this.yaw = .62; this.tilt = .17; this.look = null; this.end = true; this.hits = new Set(); this.now = -1; this.sum = 0; this.wait = 0;
    const mk = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; document.body.append(e); return e; }, st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    this.top = mk('lmT', '<h1>Limit Breaks</h1><p id="lmD" role="status"></p>');
    this.box = mk('lm', `<div class="w" role="group" aria-label="Style">${KINDS.map(k => `<button data-w="${k}">${SETS[k][0]}</button>`).join('')}</div><ol id="lmS"></ol><div class="c"><button id="lm1">One rival</button><button id="lmN">A crowd</button><button id="lmV">Slow</button></div><div class="g"><button id="lmGo">Try it yourself</button><button id="lmP">Night arena</button></div>`);
    this.bar = mk('lmB', '<button id="lmX">Back</button><button id="lmW"></button><button id="lmC"></button>'); document.getElementById('hud').append(this.bar); this.bar.hidden = true; const $ = this.$ = i => document.getElementById(i);
    this.box.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.audioOn(); if (b.dataset.w) this.weapon = b.dataset.w; else if (b.id === 'lm1') this.crowd = false; else if (b.id === 'lmN') this.crowd = true; else if (b.id === 'lmV') { this.speed = this.speed < 1 ? 1 : .3; return this.draw(); } else if (b.id === 'lmP') { this.night = !this.night; this.place(this.night ? 'night' : 'day'); return this.draw(); } else return this.go(); this.reset(this.w, this.M); };
    this.bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'lmX') { this.bar.hidden = true; return this.home(); } if (b.id === 'lmW') this.weapon = KINDS[(KINDS.indexOf(this.weapon) + 1) % KINDS.length]; else this.crowd = !this.crowd; this.line(this.w, this.M, true); };
    const cv = $('gl'); cv.addEventListener('pointerdown', e => { if (!this.box.hidden) this.drag = [e.clientX, e.clientY]; }); cv.addEventListener('pointermove', e => { if (!this.drag) return; this.yaw -= (e.clientX - this.drag[0]) * .008; this.tilt = max(.03, min(.7, this.tilt + (e.clientY - this.drag[1]) * .004)); this.drag = [e.clientX, e.clientY]; }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => this.drag = null);
  }
  open(on) { this.box.hidden = this.top.hidden = !on; if (on) this.bar.hidden = true; this.look = null; this.draw(); }
  /* everyone on their marks: the fighter, the rival in front, and the crowd round them */
  line(w, M, live) {
    this.w = w; this.M = M; w.weaponT = w.powerT = 1e9; w.items.length = 0; const far = this.weapon === 'gun' ? -3.6 : -2.2; w.f.forEach((f, i) => {
      const [x, z] = i ? CROWD[i - 1] : [0, far], on = !i || i === 1 || this.crowd; Object.assign(f, BASE, on ? { x, z, yaw: i ? Math.atan2(-x, far - z) : 0, weapon: i ? 'none' : this.weapon, uses: 99, dmg: i ? 45 : 0, gauge: i ? 0 : 100, bot: i ? live ? 'easy' : 'still' : null, inv: 0 } : { st: 'dead', lives: 0, x: 0, z: -60 });
      const v = M[i]; v.px = v.x = f.x; v.py = v.y = f.y; v.pz = v.z = f.z; v.hold = 0; v.yaw = f.yaw; }); this.draw();
  }
  reset(w, M) { this.n = this.calm ? -30 : -40; this.hits.clear(); this.now = -1; this.sum = 0; this.done = 0; this.line(w, M, false); }
  enter(w, M) { this.open(false); this.bar.hidden = false; this.wait = 0; this.line(w, M, true); }
  /* watching: the button is pressed for you */
  input(w) { const o = { mx: 0, mz: 0, target: 1 }, a = w.f[0]; a.uses = 99; w.weaponT = w.powerT = 1e9; if (this.n++ === 0) o.limit = 1; if (this.done && ++this.done > 95) this.reset(w, this.M); return o; }
  event(e) { if (e.type === 'hit' && e.by === 0 && e.kind === 'limit') { if (!e.crowd) { this.now = e.n ? e.n - 1 : 9; this.hits.add(this.now); this.sum += e.dmg; if (e.blast) this.done = 1; } if (!this.box.hidden) this.draw(); } }
  /* playing: the bar fills again shortly after each one */
  tick(dt) { const a = this.w.f[0]; a.uses = 99; if (a.weapon !== this.weapon && a.st === 'free') a.weapon = this.weapon; this.w.items.length = 0; if (a.gauge < 100 && a.st !== 'limit' && (this.wait += dt) > 1.6) { a.gauge = 100; this.wait = 0; } }
  camera(cam, M, dt, shake) {
    const W = innerWidth, H = innerHeight, r = this.box.getBoundingClientRect(), side = r.width < W * .6, fw = side ? W - r.width : W, fh = side ? H : H - r.height, f = this.w.f[0], big = this.done || f.st === 'limit' && f.step > 8, gun = this.weapon === 'gun'; cam.fov = 44;
    const k = 2 * tan(cam.fov * PI / 360), close = f.st === 'limit' && f.victim < 0, wide = big ? 7.6 : close ? 3.4 : gun ? 6.8 : this.crowd ? 5.6 : 4.4, dist = max((big ? 7.2 : close ? 3.4 : 4.3) / (k * fh / H), wide / (k * fw / H)), z = close ? f.z + .5 : gun ? big ? -.4 : -1.4 : big ? .9 : .2, s = this.calm ? 0 : shake * shake * 1.2, p = [0, big ? 2.0 : 1.5, z, dist];
    if (!this.look) this.look = p; const e = 1 - Math.exp(-(big ? 5 : 4) * dt), l = this.look = this.look.map((v, i) => v + (p[i] - v) * e), c = cos(this.tilt) * l[3]; cam.position.set(l[0] - sin(this.yaw) * c + (random() - .5) * s, l[1] + sin(this.tilt) * l[3] + (random() - .5) * s, l[2] - cos(this.yaw) * c); cam.lookAt(l[0], l[1], l[2]); cam.setViewOffset(W, H, side ? r.width / 2 : 0, side ? 0 : r.height / 2, W, H); cam.updateProjectionMatrix();
  }
  draw() {
    const $ = this.$, press = (b, on) => b.setAttribute('aria-pressed', !!on); for (const b of this.box.querySelectorAll('[data-w]')) press(b, b.dataset.w === this.weapon); press($('lm1'), !this.crowd); press($('lmN'), this.crowd); press($('lmV'), this.speed < 1); press($('lmP'), this.night);
    $('lmS').innerHTML = SETS[this.weapon][1].map((n, i) => `<li class="${i === this.now ? 'on' : this.hits.has(i) ? 'did' : ''}">${n}</li>`).join(''); $('lmD').textContent = this.hits.size ? `${this.hits.size} ${this.hits.size === 1 ? 'hit' : 'hits'}, ${Math.round(this.sum)}% damage` : ''; $('lmW').textContent = 'Style: ' + SETS[this.weapon][0]; $('lmC').textContent = this.crowd ? 'Crowd' : 'One rival';
  }
}
