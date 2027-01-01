// Egypt, a World Tour stage: the rules only. No drawing, no sound, no browser calls. dunes.js draws it.
// Pillars and sinking sand to the tomb, find the golden key in one of three chests, get out past the boulders, open the sun door, climb the broken pyramid through the sandstorm, champion.
import { POSTS } from './posts.js';
import { crewAt, sharpAt, trioSpot, DT, margin, isleAt, groundAt, trapHit, ko, saved, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor, round } = Math;
/* Every number here is a first guess, to be tuned with real players.
   Sinking sand: `hold` seconds before it starts to go down, `rate` metres a second, `slow` of your running lost, `deep` before it swallows you, `away` until it is back. */
export const SAND = { hold: .35, rate: .85, slow: .42, deep: 4.2, away: 1.6, r: 2.7 };
/* hint: after this many seconds in the tomb without the key, the marker shows the chest. */
export const CHEST = { reach: 1.9, hint: 50 };
/* The boulder rolls down whichever passage you are in: a rumble and a red lane first. Step into a side passage, or jump it with a double jump. */
export const BOULDER = { every: 4.6, warn: 1.5, speed: 9.5, r: 1.05, high: 1.75, hit: { dmg: 8, kb: 7, gr: .015, lift: .8 } };
export const BUGS = { life: 7, speed: 5.4, r: 1.15, high: .9, bite: .8, hit: { dmg: 3, kb: 3, gr: .005, lift: .3 } };
/* The sandstorm: warn, then it pushes everyone one way. Block and you stand firm; behind a stone you are sheltered. */
export const STORM = { every: 5.2, top: 9, warn: 1.5, blow: 1.9, push: 3.2, air: 1.7, rival: .4, shade: 3.2 };
export const RISE = { time: 1.5, gap: .28, from: 17 };
/* The hollow wall at the dead end (only when the treasures are on). Once you have the key, every cat stares at it. knocks: how many hits it takes, a heavy one counts two. back: half the thickness of the wall left behind the room. */
export const BLIND = { i: 7, j: 2, knocks: 3, back: .35, reach: 1.8, open: .5 };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the tomb: # is a wall, a is a stack of blocks to climb, g is the way out, 1 2 3 are the chests, dots are passages ---------- */
export const CELL = 2.6, TOMB = { x: 31, y: 6.2, z: 4, wall: 4.2, step: 2.1, plan: [ // the first row is the side you arrive on
  '#####.#####',
  '#.........#',
  '#.#.#####.#',
  '#.#.#1#.a.#',
  '#...#.#.#.#',
  '#.#.....#.#',
  '#.###.###.#',
  '#..2#.#3..#',
  '#####g#####'] };
