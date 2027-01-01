// Rivals who throw an element (Japan's ninjas): node tests/throws.mjs
import * as S from '../site/sim.js'; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, c ? '' : x); };
const none = () => ({ mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 }), idle = { wait: [99, 99], heavy: 0, block: 0, dodge: 0, react: 1, follow: 0, charge: 0 };
for (const kind of S.ELEMENTS) {
  let seed = 7; const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647, w = S.createWorld({ fighters: [{ team: 0, bot: null, lives: 9 }, { team: 1, bot: 'normal', shoot: kind, ways: idle, lives: 1 }], orbs: { every: 0 }, drops: false, hazards: false, timeline: false, rng }), [p, f] = w.f, at = [], big = []; let took = 0;
  for (let i = 0; i < 60 * 14; i++) { Object.assign(p, { x: 0, z: 0, vx: 0, vz: 0, weapon: 'sword', uses: 9 }); if (f.st === 'free') Object.assign(f, { x: 0, z: 5, yaw: Math.PI }); S.step(w, [none()]); for (const e of w.events) { if (e.type === 'cast') { at.push(w.t); big.push(e.shot.big || e.shot.n); } if (e.type === 'elem' && e.took) took++; } w.events.length = 0; if (kind === 'bolt' && p.weapon !== 'sword') took = -99; }
  const gaps = at.slice(1).map((t, i) => t - at[i]); ok(kind + ': three at a time', at.length >= 6 && at.length <= 9 && gaps.filter(g => g > 2).length >= 1 && at[3] - at[2] > 2, at.map(t => t.toFixed(1)).join()); ok(kind + ': never a growing or a power shot', big.every(b => !b)); ok(kind + ': it burns, freezes or shocks, and your weapon stays yours', took > 0, took);
}
{ const w = S.createWorld({ fighters: [{ team: 0, bot: null, shoot: 'fire' }, { team: 1, bot: 'easy' }], orbs: { every: 0 }, drops: false, hazards: false, timeline: false }); ok('only a computer rival can', !w.f[0].shoot && !w.f[1].shoot); }
console.log(bad ? bad + ' FAILED' : 'All thrower checks passed'); process.exitCode = bad ? 1 : 0;
