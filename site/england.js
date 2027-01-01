// England, a World Tour stage: the rules only. No drawing, no sound, no browser calls. bigben.js draws it.
// Buses through the floating streets, over the lifting bridge, wind the clock in the maze of gears, stay a minute on the great dial while the hands sweep, then the champion beside the great bell.
import { POSTS } from './posts.js';
import { crewAt, sharpAt, trioSpot, DT, margin, isleAt, groundAt, trapHit, ko, saved, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor } = Math;
/* Every number here is a first guess, to be tuned with real players.
   Buses go to and fro and carry you on the roof: `a` to `b`, `time` for there and back, waiting a moment at each end. */
export const BUSES = [{ k: 'bus1', a: [17.2, 2.4, -44.4], b: [8.6, 2.4, -44.4], hx: 3.7, hz: 1.4, time: 7.4 }, { k: 'bus2', a: [0, 4.4, -35.6], b: [0, 4.4, -27.2], hx: 1.4, hz: 3.7, time: 7.4 }];
/* The bridge: two halves of road that lift and drop. Run up it while it lifts and you can leap off the end. `steep`: past this you slide back. */
export const BRIDGE = { x: 0, y: 5.2, z: -10.1, n: 8, slat: .75, hx: 2.7, down: 3.6, horn: 1.1, rise: 1.7, up: 1.7, fall: 1.3, max: 1.12, steep: .52 };
/* Doors in the clockworks: one opens as the other shuts. */
export const DOORS = { every: 4, late: .35 };
/* A weight on a rod swings along the passage. Run under it as it goes up, or jump it. */
export const PEND = { len: 5, low: .95, amp: .8, time: 3.3, r: 1.12, hit: { dmg: 7, kb: 8, gr: .012, lift: .6 } };
/* The great dial: stay on it this long. Every quarter the hands stop and turn the other way, a little faster. */
export const DIAL = { x: -18.2, y: 18.6, z: 40, r: 9.5, stay: 60, quarter: 15, long: 9, short: 5.7, turn: [[-.72, -.3], [.78, -.36], [-.9, .42], [1, -.46]], ease: 1.1, wide: .5, high: .95, hit: { dmg: 5, kb: 8, gr: .012, lift: .6 } };
/* The tiny house at twelve (only when the treasures are on). The big hand has a footplate near its tip: land on it and it carries you round. The button at twelve goes half down for your feet or for the hand, and all the way only for the hand with you on it.
   out: how far from the middle. up: how high the plate is. ride: how long it lets you stay while the minute runs. slow: how fast the hand goes on turning after the minute, until the door has opened. */
export const TINY = { out: 7.6, up: .68, r: 1.25, near: 1, ride: 10, rest: 2, slow: .5, open: .7, coin: 8.35 };
/* The sundial among the old stones (treasures only): its pointer shows where the booster beside it throws you. Hit it and it swings between the bridge and the tea garden. */
export const SUNDIAL = { reach: 2.3, turn: .6, garden: [-34, 4.2, -60] };
/* The great bell: it swings back, rings, and a wave rolls out along the floor. Jump it. */
export const BELL = { first: 5, every: 8, warn: 1.3, speed: 8.4, wide: .5, high: .7, hit: { dmg: 4, kb: 4.5, gr: .006, lift: .6 } };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the clockworks: # is a wall, a is a stack of crates to climb, A and B are the doors, k the winding key, g the way out ---------- */
export const CELL = 2.6, WORKS = { x: 0, y: 6.4, z: 17.6, wall: 4.2, step: 2.1, plan: [ // the first row is the side you arrive on
  '#####.#####',
  '#.........#',
  '#.#.###A#.#',
  '#.#.#...#.#',
  '#.#.#k#.#.#',
  '#...###.B.#',
  '#.#a..#.#.#',
  '#.#.#...#.#',
  '#########g#'] };
