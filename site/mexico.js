// Mexico, the third World Tour stage: the rules only. No drawing, no sound, no browser calls. fiesta.js draws it.
// Three times over: break the piñata, take the key that falls out, carry it to the next lock. Get knocked off your feet and you drop it. The third lock rings the bell and wakes the champion.
import { POSTS } from './posts.js';
import { crewAt, SHARP, crowd, trioSpot, DT, margin, isleAt, groundAt, trapHit, ko, saved, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor } = Math;
/* Every number here is a first guess, to be tuned with real players.
   hits: how many each piñata takes (a heavy attack counts two). It hangs low for `low` seconds, then is pulled up out of reach of the ground for `high`. */
export const PIN = { hits: [6, 8, 10], low: 3, high: 1.7, at: 1.5, up: 3.1, reach: 1.9 };
/* Dropped, the key lies there for `life` seconds and then goes back to where it fell out of the piñata. wait, thief: seconds before you, or a rival, can pick it up. */
export const KEY = { life: 12, wait: .5, thief: 1.1, r: 1.25, lock: 1.9 };
/* The paper bull: smoke at the rim and a red lane, then it charges straight across and off the other side. */
export const BULL = { every: 6, court: 7.5, top: 9, warn: 1.4, speed: 14, r: 1.15, high: 1.7, hit: { dmg: 7, kb: 10, gr: .02, lift: .75 } };
export const POT = { every: 2.6, fall: 1.15, r: 1.1, hit: { dmg: 5, kb: 6, gr: .01, lift: .6 } }, FOUNT = { rest: 2.4, warn: 1.1, on: 1.1, high: 3.4, hit: { dmg: 5, kb: 5, gr: .01, lift: 1.3 } };
/* The clay piñata in the garden (only when the treasures are on). Your own hits only ring on it: a rival knocked into it, or the paper bull, cracks it, and the second knock breaks it. a: which way it is from the middle. fast: how hard a rival must fly. luck: the bull only runs into it when you stand this close. */
export const LONE = { a: .75, d: 5.7, r: .95, up: 1.45, high: 2.5, knocks: 2, fast: 3.2, rest: .7, near: 4.6, open: .5, dmg: 6, board: { a: 1.2, d: 6.7 } };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the old town: # is a house, a is a stack of crates to climb, g is the locked gate, dots are alleys ---------- */
export const CELL = 2.6, TOWN = { x: -30, y: 4.8, z: -8, wall: 4.7, step: 2.35, plan: [ // the first row is the side you arrive on
  '###.#####',
  '#a....#.#',
  '#.###.#.#',
  '#.#.#...#',
  '#.#.###.#',
  '#.#.....#',
  '#.#.###.#',
  '#.#.#...#',
  '#####g###'] };
