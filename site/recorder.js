// When the game breaks on a phone we cannot hold in our hands, it says what it was doing. Nothing about who: no name, no id, no address (site/privacy.html, "If the game breaks").
// The last steps are kept on the phone; a fault sends them once. After a fault the game also starts more carefully next time (SAFE), so it can find a way to run on that phone by itself.
const at = globalThis.document?.documentElement.dataset.count ? '/fault' : '', KEY = 'brawler-steps', CARE = 'brawler-safe', T0 = Date.now(), DAY = 864e5;
const get = k => { try { return JSON.parse(localStorage[k]); } catch { return null; } }, put = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch {} };
const steps = []; let last = '', sent = 0;
/* 0: as usual. 1: no smoothing, no shadows, small picture. 2: no painted distance either. */
const care = get(CARE); export const SAFE = care && Date.now() - care.at < 7 * DAY ? Math.min(2, care.n) : 0;
const phone = () => { const u = navigator.userAgent, os = u.match(/OS (\d+[\d_]*) like/) || u.match(/Android ([\d.]+)/), v = u.match(/Version\/([\d.]+)/); return `${/iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : 'computer'} ${(os?.[1] || '').replace(/_/g, '.')} ${/CriOS/.test(u) ? 'Chrome' : /FxiOS/.test(u) ? 'Firefox' : /Chrome/.test(u) ? 'Chromium' : 'Safari'} ${v?.[1] || ''} ${screen.width}x${screen.height}@${devicePixelRatio}`; };
const post = t => { if (at && sent++ < 4) try { fetch(at, { method: 'POST', body: t.slice(0, 1400), keepalive: true }).catch(() => {}); } catch {} };
export function step(w) { if (w === last) return; last = w; steps.push(((Date.now() - T0) / 1000).toFixed(1) + ' ' + w); if (steps.length > 34) steps.splice(6, 1); put(KEY, { at: Date.now(), safe: SAFE, steps, open: !document.hidden }); }
export function fault(why, careful = true) { step(why); if (careful) put(CARE, { n: Math.min(2, SAFE + 1), at: Date.now() }); put(KEY, { at: Date.now(), open: false }); post(`${why} | ${phone()} | care ${SAFE} | ${steps.join(', ')}`); }
/* The page stopped without a goodbye: the phone closed it. */
if (at) { const p = get(KEY); if (p?.open && Date.now() - p.at < 6e5 && p.steps) { post(`closed by the phone | ${phone()} | care ${p.safe} | ${p.steps.join(', ')}`); put(CARE, { n: Math.min(2, (p.safe || 0) + 1), at: Date.now() }); }
  const bye = open => { const s = get(KEY); if (s?.steps) put(KEY, { ...s, open, at: Date.now() }); }; addEventListener('pagehide', () => bye(false)); document.addEventListener('visibilitychange', () => bye(!document.hidden)); step('page'); }
