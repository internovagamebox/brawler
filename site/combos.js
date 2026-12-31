// The combo preview: the real game, one still rival, a side-on camera, and controls for playing each combo or tapping it out.
const { sin, cos, tan, PI, max, min, hypot, random } = Math;
const SETS = {
  none: ['Hands', ['High punch', 'High punch', 'High kick', 'Low roundhouse', 'Jumping uppercut']],
  sword: ['Sword', ['Slash', 'Slash back', 'Rising cut', 'Spin', 'Launcher']],
  hammer: ['Hammer', ['Swing', 'Swing back', 'Ground pound', 'Spin', 'Launcher']],
  pike: ['Spear', ['One-handed jab', 'Two-handed thrust', 'One-handed backhand', 'Low spin', 'Heave']],
  gun: ['Stun gun', ['Gun jab', 'Backhand', 'Laser', 'Laser', 'Charged blast']],
};
const CSS = `#pv{--end:11px;--arrow:polygon(var(--end) 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,var(--end) 100%,0 50%);--seg:polygon(0 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,0 100%,var(--end) 50%);--white:linear-gradient(#fff,#f7fafc 47%,#e4ebf2 53%,#f4f7fa);--gold:linear-gradient(90deg,#ffc400,#ffdf2b 45%,#ffee7a);position:absolute;left:0;right:0;bottom:0;z-index:4;color:#27313d;background:repeating-conic-gradient(#ffffff4d 0 25%,#c6d6e54d 0 50%) 0 0/110px 110px,#e6eff7f2;padding:14px calc(14px + var(--r)) calc(14px + var(--b)) calc(14px + var(--l));display:grid;gap:11px;touch-action:manipulation}
#pv>*{width:100%;max-width:640px;margin:0 auto;filter:drop-shadow(0 2px 3px #17304a40)}#pv button{min-height:46px;clip-path:var(--arrow);background:var(--white);color:#27313d;font:700 14px/1.15 Rubik,system-ui,sans-serif;padding:0 15px}#pv button:focus-visible{outline:0;background:#ffe98a}
#pv .w{display:grid;grid-template-columns:repeat(5,1fr)}#pv .w button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:50px;margin-right:-4px;clip-path:var(--seg)}#pv .w svg{width:22px;height:22px;flex:none}#pv [aria-pressed=true]{background:var(--gold)}
#pv ol{list-style:none;padding:0;display:grid;grid-template-columns:repeat(5,1fr)}#pv li{clip-path:var(--seg);margin-right:-5px;background:#ffffffb3;padding:7px 11px 8px 13px;text-align:center;font:500 12.5px/1.12 Rubik,system-ui,sans-serif;min-height:60px;display:grid;align-content:center;gap:3px}#pv li b{font:400 18px/1 "Lilita One",Rubik,sans-serif}
#pv li.did{background:#ffeeb0}#pv li.on{background:linear-gradient(#ffb300,#ffcb1f)}#pv li.off{opacity:.45}
#pv .c{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center}#pv .o{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}#pv #pvA{clip-path:none;width:104px;height:104px;border-radius:50%;padding:0;background:radial-gradient(circle at 35% 28%,#fff6dd,#ffdf2b 55%,#f0a800);box-shadow:0 5px 0 #a87400,0 9px 12px #17304a59;font:400 19px "Lilita One",Rubik,sans-serif}#pv #pvA:active{transform:translateY(4px);box-shadow:0 1px 0 #a87400}
#pvF[hidden]+button{grid-column:span 2}#pvT{position:absolute;left:calc(14px + var(--l));top:calc(12px + var(--t));z-index:3;color:#fff;pointer-events:none;-webkit-text-stroke:4px #1d2b45;paint-order:stroke fill}#pvT h1{font-size:28px}#pvT p{margin:4px 0 0;font:700 16px Rubik,system-ui,sans-serif}
@media(max-height:520px) and (min-aspect-ratio:13/10){#pv{left:auto;top:0;width:min(48%,410px);align-content:center;gap:8px}#pv .w svg{display:none}#pv #pvA{width:84px;height:84px}#pv li{min-height:54px;font-size:11.5px}}
@media(max-width:460px){#pv .w svg{display:none}#pv li{font-size:11.5px;padding:7px 9px 8px 12px}}`;
export class Combos {
  constructor(o) {
    Object.assign(this, o); this.weapon = 'none'; this.far = false; this.auto = !o.calm; this.speed = 1; this.yaw = 1.05; this.tilt = .16; this.taps = 0; this.n = 0; this.rest = 0; this.done = false; this.night = false; this.quiet = false; this.look = null;
    const st = document.createElement('style'), box = document.createElement('div'), top = document.createElement('div'); st.textContent = CSS; top.id = 'pvT'; top.innerHTML = '<h1>Combos</h1><p id="pvD"></p>'; box.id = 'pv';
    box.innerHTML = `<div class="w" role="group" aria-label="Weapon">${Object.entries(SETS).map(([k, [n]]) => `<button id="pv-${k}" data-w="${k}"><svg aria-hidden="true"><use href="#i-${k}"/></svg>${n}</button>`).join('')}</div><ol id="pvS"></ol>
<div class="c"><button id="pvA">Attack</button><div class="o"><button id="pvP"></button><button id="pvM">Slow motion</button><button id="pvF">Stand further back</button><button id="pvN">Night arena</button></div></div>`;
    document.head.append(st); document.body.append(top, box); this.box = box; const $ = this.$ = i => document.getElementById(i);
    box.querySelector('.w').onclick = e => { const b = e.target.closest('button'); if (b) { this.audioOn(); this.weapon = b.dataset.w; this.far = this.weapon === 'gun'; this.again(); } };
    $('pvA').addEventListener('pointerdown', e => { e.preventDefault(); this.hit(); }); $('pvA').addEventListener('click', e => { if (!e.detail) this.hit(); }); // a keyboard press arrives as a click
    $('pvP').onclick = () => { this.audioOn(); this.auto = !this.auto; this.again(); }; $('pvM').onclick = () => { this.speed = this.speed < 1 ? 1 : .25; this.draw(); }; $('pvF').onclick = () => { this.far = !this.far; this.again(); }; $('pvN').onclick = () => { this.night = !this.night; this.place(this.night ? 'night' : 'day'); this.draw(); };
    addEventListener('keydown', e => { if (e.code === 'KeyA' && !e.repeat) this.hit(); });
    const cv = $('gl'); cv.addEventListener('pointerdown', e => { this.drag = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch {} }); cv.addEventListener('pointermove', e => { if (!this.drag) return; this.yaw -= (e.clientX - this.drag[0]) * .008; this.tilt = max(.02, min(.75, this.tilt + (e.clientY - this.drag[1]) * .004)); this.drag = [e.clientX, e.clientY]; }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => this.drag = null);
  }
  hit() { this.audioOn(); if (this.auto) { this.auto = false; this.again(); } this.taps = min(2, this.taps + 1); }
  again() { this.reset(this.w, this.M); }
  /* both fighters back on their marks */
  reset(w, M) {
    this.w = w; this.M = M; const [a, b] = w.f, d = this.weapon === 'gun' && this.far ? 4.4 : 1.5; w.weaponT = w.powerT = 1e9; w.items.length = 0; const base = { x: 0, y: 0, vx: 0, vy: 0, vz: 0, st: 'free', t: 0, stun: 0, grounded: true, inv: 0, gauge: 0, buf: '', move: null, spin: 0, juggle: -1, idx: 0, chainT: 0, flyT: 0 };
    Object.assign(a, base, { z: -d / 2, yaw: 0, weapon: this.weapon, uses: 99 }); Object.assign(b, base, { z: d / 2, yaw: PI, weapon: 'none', dmg: 45 }); w.f.forEach((f, i) => { const v = M[i]; v.px = v.x = f.x; v.py = v.y = f.y; v.pz = v.z = f.z; v.hold = 0; });
    this.taps = 0; this.n = -24; this.rest = 0; this.done = false; this.hits = new Set(); this.now = -1; this.draw();
  }
  /* one step of the fight: what the player's hands would be doing */
  input(w) {
    const [a, b] = w.f; a.uses = 99; w.weaponT = w.powerT = 1e9; const out = { mx: 0, mz: 0, target: 1 }, on = a.st === 'attack' ? a.idx : -1;
    if (on !== this.now || b.dmg !== this.dmg) { if (on >= 0) { if (on < (this.top ?? -1)) this.hits.clear(); this.hits.add(on); this.top = on; } this.now = on; this.dmg = b.dmg; this.draw(); }
    if (on === 4) this.done = true;
    if (this.auto && !this.done) { if (this.n++ >= 0 && this.n % 6 === 1) out.light = 1; } else if (this.taps && !this.done) { this.taps--; out.light = 1; }
    this.rest = a.st === 'attack' || !this.hits.size || b.st !== 'free' || !b.grounded ? 0 : this.rest + 1; if (this.rest > (this.done ? 34 : 80)) this.reset(w, this.M); // about a second after the last hit, back to the marks
    return out;
  }
  camera(cam, M, dt, shake) {
    const W = innerWidth, H = innerHeight, r = this.box.getBoundingClientRect(), side = r.width < W * .6, fw = side ? W - r.width : W, fh = side ? H : H - r.height, [a, b] = M, gap = min(this.far ? 6 : 4, hypot(b.x - a.x, b.z - a.z)); cam.fov = 42;
    const k = 2 * tan(cam.fov * PI / 360), mid = a.z + gap / 2, dist = max(3.9 / (k * fh / H), (3.2 + (this.far ? 2.9 : .4)) / (k * fw / H)), s = this.calm ? 0 : shake * shake * 1.2, p = [a.x * .5 - sin(this.yaw) * cos(this.tilt) * dist, 1.55 + sin(this.tilt) * dist, mid - cos(this.yaw) * cos(this.tilt) * dist, mid];
    if (!this.look) this.look = p; const e = 1 - Math.exp(-7 * dt); this.look = this.look.map((v, i) => this.drag || i === 1 ? p[i] : v + (p[i] - v) * e); const q = this.look;
    cam.position.set(q[0] + (random() - .5) * s, q[1] + (random() - .5) * s, q[2]); cam.lookAt(0, 1.55, q[3]); cam.setViewOffset(W, H, side ? r.width / 2 : 0, side ? 0 : r.height / 2, W, H); cam.updateProjectionMatrix();
  }
  draw() {
    const $ = this.$, press = (i, on) => $(i).setAttribute('aria-pressed', on), names = SETS[this.weapon][1], set = this.S.COMBOS[this.weapon], from = this.far ? 2 : 0; for (const k in SETS) press('pv-' + k, k === this.weapon);
    $('pvS').innerHTML = names.map((n, i) => `<li class="${i === this.now ? 'on' : this.hits?.has(i) ? 'did' : i < from ? 'off' : ''}"><b>${set[i].dmg}%</b>${n}</li>`).join('');
    const got = Math.round((this.w?.f[1].dmg ?? 45) - 45); $('pvD').textContent = got > 0 ? got + '% damage' : this.auto ? 'Playing on repeat' : 'Tap Attack five times';
    $('pvP').textContent = this.auto ? 'Stop' : 'Play combo'; press('pvM', this.speed < 1); press('pvF', this.far); press('pvN', this.night); $('pvF').hidden = this.weapon !== 'gun';
  }
}
