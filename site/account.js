// Saving your progress to an account, with Google sign-in. Nobody has to: without an account everything stays on the phone, as before.
// The page says where the account server is (data-account, set by tools/build.mjs); a copy of the game without that address has no accounts at all.
// Google tells our server one ID number and nothing else. The phone never sees it: it gets a key of its own, and keeps that with the progress.
import { empty, merge, tidy } from './saves.js'; import { inApp, copy } from './install.js';
const root = globalThis.document?.documentElement, AT = root?.dataset.account || '', KEY = 'brawler-account', $ = id => document.getElementById(id);
const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/* Google refuses to sign anyone in inside other apps' own browsers. */
export { inApp };
/* What Google's page sent back is read and wiped from the address before the rest of the game looks at it. */
let back = ''; { const m = AT && /^#hi=([\w.]{2,120})$/.exec(location.hash); if (m) { back = m[1]; history.replaceState(null, '', location.pathname + location.search); } }

/* The same choices in any order are the same: compared as they came, a signed-in phone once reloaded for ever (Dec 30, 2026). */
const flat = p => JSON.stringify(Object.entries(p || {}).sort(([a], [b]) => a < b ? -1 : 1));
export class Account {
  /* g: grab() what this phone has · take(save, all) puts a merged save in place · idle() is the menu open · wipe() forget it all · snd */
  constructor(g) {
    Object.assign(this, { g, me: get(), known: null, busy: null, again: false, late: 0, said: '', sure: 0 }); if (!AT) return; $('saveB').hidden = false; $('saveB').onclick = () => this.open(); $('acctX').onclick = () => this.shut(); $('acct').onclick = e => { if (e.target === $('acct')) this.shut(); };
    $('acctG').onclick = () => this.leave(); $('acctC').onclick = async () => { $('acctC').textContent = await copy(location.origin + (this.back || '/' + (this.g.carry?.() || ''))) ? 'Copied' : location.host; }; /* what they came for, or their progress, comes along */ $('acctO').onclick = () => this.out(); $('acctD').onclick = () => this.remove();
    addEventListener('pagehide', () => this.last()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.last(); }); addEventListener('online', () => this.soon(0)); addEventListener('keydown', e => { if (e.code === 'Escape' && !$('acct').hidden) this.shut(); });
    if (back) this.enter(back); else if (this.on) this.sync(true); try { if (sessionStorage.getItem('brawler-hello')) { sessionStorage.removeItem('brawler-hello'); this.open(); } } catch {} this.draw();
  }
  get can() { return !!AT; }
  get on() { return !!this.me.k; }
  keep() { set(this.me); }
  /* What this phone has, stamped with the moment a choice last changed. */
  mine() { const s = this.g.grab(), own = JSON.stringify(s.own); if (own !== this.me.own) { this.me.at = this.me.own || !this.on ? Date.now() : 0; this.me.own = own; this.keep(); } return { ...s, at: this.me.at || 0 }; }
  /* Which pass is theirs, and how many coins they paid for, travels with every answer. */
  deal(r) { if (r.pass) this.g.deal(r.pass, r.coins); }
  async ask(what, body) { const r = await fetch(AT + '/' + what, { method: 'POST', body: JSON.stringify(body), credentials: 'omit' }); if (r.status === 403) return { gone: true }; if (!r.ok) throw Error('account ' + r.status); return r.json(); }
  /* ---------- signing in: off to Google and back ---------- */
  async leave() { if (this.going) return; this.going = true; $('acctG').disabled = true; const v = hex(crypto.getRandomValues(new Uint8Array(32))); try { sessionStorage.setItem('brawler-check', v); } catch {} location.assign(AT + '/google?c=' + await hash(v) + (AT.startsWith('http') ? '&to=site' : '')); setTimeout(() => { this.going = false; $('acctG').disabled = false; }, 8000); }
  async enter(t) {
    this.entering = true;
    if (t === 'no') { this.said = 'Google did not sign you in. Try again when you are ready.'; return this.open(); } if (t === 'off') { this.said = 'Signing in is not ready yet. Your progress is still on this phone.'; return this.open(); }
    let v = ''; try { v = sessionStorage.getItem('brawler-check') || ''; sessionStorage.removeItem('brawler-check'); } catch {} this.said = 'Signing you in…'; this.open(); const who = t.split('.')[0], same = !this.me.owner || this.me.owner === who; // progress left by somebody else's account does not go into yours
    try { const r = await this.ask('enter', { t, v, save: same ? this.mine() : empty() }); if (r.gone || !r.k) { this.said = 'That sign-in ran out. Try again.'; return this.draw(); } this.me = { k: r.k, owner: who }; this.said = ''; this.deal(r); this.fit(r.save, true); this.draw(); if (!this.turning) this.g.signed?.(); } catch { this.said = 'No connection. Your progress is still on this phone. Try again.'; this.draw(); }
  }
  /* Puts the account's copy in place here. A new look or flag needs the page opened afresh, which only happens on the menu. */
  fit(save, fresh) { const s = tidy(save), was = flat(this.g.grab().own?.pick); this.known = new Set(s.log.map(e => e.id)); const all = fresh ? s : merge(s, this.mine()); this.g.take(all); this.me.at = all.at; this.me.own = JSON.stringify(this.g.grab().own); this.me.saved = Date.now(); this.keep(); if (flat(all.own?.pick) !== was && all.own && this.g.idle()) { try { if (fresh) sessionStorage.setItem('brawler-hello', '1'); } catch {} this.turning = true; /* what they were about to buy waits for the page that opens next */ location.reload(); } }
  /* ---------- keeping the two copies the same ---------- */
  changed() { if (AT && this.on) this.soon(2500); }
  soon(ms) { if (!this.on) return; clearTimeout(this.late); this.late = setTimeout(() => this.sync(), ms); }
  body(all) { const s = this.mine(); return { k: this.me.k, all: all || !this.known ? 1 : 0, have: s.log.length, save: this.known ? { ...s, log: s.log.filter(e => !this.known.has(e.id)) } : s }; }
  sync(all) {
    if (this.busy) { this.again = true; return this.busy; } clearTimeout(this.late); const b = this.body(all);
    return this.busy = (async () => { try { const r = await this.ask('save', b); if (r.gone) { this.me = { owner: this.me.owner }; this.known = null; this.keep(); this.said = 'You were signed out. Your progress is still on this phone.'; this.g.deal({ on: 0 }, 0); return false; } this.deal(r); if (r.save) this.fit(r.save); else { for (const e of b.save.log) this.known?.add(e.id); this.me.saved = Date.now(); this.keep(); } this.fail = false; return true; } catch { this.fail = true; return false; } finally { this.busy = null; this.draw(); if (this.again) { this.again = false; this.soon(300); } } })();
  }
  /* The page is closing: what has not gone yet goes now, without waiting for an answer. */
  last() { if (!this.on || !this.known) return; const b = this.body(); if (!b.save.log.length && this.me.at <= (this.me.saved || 0)) return; const t = JSON.stringify(b); if (t.length < 6e4) try { navigator.sendBeacon(AT + '/save', t); } catch {} }
  async out() { this.said = 'Saving…'; this.draw(); if (this.busy) await this.busy; if (!await this.sync() && this.on) { this.said = 'No connection, so your latest progress is not saved yet. Try again in a moment.'; return this.draw(); } try { if (this.on) await this.ask('out', { k: this.me.k }); } catch {} this.me = {}; try { localStorage.removeItem(KEY); } catch {} this.g.wipe(); location.reload(); }
  async remove() { if (!this.sure) { this.sure = 1; this.draw(); return; } this.said = 'Deleting…'; this.draw(); try { await this.ask('delete', { k: this.me.k }); this.me = {}; this.known = null; this.g.deal({ on: 0 }, 0); try { localStorage.removeItem(KEY); } catch {} this.said = 'Your account is deleted. Your progress is still on this phone.'; } catch { this.said = 'No connection. Nothing was deleted. Try again.'; } this.sure = 0; this.draw(); }
  /* ---------- the sheet ---------- */
  open() { this.sure = 0; this.from = document.activeElement; $('acct').hidden = false; this.draw(); $('acctX').focus({ preventScroll: true }); }
  shut() { $('acct').hidden = true; this.said = ''; this.back = this.why = ''; $('acctC').textContent = 'Copy the link'; this.sure = 0; this.from?.focus?.({ preventScroll: true }); }
  draw() {
    if (!AT) return; const on = this.on, app = !on && inApp(); $('saveB').classList.toggle('on', on && !this.fail); $('saveB').classList.toggle('late', !!on && !!this.fail); $('saveB').lastChild.textContent = on ? this.fail ? 'Not saved yet' : 'Saved' : 'Save progress';
    $('acctT').textContent = on ? this.fail ? 'Not saved yet' : 'Your progress is saved' : this.why ? 'You’re not signed in' : 'Save your progress'; $('acctP').textContent = !on && this.why ? `Sign in now ${this.why}. ${app ? 'Google does not allow that inside this app, so copy the link and open it in Safari or Chrome.' : 'It is free, and it saves your progress too.'}` : on ? this.fail ? 'There is no connection. The game keeps trying, and your progress is safe on this phone.' : 'Coins, outfits, treasures and your World Tour. Sign in on another phone and they will be there too.' : app ? 'Google does not let you sign in inside this app. Copy the link and open it in Safari or Chrome.' : 'Sign in to keep your coins, outfits, treasures and World Tour, even on a new phone.';
    $('acctS').textContent = this.said; $('acctS').hidden = !this.said; $('acctG').hidden = on || app; $('acctC').hidden = !app; $('acctN').textContent = this.sure ? this.g.pays?.() ? 'This deletes the saved copy for good, and any pass with it. You would have to pay again.' : 'This deletes the saved copy for good. What is on this phone stays here.' : on ? 'Signing out clears this phone. Your progress stays safe in your account.' : 'Google gives us an ID number. We never get your name or email.'; $('acctN').hidden = app;
    $('acctO').hidden = !on || !!this.sure; $('acctD').hidden = !on; $('acctD').textContent = this.sure ? 'Tap again to delete' : 'Delete account'; $('acctD').classList.toggle('sure', !!this.sure); $('acctX').textContent = this.sure ? 'Keep my account' : on ? 'Done' : 'Not now'; $('acctX').className = on ? 'go' : 'pick'; if (this.sure) $('acctX').onclick = () => { this.sure = 0; $('acctX').onclick = () => this.shut(); this.draw(); };
  }
}
