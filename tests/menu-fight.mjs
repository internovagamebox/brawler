// The practice fight that plays behind the menu, 3 minutes of it: no errors when a trap hits.
import fs from 'fs'; const s = fs.readFileSync('tests/match.mjs', 'utf8'), cut = s.indexOf('// a real 24-player'); if (cut < 0) throw Error('match.mjs changed');
const tmp = new URL('./_menu.mjs', import.meta.url); fs.writeFileSync(tmp, s.slice(0, cut) + `
let bad = []; p.on('pageerror', e => bad.push(e.message));
const r = await p.evaluate(() => { const d = G.gl.render; G.gl.render = (s, c) => { if (G.gl.getRenderTarget()) d.call(G.gl, s, c); }; for (let i = 0; i < 10800; i++) G.frame(1 / 60); return G.mode; });
console.log(bad.length ? 'FAIL' : 'Menu fight passed', r, bad); await b.close(); srv.close(); if (bad.length) process.exitCode = 1;`);
try { await import(tmp); } finally { fs.rmSync(tmp, { force: true }); }