export const cell = (i, j) => [WORKS.x + (i - 5) * CELL, WORKS.z + (j - 4) * CELL], KEY = [5, 4];
export const WEIGHTS = [[9, 2.9], [1, 4.4]].map(([i, j]) => { const [x, z] = cell(i, j); return { x, z }; });
export const TOP = 31.4, HALF = 8, HUB = [0, 40], ISLE = {}; // ISLE: name to number
export const GEARS = [['g1', 15.4, 10.2, 43, .5], ['g2', 9.6, 12.4, 52.4, -.6], ['g3', .2, 14.6, 53.6, .6], ['g4', -10.4, 16.7, 53.6, -.5]], LEDGES = ['l1', 'l2', 'l3', 'l4', 'l5']; // gears turn and carry you round; ledges come out when the minute is up
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; }, [hx, hz] = HUB, B = BRIDGE;
  put('top', 'The Belfry', hx, TOP, hz, { hx: HALF, hz: HALF, thick: 42 }); put('lawn', 'The Royal Park', 27, 0, -60, { r: 8.6 });
  put('st1', 'London Street', 26, 1.2, -44.4, { hx: 4.8, hz: 4.2, thick: 1.4 }); for (const b of BUSES) put(b.k, 'Double-decker', ...b.a, { hx: b.hx, hz: b.hz, thick: 2.7, moves: 1, bus: 1 }); put('st2', 'London Street', 0, 3.4, -44.4, { hx: 4.6, hz: 4.6, thick: 1.4 });
  put('p1', 'The Bridge', 0, B.y, -19.6, { hx: 4.4, hz: 3.5, thick: 2 }); put('p2', 'The Bridge', 0, B.y, -.6, { hx: 4.4, hz: 3.5, thick: 2 });
  for (const s of [-1, 1]) for (let i = 0; i < B.n; i++) put('leaf' + (s < 0 ? 0 : 1) + i, 'The Bridge', B.x, B.y, 0, { hx: B.hx, hz: B.slat / 2, thick: .4, moves: 1, leaf: s, d: (i + .5) * B.slat });
  put('works', 'The Clockworks', WORKS.x, WORKS.y, WORKS.z, { hx: 5.5 * CELL + .3, hz: 4.5 * CELL + .3 }); put('yard', 'The Clock Yard', 14.4, 8, 33.4, { hx: 3.2, hz: 3 });
  for (const [k, x, y, z, turn] of GEARS) put(k, 'Turning Gear', x, y, z, { r: 2.5, thick: .7, moves: 1, turn }); put('dial', 'The Great Dial', DIAL.x, DIAL.y, DIAL.z, { r: DIAL.r, thick: .9 });
  if (HUNT.on) put('garden', 'The Tea Garden', ...SUNDIAL.garden, { r: 3 }); if (HUNT.on) put('step', 'The Big Hand', DIAL.x, DIAL.y + TINY.up, DIAL.z + TINY.out, { r: TINY.r, thick: .3, moves: 1, state: 'gone' });
  put('l1', 'Ledge', -16.4, 20.8, 27.2, { r: 2.1, thick: .8, state: 'gone' }); put('l2', 'Ledge', -8.6, 23, 26.6, { r: 2.1, thick: .8, state: 'gone' }); put('l3', 'Ledge', 0, 25.2, 27, { r: 2.8, thick: .8, state: 'gone' }); put('l4', 'Ledge', 8.4, 27.4, 27.6, { r: 2.1, thick: .8, state: 'gone' }); put('l5', 'Ledge', 12.8, 29.4, 34.6, { r: 2.1, thick: .8, state: 'gone' });
  put('stones', 'The Old Stones', -15.6, 1.6, -47, { r: 3.4 });
  for (const [k, c, j] of [['A', 7, 2], ['B', 8, 5]]) { const [x, z] = cell(c, j); put('door' + k, 'Door', x, WORKS.y + WORKS.wall, z, { hx: CELL / 2, hz: CELL / 2, thick: WORKS.wall, wall: 1, state: k === 'A' ? 'gone' : 'safe' }); }
  { const [x, z] = cell(9, 8); put('gate', 'The Way Out', x, WORKS.y + WORKS.wall, z, { hx: CELL / 2, hz: CELL / 2, thick: WORKS.wall, wall: 1 }); }
  WORKS.plan.forEach((row, j) => { for (const m of row.matchAll(/#+|a/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j), h = m[0] === 'a' ? WORKS.step : WORKS.wall; I.push(isle('The Clockworks Roof', x, WORKS.y + h, z, { hx: n * CELL / 2, hz: CELL / 2, thick: h, house: 1, low: m[0] === 'a' ? 1 : 0 })); } });
  lift(I, 0); return { isles: I, pads: [] };
}
/* Lays the two halves of the road at an angle. */
const lift = (I, a) => { for (const i of I) if (i.leaf) { const B = BRIDGE; i.y = B.y + sin(a) * i.d; i.z = B.z + i.leaf * (B.n * B.slat - cos(a) * i.d); i.hz = B.slat / 2 * cos(a) + .02; } };
/* Who stands where. late: they drop on to the dial once you have been there that long. The champion is always last.
   England is the wall [owner, Jan 1, 2027]: after the footballers come royal guards who block nearly everything, so throw them or sweep low, and a knight who is slow and hard to shift. */
const C = crewAt(5), WALL = { size: 1.04, ways: { block: .7, counter: .25, dodge: 0, follow: .6 } }, KICK = { style: 'juno' };
export const RIVALS = [
  { post: 'st1', foe: 'ball', ...C.weak, ...KICK }, ...['ball', 'ball2', 'ball'].map((foe, n) => ({ post: 'st2', trio: n + 1, foe, ...C.weak, lives: 2, ...KICK })),
  { post: 'works', at: [2, 1], foe: 'guard', ...C.easy, ...WALL }, { post: 'works', at: [9, 7], foe: 'night', ...C.easy, ...WALL }, { post: 'yard', foe: 'guard', ...C.easy, ...WALL }, { post: 'yard', foe: 'night', ...C.easy, ...WALL },
  { post: 'dial', late: 1.5, foe: 'night', ...C.fighter, ...WALL, frail: 1.8 }, { post: 'dial', late: 20, foe: 'guard', ...C.fighter, ...WALL, frail: 1.8 }, { post: 'dial', late: 38, foe: 'knight', ...C.guard, style: 'rook', size: 1.16, tough: 1.5, quick: 1.15, ways: { block: .45, counter: .15, dodge: 0, rush: .1 } }, { post: 'l3', foe: 'ball2', ...C.weak, ...KICK },
  { post: 'top', bot: 'normal', lives: 2, tough: 1.4, zeal: 2.1, quick: .45, frail: .84, ways: sharpAt(5), champion: true, boss: 'sterling' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]];
const PATH = ['lawn', 'st1', 'bus1', 'st2', 'bus2', 'p1', 'p2', 'works', 'yard', 'g1', 'g2', 'g3', 'g4', 'dial', ...LEDGES, 'top'], IN = PATH.indexOf('works'), FACE = PATH.indexOf('dial');
const STOPS = [['lawn', 0], ['st2', 0], ['p1', 0], ['works', 0], ['yard', 1], ['dial', 1], ['l3', 2], ['top', 2]]; // where you come back, once you are that far: clock wound 1, minute up 2
const inWorks = p => abs(p.x - WORKS.x) < 5.5 * CELL && abs(p.z - WORKS.z) < 4.5 * CELL && p.y < WORKS.y + 2 && p.y > WORKS.y - 1, solidAt = c => !c || c === '#' || c === 'a';
/* Where a weight is now: the middle of the bob. */
export const bobAt = (g, t, n) => { const a = PEND.amp * sin(t * 2 * PI / PEND.time + n * 1.7), y = WORKS.y + PEND.low + PEND.len; return { x: g.x, y: y - cos(a) * PEND.len, z: g.z + sin(a) * PEND.len, a, top: y }; };

export const ENGLAND = {
  name: 'england', posts: POSTS.england, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), [ox, oz] = cell(3, 7), S = at(w, 'stones'), [kx, kz] = cell(...KEY), [bx, bz] = cell(1, 8);
    const q = w.quest = { t: 0, n: 0, leg: 0, at: 0, check: ISLE.lawn, look: 0, key: { x: kx, y: WORKS.y, z: kz - .2 }, coins: [c('stones', S.x, S.z, S.y), c('bridge', BRIDGE.x, BRIDGE.z, BRIDGE.y + 5.9), c('maze', ox, oz, WORKS.y)],
      busT: 0, bridge: { st: 'down', t: 0, a: 0 }, doorT: 0, doors: 'A', dialT: 0, on: 0, spin: 0, hands: [0, 2.2], bell: { st: 'off', t: 0, r: 0, hit: new Set() }, bellT: BELL.first,
      pads: [ // long throws across the open sky: over the maze roof to the dial, out to the old stones, from there past the second bus, and off the dial when the minute is up
        { x: bx, y: WORKS.y + WORKS.wall, z: bz, to: [DIAL.x + 2.5, DIAL.y, DIAL.z - 5], need: 1 }, { x: -3.3, y: 3.4, z: -46.6, to: [S.x + 1.4, S.y, S.z - 1.2], need: 0 },
        { x: S.x - .6, y: S.y, z: S.z + 2, to: [-1.6, BRIDGE.y, -20.4], need: 0 }, { x: DIAL.x + 6.6, y: DIAL.y, z: DIAL.z - 5, to: [-.6, 25.2, 27.2], need: 2 }] };
    q.shop = null; if (HUNT.on) { q.shop = { x: DIAL.x, y: DIAL.y, z: DIAL.z - TINY.out, face: 0, t: 0, foot: 0, hand: 0, on: 0, ride: 0, rest: 0, a: q.hands[0] }; q.coins[2] = q.coins[1]; q.coins[1] = { ...c('tiny', DIAL.x, DIAL.z - TINY.coin, DIAL.y), shut: 1 }; q.coins.forEach((c, i) => { c.key = SETS.en.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = 9; delete q.coins[1].shut; } }
    q.sundial = null; if (HUNT.on) { const G = at(w, 'garden'), P = q.pads[2]; Object.assign(q.coins[0], { x: G.x - 1.1, z: G.z - .7, y: G.y }); q.sundial = { x: S.x, y: S.y, z: S.z, to: 0, t: 1, ways: [P.to, [G.x + 1.2, G.y, G.z + .6]] }; q.pads.push({ x: G.x + .8, y: G.y, z: G.z + 1.7, to: [S.x + 1.4, S.y, S.z - 1.2], need: 0, home: 1 }); }
    q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [wx, wz] = cell(1, 7), [sx, sz] = cell(5, 7); q.item('power', 'wings', wx, WORKS.y, wz); q.item('weapon', 'hammer', sx, WORKS.y, sz); q.item('weapon', 'gun', 3, 3.4, -41.2); q.item('weapon', 'sword', at(w, 'yard').x + 2, 8, 35); q.item('power', 'quick', 29.4, 1.2, -46.6);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'lawn'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.trio = c.trio || 0; f.champ = c.champion ? 1 : 0; f.cell = c.at; f.late = c.late || 0; const [x, z] = this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; f.yaw = f.champ ? PI / 2 : PI; f.arms = c.weapon; if (f.arms) { f.weapon = f.arms; f.uses = 99; } if (f.late) { f.st = 'dead'; f.t = 0; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.trio) return trioSpot(I, f.trio); if (f.cell) return cell(...f.cell); if (f.champ) return [I.x, I.z + 2.5]; if (f.late) { const p = w.f[0], a = p ? atan2(I.x - p.x, I.z - p.z) : 0; return [I.x + sin(a) * 4.5, I.z + cos(a) * 4.5]; } if (I.key === 'l3') return [I.x, I.z]; return [I.x + (k % 2 ? 1.7 : -1.7), I.z + 1]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id); else if (I.key === 'works') [x, z] = cell(5, 1); else { const [dx, dz] = { lawn: [0, -4], st2: [2, -2], p1: [2, -1], yard: [-1, -1], dial: [0, -5.6], l3: [0, 0], top: [5.4, -5] }[I.key]; x += dx; z += dz; }
    place(f, x, I.y + (I.key === 'works' ? 2.6 : 4.4), z); f.grounded = false; if (!f.id) { this.arm(f); const t = this.target(w); f.yaw = I.key === 'works' ? 0 : atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z) || PI; if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A wall, a shut door or the tower stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.wall || h.key === 'top') && h.state !== 'gone' && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y, pad = -.5) { return w.isles.some(h => (h.house || h.wall) && h.state !== 'gone' && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > pad); },
  /* What to do next: a point for the marker and a short line. The winding key has no marker until you have looked for a while. */
  target(w) {
    const q = w.quest, p = w.f[0]; if (q.leg > 3) { const T = champOf(w); return { x: T.x, y: T.y + 2.7, z: T.z, say: q.bell.st === 'off' ? 'Beat Lady Sterling' : 'The bell! Jump the wave', thief: 1 }; }
    const to = (k, say) => { const I = at(w, k); return { x: I.x, y: I.y + 2.6, z: I.z, say }; };
    if (!q.n) {
      if (q.at < IN) { const b = q.bridge; if (PATH[q.at] === 'p1') return to('p2', b.st === 'down' ? 'Cross now!' : 'Wait for the bridge to drop'); if (q.at === IN - 1) { const [x, z] = cell(5, 0); return { x, y: WORKS.y + 2.6, z, say: 'Go into the clockworks' }; } return to(PATH[q.at + 1], q.at === 1 || q.at === 3 ? 'Hop on the bus' : 'Make for the clock tower'); }
      const k = q.key; if (hypot(k.x - p.x, k.z - p.z) < 4 && !this.walled(w, p, k) && inWorks(p)) return { x: k.x, y: k.y + 2.2, z: k.z, say: 'Hit the golden key to wind the clock', speaker: 1 }; if (q.look > 45) return { x: k.x, y: k.y + 2.2, z: k.z, say: 'The golden key is in the middle' }; return { x: p.x, y: p.y, z: p.z, hide: 1, say: 'Find the golden key that winds the clock' };
    }
    if (q.n === 1) { if (inWorks(p)) { const [x, z] = cell(9, 8); return { x, y: WORKS.y + 2.4, z, say: 'The clock is going. Find the way out' }; } if (q.on || q.at === FACE) return p.y > DIAL.y - 1 ? { x: p.x, y: p.y, z: p.z, hide: 1, say: 'Stay on the clock. Jump the hands' } : { x: DIAL.x, y: DIAL.y + 2.6, z: DIAL.z, say: 'Stay on the clock. Jump the hands' }; return to(PATH[max(IN, q.at) + 1], q.at < IN + 1 ? 'Out to the turning gears' : 'Climb the gears to the great dial'); }
    return to(PATH[max(FACE, min(q.at, PATH.length - 2)) + 1], 'Climb to the great bell');
  },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT;
    this.buses(w, q); this.bridge(w, q, ev); this.turning(w); this.doors(w, q, ev);
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .35;
    if (stood && !here.leaf) {
      const key = here.house || here.wall ? 'works' : here.key, i = PATH.indexOf(key); if (i >= 0) q.at = i; const now = STOPS.findIndex(s => s[0] === key), was = STOPS.findIndex(s => ISLE[s[0]] === q.check);
      if (key === 'top' && q.n === 2) { q.n = 3; q.leg = 4; for (const k of ['l4', 'l5']) at(w, k).state = 'gone'; ev('champion', { id: champOf(w).id }); } if (now > was && q.n >= STOPS[now][1]) { q.check = ISLE[key]; ev('checkpoint', { isle: q.check }); }
    }
    for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    for (const b of q.pads) if (q.n >= b.need && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) { this.launch(w, p, b, ev); if (b.home) this.point(q, 0); } else if (hypot(p.x - b.x, p.z - b.z) > 1.6) b.idle = 0;
    this.wind(w, q, p, ev); this.weights(w, q, ev); this.dial(w, q, p, ev); if (q.shop) { this.tiny(w, q, p, ev); this.sundial(w, q, p, ev); } this.bell(w, q, p, ev);
    /* off the dial or the ledges is a fall, even with the clockworks below: nobody should have to walk the whole way again */
    const K = w.isles[q.check].key, line = q.leg > 3 ? TOP - 5 : K === 'dial' || K === 'l3' ? 13 : K === 'yard' ? 5.4 : -99, champ = champOf(w); if (!w.over) for (const f of q.leg > 3 ? [p, champ] : [p]) if (f.st !== 'dead' && f.y < line && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); }
    if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* Whoever stands on something that moves goes with it. */
  carry(w, I, x, y, z) { const dx = x - I.x, dy = y - I.y, dz = z - I.z; for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - I.y) < .3 && margin(I, f.x, f.z) > -.05) { f.x += dx; f.y += dy; f.z += dz; } I.x = x; I.y = y; I.z = z; },
  buses(w, q) { q.busT += DT; BUSES.forEach((b, n) => { const u = .5 - .5 * cos(q.busT / b.time * 2 * PI + n * 1.2), k = max(0, min(1, (u - .1) / .8)); this.carry(w, at(w, b.k), ...b.a.map((v, i) => v + (b.b[i] - v) * k)); }); },
  bridge(w, q, ev) {
    const B = BRIDGE, b = q.bridge, L = B.n * B.slat, was = b.a, near = hypot(w.f[0].x - B.x, w.f[0].z - B.z) < 26; b.t += DT; const go = st => { b.st = st; b.t = 0; };
    if (b.st === 'down') { b.a = 0; if (!b.said && b.t > B.down - B.horn) { b.said = 1; ev('horn', { x: B.x, y: B.y, z: B.z }); } if (b.t > B.down) { go('rise'); b.said = 0; ev('raise', { x: B.x, y: B.y, z: B.z }); } }
    else if (b.st === 'rise') { const k = min(1, b.t / B.rise); b.a = B.max * k * k * (3 - 2 * k); if (k >= 1) go('up'); } else if (b.st === 'up') { b.a = B.max; if (b.t > B.up) go('fall'); } else { const k = min(1, b.t / B.fall); b.a = B.max * (1 - k * k); if (k >= 1) { go('down'); b.a = 0; ev('thud', { x: B.x, y: B.y, z: B.z }); } }
    const steep = b.a > B.steep, on = []; for (const f of w.f) if (f.st !== 'dead' && f.grounded && near) { const I = isleAt(w, f.x, f.z, f.y); if (I.leaf && abs(f.y - I.y) < .3) on.push([f, I]); }
    lift(w.isles, b.a); for (const [f, I] of on) f.y = I.y; if (was > B.steep !== steep || steep !== !!b.shut) { b.shut = steep; for (const i of w.isles) if (i.leaf) i.state = steep ? 'gone' : 'safe'; }
    if (!steep) return; for (const f of w.f) { if (f.st === 'dead' || f.flyT || abs(f.x - B.x) > B.hx + .2 || f.vy > 0) continue; const s = f.z < B.z ? -1 : 1, hinge = B.z + s * L, d = (hinge - f.z) * s; if (d < .1 || d > L * cos(b.a) + .2) continue; const y = B.y + d * Math.tan(b.a); if (f.y > y + .25 || f.y < B.y - 1.2) continue; // too steep to stand on: down you go, back to that side
      const T = .75, G = w.tune.gravity; Object.assign(f, { st: 'leap', t: 0, flyT: T + .1, thru: 1, move: null, grounded: false, vx: -f.x * .3, vz: (hinge + s * 2.6 - f.z) / T, vy: G * T / 2 + (B.y - f.y) / T }); f.y += .01; ev('slide', { x: f.x, y: f.y, z: f.z, id: f.id }); }
  },
  /* Gears turn everything standing on them. */
  turning(w) { for (const f of w.f) if (f.st !== 'dead' && f.grounded) for (const [k] of GEARS) { const I = at(w, k); if (abs(f.y - I.y) > .3 || margin(I, f.x, f.z) < 0) continue; const a = I.turn * DT, dx = f.x - I.x, dz = f.z - I.z; f.x = I.x + dx * cos(a) + dz * sin(a); f.z = I.z - dx * sin(a) + dz * cos(a); f.yaw += a; } },
  /* One door opens, then the other shuts, never on somebody. */
  doors(w, q, ev) {
    if ((q.doorT += DT) > DOORS.every) { q.doorT = 0; q.doors = q.doors === 'A' ? 'B' : 'A'; const I = at(w, 'door' + q.doors); I.state = 'gone'; ev('door', { x: I.x, y: WORKS.y, z: I.z, near: inWorks(w.f[0]) ? 1 : 0 }); }
    const S = at(w, 'door' + (q.doors === 'A' ? 'B' : 'A')); if (S.state === 'gone' && q.doorT > DOORS.late && !w.f.some(f => f.st !== 'dead' && f.y < S.y && f.y > WORKS.y - 1 && margin(S, f.x, f.z) > -.5)) S.state = 'safe';
  },
  wind(w, q, p, ev) {
    if (q.n) return; if (inWorks(p) && p.st !== 'dead') q.look += DT; const k = q.key; if (w.over || !['attack', 'dive', 'charge'].includes(p.st) || hypot(k.x - p.x, k.z - p.z) > 2.6 || abs(k.y - p.y) > 1.6 || this.walled(w, p, k)) return; const to = atan2(k.x - p.x, k.z - p.z);
    if (!p.armed) { if (!w.f.some(e => e.team && e.st !== 'dead' && hypot(e.x - p.x, e.z - p.z) < 2.4 && abs(e.y - p.y) < 2)) p.yaw = to; return; } if (cos(p.yaw - to) < .2) return;
    q.n = q.leg = 1; at(w, 'gate').state = 'gone'; ev('wound', { x: k.x, y: k.y, z: k.z }); this.arm(p);
  },
  weights(w, q, ev) { WEIGHTS.forEach((g, n) => { const b = bobAt(g, q.t, n); for (const f of w.f) if (f.st !== 'dead' && hypot(f.x - b.x, f.y + .95 - b.y, f.z - b.z) < PEND.r && trapHit(w, f, PEND.hit, cos(q.t * 2 * PI / PEND.time + n * 1.7) > 0 ? 0 : PI, 'weight')) ev('bong', { x: b.x, y: b.y, z: b.z }); }); },
  /* The minute on the dial. It keeps what you have done if you fall. */
  dial(w, q, p, ev) {
    const I = at(w, 'dial'), D = DIAL; for (const f of w.f) if (f.late && f.st === 'dead' && f.lives > 0 && !(q.on && q.dialT > f.late && p.st !== 'dead')) f.t = 0; if (q.n !== 1) return;
    const on = p.st !== 'dead' && p.y > D.y - 1 && p.y < D.y + 8 && margin(I, p.x, p.z) > -.3; if (on && !q.on && p.grounded) { q.on = 1; ev('tick', { x: I.x, y: I.y, z: I.z, s: 0 }); } if (!q.on) return;
    const n = min(3, floor(q.dialT / D.quarter)), into = q.dialT - n * D.quarter, k = min(1, into / D.ease, (D.quarter - into) / D.ease + (n > 2 ? 1 : 0)); D.turn[n].forEach((v, h) => { q.hands[h] += v * max(0, k) * DT; }); q.spin = D.turn[n][0] * k;
    if (on) { const s0 = floor(q.dialT); q.dialT += DT; const s = floor(q.dialT); if (s > s0) ev(s % D.quarter ? 'tick' : s >= D.stay ? 'chime' : 'quarter', { x: I.x, y: I.y, z: I.z, s }); }
    this.sweep(w, q, p, ev, D.turn[n]);
    if (q.dialT >= D.stay) { q.n = q.leg = 2; q.on = 0; q.spin = 0; for (const k of LEDGES) at(w, k).state = 'safe'; for (const f of w.f) if (f.late && f.st === 'dead') f.lives = 0; this.arm(p); }
  },
  sweep(w, q, p, ev, speed) {
    const D = DIAL, s = q.shop; q.hands.forEach((a, h) => { const len = h ? D.short : D.long; if (speed[h]) for (const f of w.f) { if (f.st === 'dead' || f.y > D.y + D.high || f.y < D.y - .6) continue; const dx = f.x - D.x, dz = f.z - D.z, along = dx * sin(a) + dz * cos(a), across = dx * cos(a) - dz * sin(a); if (along < -1.8 || along > len + .2 || abs(across) > D.wide + .25) continue; if (s && !h && f === p && !s.rest && along > TINY.out - TINY.r && f.y > D.y + TINY.up - .3 && f.vy <= .1) continue; /* coming down on the footplate, or standing on it */ const v = speed[h] * (along < 0 ? -1 : 1), out = hypot(dx, dz) || 1, g = Math.sign(v), tx = cos(a) * g + dx / out * .5, tz = -sin(a) * g + dz / out * .5; if (trapHit(w, f, D.hit, atan2(tx, tz), 'hand')) ev('swat', { x: f.x, y: f.y + 1, z: f.z }); } });
  },
  /* The footplate on the big hand, the button at twelve and the tiny door. */
  tiny(w, q, p, ev) {
    const s = q.shop, D = DIAL, T = TINY, I = at(w, 'step'), up = p.st !== 'dead'; if (q.n === 2 && !s.t) { q.hands[0] += T.slow * DT; this.sweep(w, q, p, ev, [T.slow, 0]); }
    const a = q.hands[0], da = a - s.a, c = cos(da), n = sin(da), was = s.on; s.a = a; s.on = up && I.state !== 'gone' && p.grounded && abs(p.y - I.y) < .3 && margin(I, p.x, p.z) > -.05 ? 1 : 0;
    if (I.state !== 'gone') for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - I.y) < .3 && margin(I, f.x, f.z) > -.05) { const dx = f.x - D.x, dz = f.z - D.z; f.x = D.x + dx * c + dz * n; f.z = D.z - dx * n + dz * c; f.yaw += da; }
    I.x = D.x + sin(a) * T.out; I.z = D.z + cos(a) * T.out; if (s.on && !was) ev('aboard', { x: p.x, y: p.y, z: p.z });
    /* it will not carry you for the whole minute */
    s.rest = max(0, s.rest - DT); if (s.on && q.n === 1) { if ((s.ride += DT) > T.ride) { s.on = 0; s.ride = 0; s.rest = T.rest; p.grounded = false; p.vy = 10; ev('buck', { x: p.x, y: p.y, z: p.z }); } } else if (up && p.grounded) s.ride = 0;
    I.state = !s.rest && up && p.y > I.y - .04 && p.y < I.y + 7 ? 'safe' : 'gone';
    if (s.t) { s.t += DT; if (s.t > T.open) delete q.coins[1].shut; return; }
    const off = abs(((a - PI) % (2 * PI) + 3 * PI) % (2 * PI) - PI) * T.out, hand = off < T.near ? 1 : 0, foot = up && p.grounded && abs(p.y - D.y) < .2 && hypot(p.x - s.x, p.z - s.z) < T.near ? 1 : 0;
    if (hand && s.on) { s.t = DT; s.hand = s.foot = 1; ev('tinyOpen', { x: s.x, y: D.y + 1, z: D.z - 9.9 }); return; }
    if (hand > s.hand || foot > s.foot) ev('half', { x: s.x, y: D.y + .2, z: s.z, foot }); s.hand = hand; s.foot = foot;
    if (!p.armed || !['attack', 'dive'].includes(p.st)) p.knock = 0; else if (!p.knock && abs(p.x - s.x) < 1.3 && p.z < D.z - 7.6 && p.y < D.y + 1.6 && cos(p.yaw) < -.4) { p.knock = 1; ev('knock', { x: p.x, y: D.y + 1, z: D.z - 9.2 }); }
  },
  /* Hit the sundial and the booster beside it throws the other way. Fly home from the garden and it points at the bridge again. */
  point(q, to) { const s = q.sundial; s.to = to; s.t = 0; q.pads[2].to = s.ways[to]; },
  sundial(w, q, p, ev) { const s = q.sundial; s.t = min(1, s.t + DT / SUNDIAL.turn); if (!p.armed || !['attack', 'dive'].includes(p.st)) { p.dialled = 0; return; } const dx = s.x - p.x, dz = s.z - p.z; if (p.dialled || w.over || s.t < 1 || hypot(dx, dz) > SUNDIAL.reach || abs(p.y - s.y) > 1.6 || cos(p.yaw - atan2(dx, dz)) < .2 && hypot(dx, dz) > .5) return; p.dialled = 1; this.point(q, 1 - s.to); ev('sundial', { x: s.x, y: s.y + 1.2, z: s.z, to: s.to }); },
  bell(w, q, p, ev) {
    const b = q.bell, [x, z] = HUB; if (q.leg < 4 || w.over) { b.st = 'off'; return; } b.t += DT;
    if (b.st === 'off') { if ((q.bellT -= DT) < 0 && p.st !== 'dead') { b.st = 'warn'; b.t = 0; ev('creak', { x, y: TOP, z }); } return; } if (b.st === 'warn') { if (b.t > BELL.warn) { b.st = 'ring'; b.t = b.r = 0; b.hit.clear(); ev('dong', { x, y: TOP, z }); } return; }
    b.r += BELL.speed * DT; for (const f of [p, champOf(w)]) if (f.st !== 'dead' && !b.hit.has(f.id) && abs(hypot(f.x - x, f.z - z) - b.r) < BELL.wide && f.y < TOP + BELL.high && f.y > TOP - 1 && trapHit(w, f, BELL.hit, atan2(f.x - x, f.z - z), 'bell')) b.hit.add(f.id); if (b.r > HALF * 1.45) { b.st = 'off'; q.bellT = BELL.every; }
  },
  /* Rivals wait at their posts until you come close, and jump what sweeps along the floor, mostly. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 };
    if (f.grounded && f.st === 'free') { let due = 0; if (f.late && q.n === 1 && q.on) q.hands.forEach((h, n) => { const dx = f.x - DIAL.x, dz = f.z - DIAL.z, d = hypot(dx, dz), v = DIAL.turn[min(3, floor(q.dialT / DIAL.quarter))][n], gap = ((atan2(dx, dz) - h) * Math.sign(v) % (2 * PI) + 2 * PI) % (2 * PI); if (d < (n ? DIAL.short : DIAL.long) + .3 && gap * d / (abs(v) * d + .01) < .2 + .5 / max(1, abs(v) * d)) due = 1 + n; }); if (f.champ && q.bell.st === 'ring') { const g = hypot(f.x - HUB[0], f.z - HUB[1]) - q.bell.r; if (g > 0 && g < 2.2) due = 3; } if (due) { if (a.due !== due) { a.due = due; a.hop = w.rng() < .75; } if (a.hop) return { ...stay, jump: 1 }; } else a.due = 0; }
    if (p.st === 'dead') return f.grounded ? stay : null; const d = hypot(p.x - f.x, p.z - f.z), maze = I.key === 'works', mine = f.champ ? q.leg > 3 : maze ? d < 10 && abs(p.y - f.y) < 3 && !this.walled(w, f, p) : margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9;
    if (!a.awake) { if (mine || f.hurtT > 0 && !f.champ) { a.awake = 1; a.wait = .5; } else return stay; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const l = hypot(f.x - I.x, f.z - I.z) || 1; if (!maze && margin(I, f.x, f.z) < 1) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    return null;
  },
};
/* For testing: on the great dial as the minute begins, where you arrive from the gears. */
export function skip(w) { const q = w.quest, p = w.f[0], D = DIAL; q.n = q.leg = 1; at(w, 'gate').state = 'gone'; q.check = ISLE.dial; q.at = FACE; Object.assign(p, { x: D.x + 1.5, y: D.y, z: D.z + 5, yaw: PI, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); }
export { stars } from './brazil.js';
