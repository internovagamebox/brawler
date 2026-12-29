// The preview of the World Tour's bosses: watch each one's own moves, fight them one against one, or play as them. The rules are in sim.js (BOSS), the bodies in heroes.js.
const { sin, cos, tan, atan2, PI, max, min, random, round } = Math;
import { ROSTER } from './roster.js'; import { NameCard } from './card.js';
/* the four heroes, who wear any country and any outfit: tapping the name again shows the next */
const hero = (name, kind) => ({ name, kind, land: '', flag: 'us', text: `Tap ${name} again for another country or outfit. Fight lets you play as ${name} against Zuma.`, hero: true });
const CARDS = { ...ROSTER, tarn: hero('Tarn', 'Hero'), sable: hero('Sable', 'Hero'), rook: hero('Rook', 'Hero'), juno: hero('Juno', 'Hero') }, WEAR = [['us', ''], ['ng', ''], ['br', ''], ['jp', ''], ['mx', ''], ['en', ''], ['is', ''], ['eg', ''], ['jp', 'gi'], ['us', 'ninja'], ['en', 'guard'], ['is', 'wool'], ['us', 'flight'], ['br', 'marshal']];
export const FITS = [...new Set(WEAR.map(q => q[1]).filter(Boolean))];
const IDS = Object.keys(CARDS), PLAY = Object.keys(ROSTER), NAME = Object.fromEntries(IDS.map(k => [k, CARDS[k].name])), SHORT = { trueno: 'Trueno', sterling: 'Sterling' };
const BASE = { x: 0, y: 0, vx: 0, vy: 0, vz: 0, st: 'free', set: '', t: 0, stun: 0, grounded: true, inv: 0, gauge: 0, buf: '', bufT: 0, move: null, kind: '', spin: 0, juggle: -1, idx: 0, chain: 0, chainT: 0, flyT: 0, air: 0, airDone: 0, glide: 0, glideT: 0, back: 0, ct: 0, full: 0, held: 0, jumps: 1, leap: 1, airDodge: 1, guard: 100, noAtk: 0, lag: 0, hurtT: 0, lives: 3, store: 0, victim: -1, step: 0, wings: 0, driven: 0, coyote: 0, shrug: 0, weapon: 'none' };
const CSS = `#bo{--end:12px;--arrow:polygon(var(--end) 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,var(--end) 100%,0 50%);--seg:polygon(0 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,0 100%,var(--end) 50%);--white:linear-gradient(#fff,#f7fafc 47%,#e4ebf2 53%,#f4f7fa);--gold:linear-gradient(90deg,#ffc400,#ffdf2b 45%,#ffee7a);position:absolute;left:0;right:0;bottom:0;z-index:4;color:#27313d;background:repeating-conic-gradient(#ffffff4d 0 25%,#c6d6e54d 0 50%) 0 0/110px 110px,#e6eff7f2;padding:12px calc(14px + var(--r)) calc(12px + var(--b)) calc(14px + var(--l));display:grid;gap:9px;touch-action:manipulation}
#bo[hidden],#boT[hidden]{display:none}#bo>*{width:100%;max-width:620px;margin:0 auto}#bo button{min-height:46px;clip-path:var(--seg);background:var(--white);color:#27313d;font:700 14px/1.1 Rubik,system-ui,sans-serif;padding:0 13px}#bo button:focus-visible{outline:0;background:#ffe98a}#bo [aria-pressed=true]{background:var(--gold)}
#bo .r{display:grid;grid-template-columns:repeat(4,1fr);filter:drop-shadow(0 2px 3px #17304a40)}#bo .r button{margin-right:-5px;font:400 17px/1.05 "Lilita One",Rubik,sans-serif;min-height:46px;margin-bottom:5px}#bo .a{display:grid;grid-template-columns:repeat(5,1fr);align-items:center;filter:drop-shadow(0 2px 3px #17304a40)}#bo .a span{font:700 14px Rubik,system-ui,sans-serif;padding-left:3px}#bo .a button{margin:0 -5px 4px 0;min-height:40px;padding:0 9px}
#bo p{margin:0;font:500 14px/1.36 Rubik,system-ui,sans-serif;min-height:57px;padding:0 3px}#bo .g{display:grid;grid-template-columns:2fr 1fr 1fr;gap:7px;filter:drop-shadow(0 3px 4px #17304a4d)}#bo .g button{clip-path:var(--arrow)}#bo .g #boGo{background:var(--gold);font:400 23px "Lilita One",Rubik,sans-serif;min-height:54px}
#boT{position:absolute;left:calc(16px + var(--l));top:calc(12px + var(--t));z-index:3;color:#fff;pointer-events:none;-webkit-text-stroke:4px #1d2b45;paint-order:stroke fill}#boT h1{margin:0;font-size:30px}#boT p{margin:2px 0 0;font:700 16px Rubik,system-ui,sans-serif}
@media(max-height:520px) and (min-aspect-ratio:13/10){#bo{left:auto;top:0;width:min(47%,410px);align-content:center;gap:7px;overflow:auto}#bo p{font-size:13px;min-height:53px}#bo .g #boGo{min-height:48px}}@media(max-width:400px){#bo button{padding:0 9px;font-size:13px}#bo .r button{font-size:17px}}`;
export class Bosses {
  constructor(o) {
    Object.assign(this, o); this.id = 'nefra'; this.as = ''; this.speed = 1; this.yaw = 1.25; this.look = null; this.won = '';
    const mk = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.append(e); return e; }, st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    this.top = mk('div', 'boT', '<h1></h1><p></p>'); this.box = mk('div', 'bo', `<div class="r" role="group" aria-label="Boss">${IDS.map(k => `<button data-b="${k}">${NAME[k]}</button>`).join('')}</div><p id="boP" role="status"></p><div class="a" role="group" aria-label="Play as"><span>Play as</span><button data-a="">You</button>${PLAY.map(k => `<button data-a="${k}">${SHORT[k] || NAME[k].split(' ')[0]}</button>`).join('')}</div><div class="g"><button id="boGo">Fight</button><button id="boS">Slow</button><button id="boL">Limit Break</button></div>`);
    this.card = new NameCard(o); const $ = this.$ = i => document.getElementById(i);
    this.box.onclick = e => { const b = e.target.closest('button'); if (!b) return; this.audioOn(); if (b.dataset.b) { this.wear = b.dataset.b === this.id ? ((this.wear || 0) + 1) % WEAR.length : 0; this.id = b.dataset.b; this.won = ''; this.again(); } else if (b.dataset.a !== undefined) this.as = b.dataset.a; else if (b.id === 'boS') this.speed = this.speed < 1 ? 1 : .3; else if (b.id === 'boL') { this.reset(this.w, this.M); this.n = 398; } else return this.go(); this.draw(); };
    const cv = $('gl'); cv.addEventListener('pointerdown', e => { if (!this.box.hidden) this.drag = e.clientX; }); cv.addEventListener('pointermove', e => { if (this.drag === undefined) return; this.yaw -= (e.clientX - this.drag) * .008; this.drag = e.clientX; }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => this.drag = undefined);
  }
  crew(fight) { const c = CARDS[this.id]; if (c.hero) { const [flag, fit] = WEAR[this.wear || 0], me = { team: 0, flag, hero: this.id, fit }; return [me, fight ? { team: 1, flag: 'ng', boss: 'zuma', bot: 'normal' } : { team: 1, flag: 'us', bot: 'still' }]; } return fight ? [{ team: 0, flag: this.as ? CARDS[this.as].flag : this.flag(), boss: this.as }, { team: 1, flag: c.flag, boss: this.id, bot: 'normal' }] : [{ team: 0, flag: c.flag, boss: this.id }, { team: 1, flag: 'us', bot: 'still' }]; }
  open(on) { this.box.hidden = this.top.hidden = !on; this.look = null; this.draw(); }
  draw() {
    this.box.querySelector('.a').style.visibility = CARDS[this.id].hero ? 'hidden' : ''; const c = CARDS[this.id], press = (b, on) => b.setAttribute('aria-pressed', !!on); for (const b of this.box.querySelectorAll('[data-b]')) press(b, b.dataset.b === this.id); for (const b of this.box.querySelectorAll('[data-a]')) press(b, b.dataset.a === this.as); press(this.$('boS'), this.speed < 1);
    this.top.querySelector('h1').textContent = NAME[this.id]; this.top.querySelector('p').textContent = c.land ? `${c.kind}, ${c.land}` : c.kind; this.$('boP').textContent = this.won || c.text;
  }
  reset(w, M) {
    this.w = w; this.M = M; this.n = -40; this.done = 0; w.weaponT = w.powerT = 1e9; w.items.length = 0;
    w.f.forEach((f, i) => { Object.assign(f, BASE, { x: 0, z: i ? .75 : -1.35, yaw: i ? PI : 0, dmg: i ? 20 : 0, bot: i ? 'still' : null }); const v = M[i]; v.px = v.x = f.x; v.py = v.y = f.y; v.pz = v.z = f.z; v.hold = 0; v.yaw = f.yaw; });
  }
  /* watching: the five-hit combo, the heavy, the full charge, then the Limit Break */
  input(w) {
    const n = this.n++, a = w.f[0], b = w.f[1], o = { mx: 0, mz: 0, target: 1 }; w.weaponT = w.powerT = 1e9; if (this.card.on) return { mx: 0, mz: 0 };
    if (n >= 0 && n < 100 && n % 8 === 0) o.light = 1; if (n === 180 || n === 272 || n === 396) { this.reset(w, this.M); this.n = n + 1; } if (n === 200) o.heavy = 1; if (n > 290 && n < 362) o.charge = 1;
    if (n === 420) { a.gauge = 100; o.limit = 1; } if (n > 430 && a.st === 'free' && ++this.done > 100 || n > 1000) this.reset(w, this.M); return o;
  }
  /* The name card. It comes before the fight, never over it. */
  intro(then) { this.look = null; this.box.hidden = this.top.hidden = true; this.reset(this.w, this.M); Object.assign(this.w.f[1], { st: 'dead', lives: 0, x: 0, z: -60 }); this.card.open(CARDS[this.id].hero ? 'zuma' : this.id, this.w.f[0], then); }
  camera(cam, M, dt, shake) {
    const W = innerWidth, H = innerHeight, f = this.w.f[0]; cam.fov = 40; const k = 2 * tan(cam.fov * PI / 360);
    if (this.card.on) return this.card.camera(cam, dt);
    const r = this.box.getBoundingClientRect(), side = r.width < W * .6, fw = side ? W - r.width : W, fh = side ? H : H - r.height, last = f.st === 'limit' && f.step > 8 || f.kind === 'max' && f.st === 'attack', wide = last ? 7 : 4.7, dist = max((last ? 6.4 : 4.1) / (k * fh / H), wide / (k * fw / H)), s = this.calm ? 0 : shake * shake * 1.2, p = [(f.x + this.w.f[1].x) / 2 * .6 + f.x * .4, last ? 1.9 : 1.45, max(-3, min(4.5, f.z * .5 + min(this.w.f[1].z, f.z + 4) * .5)), dist];
    if (!this.look) this.look = p; const e = 1 - Math.exp(-5 * dt), l = this.look = this.look.map((v, i) => v + (p[i] - v) * e), c = cos(.12) * l[3]; cam.position.set(l[0] + sin(this.yaw) * c + (random() - .5) * s, l[1] + sin(.12) * l[3] + (random() - .5) * s, l[2] + cos(this.yaw) * c); cam.lookAt(l[0], l[1], l[2]); cam.setViewOffset(W, H, side ? r.width / 2 : 0, side ? 0 : r.height / 2, W, H); cam.updateProjectionMatrix();
  }
  over(win) { const n = NAME[this.id]; this.won = win ? `You beat ${n}! In the World Tour, this is when ${n} becomes yours to play as.` : `${n} wins this one. ${CARDS[this.id].text.split('. ').slice(-1)[0]}`; if (CARDS[this.id].hero) this.won = win ? 'You beat Zuma!' : 'Zuma wins this one. Step inside the swing and strike.'; }
}
