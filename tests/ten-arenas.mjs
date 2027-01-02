// Ten full arenas at once, 80 players who all send what a real phone sends: node tests/ten-arenas.mjs [arenas] [seconds]
// All of them share one computer here. On Cloudflare each arena has a small server of its own, so this is the harder case.
import { Arena } from '../server/arena.js'; import { Out, packInput, press, SEND, In } from '../site/wire.js';
const [N, secs] = [+process.argv[2] || 10, +process.argv[3] || 45]; let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n, x); }, wait = ms => new Promise(r => setTimeout(r, ms));
const flags = ['ng', 'us', 'br', 'jp'], looks = ['tarn', 'sable', 'rook', 'juno'], late = [], cost = []; let sent = 0, shut = 0;
const arenas = Array.from({ length: N }, (_, k) => {
  const A = new Arena({ code: 'E' + String(k).padStart(4, '2'), send: (c, d) => { sent += d.length; if (typeof d !== 'string') { const q = new In(d.buffer ? d : new Uint8Array(d)); if (q.byte() === 1) { q.byte(); c.tick = q.count(); } } }, close: () => shut++ });
  const teams = [...flags, ...flags].map((flag, t) => ({ flag, players: [0].map(i => ({ key: `phone-${k}-${t}-${i}-x`, look: looks[(t + i) % 4], fit: '', cape: 0, prize: '' })) })); A.expect({ place: k % 3, teams }); A.conns = teams.flatMap(t => t.players).map((p, i) => ({ key: p.key, flag: flags[i % 4], look: p.look, seq: 0, tick: 0, i }));
  for (const c of A.conns) { A.message(c, JSON.stringify({ t: 'hi', key: c.key, flag: c.flag, look: c.look, fit: '', cape: 0 })); A.message(c, JSON.stringify({ t: 'ready', n: k % 3 })); } return A;
});
const play = (A, c) => { if (!A.w || A.w.over) return; const p = A.all.get(c.key), f = A.w.f[p?.seat]; if (!f) return; const o = new Out(); o.byte(2).count(c.seq + 1).count(c.tick).count(SEND); let e = null, bd = 99; for (const q of A.w.f) if (q.team !== f.team && q.st !== 'dead' && Math.abs(q.y - f.y) < 9) { const d = Math.hypot(q.x - f.x, q.z - f.z); if (d < bd) { bd = d; e = q; } }
  const a = e ? Math.atan2(e.x - f.x, e.z - f.z) : f.yaw; for (let i = 0; i < SEND; i++) { c.seq++; packInput(o, press({ mx: bd > 1.3 && bd < 30 ? Math.sin(a) : 0, mz: bd > 1.3 && bd < 30 ? Math.cos(a) : 0, light: bd < 2 && c.seq % 14 === 0, jump: c.seq % 190 === c.i, guard: c.seq % 260 > 235, target: e?.id ?? -1 }), v => v); } A.message(c, o.done().slice().buffer); };
const t0 = performance.now(); let was = t0, step = 0, busy = 0, turns = 0, cpu = process.cpuUsage(), began = 0, sent0 = 0, sizes = [];
while (performance.now() - t0 < secs * 1000 + 6000) {
  const now = performance.now(), dt = (now - was) / 1000; was = now; if (began) late.push(dt * 1000);
  for (const A of arenas) { const t = performance.now(); A.run(dt); const d = performance.now() - t; if (began && A.phase === 'fight') cost.push(d); busy += d; }
  if (now - step > SEND * 1000 / 60) { step += SEND * 1000 / 60; if (now - step > 200) step = now; for (const A of arenas) for (const c of A.conns) play(A, c); }
  if (!began && arenas.every(A => A.w && A.w.t > 1)) { began = performance.now(); busy = 0; sent0 = sent; ok(N + ' fights, 8 people in each', arenas.every(A => A.w.f.filter(f => !f.bot).length === 8), ((began - t0) / 1000).toFixed(1) + ' s to start'); arenas.forEach(A => A.from = A.w.t); }
  await wait(Math.max(1, 8 - (performance.now() - now)));
}
const span = (performance.now() - began) / 1000, q = (l, k) => l.sort((a, b) => a - b)[Math.floor(l.length * k)], share = busy / span / 10 / N, games = arenas.map(A => (A.w.t - A.from) / span);
ok('every fight keeps real time', games.every(g => g > .97), games.map(g => (g * 100).toFixed(0) + '%').join(' ')); ok('no wait a player would feel', q(late, .99) < 50, `half under ${q(late, .5).toFixed(0)} ms, 99 in 100 under ${q(late, .99).toFixed(0)} ms, worst ${late.at(-1).toFixed(0)} ms`);
ok('one arena is light work', share < 25, `${share.toFixed(1)}% of one processor each; a pass ${q(cost, .5).toFixed(2)} ms, 99 in 100 under ${q(cost, .99).toFixed(1)} ms, worst ${cost.at(-1).toFixed(1)} ms`); console.log(`     ${((sent - sent0) / span / N / 8 / 1000).toFixed(1)} KB a second to each phone; memory ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB for all`);
ok('nobody is dropped', !shut, shut); ok('the fights are fights', arenas.reduce((s, A) => s + A.w.f.reduce((n, f) => n + f.dealt, 0), 0) > 300 * arenas.length, arenas.map(A => A.w.f.reduce((n, f) => n + f.dealt, 0).toFixed(0)).join(' ')); console.log(bad ? bad + ' FAILED' : 'Ten arenas: all checks passed'); process.exit(bad ? 1 : 0);
