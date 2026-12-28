// The full Limit Break bar on your own panel: eight solid colours, 3.6 rounds a second; still with reduced motion. node tests/limit-bar.mjs
import fs from 'fs'; const s = fs.readFileSync('tests/match.mjs', 'utf8'), f = 'tests/_lb.mjs';
fs.writeFileSync(f, s.slice(0, s.indexOf('const secs')).replace('+(process.env.DPR || 1)', '2') + `
let bad = 0; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n, x); bad += !v; };
await p.evaluate(() => { G.start(); G.world.f[0].gauge = 100; for (let i = 0; i < 20; i++) { G.world.f[0].inv = 1; G.world.f[0].gauge = 100; G.frame(1 / 60); } });
const look = k => p.evaluate(k => { const i = document.querySelector('#mine .li i'), a = i.getAnimations().find(a => a.animationName === 'limit'); if (a) { a.pause(); a.currentTime = k * 35 + 5; } return [getComputedStyle(i).backgroundColor, a ? a.effect.getTiming().duration : 0]; }, k);
const seen = []; let ms = 0; for (let k = 0; k < 8; k++) { const [c, d] = await look(k); seen.push(c); ms = d; await p.screenshot({ path: 'tests/out/lb' + k + '.png', clip: { x: 0, y: 0, width: 300, height: 110 } }); }
ok('eight different solid colours', new Set(seen).size === 8, seen.join(' ')); ok('3 to 4 rounds a second', ms > 250 && ms < 334, ms + ' ms'); const r = await p.evaluate(() => { const b = document.querySelector('#mine .li').getBoundingClientRect(); return b.width * b.height; }); ok('small enough to be safe at this speed', r < 5400, Math.round(r) + ' of 21824');
await p.emulateMedia({ reducedMotion: 'reduce' }); ok('still with reduced motion', (await look(0))[1] === 0); await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;`); try { await import('./_lb.mjs'); } finally { fs.rmSync(f, { force: true }); }
