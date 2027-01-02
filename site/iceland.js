// Iceland, a World Tour stage: the rules only. No drawing, no sound, no browser calls. aurora.js draws it.
// Take fire from the black beach over cracking ice to the first beacon, melt a way through the ice cave to the second, climb the split glacier to the third, then Freya Storm on the volcano. Each beacon lights a bridge of northern lights.
import { POSTS } from './posts.js';
import { crewAt, sharpAt, trioSpot, DT, margin, isleAt, groundAt, trapHit, ko, saved, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor } = Math;
/* Every number here is a first guess, to be tuned with real players.
   The flame you carry: how long it burns, what a hit costs, how near a fire or beacon you must be. */
export const FLAME = { burn: 26, hit: 5, near: 1.9, beacon: 2.7, low: 8 };
/* Thin ice: it cracks when you stand on it, breaks, and freezes again. */
export const SLAB = { crack: .5, brk: 1.7, back: 2.6 };
/* Icicles: one shakes loose above you and falls on the ring. */
export const ICICLE = { every: 2.6, fall: 1, r: 1.05, hit: { dmg: 5, kb: 5, gr: .008, lift: .6 } };
/* The glacier is split in two, and one half slides out and back. */
export const SPLIT = { out: 3.4, shut: 3.6, move: 1.3, open: 2, warn: .8 };
/* A snowball rolls along the top of the glacier. Jump it. */
export const BALL = { every: 5.2, speed: 7.6, r: .95, hit: { dmg: 6, kb: 8, gr: .012, lift: .7 } };
/* Hot springs: they bubble, then blow. On the way up they throw you on; round the champion they hurt. */
export const GEYSER = { rest: 2, warn: 1, blow: .6, r: 1.35 }, VENTS = { first: 4, every: 5.4, warn: 1.25, blow: .5, r: 1.6, n: 2, high: 5, hit: { dmg: 6, kb: 6, gr: .01, lift: 1.5 } };
/* The block of ice on the first beacon's island (treasures only). Something is frozen inside. Hits send it sliding over the snow; only the beacon's fire is hot enough to melt it.
   at: where it starts. r: how wide. warm: how near the beacon it melts. stop: how near it can get. tap, slam: how fast a light or a big hit sends it. drag, grip: how it slows on snow and on warm ground. thaw: seconds to melt. torch: how far your own small flame gets. */
export const BLOCK = { at: [6.8, -19], r: .85, high: 1.95, warm: 2.75, stop: 1.95, reach: 2.4, tap: 4.2, slam: 5.8, drag: 4, grip: 16, thaw: 3, torch: .3, fall: 1.5, grow: .9, open: .7 };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the ice cave: # is a wall, i is thin ice that melts when you bring fire, B the beacon, g the way out ---------- */
export const CELL = 2.6, CAVE = { x: 0, y: 8.4, z: 9.5, wall: 4, plan: [ // the first row is the side you arrive on
  '#####.#####',
  '#.........#',
  '#.#######.#',
  '#.#.....#.#',
  '#.#.#B#.#.#',
  '#.i.....#i#',
  '#.###i###.#',
  '#...#...#.#',
  '#######g###'] };
export const cell = (i, j) => [CAVE.x + (i - 5) * CELL, CAVE.z + (j - 4) * CELL];
export const ICICLES = [[1, 3], [9, 3], [4, 3], [6, 5], [3, 1]].map(([i, j]) => { const [x, z] = cell(i, j); return { x, z }; });
export const TOP = 32, R = 8.8, HUB = [0, 60], ISLE = {}, FLOES = ['s1', 's2', 's3', 's4'];
/* The two halves of the glacier and their ledges. A stands still at the south, B slides at the north. */
export const HALVES = { A: { x: -8, z: 27, hx: 13, hz: 3, y: 25.4 }, B: { x: -9, z: 45.4, hx: 13, hz: 4, y: 24.2 } }, LEDGES = [['l1', 'A', .8, 15.8], ['r1', 'B', -4.4, 17.7], ['l2', 'A', -9.4, 19.6], ['r2', 'B', -14.4, 21.5], ['l3', 'A', -18.6, 23.4]];
/* The bridges of light: curves from a beacon to the next part, laid with round steps. */
export const LIGHTS = [
  { a: [8.4, 4.5, -16.4], m: [11, 6, -8], b: [0, 8.35, -2.9], n: 17 },
  { a: [5.6, 8.45, 22.7], m: [12, 9, 23.5], b: [16.2, 9.95, 29.6], n: 12 },
  { a: [3, 25.5, 30.4], m: [9, 28, 42], b: [2, 31.9, 51.6], n: 24 }];
