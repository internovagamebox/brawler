// The Character screen: make your own, or play as a hero you own. What can be chosen is in maker.js; heroes are bought in the shop (career.js).
import { ROSTER, isBoss } from './roster.js'; import { STOPS } from './tour.js';
import { SKINS, HAIRS, DYES, FACES, EYES, EXTRAS, BUILDS, COVERS, read, write, surprise } from './maker.js';
import { ITEMS } from './wallet.js'; import { url } from './packs.js';
const $ = id => document.getElementById(id), SHEET = url('art/maker.webp');
// each tab: [what it sets, its choices, where its pictures start on the sheet of 6 across and 4 down, or none for plain colours]
const TABS = { body: ['Body', [['build', 'Build', BUILDS, 16], ['skin', 'Skin', SKINS]]], face: ['Face', [['face', 'Face', FACES, 12], ['eye', 'Eyes', EYES]]], hair: ['Hair', [['hair', 'Style', HAIRS, 0], ['dye', 'Colour', DYES]]], extra: ['Extras', [['extra', 'Extras', EXTRAS, 18]]] };
/* A hero from the shop, or a boss from the World Tour. */
const who = v => isBoss(v) ? { name: ROSTER[v].name, about: ROSTER[v].play + ' Their own moves work in the World Tour. In a full arena they fight like everyone else.' } : ITEMS[v];
export class Creator {
  constructor(g) {
    this.g = g; this.tab = 'body'; this.turn = 0; this.after = null; this.close = 0;
    $('mkTabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<button data-v="${k}">${n}</button>`).join('');
    $('mkTabs').onclick = e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.v; this.turn = 0; this.draw(); $('mkOpts').scrollTop = 0; } };
    $('looks').onclick = e => { const b = e.target.closest('button'); if (b) this.play(b.dataset.v); };
    $('mkOpts').onclick = e => { const b = e.target.closest('[data-k]'); if (b) this.set(b.dataset.k, b.dataset.v); };
    $('mkRnd').onclick = () => { this.use(write(surprise(Math.random, g.pick.mine))); }; $('mkFit').onclick = () => { this.shut(false); g.career().openShop('menu'); };
    $('mkDone').onclick = () => this.shut(true); $('mkX').onclick = () => this.shut(false);
    const s = $('maker'); let from = null; s.addEventListener('pointerdown', e => { if (e.target.closest('button,#mkOpts')) return; from = [e.pointerId, e.clientX]; s.setPointerCapture(e.pointerId); }); s.addEventListener('pointermove', e => { if (from?.[0] === e.pointerId) { this.turn += (e.clientX - from[1]) * .012; from[1] = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => from = null);
  }
  get own() { return this.g.pick.look === this.g.pick.mine; }
  /* `after`: what to go on to when they press the gold button. The first time, that is the fight they asked for. */
  open(after = null) { const g = this.g; this.after = after; this.first = !g.pick.made; this.turn = 0; this.peek = ''; if (this.first) this.tab = 'body'; $('mkDone').textContent = after ? 'Fight' : 'Done'; $('mkT').textContent = this.first ? 'Make your character' : 'Character'; $('maker').classList.toggle('first', this.first); g.show('maker'); this.draw(); $('mkTabs').querySelector('.on')?.focus({ preventScroll: true }); }
  shut(go) { const g = this.g, f = go && this.after; this.after = null; g.pick.made = true; g.heroPicked(); if (f) return f(); g.goHome(); $('heroB').focus({ preventScroll: true }); }
  play(v) {
    const g = this.g; if (isBoss(v) && !g.career().wallet.owns(v)) { this.peek = v; return this.draw(); }
    if (v !== 'me' && !g.career().wallet.owns(v)) { this.shut(false); return g.career().openShop('maker', v); }
    const P = v === 'me' ? [] : g.packsFor(v); if (!g.have(P)) return g.wait(P, { t: 'Getting ' + who(v).name + ' ready' }, () => this.play(v)); this.peek = ''; g.pick.look = v === 'me' ? g.pick.mine : v; g.heroPicked(); g.newStar(); this.turn = 0; this.draw();
  }
  set(k, v) { const c = read(this.g.pick.mine); c[k] = typeof c[k] === 'number' ? +v : v; this.use(write(c)); }
  use(code) { const g = this.g; g.enlist(code); const P = g.packsFor(code); if (!g.have(P)) return g.wait(P, { t: 'Getting it ready' }, () => this.use(code)); g.pick.look = g.pick.mine = code; g.heroPicked(); g.newStar(); this.draw(); }
  draw() {
    const g = this.g, c = read(g.pick.mine), own = this.own; this.close = own && this.tab !== 'body' ? 1 : 0;
    for (const b of $('looks').children) { const v = b.dataset.v, on = v === 'me' ? own : v === g.pick.look, has = v === 'me' || g.career().wallet.owns(v); b.classList.toggle('on', on); b.classList.toggle('shut', !has); b.classList.toggle('peek', v === this.peek); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', v === 'me' ? 'Your own character' : who(v).name + (has ? '' : isBoss(v) ? ', beat them first' : ', in the shop')); }
    $('looks').querySelector(this.peek ? '.peek' : '.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('mkTabs').hidden = $('mkRnd').hidden = !own || !!this.peek; $('mkFit').hidden = this.first; for (const b of $('mkTabs').children) { b.classList.toggle('on', b.dataset.v === this.tab); b.setAttribute('aria-pressed', b.dataset.v === this.tab); }
    const box = $('mkOpts'), held = document.activeElement?.dataset?.k ? [document.activeElement.dataset.k, document.activeElement.dataset.v] : null; if (this.peek) { const c = ROSTER[this.peek], n = STOPS.findIndex(s => s.boss === this.peek) + 1; box.innerHTML = `<h2>${c.name}</h2><p>Locked. Win stop ${n} of the World Tour to play as ${c.name}.</p><p>${c.play}</p>`; return; }
    if (!own) { const I = who(g.pick.look); box.innerHTML = `<h2>${I.name}</h2><p>${I.about}</p>`; return; }
    box.innerHTML = TABS[this.tab][1].filter(([k]) => k !== 'dye' || !COVERS.includes(c.hair) || c.extra === 'beard' || c.extra === 'goatee').map(([k, name, list, at]) => { const pics = at !== undefined, now = pics ? list.find(o => o[0] === c[k])?.[1] ?? list[c[k]]?.[0] : list[c[k]][0], label = k === 'dye' && COVERS.includes(c.hair) ? 'Beard colour' : name;
      return `<h3>${label}: <b>${now}</b></h3><div class="${pics ? 'pics' : 'dots'}" role="group" aria-label="${label}">` + list.map((o, i) => { const v = pics && k !== 'face' ? o[0] : i, n = pics && k !== 'face' ? o[1] : o[0], on = c[k] === v; return `<button data-k="${k}" data-v="${v}" aria-pressed="${on}"${on ? ' class="on"' : ''} aria-label="${n}"${pics ? '' : ` style="--c:${o[1]}"`}>${pics ? `<i style="background-image:url(${SHEET});background-position:${(at + i) % 6 * 20}% ${((at + i) / 6 | 0) * 100 / 3}%"></i><span>${n}</span>` : '<i></i>'}</button>`; }).join('') + '</div>'; }).join('');
    if (held) box.querySelector(`[data-k="${held[0]}"][data-v="${held[1]}"]`)?.focus({ preventScroll: true });
  }
}