export const cell = (i, j) => [TOMB.x + (i - 5) * CELL, TOMB.z + (j - 4) * CELL], CATS = [[5, 2], [2, 5], [8, 5]]; // the cats sit on these walls and look towards the key
const solidAt = (i, j) => !TOMB.plan[j]?.[i] || '#ag'.includes(TOMB.plan[j][i]);
export const chestCell = n => { for (let j = 0; j < 9; j++) { const i = TOMB.plan[j].indexOf(String(n + 1)); if (i >= 0) return [i, j]; } };
export const TOP = 33.2, HALF = 8, SUN = 12.6, ISLE = {}; // ISLE: name to number
const COL = { hx: 1.5, hz: 1.5, thick: 1, col: 1 };
export const RISERS = [['c4', 1], ['c5', 1], ['p1', 2], ['p2', 2], ['p3', 2], ['p4', 2], ['p5', 2]]; // pillars that come up out of the clouds, and how far you must be
/* stones to shelter behind: deck, and where on it */
export const STONES = [['d1', -1.6, .6], ['d2', 1.2, -1.2], ['d3', .6, 1.2], ['top', -4.4, -4.4], ['top', 4.4, 4.4]], STONE = { h: .8, high: 2.3 };
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; };
  put('top', 'The Crown', 0, TOP, 0, { hx: HALF, hz: HALF, thick: 14 }); put('oasis', 'The Oasis', 0, 0, -58, { r: 9 });
  put('c1', 'Pillar', 10, 1.4, -48, COL); put('c2', 'Pillar', 19.6, 2.6, -43.4, COL); put('cats', 'The Cat Court', 31, 3.6, -36, { r: 7.2 });
  put('q1', 'Sinking Sand', 36, 4.6, -24, { r: SAND.r, sand: 1, moves: 1 }); put('q2', 'Sinking Sand', 30, 5.6, -15.6, { r: SAND.r, sand: 1, moves: 1 });
  put('tomb', 'The Tomb', TOMB.x, TOMB.y, TOMB.z, { hx: 5.5 * CELL + .3, hz: 4.5 * CELL + .3 });
  put('c4', 'Pillar', 24.6, 8.4, 21.6, COL); put('c5', 'Pillar', 16.4, 10.4, 25, COL); put('sun', 'The Sun Court', 3, SUN, 29, { r: 7.6 });
  put('p1', 'Pillar', -8.8, 14.7, 25, COL); put('d1', 'The Pyramid', -19, 16.9, 14, { hx: 5.6, hz: 5, thick: 2 }); put('p2', 'Pillar', -20.5, 19.1, 3.6, COL); put('d2', 'The Pyramid', -17, 21.3, -7.4, { hx: 5.2, hz: 4.6, thick: 2 });
  put('p3', 'Pillar', -7, 23.6, -14.8, COL); put('d3', 'The Pyramid', 4, 25.8, -17.6, { hx: 5, hz: 4.4, thick: 2 }); put('p4', 'Pillar', 13.8, 28.2, -14.6, COL); put('p5', 'Pillar', 13.6, 30.6, -6.4, COL);
  put('cove', 'Hidden Cove', -13, -2, -64, { r: 2 }); put('nook', 'Hidden Nook', 5.6, 24.8, -27.2, { r: 1.9 });
  for (const [k, n] of RISERS) { const i = I[ISLE[k]]; Object.assign(i, { base: i.y, y: i.y - RISE.from, state: 'gone', need: n, moves: 1 }); }
  { const [x, z] = cell(5, 8); put('gate', 'The Tomb Door', x, TOMB.y + TOMB.wall, z, { hx: CELL / 2, hz: CELL / 2, thick: TOMB.wall, wall: 1 }); }
  for (const [k, dx, dz] of STONES) { const D = I[ISLE[k]]; I.push(isle('Stone', D.x + dx, D.y + STONE.high, D.z + dz, { hx: STONE.h, hz: STONE.h, thick: STONE.high, wall: 1, stone: k })); }
  if (HUNT.on) { const [x, z] = cell(BLIND.i, BLIND.j), h = TOMB.wall, b = BLIND.back; put('blind', 'The Tomb Roof', x, TOMB.y + h, z + b, { hx: CELL / 2, hz: CELL / 2 - b, thick: h, house: 1 }); I.push(isle('The Tomb Roof', x, TOMB.y + h, z - CELL / 2 + b, { hx: CELL / 2, hz: b, thick: h, house: 1 })); }
  TOMB.plan.forEach((r, j) => { const row = HUNT.on && j === BLIND.j ? r.slice(0, BLIND.i) + '.' + r.slice(BLIND.i + 1) : r; for (const m of row.matchAll(/#+|a/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j), h = m[0] === 'a' ? TOMB.step : TOMB.wall; I.push(isle('The Tomb Roof', x, TOMB.y + h, z, { hx: n * CELL / 2, hz: CELL / 2, thick: h, house: 1, low: m[0] === 'a' ? 1 : 0 })); } });
  return { isles: I, pads: [] };
}
/* Who stands where. post: the island they guard. The champion is always last.
   Egypt is the ambush [owner, Jan 1, 2027]: few people, each worth more. Raiders hit and run. The tomb's guards are statues, nobody's target, until the key leaves its chest (`wakes`); they block a lot, so throw them or sweep low. The shadow guard is fast, with a sword. */
const C = crewAt(3), RAID = { style: 'sable', ways: { rush: .3, dodge: .2, react: .35 } }, TOMBS = { foe: 'tomb', ...C.easy, hp: 62, size: 1.06, ways: { block: .6, counter: .2, dodge: 0, follow: .7 } };
export const WAKE = { gap: .5, near: 15, shake: .7 }; // seconds after the key before the first one moves, and between one and the next; how near; how long each takes to shake the stone off
export const RIVALS = [
  ...['raid', 'raid2'].map((foe, n) => ({ post: 'cats', trio: n + 1.4, foe, ...C.weak, lives: 2, ...RAID })),
  ...[[3, 2], [6, 5], [1, 5]].map((at, n) => ({ post: 'tomb', at, stone: 1 + n, ...TOMBS })),
  { post: 'sun', foe: 'raid', ...C.fighter, ...RAID, weapon: 'sword' }, { post: 'sun', foe: 'tomb', ...C.fighter, ways: { block: .6, counter: .3 }, size: 1.06 },
  { post: 'd2', foe: 'raid2', ...C.weak, ...RAID }, { post: 'd3', foe: 'shadow', ...C.guard, weapon: 'sword', size: 1.02, tough: 1.15, style: 'sable', quick: .7, ways: { dodge: .6, rush: .6, follow: .9, block: .3 } },
  { post: 'top', bot: 'normal', lives: 2, tough: 1.4, zeal: 2, quick: .42, frail: .82, ways: sharpAt(3), champion: true, boss: 'nefra' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]];
/* The whole way through, in order. */
const PATH = ['oasis', 'c1', 'c2', 'cats', 'q1', 'q2', 'tomb', 'c4', 'c5', 'sun', 'p1', 'd1', 'p2', 'd2', 'p3', 'd3', 'p4', 'p5', 'top'], IN = PATH.indexOf('tomb'), DOOR = PATH.indexOf('sun');
const STOPS = [['oasis', 0], ['cats', 0], ['tomb', 0], ['sun', 1], ['d2', 2], ['top', 3]]; // where you come back, once you are that far: key 1, door 2, top 3
export const doorAt = w => { const I = at(w, 'sun'); return { x: I.x - 2.6, y: I.y, z: I.z + 4 }; };
const inTomb = p => abs(p.x - TOMB.x) < 5.5 * CELL && abs(p.z - TOMB.z) < 4.5 * CELL && p.y < TOMB.y + 2 && p.y > TOMB.y - 1;

export const EGYPT = {
  name: 'egypt', posts: POSTS.egypt, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), [ox, oz] = cell(7, 3), N = at(w, 'nook'), S = at(w, 'sun'), [bx, bz] = cell(9.6, 8);
    const q = w.quest = { t: 0, n: 0, leg: 0, at: 0, check: ISLE.oasis, look: 0, held: 0, wrong: 0, keyAt: floor(w.rng() * 3), chests: [0, 1, 2].map(n => { const [x, z] = cell(...chestCell(n)); return { n, x, y: TOMB.y, z, open: 0 }; }), coins: [c('cove', at(w, 'cove').x, at(w, 'cove').z, -2), c('maze', ox, oz, TOMB.y), c('nook', N.x, N.z, N.y)],
      ball: { st: 'off', t: 0, x: 0, y: 0, z: 0, dx: 0, dz: 0, len: 0, go: 0, hit: new Set() }, ballT: 2.4, bugs: null, wind: { st: 'off', t: 0, a: 0 }, windT: 2.2, sand: ['q1', 'q2'].map(k => ({ k, t: 0, st: 'up', y: at(w, k).y })), rise: { 1: -1, 2: -1 },
      pads: [{ x: bx, y: TOMB.y + TOMB.wall, z: bz, to: [S.x + 3, S.y, S.z - 2], need: 1 }] };
    q.shop = null; if (HUNT.on) { const [x, z] = cell(BLIND.i, BLIND.j); q.shop = { x, y: TOMB.y, z, face: 0, t: 0, knocks: 0 }; Object.assign(q.coins[1], { x, z: z + .25, shut: 1 }); q.coins.forEach((c, i) => { c.key = SETS.eg.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = 9; delete q.coins[1].shut; at(w, 'blind').state = 'gone'; } }
    q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [wx, wz] = cell(1, 1), [sx, sz] = cell(9, 7); q.item('power', 'wings', wx, TOMB.y, wz); q.item('weapon', 'sword', sx, TOMB.y, sz); q.item('weapon', 'hammer', S.x + 5, S.y, S.z + 2); q.item('weapon', 'gun', at(w, 'cats').x - 4.6, 3.6, at(w, 'cats').z + 2);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'oasis'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.trio = c.trio || 0; f.stone = c.stone ? 1 : 0; f.order = c.stone; f.champ = c.champion ? 1 : 0; f.arms = c.weapon; f.cell = c.at; const [x, z] = this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; f.yaw = f.champ ? PI / 2 : I.key === 'sun' ? PI / 2 : PI; if (c.weapon) { f.weapon = c.weapon; f.uses = 99; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.trio) return trioSpot(I, f.trio); if (f.cell) return cell(...f.cell); if (f.champ) return [I.x, I.z]; if (I.hx) return [I.x + 2.6, I.z - 1.6]; return [I.x + (k % 2 ? 3.8 : -3.8), I.z + 1]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id + floor(w.t)); else if (I.key === 'tomb') [x, z] = cell(5, 1); else { const [dx, dz] = { oasis: [0, -4], cats: [-3, -4], sun: [4.5, -3.5], d2: [2.6, 2.6], top: [5.5, -4] }[I.key]; x += dx; z += dz; }
    place(f, x, I.y + (I.key === 'tomb' ? 2.6 : 4.4), z); f.grounded = false; if (!f.id) { this.arm(f); const t = this.target(w); f.yaw = t.hide ? 0 : atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z); if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A wall, the tomb door or a stone stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.wall) && h.state !== 'gone' && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y, pad = -.5) { return w.isles.some(h => (h.house || h.wall) && h.state !== 'gone' && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > pad); },
  /* What to do next: a point for the marker and a short line. In the tomb there is no marker: you look for the key yourself. */
  target(w) {
    const q = w.quest, p = w.f[0]; if (q.leg > 3) { const T = at(w, 'top'); return { x: T.x, y: T.y + 2.6, z: T.z, say: 'Beat Nefra' }; }
    const to = (k, say) => { const I = at(w, k); return { x: I.x, y: (I.base ?? I.y) + 2.6, z: I.z, say }; };
    if (!q.n) {
      if (q.at < IN - 1) return to(PATH[q.at + 1], q.at > 2 ? 'Keep moving, the sand sinks' : 'Cross to the tomb'); if (q.at !== IN) { const [x, z] = cell(5, 0); return { x, y: TOMB.y + 2.6, z, say: 'Go into the tomb' }; }
      if (q.look > CHEST.hint) { const c = q.chests[q.keyAt]; return { x: c.x, y: c.y + 2, z: c.z, say: 'The key is in here', speaker: 1 }; } const c = q.chests.find(c => !c.open && hypot(c.x - p.x, c.z - p.z) < 5 && !this.walled(w, p, { x: c.x, y: p.y, z: c.z })); return { x: p.x, y: p.y, z: p.z, hide: 1, say: c ? 'Hit the chest to open it' : q.wrong ? 'Not that one. Look where the cats look' : 'Find the golden key. The cats look towards it' };
    }
    if (q.n === 1) { if (q.at === IN && inTomb(p)) { const [x, z] = cell(5, 8); return { x, y: TOMB.y + 2.4, z, say: 'Get out! Step aside for the boulders' }; } if (q.at < DOOR) return to(PATH[max(IN, q.at) + 1], 'Take the key to the sun door'); const d = doorAt(w); return { x: d.x, y: d.y + 3, z: d.z, say: 'Open the sun door', lock: 1 }; }
    return to(PATH[max(DOOR, min(q.at, PATH.length - 2)) + 1], q.wind.st === 'off' ? 'Climb the pyramid' : 'Sandstorm! Block to stand firm');
  },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT; this.rise(w, q);
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .3;
    if (stood) {
      const key = here.house || here.key === 'gate' ? 'tomb' : here.stone || here.key, i = PATH.indexOf(key); if (i >= 0) q.at = i;
      const now = STOPS.findIndex(s => s[0] === key), was = STOPS.findIndex(s => ISLE[s[0]] === q.check); if (key === 'top' && q.n === 2) { q.n = 3; q.leg = 4; q.windT = 6; q.wind.st = 'off'; for (const k of ['p4', 'p5']) at(w, k).state = 'gone'; ev('champion', { id: champOf(w).id }); } if (now > was && q.n >= STOPS[now][1]) { q.check = ISLE[key]; ev('checkpoint', { isle: q.check }); }
    }
    for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    for (const b of q.pads) if (q.n >= b.need && q.n < 2 && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) this.launch(w, p, b, ev);
    this.sands(w, q, stood && here, ev); this.chests(w, q, p, ev); this.wakes(w, q, p, ev); if (q.shop) this.blind(w, q, p, ev); this.boulder(w, q, p, ev); this.scarabs(w, q, p, ev); this.storm(w, q, p, stood && here, ev);
    if (q.n === 1 && up) { const d = doorAt(w); if (hypot(d.x - p.x, d.z - p.z) < 2 && abs(d.y - p.y) < 1.6) { q.n = q.leg = 2; q.rise[2] = 0; q.windT = 3.4; q.check = ISLE.sun; ev('door', d); for (const e of w.f) if (e.id && e.post === ISLE.sun) e.lives = min(e.lives, 1); this.arm(p); } }
    /* off the pyramid is a fall, even with the tomb below: nobody should have to walk the whole way again */
    const line = q.leg > 3 ? TOP - 5 : q.check === ISLE.d2 ? 13 : q.check === ISLE.sun ? SUN - 2.15 : -99, champ = champOf(w); if (!w.over) for (const f of q.leg > 3 ? [p, champ] : [p]) if (f.st !== 'dead' && f.y < line && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); }
    if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* The key is out: the statues near you wake one after another, the nearest first. The rest wake when you come near. */
  wakes(w, q, p, ev) {
    if (!q.n || w.over || p.st === 'dead' || (q.wakeT -= DT) > 0) return; const f = w.f.filter(f => f.stone && hypot(f.x - p.x, f.z - p.z) < WAKE.near && abs(f.y - p.y) < 4).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z))[0];
    if (f) { f.stone = 0; f.woke = w.t; q.wakeT = WAKE.gap; f.yaw = atan2(p.x - f.x, p.z - f.z); ev('wake', { id: f.id, x: f.x, y: f.y, z: f.z }); }
  },
  /* Pillars come up one after another out of the clouds. */
  rise(w, q) { for (const n of [1, 2]) { if (q.rise[n] < 0) continue; q.rise[n] += DT; let k = 0; for (const [key, need] of RISERS) if (need === n) { const I = at(w, key), u = min(1, max(0, (q.rise[n] - k++ * RISE.gap) / RISE.time)); if (q.leg > 3 && (key === 'p4' || key === 'p5')) { I.y -= 13 * DT; continue; } I.y = I.base - RISE.from * (1 - u) ** 3; if (u >= 1 && I.state === 'gone') I.state = 'safe'; } } },
  /* Sinking sand slows you and goes down with you. Jump off and it comes back. */
  sands(w, q, here, ev) {
    for (const s of q.sand) {
      const I = at(w, s.k), on = here === I, was = I.y; if (s.st === 'gone') { if ((s.t += DT) > SAND.away) { s.st = 'up'; s.t = 0; I.state = 'safe'; } I.y = s.y; continue; }
      if (on) { if (!s.t) ev('sink', { x: I.x, y: I.y, z: I.z }); s.t += DT; if (s.t > SAND.hold) I.y -= SAND.rate * DT; } else { s.t = 0; I.y = min(s.y, I.y + 2.6 * DT); }
      for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - was) < .3 && margin(I, f.x, f.z) > -.05) { f.y = I.y; f.x -= f.vx * SAND.slow * DT; f.z -= f.vz * SAND.slow * DT; } if (s.y - I.y > SAND.deep) { s.st = 'gone'; s.t = 0; I.state = 'gone'; ev('sunk', { x: I.x, y: I.y, z: I.z }); }
    }
  },
  /* Three chests: the key, something useful, and a swarm of scarabs. Which is which changes every time. */
  chests(w, q, p, ev) {
    if (!q.n && inTomb(p) && p.st !== 'dead') q.look += DT; const swing = ['attack', 'dive'].includes(p.st); if (!p.armed || !swing) p.rang = 0; if (!swing || w.over) return; const c = q.chests.find(c => !c.open && hypot(c.x - p.x, c.z - p.z) < CHEST.reach && abs(c.y - p.y) < 1.6); if (!c) return; const to = atan2(c.x - p.x, c.z - p.z);
    if (!p.armed) { if (!w.f.some(e => e.team && e.st !== 'dead' && hypot(e.x - p.x, e.z - p.z) < 2.4 && abs(e.y - p.y) < 2)) p.yaw = to; return; } // with nobody else close, a swing turns to the chest
    if (p.rang || cos(p.yaw - to) < .2) return; p.rang = 1; c.open = 1; const o = { n: c.n, x: c.x, y: c.y, z: c.z };
    if (c.n === q.keyAt) { q.n = q.leg = 1; q.rise[1] = 0; q.ballT = 5; q.wakeT = WAKE.gap; at(w, 'gate').state = 'gone'; ev('gold', o); return; }
    if (!q.wrong++) { q.item('power', 'repair', c.x, c.y, c.z + (c.n ? 0 : 1.7)); ev('chest', o); } else { q.bugs = { x: c.x, y: c.y, z: c.z, t: 0, bite: .7 }; ev('scarabs', o); }
  },
  /* The hollow wall. Any hit does it, from the dead end; every other wall in the tomb answers with a dull thud. */
  blind(w, q, p, ev) {
    const s = q.shop, swing = p.armed && ['attack', 'dive'].includes(p.st); if (s.t) { s.t += DT; if (s.t > BLIND.open) delete q.coins[1].shut; } if (!swing) { p.thud = 0; return; } if (p.thud || w.over || !inTomb(p) || p.y > TOMB.y + 1.6 || q.chests.some(c => !c.open && hypot(c.x - p.x, c.z - p.z) < CHEST.reach)) return;
    const sx = sin(p.yaw), sz = cos(p.yaw), face = s.z + CELL / 2, x = p.x + sx * 1.15, z = p.z + sz * 1.15; if (!s.t && abs(p.x - s.x) < CELL / 2 - .1 && p.z > face && p.z - face < BLIND.reach && sz < -.55) { p.thud = 1; s.knocks += p.kind === 'light' ? 1 : 2; const o = { x: min(s.x + .9, max(s.x - .9, p.x + sx * .6)), y: p.y + 1.3, z: face, left: max(0, BLIND.knocks - s.knocks) }; if (o.left) ev('blindRing', o); else { s.t = DT; at(w, 'blind').state = 'gone'; ev('blindBreak', { ...o, x: s.x, y: TOMB.y + 1.6 }); } return; }
    const i = round((x - TOMB.x) / CELL + 5), j = round((z - TOMB.z) / CELL + 4); if (TOMB.plan[j]?.[i] !== '#' || s.t && i === BLIND.i && j === BLIND.j || w.f.some(e => e.team && e.st !== 'dead' && hypot(e.x - p.x, e.z - p.z) < 2.6 && abs(e.y - p.y) < 2)) return; p.thud = 1; ev('dull', { x: p.x + sx * .7, y: p.y + 1.2, z: p.z + sz * .7 });
  },
  /* The longest straight passage through the cell you are in. */
  lane(p) { const i = round((p.x - TOMB.x) / CELL + 5), j = round((p.z - TOMB.z) / CELL + 4); if (solidAt(i, j)) return null; const ext = (a, b) => { let n = 0; while (!solidAt(i + a * (n + 1), j + b * (n + 1)) && n < 12) n++; return n; }, l = ext(-1, 0), r = ext(1, 0), u = ext(0, -1), d = ext(0, 1), row = l + r >= u + d; return { row, i, j, from: row ? i - l : j - u, to: row ? i + r : j + d, len: (row ? l + r : u + d) + 1 }; },
  boulder(w, q, p, ev) {
    const b = q.ball; if (b.st === 'off') {
      if (q.n !== 1 || w.over || p.st === 'dead' || !inTomb(p) || (q.ballT -= DT) > 0) return; const L = this.lane(p); if (!L || L.len < 4) { q.ballT = .3; return; } const me = L.row ? L.i : L.j, back = L.to - me > me - L.from ? L.to : L.from, a = L.row ? cell(back, L.j) : cell(L.i, back), end = back === L.to ? L.from : L.to; // it starts at the end further from you
      Object.assign(b, { st: 'warn', t: 0, x: a[0], y: TOMB.y, z: a[1], dx: L.row ? Math.sign(end - back) : 0, dz: L.row ? 0 : Math.sign(end - back), len: abs(end - back) * CELL, go: 0 }); b.hit.clear(); q.ballT = BOULDER.every; ev('rumble', { x: b.x, y: b.y, z: b.z }); return;
    }
    b.t += DT; if (b.st === 'warn') { if (b.t > BOULDER.warn) { b.st = 'go'; b.t = 0; ev('boulder', { x: b.x, y: b.y, z: b.z }); } return; }
    const d = BOULDER.speed * DT; b.go += d; b.x += b.dx * d; b.z += b.dz * d; if (b.go >= b.len) { b.st = 'off'; ev('crash', { x: b.x, y: b.y, z: b.z }); return; }
    for (const f of w.f) if (f.st !== 'dead' && !b.hit.has(f.id) && f.y < b.y + BOULDER.high && f.y > b.y - 1 && hypot(f.x - b.x, f.z - b.z) < BOULDER.r + .3 && trapHit(w, f, BOULDER.hit, atan2(b.dx, b.dz), 'boulder')) b.hit.add(f.id);
  },
  /* A little faster than walking, slower than running, and through the cracks in the walls. */
  scarabs(w, q, p, ev) {
    const b = q.bugs; if (!b) return; b.t += DT; b.bite -= DT; if (b.t > BUGS.life || !inTomb(p) || p.st === 'dead') { q.bugs = null; ev('bugsGone', { x: b.x, y: b.y, z: b.z }); return; }
    const dx = p.x - b.x, dz = p.z - b.z, l = hypot(dx, dz) || 1; if (b.t > .6) { const s = min(l, BUGS.speed * DT); b.x += dx / l * s; b.z += dz / l * s; } if (l < BUGS.r && b.bite <= 0 && p.y < b.y + BUGS.high) { b.bite = BUGS.bite; trapHit(w, p, BUGS.hit, atan2(dx, dz), 'bugs'); }
  },
  /* In the lee of a stone, close enough. */
  sheltered(w, f, a) { return w.isles.some(h => h.stone && abs(f.y - (h.y - STONE.high)) < 1.6 && (() => { const dx = f.x - h.x, dz = f.z - h.z, along = dx * sin(a) + dz * cos(a), across = dx * cos(a) - dz * sin(a); return along > 0 && along < STORM.shade && abs(across) < 1.25; })()); },
  storm(w, q, p, here, ev) {
    const s = q.wind, last = q.leg > 3, on = !w.over && p.st !== 'dead' && (last || q.n === 2 && PATH.indexOf(here?.stone || here?.key) > DOOR);
    if (s.st === 'off') { if (!on || (q.windT -= DT) > 0) return; q.windT = last ? STORM.top : STORM.every; s.st = 'warn'; s.t = 0; s.a = floor(w.rng() * 4) * PI / 2 + PI / 4 * (w.rng() < .5 ? 0 : 1); ev('gust', { a: s.a, x: p.x, y: p.y, z: p.z }); return; }
    s.t += DT; if (s.st === 'warn') { if (s.t > STORM.warn) { s.st = 'blow'; s.t = 0; ev('storm', { a: s.a, x: p.x, y: p.y, z: p.z }); } return; } if (s.t > STORM.blow) { s.st = 'off'; return; }
    const ease = min(1, s.t / .3, (STORM.blow - s.t) / .3 + .1); for (const f of w.f) { if (f.st === 'dead' || f.st === 'guard' || f.flyT || f.y < SUN || this.sheltered(w, f, s.a)) continue; const k = (f.grounded ? STORM.push : STORM.air) * ease * (f.id ? STORM.rival : 1) * DT, x = f.x + sin(s.a) * k, z = f.z + cos(s.a) * k; if (!this.blocked(w, x, z, f.y, -.42)) { f.x = x; f.z = z; } }
  },
  /* Rivals wait at their posts until you come close. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 }; if (p.st === 'dead') return f.grounded ? stay : null;
    const d = hypot(p.x - f.x, p.z - f.z), maze = I.key === 'tomb', mine = f.champ ? q.leg > 3 : maze ? d < 10 && abs(p.y - f.y) < 3 && !this.walled(w, f, p) : margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9;
    if (f.stone) return stay; if (f.order && !a.awake) { if (q.n && w.t - f.woke > WAKE.shake) { a.awake = 1; a.wait = .2; } else return stay; }
    if (!a.awake) { if (mine || f.hurtT > 0 && !f.champ) { a.awake = 1; a.wait = .5; } else return stay; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const l = hypot(f.x - I.x, f.z - I.z) || 1; if (!maze && margin(I, f.x, f.z) < 1.3) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    if (q.wind.st === 'blow' && f.grounded && f.st === 'free' && margin(I, f.x + sin(q.wind.a) * 1.6, f.z + cos(q.wind.a) * 1.6) < .3) return { ...stay, mx: -sin(q.wind.a), mz: -cos(q.wind.a) }; return null; // near the edge in a storm, they lean into it
  },
};
/* For testing: in the tomb with the key in your hand, near the wall that matters. */
export function skip(w) { const q = w.quest, p = w.f[0], c = q.chests[q.keyAt], [x, z] = cell(4, 5); q.n = q.leg = 1; c.open = 1; q.rise[1] = 0; q.ballT = 7; at(w, 'gate').state = 'gone'; q.check = ISLE.tomb; q.at = IN; Object.assign(p, { x, y: TOMB.y, z, yaw: PI / 2, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); for (const f of w.f) if (f.cell && f.cell[0] === 5) { f.st = 'dead'; f.lives = 0; } }
export { stars } from './brazil.js';
