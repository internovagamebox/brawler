// The quality levels: which one a phone starts on, when it steps down, and that a battery saver is not mistaken for a slow phone.
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v, removeItem: k => delete store[k] };
const { Quality, chooseLevel, STEPS } = await import('../site/quality.js'); let bad = 0; const ok = (t, c, n = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + t, n); };
ok('a fast chip starts on High, an ordinary one on Medium, a slow one on Low', chooseLevel(1) === 'High' && chooseLevel(3) === 'Medium' && chooseLevel(12) === 'Low');
ok('4 GB never starts on High; 2 GB always starts on Low; a phone that does not say is judged on speed', chooseLevel(1, 4) === 'Medium' && chooseLevel(1, 2) === 'Low' && chooseLevel(1, undefined) === 'High' && chooseLevel(1, 8) === 'High');
ok('every step is lighter than the one before', STEPS.every((s, i) => !i || ['ratio', 'rich', 'shadow', 'near'].every(k => s[k] <= STEPS[i - 1][k])));
const mk = i => { const seen = [], q = new Quality(null, s => seen.push(s), 'High'); q.fixed = false; q.i = q.top = i; return [q, seen]; };
{ const [q, seen] = mk(2); for (let i = 0; i < 60; i++) q.tick(60); ok('a smooth phone is left alone', !seen.length); q.tick(40); q.tick(40); q.tick(60); ok('a short dip changes nothing', !seen.length); for (let i = 0; i < 3; i++) q.tick(40); ok('three slow seconds step down once', seen.length === 1 && q.i === 3); }
{ const [q] = mk(0); for (let i = 0; i < 60; i++) q.tick(20); ok('a struggling phone ends on the lightest level and stays there', q.i === STEPS.length - 1 && !q.fixed); ok('and is remembered for next time', JSON.parse(store['brawler-look']).i === STEPS.length - 1); }
{ const [q] = mk(2); for (let i = 0; i < 40; i++) q.tick(30); ok('a phone held at 30 by its battery saver goes back to its own level and stops there', q.i === 2 && q.fixed && !store['brawler-look']); }
console.log(bad ? bad + ' FAILED' : 'All quality checks passed'); process.exit(bad ? 1 : 0);