export const along = (L, t) => [0, 1, 2].map(k => (1 - t) ** 2 * L.a[k] + 2 * t * (1 - t) * L.m[k] + t * t * L.b[k]);
export const STEP = 1.55;
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; }, [hx, hz] = HUB;
  put('top', 'The Crater', hx, TOP, hz, { r: R, thick: 20 }); put('beach', 'Black Beach', 16, 0, -62, { r: 8.4 });
  put('s1', 'Thin Ice', 7.2, .4, -51.6, { r: 2.2, thick: .6, slab: 1 }); put('s2', 'Thin Ice', .2, 1, -47, { r: 2.2, thick: .6, slab: 1 }); put('camp', 'Basalt Camp', -7.6, 1.8, -41, { r: 3.8 });
  put('s3', 'Thin Ice', -6, 2.6, -31.6, { r: 2.2, thick: .6, slab: 1 }); put('s4', 'Thin Ice', .6, 3.4, -26.2, { r: 2.2, thick: .6, slab: 1 }); put('b1', 'First Beacon', 9.4, 4.4, -20.4, { r: 5 });
  put('cave', 'The Ice Cave', CAVE.x, CAVE.y, CAVE.z, { hx: 5.5 * CELL + .3, hz: 4.5 * CELL + .3 }); put('foot', 'Glacier Foot', 17, 10, 33.6, { r: 4.8, thick: 1.6 });
  for (const k of 'AB') { const h = HALVES[k]; put('half' + k, 'The Glacier', h.x, h.y, h.z, { hx: h.hx, hz: h.hz, thick: k === 'A' ? 14 : 16, half: k, wall: k === 'B' ? 1 : 0, moves: k === 'B' ? 1 : 0 }); }
  for (const [k, h, x, y] of LEDGES) { const H = HALVES[h]; put(k, 'Ice Ledge', x, y, H.z + (h === 'A' ? 1 : -1) * (H.hz + 1.3), { hx: 2.3, hz: 1.5, thick: 1, ledge: h, moves: h === 'B' ? 1 : 0 }); }
  put('nook', 'Hidden Ledge', -4.2, 13.2, HALVES.A.z + 4.5, { hx: 1.9, hz: 1.5, thick: 1, ledge: 'A' }); put('stack', 'Sea Stack', -15, 2.8, -58, { r: 3.2 });
  LIGHTS.forEach((L, n) => { for (let i = 0; i < L.n; i++) { const [x, y, z] = along(L, (i + .5) / L.n); put('v' + n + '_' + i, 'Northern Lights', x, y, z, { r: STEP, thick: .3, light: n, i, state: 'gone' }); } });
  CAVE.plan.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j); I.push(isle('The Ice Cave Roof', x, CAVE.y + CAVE.wall, z, { hx: n * CELL / 2, hz: CELL / 2, thick: CAVE.wall, house: 1 })); } for (const m of row.matchAll(/[ig]/g)) { const [x, z] = cell(m.index, j); put(m[0] === 'g' ? 'gate' : 'ice' + I.filter(i => i.ice).length, 'Thin Ice', x, CAVE.y + CAVE.wall, z, { hx: CELL / 2, hz: CELL / 2, thick: CAVE.wall, wall: 1, ice: m[0] === 'g' ? 0 : 1 }); } });
  return { isles: I, pads: [] };
}
/* Who stands where. The champion is always last.
   Iceland is danger from a distance [owner, Jan 1, 2027]: after the islanders come raiders who throw ice and back away until their hand is empty, so close in, block or dodge; the vikings in front of them are big and slow, with a hammer. */
const C = crewAt(6), RAIDER = { foe: 'raider', shoot: 'ice', far: 1, ways: { dodge: .3, rush: .15 } }, VIKING = { foe: 'viking', style: 'rook', size: 1.1, ways: { block: .35, counter: .15, dodge: 0 } };
export const RIVALS = [
  { post: 'camp', foe: 'isle', ...C.weak }, ...['isle2', 'isle', 'isle2'].map((foe, n) => ({ post: 'b1', trio: n + 1.5, foe, ...C.weak, lives: 2 })),
  { post: 'cave', at: [1, 4], ...C.easy, ...RAIDER }, { post: 'cave', at: [9, 7], ...C.easy, ...RAIDER }, { post: 'foot', ...C.fighter, ...RAIDER }, { post: 'foot', ...C.fighter, ...VIKING },
  { post: 'l2', foe: 'isle', ...C.weak }, { post: 'halfA', ...C.easy, ...RAIDER, hp: 60 }, { post: 'halfA', ...C.guard, ...VIKING, size: 1.16, tough: 1.15 },
  { post: 'top', bot: 'normal', lives: 2, tough: 1.3, zeal: 1.8, quick: .6, frail: .93, ways: sharpAt(6), champion: true, boss: 'freya' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]];