export const cell = (i, j) => [TOWN.x + (i - 4) * CELL, TOWN.z + (j - 4) * CELL];
export const TOP = 35.8, HOUSE = 3.3, ISLE = {}; // ISLE: name to number
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; };
  put('top', 'The Bell Tower', 0, TOP, 0, { r: 9 }); put('plaza', 'The Plaza', 0, 0, -58, { r: 9 }); put('s1', 'Stepping stone', -10, 1.2, -46, { r: 2.6 }); put('s2', 'Stepping stone', -19.5, 2.4, -41, { r: 3.2 }); put('patio', 'The Piñata Yard', -30, 3.6, -30.5, { r: 7.2 });
  put('town', 'The Old Town', TOWN.x, TOWN.y, TOWN.z, { hx: 4.5 * CELL + .3, hz: 4.5 * CELL + .3 });
  put('b1', 'Rope Bridge', -27.4, 5.6, 10.4, { hx: 1.25, hz: 5, thick: .4, bridge: 1 }); put('h1', 'Rooftop', -26.4, 7.7, 19.6, { hx: 2.5, hz: 2.5, thick: HOUSE, home: 1 }); put('b2', 'Rope Bridge', -16.4, 8.6, 20.6, { hx: 5.4, hz: 1.25, thick: .4, bridge: 1 }); put('h2', 'Rooftop', -6.6, 10.7, 22.6, { hx: 2.5, hz: 2.5, thick: HOUSE, home: 1 });
  put('garden', 'The Garden', 7.5, 11.8, 28, { r: 8.5 });
  put('h3', 'Rooftop', 21, 14, 22, { hx: 2.5, hz: 2.5, thick: HOUSE, home: 1 }); put('h4', 'Rooftop', 27, 16.3, 14, { hx: 2.3, hz: 2.3, thick: HOUSE, home: 1 }); put('h5', 'Rooftop', 25.4, 18.4, 5.2, { hx: 2.3, hz: 2.3, thick: HOUSE, home: 1 });
  put('court', 'The Clock Yard', 22, 19.6, -8, { r: 7.5 });
  for (let k = 0; k < 6; k++) { const a = 2.1 + k * .95; put('l' + (k + 1), 'The Climb', sin(a) * 10, 21.8 + k * 2.35, cos(a) * 10, { r: 2.6, a }); }
  put('cove', 'Hidden Cove', 12.6, -2, -65, { r: 2 }); { const L = I[ISLE.l4], d = 17.6; put('nook', 'Hidden Nook', sin(L.a) * d, L.y - 1.2, cos(L.a) * d, { r: 1.9 }); }
  { const [x, z] = cell(5, 8); put('gate', 'The Gate', x, TOWN.y + TOWN.wall, z, { hx: CELL / 2, hz: CELL / 2, thick: TOWN.wall, wall: 1 }); }
  I.push(isle('Bell Tower', 0, TOP - 1.1, 0, { hx: 4.2, hz: 4.2, thick: 60, wall: 1, core: 0, shaft: 1 }));
  for (const h of ['h1', 'h2', 'h3', 'h4', 'h5']) { const q = I[ISLE[h]]; I.push(isle('House island', q.x, q.y - HOUSE, q.z, { r: 4.2, under: h })); } // the ground each house stands on: miss a roof and you can still climb back up
  TOWN.plan.forEach((row, j) => { for (const m of row.matchAll(/#+|a/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j), h = m[0] === 'a' ? TOWN.step : TOWN.wall; I.push(isle('The Rooftops', x, TOWN.y + h, z, { hx: n * CELL / 2, hz: CELL / 2, thick: h, house: 1, low: m[0] === 'a' ? 1 : 0 })); } });
  return { isles: I, pads: [] };
}
/* Thieves run at you and go for the key. Wrestlers come in swinging, hit slowly and hard, and would rather charge a big one than block. */
const C = crewAt(1), THIEF = { thief: 1, ways: { rush: .5, wait: [1.2, 2.4] } }, BRAWN = { style: 'rook', ways: { rush: .5, heavy: .45, charge: .5, block: .15, dodge: .1 } };
/* Who stands where. post: the island they guard. The champion is always last. */
export const RIVALS = [
  // Everybody here is after your key: quick thieves who run in and grab it, wrestlers who throw their weight about, and a rider with a sword. The guard has no weapon and needs none.
  { post: 's2', foe: 'thief', ...C.weak, ...THIEF }, ...crowd('patio').map((c, i) => ({ ...c, foe: ['thief', 'thief2', 'thief3'][i], ...C.weak, lives: 2, ...THIEF })),
  ...[[5, 3], [3, 5], [6, 7]].map((at, i) => ({ post: 'town', at, foe: ['thief2', 'thief3', 'thief'][i], ...C.weak, ...THIEF })),
  { post: 'garden', foe: 'wrestler', ...C.fighter, ...BRAWN }, { post: 'garden', foe: 'wrestler2', ...C.fighter, ...BRAWN },
  { post: 'h3', foe: 'thief', ...C.weak, ...THIEF }, { post: 'h4', foe: 'rider', ...C.easy, weapon: 'sword' }, { post: 'court', foe: 'night', ...C.guard, ...BRAWN, weapon: undefined, ways: { ...BRAWN.ways, block: .5, charge: .7 }, size: 1.2, tough: 1.2 },
  { post: 'top', bot: 'normal', lives: 2, tough: 1.2, zeal: 1.8, quick: .65, ways: { ...SHARP, follow: .95, counter: .5, charge: .45 }, champion: true, boss: 'trueno' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]], HOMES = ['patio', 'garden', 'court'];
/* The whole way through, in order, and the place each part of it ends: piñata, lock, piñata, lock, piñata, lock. */
const PATH = ['plaza', 's1', 's2', 'patio', 'town', 'b1', 'h1', 'b2', 'h2', 'garden', 'h3', 'h4', 'h5', 'court', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'top'], ENDS = ['patio', 'town', 'garden', 'court', 'court', 'top'];
export const LINES = ['Reach the piñata', 'Carry the key to the gate', 'Cross the bridges and rooftops', 'Carry the key to the clock yard', 'Break the last piñata', 'Carry the key to the bell'];
const STOPS = [['plaza', 0], ['patio', 0], ['town', 1], ['garden', 1], ['court', 2], ['top', 3]]; // where you come back, once that many locks are open
/* The three locks: the town gate, the clock yard, the bell rope. */
export const lockAt = (w, n) => { if (!n) { const g = at(w, 'gate'); return { x: g.x, y: TOWN.y, z: g.z - CELL / 2 - .3 }; } if (n === 1) { const c = at(w, 'court'); return { x: c.x - 4.6, y: c.y, z: c.z - 1.6 }; } return { x: 0, y: TOP, z: -5.6 }; };
export const pinAt = (w, n) => { const i = at(w, HOMES[n]); return { x: i.x + (n === 2 ? 1.6 : 0), y: i.y, z: i.z + (n === 2 ? 1 : 0) }; };

export const MEXICO = {
  name: 'mexico', posts: POSTS.mexico, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), [ox, oz] = cell(7, 1), N = at(w, 'nook');
    const q = w.quest = { t: 0, n: 0, leg: 0, at: 0, check: ISLE.plaza, pins: PIN.hits.map((left, n) => ({ n, left, t: n, x: 0, y: 0, z: 0, hit: 0 })), key: null, foot: { x: 0, y: 0, z: -58 }, drops: 0, coins: [c('cove', at(w, 'cove').x, at(w, 'cove').z, -2), c('maze', ox, oz, TOWN.y), c('nook', N.x, N.z, N.y)],
      bull: { st: 'off', t: 0, x: 0, y: 0, z: 0, a: 0, hit: new Set() }, bullT: 1.6, pots: [], potT: 1.4, potN: 0, founts: ['l2', 'l4'].map((k, i) => ({ k, st: 'rest', t: i * 1.8, hit: new Set() })),
      pads: [ // long throws across the open sky: from the hidden cove past the first stepping stone, and from the garden over the roofs, which lights up once you hold the second key
        { x: at(w, 'cove').x + .9, y: -2, z: at(w, 'cove').z + 1.1, to: [at(w, 's1').x, at(w, 's1').y, at(w, 's1').z], need: 0 }, { x: 12.5, y: 11.8, z: 24.4, to: [at(w, 'h4').x, at(w, 'h4').y, at(w, 'h4').z], need: 9 }] };
    q.shop = null; if (HUNT.on) { const G = at(w, 'garden'), L = LONE, B = L.board; q.shop = { x: G.x + sin(L.a) * L.d, y: G.y, z: G.z + cos(L.a) * L.d, a: L.a, up: L.up, face: L.a + PI, t: 0, knocks: 0, rest: 0, board: { x: G.x + sin(B.a) * B.d, z: G.z + cos(B.a) * B.d, a: B.a } };
      Object.assign(q.coins[1], { x: q.shop.x, y: G.y, z: q.shop.z, shut: 1 }); q.coins.forEach((c, i) => { c.key = SETS.mx.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = 9; delete q.coins[1].shut; } }
    for (const g of q.pins) this.hang(w, g); q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [wx, wz] = cell(1, 7), [sx, sz] = cell(3, 3), G = at(w, 'garden'), C = at(w, 'court'); q.item('power', 'wings', wx, TOWN.y, wz); q.item('weapon', 'sword', sx, TOWN.y, sz); q.item('weapon', 'hammer', G.x - 4.5, G.y, G.z - 4); q.item('weapon', 'gun', C.x + 4.6, C.y, C.z + 2.6);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'plaza'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.trio = c.trio || 0; f.thief = c.thief || 0; f.champ = c.champion ? 1 : 0; f.arms = c.weapon; f.cell = c.at; const [x, z] = this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; f.yaw = f.champ ? .5 : PI; if (c.weapon) { f.weapon = c.weapon; f.uses = 99; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.trio) return trioSpot(I, f.trio); if (f.cell) return cell(...f.cell); if (I.r < 5) return [I.x, I.z]; if (f.champ) return [I.x, I.z - 1]; return [I.x + (k % 2 ? 4 : -4), I.z + 1.6]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id + floor(w.t)); else if (I.key === 'town') [x, z] = cell(5, 7); else if (I.key === 'top') { x += 3; z += 5; } else { const [dx, dz] = { plaza: [0, -4], patio: [2, -5], garden: [-6, -1.5], court: [2.4, 5] }[I.key]; x += dx; z += dz; }
    place(f, x, I.y + 4.4, z); f.grounded = false; if (!f.id) { this.arm(f); const t = this.target(w); f.yaw = atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z); if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A house, the gate or the tower stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.wall || h.home) && h.state !== 'gone' && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y) { return w.isles.some(h => (h.house || h.wall || h.home) && h.state !== 'gone' && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > -.5); },
  /* What to do next: a point for the marker and a short line. */
  target(w) {
    const q = w.quest, p = w.f[0], K = q.key; if (q.leg > 3) { const T = at(w, 'top'); return { x: T.x, y: T.y + 2.6, z: T.z, say: 'Beat El Trueno' }; }
    const seg = q.n * 2 + (K ? 1 : 0), end = PATH.indexOf(ENDS[seg]); if (K && K.by !== 0) return { x: K.x, y: K.y + 2.2, z: K.z, say: K.by > 0 ? 'A rival has the key. Hit them!' : K.home ? 'Pick up the key' : 'Get the key back', key: 1 };
    if (q.at < end) { const k = PATH[q.at + 1], I = at(w, k); if (k === 'town') { const [x, z] = cell(3, 0); return { x, y: I.y + 2.6, z, say: LINES[seg] }; } return { x: I.x, y: I.y + 2.6, z: I.z, say: LINES[seg] }; }
    if (K) { const L = lockAt(w, q.n); return { x: L.x, y: L.y + 3, z: L.z, say: q.n ? LINES[seg] : 'Find the gate in the old town', lock: 1 }; } const g = q.pins[q.n]; return { x: g.x, y: g.y + 1.6, z: g.z, say: 'Hit the piñata. Jump when it goes up', speaker: 1 };
  },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT;
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .3;
    if (stood) {
      const key = here.house || here.wall ? 'town' : here.under || here.key, i = PATH.indexOf(key); if (i >= 0) q.at = here.under ? i - 1 : i;
      if (margin(here, p.x, p.z) > .7) q.foot = { x: p.x, y: p.y, z: p.z }; const now = STOPS.findIndex(s => s[0] === key), was = STOPS.findIndex(s => ISLE[s[0]] === q.check); if (now > was && q.n >= STOPS[now][1]) { q.check = ISLE[key]; ev('checkpoint', { isle: q.check }); }
    }
    if (q.shop) this.lone(w, q, p, ev); for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    q.pads[1].need = q.n > 1 || q.n === 1 && q.key?.by === 0 ? 1 : 9;
    for (const b of q.pads) if (q.n >= b.need && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) this.launch(w, p, b, ev);
    this.pinatas(w, q, p, ev); this.keys(w, q, p, ev); this.bulls(w, q, p, stood && here, ev); this.potfall(w, q, p, stood && here, ev); this.fountains(w, q, ev);
    /* off the clock yard or the tower is a fall, even with a roof below: nobody should have to walk the whole way again */
    const line = q.leg > 3 ? TOP - 5 : q.n > 1 && q.check === ISLE.court ? at(w, 'court').y - 8 : -99, champ = champOf(w); if (!w.over) for (const f of q.leg > 3 ? [p, champ] : [p]) if (f.st !== 'dead' && f.y < line && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); }
    if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* A piñata swings on its rope, low then high. */
  hang(w, g) { const A = pinAt(w, g.n), T = PIN.low + PIN.high, u = g.t % T, k = u < PIN.low ? max(0, 1 - u / .5) * (g.t > PIN.low ? 1 : 0) : min(1, (u - PIN.low) / .5), s = k * k * (3 - 2 * k); g.x = A.x + sin(g.t * 1.3) * 1.1; g.z = A.z + cos(g.t * .9) * .8; g.y = A.y + PIN.at + (PIN.up - PIN.at) * s; g.high = s; },
  pinatas(w, q, p, ev) {
    const g = q.pins[q.n]; if (!g || q.key || w.over) return; g.t += DT; g.hit = max(0, g.hit - DT * 3); this.hang(w, g); const swing = ['attack', 'dive'].includes(p.st); if (!p.armed || !swing) p.rang = 0; const d = hypot(g.x - p.x, g.z - p.z), to = atan2(g.x - p.x, g.z - p.z); if (!swing || d > PIN.reach + .4) return;
    if (!p.armed) { if (!w.f.some(e => e.team && e.st !== 'dead' && hypot(e.x - p.x, e.z - p.z) < 2.4 && abs(e.y - p.y) < 2)) p.yaw = to; return; } // with nobody else close, a swing turns to the piñata
    if (p.rang || d > PIN.reach || abs(p.y + 1.1 - g.y) > 1.4 || d > .5 && cos(p.yaw - to) < .2) return; p.rang = 1; g.left -= p.kind === 'light' ? 1 : 2; g.hit = 1; if (g.left > 0) { ev('pin', { n: g.n, x: g.x, y: g.y, z: g.z, left: g.left }); return; }
    g.left = 0; const A = pinAt(w, g.n); ev('pinBreak', { n: g.n, x: g.x, y: g.y, z: g.z }); q.key = { by: -1, home: 1, t: 0, x: A.x, y: A.y, z: A.z, from: [g.x, g.y, g.z] }; q.item('power', ['quick', 'repair', 'shield'][g.n], A.x - 2.6, A.y, A.z - 1.4); this.arm(p);
  },
  /* The clay piñata: solid, and deaf to fists. */
  lone(w, q, p, ev) {
    const s = q.shop, L = LONE; if (s.t) { s.t += DT; if (s.t > L.open) delete q.coins[1].shut; return; } s.rest = max(0, s.rest - DT); const o = { x: s.x, y: s.y + s.up, z: s.z };
    for (const f of w.f) { const dx = f.x - s.x, dz = f.z - s.z, d = hypot(dx, dz) || .01; if (f.st === 'dead' || d > L.r + .3 || f.y > s.y + L.high || f.y < s.y - 1.2) continue;
      const v = hypot(f.vx, f.vz), into = -(f.vx * dx + f.vz * dz) / d; if (f.team && f.st === 'stun' && into > L.fast && !s.rest) { f.vx = dx / d * v * .35; f.vz = dz / d * v * .35; f.vy = max(f.vy, 3); f.dmg = min(999, f.dmg + L.dmg); this.knock(q, { ...o, id: f.id }, ev); if (s.t) return; }
      f.x = s.x + dx / d * (L.r + .3); f.z = s.z + dz / d * (L.r + .3); }
    const at_ = ['attack', 'dive'].includes(p.st); if (!p.armed || !at_) p.rangL = 0; if (!p.armed || !at_ || p.rangL) return; const d = hypot(s.x - p.x, s.z - p.z), to = atan2(s.x - p.x, s.z - p.z); if (d > L.r + 1.5 || abs(p.y - s.y) > 2.2 || cos(p.yaw - to) < .2) return; p.rangL = 1; ev('loneRing', { x: s.x - sin(to) * L.r, y: p.y + 1.1, z: s.z - cos(to) * L.r });
  },
  knock(q, o, ev) { const s = q.shop; s.rest = LONE.rest; s.knocks++; if (s.knocks < LONE.knocks) return ev('loneCrack', o); s.t = DT; ev('loneBreak', o); },
  /* The key: in somebody's hands, or lying where it fell. */
  keys(w, q, p, ev) {
    const K = q.key; if (!K || w.over) return; K.t += DT; const spot = (x, y, z, o = {}) => Object.assign(K, { by: -1, home: 0, t: 0, from: [K.x, K.y + 1.4, K.z], x, y, z, ...o }), home = () => { const A = pinAt(w, q.n); if (K.home && K.by < 0) return; spot(A.x, A.y, A.z, { home: 1 }); ev('keyHome', { x: A.x, y: A.y, z: A.z }); };
    if (p.st === 'dead') { home(); return; }
    if (K.by >= 0) {
      const f = w.f[K.by]; const off = f.st === 'dead' || f.st === 'stun' && (f.id || !f.grounded); // any hit loosens a rival's grip; you only drop it when you are knocked off your feet
      if (off) { const safe = f.id && f.st !== 'dead' && groundAt(w, f.x, f.z, f.y) !== null ? { x: f.x, y: groundAt(w, f.x, f.z, f.y), z: f.z } : q.foot; spot(safe.x, safe.y, safe.z); if (!f.id) q.drops++; ev('keyDrop', { id: f.id, x: K.x, y: K.y, z: K.z }); return; }
      K.x = f.x; K.y = f.y; K.z = f.z; if (f.id) return; const L = lockAt(w, q.n); if (hypot(L.x - p.x, L.z - p.z) < KEY.lock && abs(L.y - p.y) < 1.6) this.unlock(w, q, p, L, ev); return;
    }
    if (!K.home && K.t > KEY.life) return home();
    for (const f of w.f) if (f.st !== 'dead' && f.st !== 'stun' && f.st !== 'down' && hypot(f.x - K.x, f.z - K.z) < KEY.r && abs(f.y - K.y) < 1.5 && K.t > (f.id ? KEY.thief : KEY.wait) && (!f.id || f.ai.awake && f.grounded && !K.home)) { K.by = f.id; K.home = 0; ev(f.id ? 'thief' : 'keyGot', { id: f.id, x: K.x, y: K.y, z: K.z }); break; }
  },
  unlock(w, q, p, L, ev) {
    const n = q.n++; q.key = null; q.leg = q.n > 2 ? 4 : q.n; ev('unlock', { n, ...L }); if (!n) { at(w, 'gate').state = 'gone'; q.check = ISLE.town; } for (const e of w.f) if (e.id && e.post === ISLE[HOMES[n]]) e.lives = min(e.lives, 1);
    if (q.n === 1) { q.bullT = .5; return; } q.check = ISLE[n === 1 ? 'court' : 'top']; if (n === 2) { q.bullT = 6; for (const k of ['l5', 'l6']) at(w, k).state = 'gone'; /* the last two ledges drop away, so nobody can stand below the edge and hide */ ev('bell', L); ev('champion', { id: champOf(w).id }); }
  },
  /* The paper bull. Garden and clock yard while you are busy there, and the top of the tower in the last fight. */
  bulls(w, q, p, here, ev) {
    const b = q.bull, s = q.shop && !q.shop.t ? q.shop : null, k = q.leg > 3 ? 'top' : s && q.n === 2 && here === at(w, 'garden') ? 'garden' /* the bull stays in the garden until the clay piñata is broken */ : q.n === 1 ? 'garden' : q.n === 2 ? 'court' : '', I = k && at(w, k);
    if (b.st === 'off') { if (!I || here !== I || w.over || (q.bullT -= DT) > 0) return; q.bullT = k === 'top' ? BULL.top : k === 'court' ? BULL.court : BULL.every; const by = s && k === 'garden' && hypot(p.x - s.x, p.z - s.z) < LONE.near, a = by ? s.a + PI + (w.rng() - .5) : w.rng() * 2 * PI /* stand by the clay piñata and it comes from across the garden */, r = I.r - .6, x = I.x + sin(a) * r, z = I.z + cos(a) * r; if (hypot(p.x - x, p.z - z) < 5) { q.bullT = .2; return; } if (s && k === 'garden' && hypot(p.x - s.x, p.z - s.z) > LONE.near) { const u = atan2(p.x - x, p.z - z), t = (s.x - x) * sin(u) + (s.z - z) * cos(u); if (t > -2 && abs((s.x - x) * cos(u) - (s.z - z) * sin(u)) < BULL.r + LONE.r + .3) { q.bullT = .1; return; } } /* never by luck alone */ Object.assign(b, { st: 'warn', t: 0, x, y: I.y, z, a: atan2(p.x - x, p.z - z), isle: ISLE[k], drop: 0 }); b.hit.clear(); ev('bull', { x, y: I.y, z }); return; }
    b.t += DT; if (b.st === 'warn') { if (b.t > BULL.warn) { b.st = 'go'; b.t = 0; ev('bullGo', { x: b.x, y: b.y, z: b.z }); } return; }
    b.x += sin(b.a) * BULL.speed * DT; b.z += cos(b.a) * BULL.speed * DT; if (s && k === 'garden' && !b.drop && hypot(b.x - s.x, b.z - s.z) < BULL.r + LONE.r) { b.st = 'off'; ev('bullPop', { x: b.x, y: b.y, z: b.z }); this.knock(q, { x: s.x, y: s.y + s.up, z: s.z, bull: 1 }, ev); return; } if (margin(w.isles[b.isle], b.x, b.z) < 0 && b.t > .3) { b.drop += DT; b.y -= 26 * b.drop * DT; if (b.drop > .9) { b.st = 'off'; ev('bullPop', { x: b.x, y: b.y, z: b.z }); } return; }
    for (const f of w.f) if (f.st !== 'dead' && !b.hit.has(f.id) && f.y < b.y + BULL.high && f.y > b.y - 1 && hypot(f.x - b.x, f.z - b.z) < BULL.r + .35) { const side = (f.x - b.x) * cos(b.a) - (f.z - b.z) * sin(b.a) >= 0 ? .7 : -.7; if (trapHit(w, f, BULL.hit, b.a + side, 'bull')) b.hit.add(f.id); }
  },
  /* Flower pots tip off the balconies above the alleys. */
  potfall(w, q, p, here, ev) {
    if (here && here.key === 'town' && !w.over && (q.potT -= DT) <= 0) { q.potT = POT.every; const x = p.x + p.vx * .55, z = p.z + p.vz * .55; if (!this.blocked(w, x, z, TOWN.y) && margin(at(w, 'town'), x, z) > .4) { q.pots.push({ id: q.potN++, x, y: TOWN.y, z, t: POT.fall }); ev('pot', { x, y: TOWN.y, z }); } }
    for (const o of q.pots) if ((o.t -= DT) <= 0) { ev('potDown', { x: o.x, y: o.y, z: o.z }); for (const f of w.f) { const dx = f.x - o.x, dz = f.z - o.z, d = hypot(dx, dz); if (d < POT.r + .25 && abs(f.y - o.y) < 1.8) trapHit(w, f, POT.hit, d > .1 ? atan2(dx, dz) : w.rng() * 6.3, 'stone'); } } if (q.pots.some(o => o.t <= 0)) q.pots = q.pots.filter(o => o.t > 0);
  },
  /* Firework fountains on two of the tower's ledges: they fizz, spray, then rest. They throw you against the tower, not off it. */
  fountains(w, q, ev) {
    if (q.n !== 2) return; for (const s of q.founts) { s.t += DT; const I = at(w, s.k), o = { k: s.k, x: I.x, y: I.y, z: I.z }; if (s.st === 'rest' && s.t > FOUNT.rest) { s.st = 'warn'; s.t = 0; ev('fizz', o); } else if (s.st === 'warn' && s.t > FOUNT.warn) { s.st = 'on'; s.t = 0; s.hit.clear(); ev('fount', o); } else if (s.st === 'on') { if (s.t > FOUNT.on) { s.st = 'rest'; s.t = 0; continue; } for (const f of w.f) if (f.st !== 'dead' && !s.hit.has(f.id) && f.y > I.y - .5 && f.y < I.y + FOUNT.high && hypot(f.x - I.x, f.z - I.z) < 1.9) { s.hit.add(f.id); trapHit(w, f, FOUNT.hit, atan2(-I.x, -I.z), 'spark'); } } }
  },
  /* Rivals wait at their posts until you come close. If the key is on the ground near them, they go for it. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 }; if (p.st === 'dead') return f.grounded ? stay : null;
    const d = hypot(p.x - f.x, p.z - f.z), big = I.r > 5, mine = f.champ ? q.leg > 3 : big ? margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9 : d < 10 && abs(p.y - f.y) < 4 && !this.walled(w, f, p);
    if (!a.awake) { if (mine || f.hurtT > 0 && !f.champ) { a.awake = 1; a.wait = .5; } else return stay; }
    const K = q.key; if (K && K.by < 0 && !K.home && f.grounded && f.st === 'free' && !f.champ && (f.thief || f.id % 2) && abs(K.y - f.y) < 1 && margin(I, K.x, K.z) > .4) { const dx = K.x - f.x, dz = K.z - f.z, l = hypot(dx, dz) || 1; if (l < 9 && !this.walled(w, f, K)) return { ...stay, mx: dx / l, mz: dz / l }; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const m = margin(I, f.x, f.z), l = hypot(f.x - I.x, f.z - I.z) || 1; if (big && m < 1.4) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    return null;
  },
};
/* The preview's short cut: in the garden with the first lock open, the two rivals there and the bull about. */
export function skip(w) { const q = w.quest, p = w.f[0], G = at(w, 'garden'); q.n = q.leg = 1; q.pins[0].left = 0; at(w, 'gate').state = 'gone'; q.check = ISLE.garden; q.at = PATH.indexOf('garden'); q.bullT = 5; Object.assign(p, { x: G.x - 5, y: G.y, z: G.z - 1.2, yaw: 1.35, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); }
export { stars } from './brazil.js';
