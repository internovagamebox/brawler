// How to play, by playing: the real arena and controls, one rival, one move at a time. Do the move and the next one comes.
const { hypot, max, min, PI } = Math;
/* on: the controls to light up. how: what the finger does. pad/key: the words. n: how many times. key caps: what a keyboard shows. */
export const STEPS = [
  { id: 'move', name: 'Move', on: ['stick'], how: 'drag', pad: 'Drag to run', key: 'Hold to run', caps: ['←', '↑', '↓', '→'] },
  { id: 'combo', name: 'Combo', on: ['bA'], how: 'tap', n: 5, pad: 'Tap five times', key: 'Tap five times', caps: ['A'] },
  { id: 'weapon', name: 'Grab a weapon', on: ['stick'], how: 'drag', pad: 'Run over the sword', key: 'Run over the sword', caps: ['←', '↑', '↓', '→'] },
  { id: 'block', name: 'Block', on: ['bG'], how: 'hold', n: 2, pad: 'Hold as they punch', key: 'Hold as they punch', caps: ['S'] },
  { id: 'dodge', name: 'Dodge', on: ['bG', 'stick'], how: 'flick', pad: 'Hold Guard, flick the stick', key: 'Hold S, tap an arrow', caps: ['S', '→'] },
  { id: 'charge', name: 'Big hit', on: ['bA'], how: 'hold', pad: 'Hold till the ring fills, let go', key: 'Hold till the ring fills, let go', caps: ['A'] },
  { id: 'jump', name: 'Triple jump', on: ['bJ'], how: 'tap', n: 3, pad: 'Tap three times in the air', key: 'Tap three times in the air', caps: ['Space'] },
  { id: 'glide', name: 'Glide', on: ['bJ', 'stick'], how: 'hold', pad: 'Hold as you come down', key: 'Hold as you come down', caps: ['Space'] },
  { id: 'limit', name: 'Limit Break', on: ['bL'], how: 'tap', pad: 'Bar flashing? Tap it', key: 'Bar flashing? Press it', caps: ['F'] },
  { id: 'ko', name: 'Knock them off', on: ['bA', 'stick'], how: 'hold', pad: 'Big hit, over the edge', key: 'Big hit, over the edge', caps: ['A'] },
];
export class Learn {
  constructor(o) {
    Object.assign(this, o); this.steps ||= STEPS; this.at = this.start || 0; this.won = 0; this.end = false; const c = this.card = document.createElement('div'); c.id = 'coach'; this.hand = document.createElement('div'); this.hand.id = 'finger'; this.hand.innerHTML = '<svg viewBox="0 0 48 56"><path d="M17 5a5 5 0 0 1 10 0v19l12 3c4 1 6 4 5 8l-2 11c-1 5-4 8-9 8H23c-4 0-6-1-8-4L5 36c-3-5 3-8 6-5l6 6z" fill="#fff" stroke="#27313d" stroke-width="3" stroke-linejoin="round"/></svg>';
    this.hud.append(c, this.hand); if (this.first) { const b = this.out = document.createElement('button'); b.id = 'toFight'; b.textContent = 'Skip to fight'; b.onclick = () => this.fight(); this.hud.append(b); } this.hud.classList.add('learn'); c.onclick = e => { const b = e.target.closest('button'); if (b) this[b.dataset.do](); }; this.place();
  }
  get step() { return this.steps[this.at]; }
  skip() { this.next(); } leave() { this.quit(); } fight() { this.play(); } again() { this.at = 0; this.end = false; this.place(); }
  close() { this.card.remove(); this.out?.remove(); this.hand.remove(); this.hud.classList.remove('learn'); delete this.hud.dataset.step; for (const e of this.hud.querySelectorAll('.want')) e.classList.remove('want'); }
  next() { if (this.at === this.steps.length - 1) { this.end = true; this.hud.dataset.step = 'end'; this.finished(); this.draw(); } else { this.at++; this.place(); } }
  /* everybody on their marks for this move */
  place() {
    const w = this.world(), M = this.M, [a, b] = w.f, id = this.step.id, edge = id === 'ko'; w.weaponT = w.powerT = 1e9; w.items.length = 0;
    const base = { x: 0, y: 0, vx: 0, vy: 0, vz: 0, st: 'free', t: 0, stun: 0, grounded: true, inv: 0, gauge: 0, buf: '', move: null, spin: 0, juggle: -1, idx: 0, chainT: 0, flyT: 0, air: 0, glideT: 0, back: 0, ct: 0, full: 0, dmg: 0, lives: 3, weapon: 'none', uses: 0 };
    Object.assign(a, base, { z: edge ? 3.6 : -1.2, yaw: 0, gauge: id === 'limit' ? 100 : 0 }); Object.assign(b, base, { z: edge ? 5.3 : id === 'weapon' || id === 'move' ? 5 : id === 'block' ? .2 : 1.2, yaw: PI, dmg: edge ? 130 : 20, bot: id === 'block' ? null : 'still' });
    if (edge) for (const f of [a, b]) { f.x = f.z * Math.SQRT1_2; f.z = f.x; f.yaw = f === a ? PI / 4 : PI * 1.25; } // towards open sky, not the next island
    if (id === 'weapon') w.items.push({ id: w.nextItem++, type: 'weapon', kind: 'sword', wait: 0, x: 2.2, z: 1.8, y: 0 }); w.f.forEach((f, i) => { const v = M[i]; v.px = v.x = f.x; v.py = v.y = f.y; v.pz = v.z = f.z; v.hold = 0; });
    this.n = 0; this.won = 0; this.wait = 0; this.t = 0; this.face(edge ? PI / 4 : 0); this.hud.dataset.step = id; this.draw();
  }
  /* the rival's hands: they only punch in the blocking lesson */
  rival() { return this.step.id === 'block' && !this.won ? this.reach(1) || { light: this.t % 1.3 < .05 ? 1 : 0, target: 0 } : {}; }
  rivals() { return { 1: this.rival() }; }
  /* a rival out of reach walks back to you first, so nobody stands off punching the air */
  reach(i, r = 1.6) { const w = this.world(), a = w.f[0], f = w.f[i], x = a.x - f.x, z = a.z - f.z, d = hypot(x, z); return f.st === 'free' && d > r ? { mx: x / d, mz: z / d, target: 0 } : null; }
  event(e) {
    const id = this.step.id; if (e.type === 'spawn' && e.id === 0) { this.place(); return; } if (this.won || this.end) return;
    if (id === 'block' && e.type === 'block' && e.id === 0) this.count(this.n + 1); if (id === 'jump' && (e.type === 'jump' || e.type === 'leap') && e.id === 0) this.count(this.n + 1); if (id === 'ko' && e.type === 'ko' && e.id === 1) this.win();
  }
  count(n) { if (n === this.n) return; const up = n > this.n; this.n = n; this.draw(); if (n >= this.step.n) this.win(); else if (up) this.sound(n); }
  win() { this.won = this.step.id === 'limit' ? 3.8 : this.step.id === 'ko' ? 1.6 : 1.1; this.sound(); this.draw(); }
  tick(dt) {
    if (this.end) return; const w = this.world(), [a] = w.f, id = this.step.id; this.t += dt; if (this.won) { if ((this.won -= dt) <= 0) this.next(); return; }
    if (id === 'move') { this.wait += a.grounded ? hypot(a.vx, a.vz) * dt : 0; if (this.wait > 6) this.win(); }
    if (id === 'combo') { if (a.st === 'attack') this.count(a.idx + 1); else if (a.chainT <= 0) this.count(0); }
    if (id === 'weapon' && a.weapon !== 'none') this.win(); if (id === 'dodge' && a.st === 'dodge') this.win(); if (id === 'charge' && a.st === 'attack' && a.kind === 'max') this.win();
    if (id === 'jump' && a.grounded && this.n && this.t > .1) this.count(0);
    if (id === 'glide') { if (a.grounded && a.st === 'free' && (this.wait += dt) > .7) { this.wait = 0; this.boost(a); } if (a.glide && (this.held = (this.held || 0) + dt) > .7) this.win(); }
    if (id === 'ko') { const b = w.f[1]; if (!b.grounded) { b.jumps = b.leap = 0; b.ai.save = false; } if (b.y < -2) this.win(); } // knocked off means off: here the rival never jumps back
    if (id === 'limit') { if (a.st === 'limit' && a.victim >= 0) this.win(); else if (a.st !== 'limit') a.gauge = 100; }
    this.point();
  }
  /* the finger sits on the control that is wanted */
  point() {
    const s = this.step, el = document.getElementById(s.on[this.pick?.() ?? (s.how === 'flick' ? 1 : 0)]), show = this.pad() && !this.won && !this.end && el && !el.hidden; this.hand.hidden = !show; if (!show) return; const r = el.getBoundingClientRect(); this.hand.style.left = r.left + r.width / 2 + 'px'; this.hand.style.top = r.top + r.height / 2 + 'px';
  }
  draw() {
    const s = this.step, pad = this.pad(), touch = new Set(s.on); for (const e of this.hud.querySelectorAll('#pad>*')) e.classList.toggle('want', this.end || touch.has(e.id) || e.id === 'keysL' && touch.has('stick') || e.id === 'keyL' && touch.has('bL')); this.hand.dataset.how = s.how; this.card.className = this.end ? 'fin' : this.won ? 'won' : ''; const key = [this.at, this.won > 0, this.n, pad, this.end, this.tip].join(); if (key === this.last) return; this.last = key;
    if (this.end) { this.out?.remove(); this.card.innerHTML = `<div class="say"><b>You’re ready</b><span>${this.outro || 'Now for the other 23.'}</span></div><div class="acts2"><button class="go" data-do="fight">Fight</button><button class="pick" data-do="again">Again</button><button class="pick" data-do="leave">Menu</button></div>`; this.hand.hidden = true; return; }
    const icon = { bA: 'none', bG: 'guard', bJ: s.id === 'glide' ? 'glide' : 'jump', bL: 'limit', bS: 's-' + (document.getElementById('bS').dataset.k || 'dash') }, shows = pad ? s.on.filter(i => s.id !== 'glide' && s.id !== 'ko' || i !== 'stick').map(i => i === 'stick' ? '<i class="st"></i>' : `<svg><use href="#i-${icon[i]}"/></svg>`).join('') : s.caps.map(k => `<kbd>${k}</kbd>`).join('');
    this.card.innerHTML = `<div class="road" role="img" aria-label="Step ${this.at + 1} of ${this.steps.length}">${this.steps.map((_, i) => `<i class="${i < this.at || i === this.at && this.won ? 'done' : i === this.at ? 'now' : ''}"></i>`).join('')}</div><div class="what ${s.how}${pad ? '' : ' keys'}">${this.won ? '<svg viewBox="0 0 40 40" class="tick"><path d="m7 21 9 9 17-20" fill="none" stroke="#27313d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : shows}</div><div class="say" role="status"><b>${s.name}</b><span>${this.won ? 'Got it!' : this.tip || (pad ? s.pad : s.key)}</span></div>${s.n ? `<div class="pipz">${Array.from({ length: s.n }, (_, i) => `<i class="${i < this.n || this.won ? 'on' : ''}"></i>`).join('')}</div>` : ''}<div class="side2"><button data-do="skip" aria-label="Skip this move"><svg viewBox="0 0 24 24"><path d="M4 4l9 8-9 8zM13 4l7 8-7 8z"/></svg></button>${this.first ? '' : `<button data-do="leave" aria-label="Leave the lesson"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19" stroke="#27313d" stroke-width="3.5" stroke-linecap="round"/></svg></button>`}</div>`;
  }
}
