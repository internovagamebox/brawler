// How deep do fighters get into walls? Random running and hitting inside every maze stage.
// node tests/walls.mjs england laser
const S = await import(process.cwd() + '/site/sim.js'); const [,, name, blade, bot] = process.argv, R = await import(process.cwd() + `/site/${name}.js`), stage = R[name.toUpperCase()];
let seed = 5; const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647; let deep = {}, worst = { you: 0, foe: 0 }, frames = 0, far = { you: 0, foe: 0 };
for (let g = 0; g < 14; g++) { const fs = R.lineup('us', 'gb', 3).map(f => ({ ...f })), w = S.createWorld({ fighters: fs, map: name, stage, moves: true, timeline: false, drops: false, rng, blade }); if (!w.quest) stage.begin?.(w);
  const f = w.f[0], walls = w.isles.filter(h => h.house || h.wall), foes = w.f.filter(q => q.id && !q.champ); let mx = 0, mz = 0, hold = 0;
  const H = walls.filter(h => h.house); const pick = () => { const spot = foes[g % foes.length]; f.x = spot.x; f.z = spot.z + 1.2; f.y = spot.y; };
  const maze = foes.filter(q => q.cell); const t0 = maze.length ? maze[g % maze.length] : foes[0]; f.x = t0.x; f.z = t0.z; f.y = t0.y; f.grounded = true;
  for (let i = 0; i < 60 * 40; i++) { if (f.st === 'dead') break; f.lives = 9; f.dmg = min(f.dmg, 60); for (const q of w.f) q.dmg = Math.min(q.dmg, 70); if (i % 25 === 0) { const e = t0.st !== 'dead' ? t0 : null, a = e && rng() < .6 ? Math.atan2(e.x - f.x, e.z - f.z) : rng() * 6.3; mx = Math.sin(a); mz = Math.cos(a); }
    if (t0.st === 'dead' || i % 400 === 399) { if (t0.st !== 'dead') { t0.dmg = 0; } }
    const inp = { mx, mz, light: rng() < .08 ? 1 : 0, heavy: rng() < .01 ? 1 : 0, charge: 0, jump: rng() < .01 ? 1 : 0, hold: 0, guard: 0, limit: 0, target: t0.id }; S.step(w, { 0: inp }); w.events.length = 0; frames++;
    for (const q of [f, ...foes]) if (q.st !== 'dead') for (const h of walls) if (!q.thru && h.state !== "gone" && q.y < h.y - .5 && q.y > h.y - h.thick - .3) { const m = S.margin(h, q.x, q.z), k = q === f ? 'you' : 'foe'; if (m > -.44) { far[k]++; const stays = q.inWall === i - 1; if (m > .3) q.inWall = i; if (m > worst[k] && (m <= .3 || stays)) { /* one frame on landing is allowed */ worst[k] = m; deep[k] = [q.st, h.name, m.toFixed(2)]; } } } } }
function min(a, b) { return a < b ? a : b; }
const bad = worst.you > .3 || worst.foe > .3 || (far.you + far.foe) / frames > .05; process.exitCode = bad ? 1 : 0; console.log(bad ? "FAIL" : "ok  ", name, blade || 'fists', 'closest past the skin (m):', JSON.stringify(worst), 'frames nearer than .44:', JSON.stringify(far), 'of', frames, JSON.stringify(deep));
