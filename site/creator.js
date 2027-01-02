// Choosing who you fight as, the step between Fight and the fight: your own ninja, free (its colour is picked in the shop); the heroes, unlocked here with coins; and the World Tour's bosses.
import { ROSTER, isBoss } from './roster.js'; import { STOPS } from './tour.js';
import { NINJAS, NIGHT, isNight, night, picOf, read } from './maker.js';
import { SIGNS, signOf } from './sim.js'; import { ITEMS } from './wallet.js'; import { url } from './packs.js';
const COIN = '<svg aria-hidden="true"><use href="#i-coin"/></svg>', LOCK = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="#fff" stroke-width="1.8"/><rect x="1" y="6" width="10" height="8" rx="2" fill="#fff"/></svg>', $ = id => document.getElementById(id);
/* A hero from the shop, or a boss from the World Tour. */
export { LOCK }; export const GLOW = { me: '#2360c4', ninja: NINJAS[NIGHT][5], tarn: '#4c2a7d', sable: '#d2a344', rook: '#134d5d', juno: '#f24987', vento: '#1f9267', trueno: '#a43575', zuma: '#ea923d', nefra: '#48a6b2', oyama: '#c92928', sterling: '#a0d4ec', freya: '#205ab1', orbit: '#41171b' }; // the colour behind each fighter
const who = v => isBoss(v) ? { name: ROSTER[v].name, about: ROSTER[v].play + ' Their own moves work in the World Tour. In a full arena they fight like everyone else.' } : ITEMS[v];
export class Creator {
  constructor(g) {
    this.g = g; this.turn = 0; this.after = null; this.close = 0;
    [...$('looks').children].forEach((b, i) => { b.style.setProperty('--c', GLOW[b.dataset.v]); b.style.setProperty('--i', i); });
    $('looks').onclick = e => { const b = e.target.closest('button'); if (b) this.play(b.dataset.v); };
    
    $('mkSee').onclick = () => { this.peek = ''; this.shut(true); };
    $('mkDone').onclick = () => this.peek && !isBoss(this.peek) ? this.unlock() : this.shut(true); $('mkX').onclick = () => this.back();
    const s = $('maker'); let from = null; s.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; from = [e.pointerId, e.clientX]; s.setPointerCapture(e.pointerId); }); s.addEventListener('pointermove', e => { if (from?.[0] === e.pointerId) { this.turn += (e.clientX - from[1]) * .012; from[1] = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => from = null);
  }
  get me() { return read(this.g.pick.mine); }
  /* Which panel you are on: every look has one, and both builds of the special ninja share theirs. */
  get key() { const l = this.g.pick.look; return this.own ? 'me' : isNight(l) ? 'ninja' : l; }
  code(v) { const m = this.g.pick.mine; if (v === 'ninja') { const c = night(read(m).build); this.g.enlist(c); return c; } return v === 'me' ? m : v; }
  get own() { return this.g.pick.look === this.g.pick.mine; }
  /* The step between Fight and the fight [owner]: pick somebody who is ready, nothing to make. The one you had last is already chosen. `after`: the fight they asked for. */
  open(after = this.after) { this.after = after; this.set_up(); $('mkDone').focus({ preventScroll: true }); }
  set_up() { const g = this.g; this.turn = 0; this.peek = ''; g.show('maker'); for (const b of $('looks').children) { const p = b.querySelector('img'); if (p && !p.src && b.dataset.v !== 'me' ) p.src = url('art/card-' + (b.dataset.v === 'ninja' ? picOf(night()) : b.dataset.v) + '.webp'); } g.mark(); this.draw(); }
  back() { this.shut(false); }
  shut(go) { const g = this.g, p = g.pick, f = go && this.after; this.after = null; if (f) p.picked = true; g.heroPicked(); if (f) return f(); g.goHome(); $('go').focus({ preventScroll: true }); }
  play(v) {
    const g = this.g; if (v !== 'me' && !g.career().wallet.owns(v)) { if (this.peek !== v) this.sure = 0; this.peek = v; return this.draw(); }
    const P = g.packsFor(this.code(v)); if (!g.have(P)) return g.wait(P, { t: 'Getting ' + (v === 'me' ? 'your ninja' : who(v).name) + ' ready' }, () => this.play(v)); this.peek = ''; g.pick.look = this.code(v); g.heroPicked(); g.newStar(); this.turn = 0; this.draw();
  }
  /* A hero can be had right here [owner, Jan 1, 2027]: one tap asks, the second buys. */
  unlock() {
    const C = this.g.career(), v = this.peek, can = C.wallet.can(v); if (can === 'short') return C.forCoins(); if (can !== 'ok') return; if (!this.sure) { const n = this.sure = Date.now(); setTimeout(() => { if (this.sure === n) { this.sure = 0; this.draw(); } }, 3500); return this.draw(); }
    this.sure = 0; if (!C.wallet.buy(v)) return; C.purse(); C.ta_da(v, 'Continue', () => $('mkDone').focus({ preventScroll: true })); this.play(v);
  }
  draw() {
    const g = this.g, c = this.me, own = this.own; $('looks').firstElementChild.style.setProperty('--c', NINJAS[c.ninja][5]);
    for (const b of $('looks').children) { const v = b.dataset.v, on = v === this.key, has = v === 'me' || g.career().wallet.owns(v); b.classList.toggle('on', on); b.classList.toggle('shut', !has); b.classList.toggle('peek', v === this.peek); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', v === 'me' ? 'Ninja' : who(v).name + (has ? '' : isBoss(v) ? ', beat them first' : ', in the shop')); }
    $('mkSee').hidden = !this.peek || isBoss(this.peek); g.career().purse();
    const w = g.career().wallet, stop = v => STOPS.findIndex(s => s.boss === v) + 1; const as = 'Fight as ' + (own ? 'Ninja' : who(this.key).name.replace('Lady ', '')), buy = this.peek && !isBoss(this.peek) && w.price(this.peek), miss = buy && w.can(this.peek) === 'short' ? buy - w.coins : 0; $('mkSee').textContent = as; $('mkDone').classList.toggle('sure', !!this.sure);
    if (this.peek && !isBoss(this.peek)) $('mkDone').innerHTML = this.sure ? 'Tap again to buy' : miss ? `Get ${COIN}${miss.toLocaleString('en')} more` : buy ? `Unlock ${COIN}${buy.toLocaleString('en')}` : 'Unlock, free'; else $('mkDone').textContent = this.peek ? as : 'Fight';
    for (const b of $('looks').children) { const v = b.dataset.v; if (v !== 'me') b.lastChild.innerHTML = isBoss(v) ? LOCK + 'Stop ' + stop(v) : w.price(v) ? COIN + w.price(v) : 'Free'; }
      const v = this.peek || this.key, [n, say] = v === 'me' ? ['Ninja', 'Hood, mask and sword. Change the colour in the shop.'] : !this.peek ? [who(v).name, isBoss(v) ? ROSTER[v].play : ITEMS[v].about] : isBoss(v) ? [who(v).name, `Win stop ${stop(v)} of the World Tour to play as ${who(v).name}.`] : [who(v).name, w.price(v) ? ITEMS[v].about : 'Your prize: pick one hero, free.']; const sg = signOf(this.code(v)); $('mkSay').innerHTML = `<b>${n}</b><p>${say}</p>${sg ? `<p class="sg"><svg aria-hidden="true"><use href="#i-s-${sg}"/></svg><span><b>${SIGNS[sg].name}</b> ${SIGNS[sg].text}</span></p>` : ''}`;
  }
}
