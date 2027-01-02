// Buying a pass, World Tour or Champion [owner, Jan 2, 2027]: the page that says what each brings and what it costs where you are, and the way to the payment page and back. No clock, no "last chance".
// The card is typed on Stripe's own page. Only our server, after asking Stripe, says that it is yours (server/buy.js).
import { CHAMPFULL, FULL, champIn, priceIn, upIn, dollars, less, sold } from './prices.js'; import { STOPS } from './tour.js'; import { url } from './packs.js'; import { GLOW } from './creator.js'; import { inApp } from './account.js';
const $ = id => document.getElementById(id), KEY = 'brawler-buy';
export const get = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }; export const set = v => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch {} };
/* What each pass brings, in a few words. have: the World Tour Pass is theirs, so the Champion Pass costs the difference. */
export const NAME = { pass: 'World Tour Pass', champ: 'Champion Pass' }, PERKS = { pass: ['Tour stops 2 to 8', 'Your own rooms', 'Rook or Juno', 'Flag cape'], champ: ['World Tour Pass', 'Rook and Juno', 'Night Blade', 'Five outfits', 'Gold cape'] };
export const perks = k => `<span class="perks">${PERKS[k].map(t => `<span>${t}</span>`).join('')}</span>`, cost = (c, k = 'pass', have = false) => k === 'pass' ? [priceIn(c), FULL] : have ? [upIn(c), CHAMPFULL - FULL] : [champIn(c), CHAMPFULL];
/* The price as words and pictures: crossed out only where somebody really pays less than the full price. */
export const tag = (c, k, have) => { const [p, full] = cost(c, k, have); return p < full ? `<s aria-hidden="true">${dollars(full)}</s><b>${dollars(p)}</b>` : `<b>${dollars(p)}</b>`; };
const ART = { pass: ['card-trueno', 'card-zuma', 'card-nefra', 'card-oyama'], champ: ['card-ninja8', 'card-rook', 'fit-titan', 'card-juno'] };
/* What the payment page says when it sends the player back: paid, or changed their mind. Read and wiped from the address at once. */
let cameBack = ''; { const m = /^#(paid|unpaid)$/.exec(globalThis.location?.hash || ''); if (m) { cameBack = m[1]; history.replaceState(null, '', location.pathname + location.search); } }
export class Cash {
  /* g: account() · wallet · place(country) · next() where the gold button goes · go() · draw() after a change · where() and put(w) the screen to come back to */
  constructor(g) {
    Object.assign(this, { g, shop: null, said: '', busy: false, tier: 'pass', only: false }); this.country = ''; 
    addEventListener('pageshow', e => e.persisted && this.again());
    $('cashB').onclick = () => this.buy(); $('cashO').onclick = e => { const b = e.target.closest('button'); if (b && !this.busy) { this.tier = b.dataset.v; this.said = ''; this.draw(); } }; $('cashX').onclick = () => this.shut(); $('cashG').onclick = () => { this.shut(); g.go(); }; $('cashK').onclick = () => { $('cashK').hidden = true; $('cashC').hidden = false; $('cashI').focus(); }; $('cashC').onsubmit = e => { e.preventDefault(); this.code(); };
  }
  /* The phone's own back button can bring this page back just as it was left. */
  again() { this.busy = false; if (this.shown) this.draw(); }
  get shown() { return !$('cash').hidden; }
  /* Asks once whether the passes are sold for money here. No answer: it stays as this phone last knew it. */
  async start() {
    try { const r = await fetch('/buy/shop'); if (r.ok) this.shop = await r.json(); } catch {} const w = this.g.wallet, on = this.shop ? !!this.shop.on : !!w.deal.cash; this.country = this.shop?.country || w.deal.country || ''; w.strike({ cash: on, country: this.country }); this.g.draw();
    const was = get(); const A = this.g.account(); if (!on || !was || A.turning || !cameBack && !was.sign) return; if (!cameBack && !A.on) { if (!A.entering) set(null); return; } if (was.pack) return this.till.back(was, cameBack); this.g.put(was); this.open(was.tier, was.only); if (was.sign) A.shut(); if (cameBack === 'paid') return this.settle(was.t); set(null); if (cameBack) { this.said = 'Nothing was taken. You can buy it whenever you like.'; this.draw(); }
  }
  /* Signed in on the way to buying: back to the price. */
  signed() { const was = get(); if (was?.sign && was.pack) return this.till.back(was, ''); if (was?.sign) { this.g.put(was); this.open(was.tier, was.only); this.g.account().shut(); } }
  /* tier: which pass is picked. only: they chose it in the shop already, so the other one is left out. */
  get got() { return this.g.wallet.owns(this.tier); }
  get have() { return this.g.wallet.owns('pass'); }
  way() { return { ...this.g.where(), tier: this.tier, only: this.only }; }
  open(tier = 'pass', only = false) { this.said = ''; this.tier = tier === 'champ' ? tier : 'pass'; this.only = !!only; $('cashF').innerHTML = (this.tier === 'champ' ? ['card-ninja8', 'card-rook', 'fit-titan', 'card-juno', 'fit-marshal', 'fit-silk', 'fit-iron'].map(a => [a, '#ffc21f']) : STOPS.slice(1).filter(s => s.boss).map(s => ['card-' + s.boss, GLOW[s.boss]])).map(([a, c]) => `<i style="--c:${c}"><img alt="" src="${url('art/' + a + '.webp')}"></i>`).join(''); $('cash').hidden = false; $('cashC').hidden = true; this.draw(); (this.got ? $('cashG') : $('cashB')).focus({ preventScroll: true }); }
  shut() { $('cash').hidden = true; if (!this.busy) set(null); this.g.draw(); }
  draw() {
    const c = this.country, k = this.tier, have = this.have, got = this.got, up = have && !got, [p, full] = cost(c, k, have), off = less(p, full), name = this.g.place(c), deal = this.g.wallet.deal.pass || {}, S = $('cash'), can = sold(c), code = !$('cashC').hidden; S.classList.toggle('got', got); $('cashT').textContent = got ? 'You have the ' + NAME[k] : up ? 'Go Champion' : this.only ? NAME[k] : 'Choose your pass';
    const show = this.only || have ? [k] : ['pass', 'champ'], O = $('cashO'), key = show + c + have; if (O.dataset.key !== key) { O.dataset.key = key; O.innerHTML = show.map(v => `<button data-v="${v}"><span class="art" aria-hidden="true">${ART[v].map(a => `<i><img alt="" src="${url('art/' + a + '.webp')}"></i>`).join('')}</span><strong>${NAME[v]}</strong>${perks(v)}<em>${tag(c, v, have)}</em></button>`).join(''); } for (const b of O.children) { b.setAttribute('aria-pressed', b.dataset.v === k); b.disabled = show.length < 2; }
    $('cashP').innerHTML = `<span class="sr">${off ? `Full price ${dollars(full)}. Your price` : 'Price'}: </span>${tag(c, k, have)}${off ? `<em>${off}% off in ${name}</em>` : ''}<small>${up ? 'You only pay the difference. ' : ''}Pay once. It is yours for good.</small>`; const B = $('cashB'); B.textContent = this.busy ? 'One moment…' : can ? (up ? 'Upgrade for ' : 'Buy for ') + dollars(p) : 'Not sold here yet'; B.disabled = this.busy || !can; $('cashG').textContent = this.g.next();
    for (const e of S.querySelectorAll('[data-when]')) e.hidden = (e.dataset.when === 'got') !== got; $('cashC').hidden = have || !code; $('cashK').hidden = have || code || !this.shop?.codes; $('cashE').hidden = !this.shop?.test; $('cashD').textContent = deal.how === 'code' ? 'Unlocked with a code. Sign in with Google on another phone and it is there too.' : 'Your receipt is in your email. Sign in with Google on another phone and it is there too.';
    const M = $('cashM'); M.textContent = this.said; M.hidden = !M.textContent;
  }
  say(t) { this.said = t; this.busy = false; this.draw(); }
  async ask(what, m = {}) { const A = this.g.account(), r = await fetch('/buy/' + what, { method: 'POST', body: JSON.stringify({ k: A.me.k, ...m }) }); if (r.status === 403) { A.sync(); return { why: 'who' }; } const a = await r.json(); if (a.pass) { this.g.wallet.strike({ pass: a.pass, ...(a.coins >= 0 ? { coins: a.coins } : {}) }); this.g.draw(); } return a; }
  /* It belongs to an account, so signing in comes first. Then you see the price once more before anything is paid. */
  signIn() { set({ ...this.way(), sign: 1 }); const A = this.g.account(); A.said = inApp() ? '' : 'Sign in first, so your pass is yours on every phone.'; A.open(); }
  async buy() {
    if (this.busy) return; if (!this.g.account().on) return this.signIn(); this.busy = true; this.said = ''; this.draw();
    try { const a = await this.ask('start', this.tier === 'champ' ? { tier: 'champ' } : {}); if (a.pass && this.got) return this.won(); if (a.t) { set({ ...this.way(), t: a.t }); return location.assign(a.to); } if (a.why === 'where') return this.say('Passes are not sold where you are.'); if (a.why === 'who') { this.busy = false; this.draw(); return this.signIn(); } this.say('The payment page is not opening right now. Nothing was taken. Try again in a minute.'); } catch { this.say('No connection. Nothing was taken. Try again.'); }
  }
  /* Back from paying: the server asks Stripe, which can take a few seconds. */
  async settle(t) {
    this.busy = true; this.said = 'Checking your payment…'; this.draw(); for (let i = 0; i < 12; i++) { try { const a = await this.ask('check', { t }); if (a.pass && this.got) return this.won(); if (a.why === 'who') break; } catch {} await new Promise(k => setTimeout(k, i < 4 ? 1200 : 3000)); }
    this.say('Your payment is still on its way. Your pass opens by itself as soon as it arrives. You do not need to pay again.');
  }
  won() { set(null); this.busy = false; this.said = ''; this.g.bought(); this.draw(); $('cashG').focus({ preventScroll: true }); }
  async code() {
    const c = $('cashI').value.trim(); if (!c || this.busy) return; if (!this.g.account().on) return this.signIn(); this.busy = true; this.said = ''; this.draw();
    try { const a = await this.ask('code', { c }); if (a.pass?.on) return this.won(); this.say(a.why === 'no' ? 'That code does not work. Check the letters.' : a.why === 'many' ? 'Too many tries with this account.' : 'That did not work. Try again in a minute.'); } catch { this.say('No connection. Try again.'); }
  }
}