const PATH = ['beach', 's1', 's2', 'camp', 's3', 's4', 'b1', 'cave', 'foot', 'l1', 'r1', 'l2', 'r2', 'l3', 'halfA', 'top'];
const STOPS = [['beach', 0], ['camp', 0], ['b1', 1], ['cave', 1], ['foot', 2], ['l2', 2], ['halfA', 2], ['top', 3]]; // where you come back, once you are that far and that many beacons burn
const inCave = p => abs(p.x - CAVE.x) < 5.5 * CELL && abs(p.z - CAVE.z) < 4.5 * CELL && p.y < CAVE.y + 2 && p.y > CAVE.y - 1;

export const ICELAND = {
  name: 'iceland', posts: POSTS.iceland, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), S = at(w, 'stack'), N = at(w, 'nook'), [ox, oz] = cell(9, 7), [bx, bz] = cell(5, 4), F = at(w, 'foot'), fire = (k, x, y, z, o) => ({ k, x, y, z, ...o });
    const q = w.quest = { t: 0, n: 0, leg: 0, at: 0, check: ISLE.beach, coins: [c('stack', S.x, S.z - .6, S.y), c('cave', ox, oz + .3, CAVE.y), c('nook', N.x, N.z, N.y)],
      flame: { on: 0, left: 0, dmg: 0 }, slabs: FLOES.map(k => ({ k, st: 'solid', t: 0 })), icicles: [], iceT: 1.5, iceN: 0, split: { st: 'shut', t: 0, k: 0, z: 0 }, ball: { on: 0, x: 0, t: 2 }, vents: [], ventT: VENTS.first,
      /* camp fires burn from the start. A beacon burns once you bring it fire, and then you can take fire from it too. */
      fires: [fire('beach', 14.4, 0, -57.4), fire('camp', -9.6, 1.8, -41.8), fire('cave', cell(4, 1)[0], CAVE.y, cell(4, 1)[1] + .5), fire('foot', F.x + 2.6, F.y, F.z + .8), fire('l2', -10.6, 19.6, at(w, 'l2').z - .5)],
      beacons: [fire('b1', 10.6, 4.4, -21.4, { lit: 0 }), fire('b2', bx, CAVE.y, bz, { lit: 0 }), fire('b3', 2.4, HALVES.A.y, 26.2, { lit: 0 })],
      pads: [ // long throws across the open sky: out to the sea stack, back to the camp, past the first ledges, and over to the crater
        { x: 11, y: 0, z: -65.4, to: [S.x + 1, S.y, S.z - .6], need: 0 }, { x: S.x + 1, y: S.y, z: S.z + 1.7, to: [-7.2, 1.8, -42.4], need: 0 }, { x: F.x + 1.6, y: F.y, z: F.z - 3, to: [-9, 19.6, at(w, 'l2').z + .2], need: 2 }, { x: -18.4, y: HALVES.A.y, z: 27, to: [-3.6, TOP, 57], need: 3 }],
      geysers: [{ x: F.x - 2.6, y: F.y, z: F.z + .4, to: [1.2, 15.8, at(w, 'l1').z], need: 2, st: 'rest', t: 0 }, { x: N.x + .8, y: N.y, z: N.z + .2, to: [-9, 19.6, at(w, 'l2').z], need: 0, st: 'rest', t: 1 }] };
    q.shop = null; if (HUNT.on) { const [x, z] = BLOCK.at, y = q.beacons[0].y; q.shop = { x, y, z, vx: 0, vz: 0, vy: 0, face: PI, st: 'stand', k: 1, wait: 0, melt: 0, warm: 0, t: 0 }; q.coins[1] = { ...c('block', x, z, y), shut: 1 }; q.coins.forEach((c, i) => { c.key = SETS.is.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = 9; delete q.coins[1].shut; } }
    q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [wx, wz] = cell(3, 7), [px, pz] = cell(9, 4); q.item('weapon', 'hammer', wx, CAVE.y, wz); q.item('power', 'wings', px, CAVE.y, pz); q.item('weapon', 'gun', -5.4, 1.8, -39.4); q.item('weapon', 'sword', F.x + 1, F.y, F.z + 3); q.item('power', 'shield', 6.2, 4.4, -22.4); q.item('power', 'quick', -14, HALVES.A.y, 25.6); if (HUNT.on) q.item('power', 'shield', ox, CAVE.y, oz);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'beach'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.trio = c.trio || 0; f.champ = c.champion ? 1 : 0; f.cell = c.at; const [x, z] = this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; f.yaw = f.champ ? PI : PI; f.arms = c.weapon; if (f.arms) { f.weapon = f.arms; f.uses = 99; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.trio) return trioSpot(I, f.trio); if (f.cell) return cell(...f.cell); if (f.champ) return [I.x, I.z + 2.5]; if (I.key === 'halfA') return [k % 2 ? -4 : -11, I.z]; if (I.key === 'foot') return [I.x + (k % 2 ? 1.6 : -1.8), I.z + (k % 2 ? 1 : 2.4)]; return [I.x + (k % 2 ? 1.7 : -1.7), I.z + 1]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id); else if (I.key === 'cave') [x, z] = cell(5, 1); else { const [dx, dz] = { beach: [0, -4], camp: [.6, -1.8], b1: [-1.4, 1.4], foot: [1.4, -1.4], l2: [.6, .2], halfA: [-7.6, 0], top: [0, -5.6] }[I.key]; x += dx; z += dz; }
    place(f, x, I.y + (I.key === 'cave' ? 2.6 : 4.4), z); f.grounded = false; if (!f.id) { q.flame.on = q.flame.left = 0; this.arm(f); const t = this.target(w); f.yaw = I.key === 'cave' ? 0 : atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z) || PI; if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A wall, thin ice or half the glacier stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.wall || h.half) && h.state !== 'gone' && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y, pad = -.5) { return w.isles.some(h => (h.house || h.wall || h.half) && h.state !== 'gone' && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > pad); },
  /* The nearest fire you can take a flame from. */
  source(w) { const q = w.quest, p = w.f[0]; let b = null, d = 1e9; for (const f of [...q.fires, ...q.beacons.filter(b => b.lit)]) { const e = hypot(f.x - p.x, f.z - p.z) + abs(f.y - p.y) * 2 + (f.y > p.y + 3 ? 40 : 0); if (e < d) { d = e; b = f; } } return b; },
  /* What to do next: a point for the marker and a short line. The cave has no marker until you have looked for a while. */
  target(w) {
    const q = w.quest, p = w.f[0]; if (q.leg > 3) { const T = champOf(w); return { x: T.x, y: T.y + 2.7, z: T.z, say: 'Beat Freya', thief: 1 }; }
    const to = (k, say) => { const I = at(w, k); return { x: I.x, y: I.y + 2.6, z: I.z, say }; }, pt = (o, say, up = 2.6) => ({ x: o.x, y: o.y + up, z: o.z, say }); if (q.n > 2) return to('top', 'Follow the lights to the crater');
    const next = q.beacons[q.n], far = ['b1', 'cave', 'halfA'].map(k => PATH.indexOf(k))[q.n]; if (q.n && q.at < far - (q.n > 1 ? 6 : 0)) return q.n > 1 ? to('foot', inCave(p) ? 'The way out has melted. Follow the lights' : 'Follow the lights to the glacier') : { ...pt({ x: cell(5, 0)[0], y: CAVE.y, z: cell(5, 0)[1] }, 'Follow the lights to the ice cave') };
    if (!q.flame.on) return pt(this.source(w), 'Take fire from the flames', 2.4); if (hypot(next.x - p.x, next.z - p.z) < 6 && abs(next.y - p.y) < 3) return { ...pt(next, 'Light the beacon', 3.4), speaker: 1 };
    if (q.n === 1) return q.look > 40 ? pt(next, 'The beacon is in the middle', 3.4) : { x: p.x, y: p.y, z: p.z, hide: 1, say: 'Fire melts the thin ice. Find the beacon' };
    if (q.n > 1) { const i = max(PATH.indexOf('foot'), q.at) + 1; if (i > far) return pt(next, 'Jump the snowballs', 3.4); if (PATH[i] === 'l1') return pt(q.geysers[0], 'Stand on the hot spring', 1.6); return to(PATH[i], PATH[i][0] === 'r' ? 'Jump when the glacier closes' : 'Climb before the flame goes out'); } return to(PATH[min(q.at + 1, PATH.length - 1)], 'Carry the fire. Thin ice breaks');
  },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT;
    this.slabs(w, q, ev); this.split(w, q, p, ev); this.lights(w, q);
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .35; if (inCave(p) && q.n === 1) q.look = (q.look || 0) + DT;
    if (stood) {
      const key = here.house || here.wall && !here.half ? 'cave' : here.key, i = PATH.indexOf(key); if (i >= 0) q.at = i; const now = STOPS.findIndex(s => s[0] === key), was = STOPS.findIndex(s => ISLE[s[0]] === q.check);
      if (key === 'top' && q.n === 3 && q.leg < 4) { q.leg = 4; q.flame.on = 0; for (const I of w.isles) if (I.light === 2) I.state = 'gone'; ev('champion', { id: champOf(w).id }); } if (now > was && q.n >= STOPS[now][1]) { q.check = ISLE[key]; ev('checkpoint', { isle: q.check }); }
    }
    for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    for (const b of q.pads) if (q.n >= b.need && q.leg < 4 && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) this.launch(w, p, b, ev); else if (hypot(p.x - b.x, p.z - b.z) > 1.6) b.idle = 0;
    if (q.shop) this.block(w, q, p, ev); this.flame(w, q, p, ev); this.springs(w, q, ev); this.icicles(w, q, p, ev); this.ball(w, q, p, here, ev); this.vents(w, q, p, ev);
    /* off the glacier or the crater is a fall, even with something below: nobody should have to walk the whole way again */
    const K = w.isles[q.check].key, line = q.leg > 3 ? TOP - 5 : K === 'l2' || K === 'halfA' ? 11 : K === 'foot' ? 7 : -99, champ = champOf(w); if (!w.over) for (const f of q.leg > 3 ? [p, champ] : [p]) if (f.st !== 'dead' && f.y < line && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); }
    if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* Whoever stands on something that moves goes with it. */
  carry(w, I, z) { const dz = z - I.z; for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - I.y) < .3 && margin(I, f.x, f.z) > -.05) f.z += dz; I.z = z; },
  /* The flame you carry. It burns down, a hit costs some of it, and it goes out if you fall. Any fire fills it up again. */
  flame(w, q, p, ev) {
    const F = q.flame, near = (o, r = FLAME.near) => abs(o.y - p.y) < 1.7 && hypot(o.x - p.x, o.z - p.z) < r; if (p.st === 'dead' || q.n > 2) { if (F.on) { F.on = F.left = 0; } F.dmg = p.dmg; return; }
    const src = q.fires.find(f => near(f)) || q.beacons.find(b => b.lit && near(b)); if (src) { if (!F.on || F.left < FLAME.burn - 2) ev('flame', { x: src.x, y: src.y, z: src.z, was: F.on }); F.on = 1; F.left = FLAME.burn; }
    if (F.on) { F.left -= DT; if (p.dmg > F.dmg) { F.left -= FLAME.hit; ev('flicker', { x: p.x, y: p.y, z: p.z }); } if (F.left < FLAME.low && !F.low) { F.low = 1; ev('low', {}); } else if (F.left > FLAME.low) F.low = 0; if (F.left <= 0) { F.on = 0; ev('out', { x: p.x, y: p.y, z: p.z }); } } F.dmg = p.dmg; if (!F.on) return;
    const b = q.beacons[q.n]; if (near(b, FLAME.beacon) && !this.walled(w, p, b)) { b.lit = 1; const n = q.n++; q.leg = q.n; for (const I of w.isles) if (I.light === n) I.t = 0; q.glow = 0; if (n === 1) at(w, 'gate').state = 'gone'; const k = ['b1', 0, 0][n]; if (k) { q.check = ISLE[k]; } ev('beacon', { x: b.x, y: b.y, z: b.z, n }); this.arm(p); }
    if (inCave(p)) for (const I of w.isles) if (I.ice && I.state !== 'gone' && p.y < I.y - 1 && margin(I, p.x, p.z) > -.75) { I.state = 'gone'; ev('melt', { x: I.x, y: CAVE.y, z: I.z }); }
  },
  /* The block of ice: hit it and it slides the way you hit it. Off the edge it is lost, and a new one freezes where it stood. Your own flame only makes it drip. Beside the burning beacon it melts. */
  block(w, q, p, ev) {
    const s = q.shop, B = BLOCK, C = q.coins[1], I = at(w, 'b1'), F = q.beacons[0], on = () => { C.x = s.x; C.z = s.z; }; if (p.st !== 'dead') s.face = atan2(p.x - s.x, p.z - s.z); /* what is inside always looks your way */ if (s.t) { s.t += DT; if (s.t > B.open) delete C.shut; return; }
    if (s.st === 'fall') { s.vy -= 24 * DT; s.x += s.vx * DT; s.z += s.vz * DT; s.y += s.vy * DT; if ((s.wait += DT) > B.fall) { Object.assign(s, { x: B.at[0], y: I.y, z: B.at[1], vx: 0, vz: 0, vy: 0, k: 0, melt: 0, warm: 0, st: 'grow' }); on(); ev('iceBack', { x: s.x, y: s.y, z: s.z }); } return; }
    if (s.st === 'grow') { if ((s.k = min(1, s.k + DT / B.grow)) >= 1) s.st = 'stand'; }
    const dx = s.x - p.x, dz = s.z - p.z, d = hypot(dx, dz) || 1, near = p.st !== 'dead' && abs(p.y - s.y) < 1.6; if (!p.armed || !['attack', 'dive'].includes(p.st)) p.chipped = 0; else if (!p.chipped && s.st === 'stand' && near && d < B.reach && cos(p.yaw - atan2(dx, dz)) > .3) { p.chipped = 1; const v = p.kind === 'light' ? B.tap : B.slam; s.vx = dx / d * v; s.vz = dz / d * v; ev('iceHit', { x: s.x - dx / d * B.r, y: s.y + 1, z: s.z - dz / d * B.r, big: p.kind === 'light' ? 0 : 1 }); }
    const bx = s.x - F.x, bz = s.z - F.z, b = hypot(bx, bz) || 1, warm = F.lit && b < B.warm ? 1 : 0, v = hypot(s.vx, s.vz); if (v) { const k = max(0, v - (warm ? B.grip : B.drag) * DT) / v; s.vx *= k; s.vz *= k; s.x += s.vx * DT; s.z += s.vz * DT; const n = hypot(s.x - F.x, s.z - F.z) || 1; if (n < B.stop) { const nx = (s.x - F.x) / n, nz = (s.z - F.z) / n, into = min(0, s.vx * nx + s.vz * nz); s.x = F.x + nx * B.stop; s.z = F.z + nz * B.stop; s.vx -= nx * into; s.vz -= nz * into; if (into < -1) ev('iceStop', { x: s.x - nx * B.r, y: s.y + .8, z: s.z - nz * B.r }); } on(); if (margin(I, s.x, s.z) < .1) { s.st = 'fall'; s.wait = 0; s.vy = 0; ev('iceFall', { x: s.x, y: s.y, z: s.z }); return; } }
    /* it is solid: nobody stands in it */
    if (s.k > .6) for (const f of w.f) if (f.st !== 'dead' && f.y < s.y + B.high - .1 && f.y > s.y - 1) { let x = f.x - s.x, z = f.z - s.z, l = hypot(x, z); if (l < .01) { x = 0; z = l = 1e-2; } const m = B.r * (1 - .4 * s.melt) + .35; if (l < m) { f.x = s.x + x / l * m; f.z = s.z + z / l * m; } }
    const torch = q.flame.on && near && d < 2.6; if (torch && !s.drip) ev('drip', { x: s.x, y: s.y + 1, z: s.z }); s.drip = torch ? 1 : 0; if (warm && !s.warm) ev('warm', { x: s.x, y: s.y + 1, z: s.z }); s.warm = warm; s.melt = warm ? s.melt + DT / B.thaw : torch ? max(s.melt - DT * .12, min(B.torch, s.melt + DT * .2)) : max(0, s.melt - DT * .12);
    if (s.melt >= 1) { s.t = DT; s.vx = s.vz = 0; ev('iceOpen', { x: s.x, y: s.y + 1, z: s.z }); }
  },
  /* A bridge of light unrolls step by step from its beacon, and carries you along a little. */
  lights(w, q) {
    if (q.n && q.leg < 4) { q.glow = (q.glow || 0) + DT; for (const I of w.isles) if (I.light !== undefined && I.state === 'gone' && (I.light < q.n - 1 || I.light === q.n - 1 && q.glow > .5 + I.i * .07)) I.state = 'safe'; }
    const p = w.f[0]; if (p.st === 'dead' || !p.grounded) return; const I = isleAt(w, p.x, p.z, p.y); if (I.light === undefined || abs(p.y - I.y) > .4) return; const L = LIGHTS[I.light], a = along(L, I.i / L.n), b = along(L, (I.i + 1) / L.n), d = hypot(b[0] - a[0], b[2] - a[2]) || 1, on = p.vx * (b[0] - a[0]) + p.vz * (b[2] - a[2]) > d * 2 ? 3.2 : 0; p.x += (b[0] - a[0]) / d * on * DT; p.z += (b[2] - a[2]) / d * on * DT;
  },
  slabs(w, q, ev) {
    for (const s of q.slabs) { const I = at(w, s.k), on = w.f.some(f => f.st !== 'dead' && f.grounded && abs(f.y - I.y) < .3 && margin(I, f.x, f.z) >= -.05); if (s.st === 'solid') { s.t = on ? s.t + DT : max(0, s.t - DT * .5); if (s.t > SLAB.crack && !s.said) { s.said = 1; ev('crack', { x: I.x, y: I.y, z: I.z }); } if (!s.t) s.said = 0; if (s.t > SLAB.brk) { s.st = 'gone'; s.t = s.said = 0; I.state = 'gone'; ev('shatter', { x: I.x, y: I.y, z: I.z }); } } else if ((s.t += DT) > SLAB.back) { s.st = 'solid'; s.t = 0; I.state = 'safe'; ev('freeze', { x: I.x, y: I.y, z: I.z }); } }
  },
  split(w, q, p, ev) {
    const s = q.split, S = SPLIT; s.t += DT; const go = st => { s.st = st; s.t = 0; }, near = p.st !== 'dead' && p.z > 22 && p.z < 52 && p.y > 9; if (s.st === 'shut') { s.k = 0; if (s.t > S.shut - S.warn && !s.said) { s.said = 1; if (near) ev('groan', { x: HALVES.B.x, y: 18, z: 38 }); } if (s.t > S.shut) { s.said = 0; go('out'); if (near) ev('slide2', { x: p.x, y: p.y, z: 40 }); } } else if (s.st === 'out') { const k = min(1, s.t / S.move); s.k = k * k * (3 - 2 * k); if (k >= 1) go('open'); } else if (s.st === 'open') { s.k = 1; if (s.t > S.open) go('in'); } else { const k = min(1, s.t / S.move); s.k = 1 - k * k * (3 - 2 * k); if (k >= 1) { go('shut'); if (near) ev('clunk', { x: p.x, y: p.y, z: 38 }); } }
    const z = HALVES.B.z - S.out + S.out * s.k; if (abs(at(w, 'halfB').z - z) < 1e-7) return; this.carry(w, at(w, 'halfB'), z); for (const [k, h] of LEDGES) if (h === 'B') this.carry(w, at(w, k), z - HALVES.B.hz - 1.3);
  },
  springs(w, q, ev) { const p = w.f[0]; for (const g of q.geysers) { if (q.n < g.need) continue; g.t += DT; const go = st => { g.st = st; g.t = 0; }, near = hypot(g.x - p.x, g.z - p.z) < 14 && abs(g.y - p.y) < 9 ? 1 : 0; if (g.st === 'rest') { if (g.t > GEYSER.rest) { go('warn'); ev('bubble', { x: g.x, y: g.y, z: g.z, near }); } } else if (g.st === 'warn') { if (g.t > GEYSER.warn) { go('blow'); ev('geyser', { x: g.x, y: g.y, z: g.z, near }); } } else { if (p.grounded && p.st !== 'dead' && p.st !== 'stun' && abs(p.y - g.y) < .3 && hypot(p.x - g.x, p.z - g.z) < GEYSER.r) this.launch(w, p, g, ev); if (g.t > GEYSER.blow) go('rest'); } } },
  /* In the cave: the nearest icicle shakes loose when you are under it. A ring shows where it will land. */
  icicles(w, q, p, ev) {
    if (p.st !== 'dead' && inCave(p) && (q.iceT -= DT) <= 0) { const c = ICICLES.find(c => hypot(c.x - p.x, c.z - p.z) < 2.6); if (c) { q.iceT = ICICLE.every; const o = { id: q.iceN++, x: c.x + max(-.6, min(.6, p.x + p.vx * .3 - c.x)), y: CAVE.y, z: c.z + max(-.6, min(.6, p.z + p.vz * .3 - c.z)), t: ICICLE.fall }; q.icicles.push(o); ev('icicle', { x: o.x, y: o.y, z: o.z }); } }
    for (const o of q.icicles) if ((o.t -= DT) <= 0) { ev('iceDown', { x: o.x, y: o.y, z: o.z }); for (const f of w.f) { const dx = f.x - o.x, dz = f.z - o.z, d = hypot(dx, dz); if (d < ICICLE.r + .25 && abs(f.y - o.y) < 1.8) trapHit(w, f, ICICLE.hit, d > .1 ? atan2(dx, dz) : f.yaw + PI, 'stone'); } } if (q.icicles.some(o => o.t <= 0)) q.icicles = q.icicles.filter(o => o.t > 0);
  },
  /* While you are on top of the glacier, snowballs roll at you from the beacon's end. */
  ball(w, q, p, here, ev) {
    const b = q.ball, A = HALVES.A; if (!b.on) { if (q.n === 2 && p.st !== 'dead' && here?.key === 'halfA' && p.y > A.y - .5 && (b.t -= DT) <= 0) { b.on = 1; b.x = A.x + A.hx + .6; b.z = A.z + (w.rng() - .5) * 1.6; ev('snow', { x: b.x, y: A.y, z: b.z }); } return; }
    b.x -= BALL.speed * DT; for (const f of w.f) if (f.st !== 'dead' && abs(f.y - A.y) < BALL.r * 1.15 && hypot(f.x - b.x, f.z - b.z) < BALL.r + .3) trapHit(w, f, BALL.hit, -PI / 2, 'ball'); if (b.x < A.x - A.hx - .4) { b.on = 0; b.t = BALL.every; ev('puff', { x: b.x, y: A.y, z: b.z }); }
  },
  /* Hot springs open in the crater's floor: one under you, one beside the champion. Step off the ring. */
  vents(w, q, p, ev) {
    if (q.leg < 4 || w.over) { q.vents.length = 0; return; } if (p.st !== 'dead' && (q.ventT -= DT) <= 0) { q.ventT = VENTS.every; const [X, Z] = HUB; for (const f of [p, champOf(w)]) if (f.st !== 'dead') { let x = f.x - X, z = f.z - Z; if (f.id) { const a = w.rng() * 6.3; x += sin(a) * 2.4; z += cos(a) * 2.4; } const d = hypot(x, z) || 1, k = min(1, (R - 2) / d); q.vents.push({ x: X + x * k, y: TOP, z: Z + z * k, t: 0, hit: new Set() }); } ev('bubble', { x: p.x, y: TOP, z: p.z, near: 1 }); }
    for (const v of q.vents) { v.t += DT; if (v.t < VENTS.warn) continue; if (!v.on) { v.on = 1; ev('geyser', { x: v.x, y: v.y, z: v.z, near: 1, hot: 1 }); } for (const f of [p, champOf(w)]) { const dx = f.x - v.x, dz = f.z - v.z, d = hypot(dx, dz); if (f.st !== 'dead' && !v.hit.has(f.id) && d < VENTS.r + .2 && f.y < TOP + VENTS.high && f.y > TOP - .5 && trapHit(w, f, VENTS.hit, atan2(HUB[0] - f.x, HUB[1] - f.z), 'vent')) v.hit.add(f.id); } } q.vents = q.vents.filter(v => v.t < VENTS.warn + VENTS.blow);
  },
  /* Rivals wait at their posts until you come close, step off a warning ring and jump a snowball, mostly. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 };
    if (f.grounded && f.st === 'free') { if (I.key === 'halfA' && q.ball.on && q.ball.x - f.x > 0 && q.ball.x - f.x < 2.6) { if (!a.due) { a.due = 1; a.hop = w.rng() < .8; } if (a.hop) return { ...stay, jump: 1 }; } else a.due = 0; if (f.champ) { const v = q.vents.find(v => v.t < VENTS.warn && hypot(v.x - f.x, v.z - f.z) < VENTS.r + .7); if (v) { if (a.vent !== v) { a.vent = v; a.step = w.rng() < .7; } if (a.step) { let dx = f.x - v.x, dz = f.z - v.z; if (hypot(f.x - I.x, f.z - I.z) > R - 2.5) { dx = I.x - f.x; dz = I.z - f.z; } const l = hypot(dx, dz) || 1; return { ...stay, mx: dx / l, mz: dz / l }; } } } }
    if (p.st === 'dead') return f.grounded ? stay : null; const d = hypot(p.x - f.x, p.z - f.z), maze = I.key === 'cave', mine = f.champ ? q.leg > 3 : maze ? d < 10 && abs(p.y - f.y) < 3 && !this.walled(w, f, p) : margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9;
    if (!a.awake) { if (mine || f.hurtT > 0 && !f.champ) { a.awake = 1; a.wait = .5; } else return stay; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const l = hypot(f.x - I.x, f.z - I.z) || 1; if (!maze && margin(I, f.x, f.z) < 1) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    return null;
  },
};
export { stars } from './brazil.js';
/* For testing: on the first beacon's island with fire in hand, nobody else about, the beacon not lit yet. */
export function skip(w) { const q = w.quest, p = w.f[0], I = at(w, 'b1'); q.at = PATH.indexOf('b1'); q.check = ISLE.b1; q.flame.on = 1; q.flame.left = FLAME.burn; Object.assign(p, { x: I.x - .9, y: I.y, z: I.z + 3.7, yaw: 2.95, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); for (const f of w.f) if (f.post === ISLE.b1) { f.st = 'dead'; f.lives = 0; } }
