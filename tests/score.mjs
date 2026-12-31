// The boss fight's own numbers: only what happens between the two of them, only from the moment that fight starts. node tests/score.mjs
globalThis.document = { createElement: () => ({ append() {} }), head: { append() {} } };
const { Score } = await import('../site/score.js'); let bad = 0; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n, x); bad += !v; };
const w = { t: 10, f: [{ id: 0, dealt: 50, weapon: 'none' }, { id: 1, dealt: 30 }, { id: 2, dealt: 0 }] }, s = new Score(), hit = (by, id, dmg = 4, o = {}) => s.see(w, { type: 'hit', by, id, dmg, ...o });
hit(0, 2); s.start(w, w.f[2]); hit(0, 1); hit(1, 0); ok('fights on the way there do not count', s.me.hits === 0 && s.them.hits === 0);
for (let i = 0; i < 5; i++) { w.t += .3; hit(0, 2); } ok('five quick hits are a combo of five', s.me.best === 5 && s.me.hits === 5);
w.t += 3; hit(0, 2); ok('a long gap ends a combo', s.me.run === 1 && s.me.best === 5); w.t += .2; hit(2, 0, 9); w.t += .2; hit(0, 2); ok('being hit ends it as well', s.me.run === 1 && s.them.best === 1);
s.see(w, { type: 'block', id: 0, by: 2 }); s.see(w, { type: 'block', id: 2, by: 0 }); s.see(w, { type: 'block', id: 0, by: 1 }); ok('blocks go to whoever blocked', s.me.blocks === 1 && s.them.blocks === 1);
w.f[0].weapon = 'pike'; hit(0, 2); w.f[0].dealt = 95; w.f[2].dealt = 9; w.t = 95; s.hurt = 93; s.end(w); ok('damage counts from the start of this fight', JSON.stringify(s.rows()[0]) === '["Damage dealt",45,9]', JSON.stringify(s.rows()[0])); ok('the time is the fight only', s.time === '1:25', s.time); ok('and what it was won with', s.how === 'Spear', s.how);
s.start(w, w.f[2]); s.see(w, { type: 'elem', by: 0, id: 2, dmg: 3, kind: 'ice' }); w.t += 9; s.end(w); ok('falling off long after the last hit says so', s.how === 'A fall'); s.on = false; hit(0, 2); ok('nothing is counted afterwards', s.me.hits === 1);
console.log(bad ? bad + ' failed' : 'All good'); process.exitCode = bad ? 1 : 0;
