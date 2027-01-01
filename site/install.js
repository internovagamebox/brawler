// "Put the game on your home screen": asked once, on the first quiet screen after a player's first fight, never before they have played [owner, Dec 30].
// Android adds it in one tap. An iPhone has no such button, so the card shows the steps for the browser being used. Other apps' own browsers cannot do it at all, so there it copies the link.
// This file comes first in game.js: progress that travelled in the address has to be in place before anything reads it.
const $ = id => document.getElementById(id), KEY = 'brawler-home', WALLET = 'brawler-wallet', WHO = 'brawler-v5', LONG = 7000;
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/** Which steps to show, from what the browser calls itself. */
export function where(ua, touch = 0) {
  const ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && touch > 1, app = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Snapchat|Line\/|Twitter|LinkedInApp|WhatsApp|; wv\)/i.test(ua) || ios && !/Safari\//.test(ua);
  if (ios) return app ? 'ios-app' : /CriOS/.test(ua) ? 'ios-chrome' : /FxiOS|EdgiOS|OPiOS|OPT\//.test(ua) ? 'ios-other' : 'ios-safari';
  if (/Android/.test(ua)) return app ? 'android-app' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : 'android'; return 'computer';
}
/* Inside another app's own browser? Opened from the home screen, an iPhone leaves the word Safari out as well, and that is not an app. */
export const inApp = (ua = navigator.userAgent, touch = navigator.maxTouchPoints, home = navigator.standalone === true) => !home && where(ua, touch).endsWith('-app');
/* Copies a line of text. Some apps' browsers refuse the new way and still allow the old one. */
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {} const t = document.createElement('textarea'), was = document.activeElement; t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.append(t); t.select(); t.setSelectionRange(0, text.length); let done = false; try { done = document.execCommand('copy'); } catch {} t.remove(); was?.focus?.({ preventScroll: true }); return done;
}
const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H5v12h14V9h-3M12 15V3M8 6.500 12 2.500l4 4"/></svg>', PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM12 8v8M8 12h8"/></svg>', DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke-width="4" d="M12 5v0M12 12v0M12 19v0"/></svg>', LINES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
const ADD = ['Tap Add to Home Screen', PLUS, 'Scroll down the list if you do not see it.'], LAST = ['Tap Add', '', 'Your coins and wins come with you.'];
export const STEPS = {
  'ios-safari': [['Tap Share', SHARE, 'At the bottom of the screen. If it is not there, tap the three dots first.'], ADD, LAST],
  'ios-chrome': [['Tap Share', SHARE, 'At the end of the address bar.'], ADD, LAST],
  'ios-other': [['Tap Share', SHARE, 'It may be inside the browser’s menu.'], ADD, LAST],
  android: [['Tap the three dots', DOTS, 'At the top right.'], ['Tap Add to Home screen', PLUS, 'Some phones say Install app.'], ['Tap Install', '', 'The game joins your other apps.']],
  samsung: [['Tap the three lines', LINES, 'At the bottom right.'], ['Tap Add page to', PLUS, 'Then choose Home screen.'], ['Tap Add', '', 'The game joins your other apps.']],
  firefox: [['Tap the three dots', DOTS, 'Next to the address bar.'], ['Tap Add to Home screen', PLUS, 'Some phones say Install.'], ['Tap Add', '', 'The game joins your other apps.']],
};
/* ---------- progress that travels in the address ---------- */
const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const open = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
/* A link can be passed on to anybody, so outside the home screen it brings only a first few World Tour wins, and nothing bought. */
export const fair = w => { const log = (Array.isArray(w?.log) ? w.log : []).filter(e => e && /^tour-/.test(e.id) && e.kind === 'won' && e.won > 0 && e.won <= 200 && !e.bought).slice(0, 3); return { v: 1, log, tour: w?.tour || null }; };
const alone = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement);
{ const m = /^#keep=([\w-]+)$/.exec(globalThis.location?.hash || ''); if (m) { history.replaceState(null, '', location.pathname + location.search);
  if (!load(WALLET) && !load(WHO)) try { const d = open(m[1]); if (d.w) keep(WALLET, alone() ? d.w : fair(d.w)); if (d.p && typeof d.p === 'object') keep(WHO, { p: d.p }); keep(KEY, { fought: 1 }); } catch {} } }

export class Install {
  /* g: quiet() is nothing else going on · snd */
  constructor(g) {
    const ua = navigator.userAgent; this.g = g; this.at = where(ua, navigator.maxTouchPoints); this.me = load(KEY) || {}; this.off = !document.querySelector('link[rel=manifest]') || window.top !== window || alone();
    /* An iPhone opens the address the page had when it was added. With app.json there it would always open an empty game instead. The address is the front page, so a friend's old fight link is not what opens. */
    if (this.at.startsWith('ios')) document.querySelector('link[rel=manifest]')?.remove();
    $('homeN').onclick = $('homeD').onclick = () => this.shut(); $('homeG').onclick = () => this.go(); $('home').onclick = e => { if (e.target === $('home')) this.shut(); };
    addEventListener('keydown', e => { if (e.code === 'Escape' && !$('home').hidden) { e.stopImmediatePropagation(); this.shut(); } }, true); addEventListener('appinstalled', () => { this.me.asked = 1; keep(KEY, this.me); this.shut(); });
  }
  get offer() { return window.homeOffer || null; }
  fought() { if (this.me.fought) return; this.me.fought = 1; keep(KEY, this.me); }
  link() { const w = load(WALLET), p = load(WHO)?.p, s = pack({ w: this.at === 'ios-app' || this.at === 'android-app' ? fair(w) : w, p }); return s.length > LONG ? '' : '#keep=' + s; }
  /* A quiet screen: the menu or the tour map. */
  rest() {
    if (this.off || !this.me.fought) return; if (this.at.startsWith('ios') && this.at !== 'ios-app') history.replaceState(null, '', '/' + this.link());
    if (this.me.asked || !this.offer && this.at === 'computer') return; clearTimeout(this.soon); this.soon = setTimeout(() => { if (this.g.quiet()) this.show(); }, 700);
  }
  show() {
    this.me.asked = 1; keep(KEY, this.me); const app = this.at.endsWith('-app'), one = !!this.offer && !app, steps = one || app ? [] : STEPS[this.at] || []; this.from = document.activeElement;
    $('homeP').textContent = app ? `It cannot be added from inside this app. Copy the link and open it in ${this.at === 'ios-app' ? 'Safari' : 'Chrome'}. Your progress comes with you.` : 'Full screen, and one tap to your next fight. No app store needed.';
    $('homeL').hidden = !steps.length; $('homeL').innerHTML = steps.map(([t, i, h]) => `<li><div><b>${t}${i}</b><span>${h}</span></div></li>`).join(''); $('home').firstElementChild.classList.toggle('long', !!steps.length);
    $('homeG').hidden = !one && !app; $('homeG').textContent = app ? 'Copy the link' : 'Add it now'; $('homeD').hidden = one || app; $('home').hidden = false; $(one || app ? 'homeG' : 'homeD').focus({ preventScroll: true });
  }
  async go() {
    if (this.at.endsWith('-app')) { const a = location.origin + location.pathname + this.link(); if (await copy(a)) $('homeG').textContent = 'Copied'; else $('homeP').textContent = 'Open this in your browser: ' + location.host; return; }
    const o = this.offer; window.homeOffer = null; this.shut(); try { await o?.prompt(); } catch {}
  }
  shut() { if ($('home').hidden) return; $('home').hidden = true; this.g.snd('tap'); this.from?.focus?.({ preventScroll: true }); }
}
