// The gentle start: computer rivals go easy on a real player for the first seconds of a full match, and after joining one late. node tests/gentle.mjs
import * as S from '../site/sim.js'; let bad = 0; const ok = (t, c, x = '') => { bad += !c; console.log((c ? 'ok   ' : 'FAIL ') + t, x); };
const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, F = ['ng', 'us', 'gb', 'br', 'jp', 'fr', 'de', 'mx'];
const make = (map, g) => S.createWorld({ map, rng: rnd(g), fighters: Array.from({ length: 24 }, (_, i) => ({ team: i / 3 | 0, flag: F[i / 3 | 0], bot: i ? ['easy', 'normal', 'hard'][i % 3] : null })) }), N = 24;
for (const map of ['arena', 'tower']) {
  let kept = 0, most = 0, hits = 0, after = 0; for (let g = 1; g <= N; g++) { const w = make(map, g * 31); while (w.t < S.GENTLE.time) { S.step(w, {}); hits += w.events.filter(e => e.type === 'hit' && e.id === 0).length; w.events.length = 0; if (S.gentle(w, w.f[0])) most = Math.max(most, w.f.filter(f => f.comes === 0 && f.ai.turnOn === 0 && f.st !== 'attack').length); } kept += w.f[0].lives === 3; while (w.t < 40 && w.f[0].lives) { S.step(w, {}); w.events.length = 0; } after += w.f[0].lives < 3; }
  ok(`${map}: somebody standing still nearly always keeps all three hearts through the gentle start`, kept >= N * .8, `${kept} of ${N}`); ok(`${map}: one computer rival at a time`, most <= 1, most); ok(`${map}: they are still attacked`, hits > N, hits); ok(`${map}: afterwards rivals fight properly`, after >= N * .8, `${after} of ${N}`);
}
{ const w = make('arena', 5); w.t = 30; ok('later in a match nobody holds back', !S.gentle(w, w.f[0])); w.f[0].easyT = w.t + S.GENTLE.time; ok('but they do for somebody who has just joined', S.gentle(w, w.f[0])); w.t = 5; ok('never for a computer fighter', !S.gentle(w, w.f[1])); }
{ const w = S.createWorld({ map: '', timeline: false, fighters: [{ team: 0, flag: 'ng' }, { team: 1, flag: 'us', bot: 'hard' }] }); ok('one against one is left as it was', !S.gentle(w, w.f[0])); }
process.exit(bad ? 1 : 0);
