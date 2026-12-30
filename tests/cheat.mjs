// Plays dirty against the real match server code: everything a changed phone could send. node tests/cheat.mjs
import * as S from '../site/sim.js'; import { Arena } from '../server/arena.js'; import { Out, packInput } from '../site/wire.js';
let bad = 0; const ok = (n, c, x = '') => { bad += !c; console.log((c ? 'ok   ' : 'FAIL ') + n, x); }, { hypot, abs, PI } = Math, T = 1 / 60;
const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const none = { light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, limit: 0, guard: 0, mx: 0, mz: 0, target: -1 }, KEY = i => 'cheat-phone-' + i;
/* A global Fight with n phones, each in a country of its own, landed and ready. */
function fight(n = 2, { code = 'EBCDF', won = null, seed = 7, flags = ['ng', 'us', 'gb', 'br'] } = {}) {
  const got = [], A = new Arena({ code, rng: rnd(seed), won, send: (c, d) => c.got.push(d), close: (c, why) => { c.shut = why; A.gone(c); } });
  A.expect({ place: 0, teams: Array.from({ length: n }, (_, i) => ({ flag: flags[i], players: [{ key: KEY(i), look: 'rook', fit: '', cape: 0 }] })) });
  const P = Array.from({ length: n }, (_, i) => { const c = { got: [], i, seq: 0 }; A.message(c, JSON.stringify({ t: 'hi', key: KEY(i) })); A.message(c, JSON.stringify({ t: 'ready', n: 0 })); return c; });
  A.run(T); while (A.hold > 0) A.run(T); return { A, P, w: A.w, me: i => A.w.f[A.all.get(KEY(i)).seat] };
}
const say = (A, c, list, { view = A.tick, first = c.seq + 1 } = {}) => { const o = new Out(); o.byte(2).count(first).count(Math.max(0, view)).count(list.length); for (const i of list) packInput(o, { ...none, ...i }, q => q); c.seq = first + list.length - 1; A.message(c, o.done()); };
/* An empty floor: everyone else stands far away and does nothing. */
const calm = (F, keep = []) => { for (const f of F.w.f) if (!keep.includes(f)) { f.lives = 1; f.st = 'dead'; f.t = -1e6; } F.w.items.length = 0; F.w.stormT = F.w.shipT = F.w.slipT = 1e9; F.w.weaponT = F.w.powerT = F.w.orbT = 1e9; F.w.over = false; };
const put = (F, f, x = 0, z = 0) => Object.assign(f, { x, z, y: 0, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free', t: 0, inv: 0, dmg: 0, yaw: 0, weapon: 'none' });
const quiet = F => { F.w.over = false; F.A.over = 0; };

{ // 1. faster than allowed
  const run = (per, mx, mz) => { const F = fight(2), f = F.me(0), e = F.me(1); calm(F, [f, e]); put(F, f, -5, -2.2); put(F, e, 5, 3); for (let t = 0; t < 45; t++) { say(F.A, F.P[0], Array(per).fill({ mx, mz })); say(F.A, F.P[1], [{}]); F.A.run(T); quiet(F); } return hypot(f.x + 5, f.z + 2.2); };
  const one = run(1, 1, 0), many = run(20, 1, 0), wide = run(1, 1, 1); ok('sending twenty times as many moves is no faster', many <= one * 1.02, `${one.toFixed(2)} m honest, ${many.toFixed(2)} m cheating`); ok('pushing the stick past its edge is no faster', wide <= one * 1.03, wide.toFixed(2) + ' m');
}
{ // 2. hitting from afar, or teammates, or without the bar
  const F = fight(2), f = F.me(0), e = F.me(1), mate = F.w.f.find(q => q !== f && q.team === f.team); calm(F, [f, e, mate]); put(F, f, -4, 0); put(F, e, 4, 0); put(F, mate, -4, 1.2); mate.bot = 'still'; f.gauge = 0; let limit = 0;
  for (let t = 0; t < 240; t++) { say(F.A, F.P[0], [{ light: t % 12 === 0, heavy: t % 50 === 0, limit: 1, target: t & 1 ? e.id : mate.id }]); say(F.A, F.P[1], [{}]); F.A.run(T); limit ||= f.st === 'limit'; put(F, e, 4, 0); quiet(F); if (f.x > -1) put(F, f, -4, 0); }
  ok('aiming at someone across the arena does not hit them', e.dmg === 0, e.dmg); ok('nobody can hurt their own team', mate.dmg === 0, mate.dmg); ok('no Limit Break without a full bar', !limit);
}
{ // 3. lying about what was on the screen, to hit where somebody used to be
  const F = fight(2), f = F.me(0); let most = 0; for (let t = 0; t < 200; t++) { say(F.A, F.P[0], [{}], { view: t % 3 ? 0 : 1e9 }); F.A.run(T); most = Math.max(most, F.A.lag.get(f.id) || 0); } ok('a hit reaches back a fifth of a second at most', most <= 12, most + ' steps');
}
{ // 4. a machine tapping
  const free = every => { const F = fight(2), f = F.me(0), e = F.me(1); calm(F, [f, e]); put(F, f, 0, 0); put(F, e, 5, 0); Object.assign(f, { st: 'stun', stun: 2, iceT: 2 }); let n = 0; for (; f.iceT > 0 && n < 300; n++) { say(F.A, F.P[0], [{ light: n % every === 0 }]); say(F.A, F.P[1], [{}]); F.A.run(T); quiet(F); } return n / 60; };
  const hand = free(7), robot = free(1); ok('a tapping program breaks out of ice hardly sooner than quick thumbs', robot > hand * .55, `${hand.toFixed(2)} s by hand, ${robot.toFixed(2)} s by program`);
}
{ // 5. leaving and coming back
  const F = fight(2), f = F.me(0); f.dmg = 80; f.lives = 1; F.A.gone(F.P[0]); for (let t = 0; t < 30; t++) F.A.run(T); const c = { got: [], seq: 0 }, d = f.dmg, l = f.lives; F.A.message(c, JSON.stringify({ t: 'hi', key: KEY(0) })); say(F.A, c, [{}]); F.A.run(T); ok('leaving and coming back gives no new hearts, health or protection', f.lives <= l && f.dmg >= d - .01 && !(f.easyT > 0) && f.inv < 1, `${f.lives} heart, ${f.dmg.toFixed(0)}%`);
}
{ // 6. being somebody else
  const F = fight(3); for (let t = 0; t < 120; t++) { F.P.forEach(c => say(F.A, c, [{ mx: .5 }])); F.A.run(T); } const text = F.P[1].got.map(d => typeof d === 'string' ? d : Buffer.from(d).toString('latin1')).join('\n'); ok('nobody is told another phone\'s secret key', !text.includes(KEY(0)) && !text.includes(KEY(2)) && text.length > 1000);
  const c = { got: [] }; F.A.message(c, JSON.stringify({ t: 'hi', key: 'a-stranger-here' })); ok('a stranger can\'t walk into a Fight', c.shut === 'closed');
  const s0 = JSON.stringify(F.w.f.map(f => [f.lives, f.team, f.kos])); for (const m of [{ t: 'swap', crew: [] }, { t: 'go' }, { t: 'rules', rules: { lives: 9 } }, { t: 'start' }, { t: 'pals', on: 1 }, { t: 'look', look: 'sable' }, { t: 'end' }, { t: 'win' }, { t: 'expect', teams: [] }, { t: '__proto__' }, []]) { const q = { got: [] }; F.A.message(F.P[2], JSON.stringify(m)); } ok('made-up orders do nothing in a Fight', JSON.stringify(F.w.f.map(f => [f.lives, f.team, f.kos])) === s0 && F.A.phase === 'fight' && !F.A.rules);
}
{ // 7. rubbish
  const r = rnd(3); let threw = 0, nan = 0; for (let k = 0; k < 60; k++) { const F = fight(2, { seed: k }), c = F.P[0]; try { for (let t = 0; t < 40; t++) { if (!c.shut) F.A.message(c, r() < .5 ? Uint8Array.from({ length: r() * 60 | 0 }, () => r() * 256) : Uint8Array.from([2, ...Array.from({ length: 24 }, () => r() * 256 | 0)])); F.A.run(T); } } catch { threw++; } if (F.w.f.some(f => ![f.x, f.y, f.z, f.vx, f.dmg, f.yaw].every(Number.isFinite))) nan++; } ok('rubbish never stops the server or breaks the fight', !threw && !nan, `${threw} stopped, ${nan} broken`);
}
{ // 8. custom rooms
  const mk = may => { const A = new Arena({ code: 'ABCDF', may, send: (c, d) => c.got.push(d), close: (c, why) => { c.shut = why; A.gone(c); } }); return A; }, hi = (A, c, m) => A.message(c, JSON.stringify({ t: 'hi', ...m })), a = { got: [] }, b = { got: [] }; let A = mk(async () => false); hi(A, a, { key: KEY(1), make: {}, k: 'made.up' }); await new Promise(r => setTimeout(r, 20)); ok('no room of your own without All-access', a.shut === 'pass' && !A.rules);
  A = mk(async () => true); const h = { got: [] }; hi(A, h, { key: KEY(1), make: {} }); await new Promise(r => setTimeout(r, 20)); hi(A, b, { key: KEY(2), make: { rivals: 'hard' } }); const was = JSON.stringify(A.rules); A.message(b, JSON.stringify({ t: 'rules', rules: { rivals: 'none', map: 'tower' } })); A.message(b, JSON.stringify({ t: 'start' })); ok('a guest can\'t change the host\'s rules or start the fight', JSON.stringify(A.rules) === was && !A.wanted);
}
{ // 9. the world ranking
  const play = act => { const wins = [], F = fight(2, { won: f => wins.push(f) }), me = F.me(0); for (let t = 0; t < 60 * 24; t++) { act(F, t); F.A.run(T); F.w.f.forEach(f => { f.lives = 3; }); quiet(F); F.w.t = 20; } F.w.over = true; F.w.winner = me.team; for (let t = 0; t < 4; t++) F.A.run(T); return [wins.length, F.w.over, F.w.winner === me.team]; };
  const honest = play((F, t) => say(F.A, F.P[0], [{ mx: Math.sin(t / 30), mz: Math.cos(t / 30), light: t % 30 === 0 }])), idle = play((F, t) => say(F.A, F.P[0], [{}])), dumb = play(() => {});
  ok('a win somebody played for counts for their country', honest.join() === '1,true,true', honest); ok('a phone that only sits there wins nothing for its country', idle[0] === 0 && idle[2], idle); ok('nor one that is only connected', dumb[0] === 0 && dumb[2], dumb);
}
console.log(bad ? bad + ' FAILED' : 'All cheating checks passed'); process.exit(bad ? 1 : 0);
