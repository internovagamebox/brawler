// Buying All-access: the page that says what you get and what it costs where you are, and the way to the payment page and back. No clock, no "last chance".
// The card is typed on Paddle's own page (pay.html). Only our server, after asking Paddle, says that it is yours (server/buy.js).
import { FULL, priceIn, dollars, less, sold } from './prices.js'; import { STOPS } from './tour.js'; import { url } from './packs.js'; import { GLOW } from './creator.js'; import { inApp } from './account.js';
const $ = id => document.getElementById(id), KEY = 'brawler-buy';
const get = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } }, set = v => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch {} };
/* The price as words and pictures: crossed out only where somebody really pays less than the full price. */
export const tag = c => { const p = priceIn(c); return p < FULL ? `<s aria-hidden="true">${dollars(FULL)}</s><b>${dollars(p)}</b>` : `<b>${dollars(p)}</b>`; };
/* What the payment page says when it sends the player back: paid, or changed their mind. Read and wiped from the address at once. */
let cameBack = ''; { const m = /^#(paid|unpaid)$/.exec(globalThis.location?.hash || ''); if (m) { cameBack = m[1]; history.replaceState(null, '', location.pathname + location.search); } }
export class Cash {
  /* g: account() · wallet · place(country) · next() where the gold button goes · go() · draw() after a change · where() and put(w) the screen to come back to */
  constructor(g) {
    Object.assign(this, { g, shop: null, said: '', busy: false, sure: 0 }); this.country = ''; 
    $('cashB').onclick = () => this.buy(); $('cashX').onclick = () => this.shut(); $('cashG').onclick = () => { this.shut(); g.go(); }; $('cashR').onclick = () => this.refund(); $('cashK').onclick = () => { $('cashK').hidden = true; $('cashC').hidden = false; $('cashI').focus(); }; $('cashC').onsubmit = e => { e.preventDefault(); this.code(); };
  }
  get shown() { return !$('cash').hidden; }
  /* Asks once whether All-access is sold for money here. No answer: it stays as this phone last knew it. */
  async start() {
    try { const r = await fetch('/buy/shop'); if (r.ok) this.shop = await r.json(); } catch {} const w = this.g.wallet, on = this.shop ? !!this.shop.on : !!w.deal.cash; this.country = this.shop?.country || w.deal.country || ''; w.strike({ cash: on, country: this.country }); this.g.draw();
    const was = get(); const A = this.g.account(); if (!on || !was || !cameBack && !was.sign) return; if (!cameBack && !A.on) { if (!A.entering) set(null); return; } this.g.put(was); this.open(); if (was.sign) A.shut(); if (cameBack === 'paid') return this.settle(was.t); set(null); if (cameBack) { this.said = 'Nothing was taken. You can buy it whenever you like.'; this.draw(); }
  }
  /* Signed in on the way to buying: back to the price. */
  signed() { const was = get(); if (was?.sign) { this.g.put(was); this.open(); this.g.account().shut(); } }
  open() { this.said = ''; this.sure = 0; $('cashF').innerHTML ||= STOPS.slice(1).filter(s => s.boss).map(s => `<i style="--c:${GLOW[s.boss]}"><img alt="" src="${url('art/card-' + s.boss + '.webp')}"></i>`).join(''); $('cash').hidden = false; $('cashC').hidden = true; this.draw(); (this.g.wallet.owns('pass') ? $('cashG') : $('cashB')).focus({ preventScroll: true }); }
  shut() { $('cash').hidden = true; if (!this.busy) set(null); this.g.draw(); }
  draw() {
    const c = this.country, p = priceIn(c), off = less(p), name = this.g.place(c), got = this.g.wallet.owns('pass'), deal = this.g.wallet.deal.pass || {}, S = $('cash'), can = sold(c), code = !$('cashC').hidden; S.classList.toggle('got', got); $('cashT').textContent = got ? 'You have All-access' : 'All-access';
    $('cashP').innerHTML = `<span class="sr">${off ? `Full price ${dollars(FULL)}. Your price` : 'Price'}: </span>${tag(c)}${off ? `<em>${off}% off in ${name}</em>` : ''}<small>Pay once. It is yours for good.</small>`; const B = $('cashB'); B.textContent = this.busy ? 'One moment…' : can ? 'Buy for ' + dollars(p) : 'Not sold here yet'; B.disabled = this.busy || !can; $('cashG').textContent = this.g.next();
    for (const e of S.querySelectorAll('[data-when]')) e.hidden = (e.dataset.when === 'got') !== got; $('cashC').hidden = got || !code; $('cashK').hidden = got || code || !this.shop?.codes; $('cashE').hidden = !this.shop?.test; $('cashD').textContent = deal.how === 'code' ? 'Unlocked with a code. Sign in with Google on another phone and it is there too.' : 'Your receipt is in your email. Sign in with Google on another phone and it is there too.';
    const R = $('cashR'); R.hidden = !got || !(deal.until > Date.now()); R.disabled = this.busy; R.textContent = this.sure ? 'Tap again to refund' : 'Ask for a refund'; R.classList.toggle('sure', !!this.sure); const M = $('cashM'); M.textContent = this.sure ? 'You get all your money back, and All-access switches off.' : this.said; M.hidden = !M.textContent;
  }
  say(t) { this.said = t; this.busy = false; this.draw(); }
  async ask(what, m = {}) { const A = this.g.account(), r = await fetch('/buy/' + what, { method: 'POST', body: JSON.stringify({ k: A.me.k, ...m }) }); if (r.status === 403) { A.sync(); return { why: 'who' }; } const a = await r.json(); if (a.pass) { this.g.wallet.strike({ pass: a.pass }); this.g.draw(); } return a; }
  /* It belongs to an account, so signing in comes first. Then you see the price once more before anything is paid. */
  signIn() { set({ ...this.g.where(), sign: 1 }); const A = this.g.account(); A.said = inApp() ? '' : 'Sign in first, so All-access is yours on every phone.'; A.open(); }
  async buy() {
    if (this.busy) return; if (!this.g.account().on) return this.signIn(); this.busy = true; this.said = ''; this.draw();
    try { const a = await this.ask('start'); if (a.pass?.on) return this.won(); if (a.t) { set({ ...this.g.where(), t: a.t }); return location.assign('/pay?t=' + a.t); } if (a.why === 'who') { this.busy = false; this.draw(); return this.signIn(); } this.say('The payment page is not opening right now. Nothing was taken. Try again in a minute.'); } catch { this.say('No connection. Nothing was taken. Try again.'); }
  }
  /* Back from paying: the server asks Paddle, which can take a few seconds. */
  async settle(t) {
    this.busy = true; this.said = 'Checking your payment…'; this.draw(); for (let i = 0; i < 12; i++) { try { const a = await this.ask('check', { t }); if (a.pass?.on) return this.won(); if (a.why === 'who') break; } catch {} await new Promise(k => setTimeout(k, i < 4 ? 1200 : 3000)); }
    this.say('Your payment is still on its way. All-access opens by itself as soon as it arrives. You do not need to pay again.');
  }
  won() { set(null); this.busy = false; this.said = ''; this.g.bought(); this.draw(); $('cashG').focus({ preventScroll: true }); }
  async refund() {
    if (this.busy) return; if (!this.sure) { const n = this.sure = Date.now(); this.draw(); setTimeout(() => { if (this.sure === n) { this.sure = 0; this.draw(); } }, 6000); return; } this.sure = 0; this.busy = true; this.said = 'One moment…'; this.draw();
    try { const a = await this.ask('refund'); this.say(a.back ? 'Your money is on its way back. It can take a few days to reach you, and your receipt email will have the details.' : a.why === 'late' ? 'The 7 days are over.' : a.why === 'ask' ? 'We could not do this here. Use the link in your receipt email.' : 'That did not work. Nothing changed. Try again in a minute.'); } catch { this.say('No connection. Nothing changed. Try again.'); }
  }
  async code() {
    const c = $('cashI').value.trim(); if (!c || this.busy) return; if (!this.g.account().on) return this.signIn(); this.busy = true; this.said = ''; this.draw();
    try { const a = await this.ask('code', { c }); if (a.pass?.on) return this.won(); this.say(a.why === 'no' ? 'That code does not work. Check the letters.' : a.why === 'many' ? 'Too many tries with this account.' : 'That did not work. Try again in a minute.'); } catch { this.say('No connection. Try again.'); }
  }
}
