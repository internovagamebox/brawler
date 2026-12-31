// Everybody's own five basic hits (rules only, no browser). Usage: node tests/styles.mjs
import * as S from '../site/sim.js'; import { MOVES } from '../site/anim.js';
let bad = 0; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n + (v ? '' : ' ' + x)); if (!v) bad++; };
const ALL = ['tarn', 'sable', 'rook', 'juno', 'zuma', 'freya', 'vento', 'trueno', 'oyama', 'orbit', 'nefra', 'sterling'], tune = { ...S.DEFAULT_TUNE };
const five = (hero, o = {}) => { // taps Attack at a rival who stands still, and lists the hits thrown
  const w = S.createWorld({ timeline: false, hazards: false, drops: false, melee: false, rng: () => .5, tune, fighters: [{ team: 0, flag: 'us', hero, ...o }, { team: 1, flag: 'ng', hero: 'tarn', bot: 'still' }] }), [a, b] = w.f, seen = [], hurt = []; for (let i = 0; i < 60; i++) S.step(w, {}); Object.assign(a, { x: 0, z: 0, yaw: 0, inv: 0, ...(o.weapon ? { weapon: o.weapon, uses: 99 } : {}) }); Object.assign(b, { x: 0, z: 1.5, yaw: Math.PI, inv: 0, dmg: 30 }); let last = null;
  for (let i = 0; i < 200 && seen.length < 6; i++) { w.events.length = 0; S.step(w, { 0: { mx: 0, mz: 0, light: i % 6 === 0 } }); b.guard = 0; if (a.move && a.move !== last && (a.kind === 'light' || a.kind === 'fin')) { seen.push(a.move.anim); last = a.move; } hurt.push(...w.events.filter(e => e.type === 'hit' && e.id === 1).map(e => e.dmg)); if (b.st === 'stun' && b.vy > 3) break; }
  return { seen, hurt, a, b, w };
};
const lists = {}; for (const h of ALL) { const r = five(h), want = (S.STYLES[h]?.combo || S.COMBOS.none).map(m => m.anim); lists[h] = r.seen.join(); ok(h + ' throws its own five', r.seen.slice(0, 5).join() === want.join(), r.seen.join()); ok(h + ' lands all five', r.hurt.length >= 5, r.hurt.length); ok(h + "'s moves can all be drawn", want.every(n => MOVES[n])); ok(h + "'s last hit knocks flat", r.b.back === 1, r.b.back); }
ok('no two are the same', new Set(Object.values(lists)).size === 12);
ok('a slim character has Sable’s, a broad one Tarn’s', S.styleOf('@f123') === 'sable' && S.styleOf('@m123') === '' && S.styleOf('tarn') === '');
ok('found weapons keep their shared combo', ALL.every(h => five(h, { weapon: 'sword' }).seen.slice(0, 3).join() === S.COMBOS.sword.slice(0, 3).map(m => m.anim).join()));
{ const w = S.createWorld({ rng: Math.random, tune, map: 'arena', endless: false, fighters: Array.from({ length: 24 }, (_, i) => ({ team: i / 3 | 0, flag: 'us', hero: ALL[i % 12] })) });
  ok('in a full fight everyone has theirs', w.full && w.f.every(f => f.style === S.styleOf(ALL[f.id % 12]))); ok('and no boss toughness, speed or Limit Break', w.f.every(f => !f.boss && S.tenOf(f) === S.TEN.none)); }
{ const M = Object.entries(S.STYLES).map(([, k]) => k.combo.reduce((n, m) => n + m.dmg, 0)); ok('five hits cost much the same from anybody', Math.max(...M) / Math.min(...M) < 1.45, M.join()); }
if (bad) { console.log(bad + ' FAILED'); process.exitCode = 1; } else console.log('All combo checks passed');
