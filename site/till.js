// Buying coins: three packs, what each one buys and what it costs where you are. Tap a pack, then the one gold button, which says the price. No clock, no "best value", no surprises.
// Like All-access: the card is typed on Stripe's own page, and only our server says that it was paid (server/buy.js). [owner, Jan 1, 2027]
import { PACKS, packFull, packIn, dollars, sold } from './prices.js'; import { get, set } from './cash.js'; import { inApp } from './install.js';
const $ = id => document.getElementById(id), many = n => n.toLocaleString('en');
export class Till {
  /* g: cash (the questions to the server) · coin (its picture) · wallet · account() · where() and put(w) the screen to come back to · bought() · leave() */
  constructor(g) { Object.assign(this, { g, pick: PACKS[0][0], miss: 0, name: '', said: '', busy: false }); $('coinB').onclick = () => this.done ? this.g.leave() : this.buy(); addEventListener('pageshow', e => e.persisted && this.again()); }
  again() { this.busy = false; if (!$('coins').hidden) this.draw(); }
  need(miss, name = '') { this.miss = miss; this.name = name; this.draw(); }
  open(miss, name, pack) { this.said = ''; this.done = false; this.pick = pack || (PACKS.find(p => p[0] >= miss) || PACKS.at(-1))[0]; this.need(miss, name); }
  shut() { if (!this.busy) set(null); this.said = ''; }
  draw() {
    const C = this.g.cash, c = C.country, on = !!this.g.wallet.deal.cash, can = on && sold(c), B = $('coinB'), P = $('packs');
    $('coinP').textContent = !on ? 'Win coins in fights and the World Tour.' : !can ? 'Win coins in fights and the World Tour. Coin packs are not sold where you are.' : this.miss ? `You need ${many(this.miss)} more for ${this.name}. Win them in fights and the World Tour, or buy a pack.` : 'Win coins in fights and the World Tour, or buy a pack.';
    P.hidden = B.hidden = $('coinS').hidden = !can; $('coinE').hidden = !C.shop?.test; const M = $('coinM'); M.textContent = this.said; M.hidden = !this.said; if (!can) return;
    if (!P.children.length) { P.innerHTML = PACKS.map(([n]) => `<button data-n="${n}"></button>`).join(''); for (const b of P.children) b.onclick = () => { if (this.busy) return; this.pick = +b.dataset.n; this.said = ''; this.done = false; this.draw(); }; }
    PACKS.forEach(([n, buys], i) => { const b = P.children[i], p = packIn(n, c), f = packFull(n); b.setAttribute('aria-pressed', n === this.pick && !this.done); b.innerHTML = `<span>${this.g.coin}${many(n)}</span><small>${buys}</small><b>${p < f ? `<s><i class="sr">Full price </i>${dollars(f)}</s>` : ''}${dollars(p)}</b>`; });
    B.disabled = this.busy; B.textContent = this.busy ? 'One moment…' : this.done ? 'Back to the shop' : `Buy ${many(this.pick)} for ${dollars(packIn(this.pick, c))}`;
  }
  say(t) { this.said = t; this.busy = false; this.draw(); }
  /* Coins belong to an account, so they are never lost with a phone. */
  signIn() { set({ ...this.g.where(), pack: this.pick, sign: 1 }); const A = this.g.account(); A.why = 'to buy coins'; if (inApp()) A.back = ''; A.open(); }
  async buy() {
    if (this.busy) return; if (!this.g.account().on) return this.signIn(); this.busy = true; this.said = ''; this.draw();
    try { const a = await this.g.cash.ask('start', { coins: this.pick }); if (a.t) { set({ ...this.g.where(), pack: this.pick, t: a.t }); return location.assign(a.to); } if (a.why === 'where') return this.say('Coin packs are not sold where you are.'); if (a.why === 'who') { this.busy = false; this.draw(); return this.signIn(); } this.say('The payment page is not opening right now. Nothing was taken. Try again in a minute.'); } catch { this.say('No connection. Nothing was taken. Try again.'); }
  }
  /* Back from signing in, or from the payment page: the same pack, and what happened. */
  back(was, came) { this.g.put(was); if (was.sign) { set(null); this.g.account().shut(); } if (came === 'paid') return this.settle(was); set(null); if (came) this.say('Nothing was taken. You can buy it whenever you like.'); }
  async settle(was) {
    this.busy = true; this.said = 'Checking your payment…'; this.draw(); for (let i = 0; i < 12; i++) { try { const a = await this.g.cash.ask('check', { t: was.t }); if (a.paid) { set(null); this.miss = 0; this.done = true; this.g.bought(); return this.say(`${many(was.pack)} coins are yours. Your receipt is in your email.`); } if (a.why === 'who') break; } catch {} await new Promise(k => setTimeout(k, i < 4 ? 1200 : 3000)); }
    set(null); this.say('Your payment is still on its way. The coins arrive by themselves. You do not need to pay again.');
  }
}
