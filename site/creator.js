// Choosing who you fight as, the step between Fight and the fight; and the screen where you make a character of your own, opened from the shop. What can be chosen is in maker.js; heroes are bought in the shop (career.js).
import { ROSTER, isBoss } from './roster.js'; import { STOPS } from './tour.js';
import { SKINS, HAIRS, DYES, FACES, EYES, EXTRAS, BUILDS, COVERS, read, write, surprise } from './maker.js';
import { SIGNS, signOf } from './sim.js'; import { ITEMS } from './wallet.js'; import { url } from './packs.js';
const COIN = '<svg aria-hidden="true"><use href="#i-coin"/></svg>', LOCK = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="#fff" stroke-width="1.8"/><rect x="1" y="6" width="10" height="8" rx="2" fill="#fff"/></svg>', $ = id => document.getElementById(id), SHEET = url('art/maker.webp');
// each tab: [what it sets, its choices, where its pictures start on the sheet of 6 across and 4 down, or none for plain colours]
const TABS = { body: ['Body', [['build', 'Build', BUILDS, 16], ['skin', 'Skin', SKINS]]], face: ['Face', [['face', 'Face', FACES, 12], ['eye', 'Eyes', EYES]]], hair: ['Hair', [['hair', 'Style', HAIRS, 0], ['dye', 'Colour', DYES]]], extra: ['Extras', [['extra', 'Extras', EXTRAS, 18]]] };
/* A hero from the shop, or a boss from the World Tour. */
export { LOCK }; export const GLOW = { me: '#2360c4', tarn: '#4c2a7d', sable: '#d2a344', rook: '#134d5d', juno: '#f24987', vento: '#1f9267', trueno: '#a43575', zuma: '#ea923d', nefra: '#48a6b2', oyama: '#c92928', sterling: '#a0d4ec', freya: '#205ab1', orbit: '#41171b' }; // the colour behind each fighter
const who = v => isBoss(v) ? { name: ROSTER[v].name, about: ROSTER[v].play + ' Their own moves work in the World Tour. In a full arena they fight like everyone else.' } : ITEMS[v];
export class Creator {
  constructor(g) {
    this.g = g; this.tab = 'body'; this.turn = 0; this.after = null; this.close = 0; this.choosing = true;
    $('mkTabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-v="${k}">${n}</button>`).join('');
    $('mkTabs').onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.v; this.turn = 0; this.draw(); $('mkOpts').scrollTop = 0; } };
    [...$('looks').children].forEach((b, i) => { b.style.setProperty('--c', GLOW[b.dataset.v]); b.style.setProperty('--i', i); });
    $('looks').onclick = e => { const b = e.target.closest('button'); if (b) this.play(b.dataset.v); };
    $('mkOpts').onclick = e => { const b = e.target.closest('[data-k]'); if (b) this.set(b.dataset.k, b.dataset.v); };
    $('mkRnd').onclick = () => { this.use(write(surprise(Math.random, g.pick.mine))); }; $('mkSee').onclick = () => { g.career().openShop('maker', this.peek); };
    $('mkDone').onclick = () => this.shut(true); $('mkX').onclick = () => this.back();
    const s = $('maker'); let from = null; s.addEventListener('pointerdown', e => { if (e.target.closest('button,#mkOpts')) return; from = [e.pointerId, e.clientX]; s.setPointerCapture(e.pointerId); }); s.addEventListener('pointermove', e => { if (from?.[0] === e.pointerId) { this.turn += (e.clientX - from[1]) * .012; from[1] = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => from = null);
  }
  get own() { return this.g.pick.look === this.g.pick.mine; }
  /* The step between Fight and the fight [owner]: pick somebody who is ready, nothing to make. The one you had last is already chosen. `after`: the fight they asked for. */
  open(after = this.after) { this.after = after; this.set_up(true); $('mkDone').focus({ preventScroll: true }); }
  /* Making your own is in the shop, with the clothes. */
  make() { const p = this.g.pick; this.g.career().tryOn = null; this.was = [p.look, p.mine]; p.look = p.mine; this.set_up(false); this.g.newStar(); $('mkTabs').querySelector('.on').focus({ preventScroll: true }); }
  set_up(choosing) { this.choosing = choosing; this.turn = 0; this.peek = ''; this.tab = 'body'; this.g.show('maker'); $('maker').classList.toggle('choose', choosing); $('mkT').textContent = choosing ? 'Choose your fighter' : 'Your character'; if (choosing) for (const b of $('looks').children) { const p = b.querySelector('img'); if (p && !p.src) p.src = url('art/card-' + b.dataset.v + '.webp'); } this.draw(); }
  back() { this.shut(false); }
  shut(go) { const g = this.g, p = g.pick; if (!this.choosing) { if (go) p.made = true; else { [p.look, p.mine] = this.was; g.enlist(p.mine); } g.heroPicked(); return g.career().openShop(g.career().back); } const f = go && this.after; this.after = null; if (f) p.picked = true; g.heroPicked(); if (f) return f(); g.goHome(); $('go').focus({ preventScroll: true }); }
  play(v) {
    const g = this.g; if (v !== 'me' && !g.career().wallet.owns(v)) { this.peek = v; return this.draw(); }
    const P = v === 'me' ? [] : g.packsFor(v); if (!g.have(P)) return g.wait(P, { t: 'Getting ' + who(v).name + ' ready' }, () => this.play(v)); this.peek = ''; g.pick.look = v === 'me' ? g.pick.mine : v; g.heroPicked(); g.newStar(); this.turn = 0; this.draw();
  }
  set(k, v) { const c = read(this.g.pick.mine); c[k] = typeof c[k] === 'number' ? +v : v; this.use(write(c)); }
  use(code) { const g = this.g; g.enlist(code); const P = g.packsFor(code); if (!g.have(P)) return g.wait(P, { t: 'Getting it ready' }, () => this.use(code)); g.pick.look = g.pick.mine = code; g.heroPicked(); g.newStar(); this.draw(); }
  draw() {
    const g = this.g, c = read(g.pick.mine), own = this.own, ch = this.choosing; this.close = !ch && this.tab !== 'body' ? 1 : 0;
    for (const b of $('looks').children) { const v = b.dataset.v, on = v === 'me' ? own : v === g.pick.look, has = v === 'me' || g.career().wallet.owns(v); b.classList.toggle('on', on); b.classList.toggle('shut', !has); b.classList.toggle('peek', v === this.peek); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', v === 'me' ? 'Your own character' : who(v).name + (has ? '' : isBoss(v) ? ', beat them first' : ', in the shop')); }
    $('mkTabs').hidden = $('mkRnd').hidden = ch; $('looks').hidden = !ch; $('looks').firstChild.hidden = !g.pick.made; $('mkSee').hidden = !this.peek || isBoss(this.peek); for (const b of $('mkTabs').children) { b.classList.toggle('on', b.dataset.v === this.tab); b.setAttribute('aria-pressed', b.dataset.v === this.tab); }
    const w = g.career().wallet, stop = v => STOPS.findIndex(s => s.boss === v) + 1; $('mkDone').textContent = !ch ? 'Done' : this.peek ? 'Fight as ' + (own ? 'you' : who(g.pick.look).name.replace('Lady ', '')) : 'Fight'; $('mkOpts').hidden = ch;
    if (ch) { for (const b of $('looks').children) { const v = b.dataset.v; if (v !== 'me') b.lastChild.innerHTML = isBoss(v) ? LOCK + 'Stop ' + stop(v) : w.price(v) ? COIN + w.price(v) : 'Free'; }
      const v = this.peek || (own ? 'me' : g.pick.look), [n, say] = v === 'me' ? ['You', 'The character you made, in your country’s colours.'] : !this.peek ? [who(v).name, isBoss(v) ? ROSTER[v].play : ITEMS[v].about] : isBoss(v) ? [who(v).name, `Win stop ${stop(v)} of the World Tour to play as ${who(v).name}.`] : [who(v).name, w.price(v) ? `${ITEMS[v].about} ${w.price(v)} coins in the shop.` : 'Your prize: pick one hero in the shop, free.']; const sg = signOf(v === 'me' ? g.pick.mine : v); $('mkSay').innerHTML = `<b>${n}</b><p>${say}</p>${sg ? `<p class="sg"><svg aria-hidden="true"><use href="#i-s-${sg}"/></svg><span><b>${SIGNS[sg].name}</b> ${SIGNS[sg].text}</span></p>` : ''}`; return; }
    const box = $('mkOpts'), held = document.activeElement?.dataset?.k ? [document.activeElement.dataset.k, document.activeElement.dataset.v] : null;
    box.innerHTML = TABS[this.tab][1].filter(([k]) => k !== 'dye' || !COVERS.includes(c.hair) || c.extra === 'beard' || c.extra === 'goatee').map(([k, name, list, at]) => { const pics = at !== undefined, now = pics ? list.find(o => o[0] === c[k])?.[1] ?? list[c[k]]?.[0] : list[c[k]][0], label = k === 'dye' && COVERS.includes(c.hair) ? 'Beard colour' : name;
      return `<h3>${label}: <b>${now}</b></h3><div class="${pics ? 'pics' : 'dots'}" role="group" aria-label="${label}">` + list.map((o, i) => { const v = pics && k !== 'face' ? o[0] : i, n = pics && k !== 'face' ? o[1] : o[0], on = c[k] === v; return `<button data-k="${k}" data-v="${v}" aria-pressed="${on}"${on ? ' class="on"' : ''} aria-label="${n}"${pics ? '' : ` style="--c:${o[1]}"`}>${pics ? `<i style="background-image:url(${SHEET});background-position:${(at + i) % 6 * 20}% ${((at + i) / 6 | 0) * 100 / 3}%"></i><span>${n}</span>` : '<i></i>'}</button>`; }).join('') + '</div>'; }).join('');
    if (held) box.querySelector(`[data-k="${held[0]}"][data-v="${held[1]}"]`)?.focus({ preventScroll: true });
  }
}
