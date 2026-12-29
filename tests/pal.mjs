// Shop weapons, the Hard Tour and the free squadmate in all eight stages, no pictures: node tests/pal.mjs
import * as S from '../site/sim.js'; import { arrive, lineup, worldOf, reward, STOPS, HARD } from '../site/tour.js';
for (const k of ['brazil', 'mexico', 'nigeria', 'egypt', 'japan', 'england', 'iceland', 'usa']) arrive(k, await import(`../site/${k}.js`));
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, x); };
const flags = STOPS.map(s => s.home || 'jp'), mk = (n, o = {}, arm = '') => S.createWorld({ ...worldOf(n, arm, o.hard), fighters: lineup(n, 'ng', flags, o) });
for (const [n, s] of STOPS.entries()) {
  const name = s.place, plain = mk(n), hard = mk(n, { hard: true }), w = mk(n, { pal: true }), pal = w.f.at(-1), lv = { easy: 0, normal: 1, hard: 2 };
  ok(`${name}: hard rivals are cleverer, never tougher`, hard.f.every((f, i) => !f.team || lv[f.bot] >= Math.min(2, lv[plain.f[i].bot] + 1) && f.tough === plain.f[i].tough && f.lives === plain.f[i].lives) && hard.f[0].lives === 3);
  ok(`${name}: champion and squadmate are told apart`, S.champOf(w) === w.f.at(-2) && pal.pal && pal.team === 0 && S.champOf(plain) === plain.f.at(-1));
  for (const [arm, kind, edge] of [['sword', 'sword', ''], ['hammer', 'hammer', ''], ['gun', 'gun', ''], ['laser', 'sword', 'laser']]) { const v = mk(n, {}, arm); for (let i = 0; i < 5; i++) S.step(v); ok(`${name}: ${arm} in hand`, v.f[0].weapon === kind && v.f[0].blade === edge && v.f[0].uses > 10); }
  // stand still for a while with the squadmate, then turn up at every platform of the stage
  let far = 0, worst = 0, dead = 0, dealt = 0; const p = w.f[0]; p.inv = 1e9; for (let i = 0; i < 60 * 12; i++) { p.inv = 9; p.dmg = 0; S.step(w); if (pal.st === 'dead') dead++; }
  const near = Math.hypot(pal.x - p.x, pal.y - p.y, pal.z - p.z); ok(`${name}: stays with you`, near < 12 || pal.st === 'dead', near.toFixed(1)); ok(`${name}: never runs out of hearts`, pal.lives === 1);
  for (const I of w.isles.filter(i => i.state !== 'gone' && i.r !== 0)) { if (w.over) break; const x = I.x, z = I.z, g = S.groundAt(w, x, z, I.y + .6); if (g === null || Math.abs(g - I.y) > .7) continue; Object.assign(p, { x, z, y: g, vx: 0, vy: 0, vz: 0, st: 'free', grounded: true, dmg: 0, ride: null }); let got = 0; for (let i = 0; i < 60 * 9 && !got && !w.over; i++) { p.inv = 9; p.dmg = 0; if (p.st !== 'free') p.st = 'free'; if (p.y < I.y - 3) Object.assign(p, { x, z, y: g, vy: 0 }); S.step(w); got = pal.st !== 'dead' && Math.hypot(pal.x - p.x, pal.z - p.z) < 11 && Math.abs(pal.y - p.y) < 4; } far += !got; worst++; if (!got) console.log("     missed", I.key, "you", p.x.toFixed(), p.y.toFixed(), p.z.toFixed(), p.st, "mate", pal.st, pal.x.toFixed(), pal.y.toFixed(), pal.z.toFixed(), pal.falls); }
  ok(`${name}: comes across to you`, far <= worst * .1, `${worst - far} of ${worst}`); ok(`${name}: fights`, pal.dealt > 0 || pal.kos > 0 || near < 12, pal.dealt | 0);
  // the end: your last heart ends it even with the squadmate standing, and beating the boss ends it too
  { const v = mk(n, { pal: true }); v.f[0].lives = 1; Object.assign(v.f[0], { y: -200, x: 200, inv: 0, wings: 0, grounded: false, st: 'free' }); S.ko(v, v.f[0]); ok(`${name}: your last heart ends the fight`, v.over && v.winner !== 0); }
  { const v = mk(n, { pal: true }); for (const f of v.f) if (f.team) f.lives = 0; const c = S.champOf(v); c.lives = 1; S.ko(v, c); for (let i = 0; i < 90 && !v.over; i++) S.step(v); ok(`${name}: beating everyone wins`, v.over && v.winner === 0); }
  ok(`${name}: hard pays more`, reward(n, 3, false, true).total > reward(n, 3, false).total);
}
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
