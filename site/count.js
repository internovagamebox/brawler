// Simple daily totals: "one more fight was started". Nothing about who, no id, nothing kept on the phone. The page says where to send them (data-count, set by tools/build.mjs); a copy of the game without that address sends nothing.
const at = globalThis.document?.documentElement.dataset.count || '', pile = {}; let timer = 0;
export function count(name) { if (!at) return; pile[name] = (pile[name] || 0) + 1; timer ||= setTimeout(send, 30000); }
export function send() { clearTimeout(timer); timer = 0; const l = Object.entries(pile); if (!l.length) return; for (const k in pile) delete pile[k]; try { navigator.sendBeacon(at, l.map(([k, n]) => k + ' ' + n).join('\n')); } catch {} } // sent together, and never waited for
if (at) { addEventListener('pagehide', send); document.addEventListener('visibilitychange', () => { if (document.hidden) send(); }); }
