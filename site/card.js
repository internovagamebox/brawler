// A boss's name card. It comes before the fight, never over it: the arena holds still, the camera is on the boss, and a tap goes on.
import { ROSTER } from './roster.js';
const { sin, cos, min } = Math, TIME = 2.7;
const CSS = `#boC{position:absolute;inset:0;z-index:8;border:0;padding:0;background:linear-gradient(100deg,#0b1224d9 0 30%,#0b122400 62%);color:#fff;text-align:left;cursor:pointer}#boC[hidden]{display:none}#boC div{position:absolute;left:calc(26px + var(--l));bottom:calc(14% + var(--b));display:grid;gap:4px;animation:boIn .34s cubic-bezier(.2,1.2,.4,1)}#boC i{width:62px;height:42px;border-radius:4px;box-shadow:0 2px 8px #0006}#boC b{font:400 min(17vw,92px)/.95 "Lilita One",Rubik,sans-serif;max-width:min(92vw,560px);text-wrap:balance;text-shadow:0 5px 0 #0b1224}#boC span{font:700 21px/1.2 Rubik,system-ui,sans-serif}
@keyframes boIn{from{transform:translateX(-46px);opacity:0}}@media(prefers-reduced-motion:reduce){#boC div{animation:none}}
@media(orientation:landscape){#boC b{max-width:47vw}}@media(orientation:portrait){#boC{background:linear-gradient(0deg,#0b1224e6 0 24%,#0b122400 58%)}}`;
export class NameCard {
  constructor({ calm, sprite, size }) {
    Object.assign(this, { calm, sprite, size }); this.t = 0; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    const e = this.el = document.createElement('button'); e.id = 'boC'; e.hidden = true; e.innerHTML = '<div><i></i><span></span><b></b><span></span></div>'; document.body.append(e); e.onclick = () => { if (this.t > .3) this.t = 9; };
  }
  get on() { return this.t > 0; }
  /* f: the boss, standing where the fight will be. */
  open(id, f, then) { const c = ROSTER[id], e = this.el, [land, kind] = e.querySelectorAll('span'); Object.assign(this, { f, then, z: this.size(id) * (id === 'nefra' ? 1.1 : 1), t: .001 }); this.sprite(e.querySelector('i'), c.flag); land.textContent = c.land; e.querySelector('b').textContent = c.name; kind.textContent = c.kind; e.hidden = false; e.setAttribute('aria-label', `${c.name}, ${c.kind}, ${c.land}. Tap to fight.`); e.focus({ preventScroll: true }); }
  shut() { this.t = 0; this.el.hidden = true; if (this.f) this.f.cheer = 0; }
  camera(cam, dt) {
    const W = innerWidth, H = innerHeight, tall = H > W, f = this.f, z = this.z; this.t += dt; f.cheer = 1; const q = this.calm ? 0 : min(1, this.t / 2.6), d = (tall ? 6.2 : 4.2) * z - q * .5, a = f.yaw + .42 - q * .14;
    cam.fov = 40; cam.position.set(f.x + sin(a) * d, f.y + .75, f.z + cos(a) * d); cam.lookAt(f.x, f.y + (tall ? .85 : 1.3 * z), f.z); cam.setViewOffset(W, H, tall ? 0 : -W * .17, 0, W, H); cam.updateProjectionMatrix();
    if (this.t > TIME) { this.shut(); cam.clearViewOffset(); this.then(); }
  }
}
