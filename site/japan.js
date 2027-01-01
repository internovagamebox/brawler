// Japan, a World Tour stage: the rules only. No drawing, no sound, no browser calls. neon.js draws it.
// A thief has the medal. Chase them over the rooftops and the express line, corner them in the neon alleys, catch them on the train, follow them up the tower. On its roof waits Oyama, the thief's master.
import { POSTS } from './posts.js';
import { crewAt, sharpAt, harder, mind, trioSpot, DT, margin, isleAt, groundAt, trapHit, ko, saved, BOSS, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor } = Math;
/* Every number here is a first guess, to be tuned with real players.
   The thief runs a little slower than you, stops to look back, and moves on when you are `near`. `tired`: how long they stand still at the end of a run before they slip past you. */
export const THIEF = { pace: .9, near: 6.5, look: .35, tired: 4.5, leap: 9.5, bang: 1.7 };
/* A firecracker dropped behind them: fuse, then a pop. */
export const POP = { fuse: .95, r: 1.55, high: 1.5, hit: { dmg: 5, kb: 5, gr: .01, lift: .5 } };
/* The express comes through on the viaduct: bells and red lights first. */
export const EXPRESS = { every: 4.6, warn: 1.7, speed: 34, len: 26, wide: 1.6, high: 3, hit: { dmg: 10, kb: 11, gr: .02, lift: .7 } };
/* The night train you ride. Boards hang over it: low ones you jump, high ones you stay under. */
export const TRAIN = { from: 28, to: -30, z: 33.2, y: 8, speed: 7, come: 2.2, wait: .9, car: 9, boards: [[13, 'low'], [1, 'high'], [-12, 'low']], hit: { dmg: 6, kb: 6, gr: .01, lift: .45 } };
export const LIFT = { lo: 14.7, hi: 19.8, time: 7 };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the neon alleys: # is a shop, a is a stack of crates to climb, dots are alleys ---------- */
export const CELL = 2.6, TOWN = { x: 30, y: 6, z: 10.4, wall: 4.2, step: 2.1, plan: [
  '#####.#####',
  '#.........#',
  '#.###.#.#.#',
  '#.#...#.a.#',
  '#.#.###.#.#',
  '#...#...#.#',
  '###.#.###.#',
  '#...#.....#',
  '#####.#####'] };
export const cell = (i, j) => [TOWN.x + (i - 5) * CELL, TOWN.z + (j - 4) * CELL];
/* The closed shop on the west side of the alleys, with the lucky cat inside. A dead sign hangs over the alley, wired to the shutter: a stun gun bolt lights it, and the shutter opens. t: how long the power has been on. */
export const SHOP = { i: 0, j: 3, reach: 6.6, open: 1.2, blink: .8 };
export const TOP = 27, HALF = 8, HUB = [-30, 6], ISLE = {}; // ISLE: name to number
export const SIGNS = ['l1', 'l2']; // neon signs that light up, and hold you, once the thief has been caught on the train
export const VIADUCT = { x: 31, y: 3.4, z: -17.4, hx: 24 };
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; }, [hx, hz] = HUB;
  put('top', 'The Tower Roof', hx, TOP, hz, { hx: HALF, hz: HALF, thick: 19 }); put('garden', 'The Blossom Garden', 22, 0, -50, { r: 8.5 });
  put('a1', 'Rooftop', 21, 1.6, -36.6, { hx: 4.6, hz: 3.4, thick: 8, block: 1 }); put('b1', 'Rooftop', 31, 3.4, -26.4, { hx: 5.6, hz: 4.6, thick: 9, block: 1 });
  put('rail', 'The Express Line', VIADUCT.x, VIADUCT.y, VIADUCT.z, { hx: VIADUCT.hx, hz: 1.9, thick: .8 }); put('b2', 'Rooftop', 30, 4.8, -8.6, { hx: 5, hz: 4.2, thick: 9, block: 1 });
  put('town', 'The Neon Alleys', TOWN.x, TOWN.y, TOWN.z, { hx: 5.5 * CELL + .3, hz: 4.5 * CELL + .3 }); put('station', 'The Night Station', 28, 7.8, 28, { hx: 8, hz: 3.1, thick: 1 });
  for (let n = 0; n < 3; n++) put('car' + n, 'The Night Train', 90, TRAIN.y, TRAIN.z, { hx: 4.25, hz: 1.55, thick: 2.6, moves: 1, car: n, state: 'gone' });
  put('stop', 'The Tower Stop', hx, 8.2, 28, { hx: 7.4, hz: 3.1, thick: 1 }); put('l1', 'Neon Sign', -41, 10.3, 21.4, { hx: 2.2, hz: 2, thick: .7, sign: 0, state: 'gone' }); put('l2', 'Neon Sign', -42.4, 12.5, 13, { hx: 2.2, hz: 2.1, thick: .7, sign: 1, state: 'gone' });
  put('r1', 'Rooftop', -44, 14.5, 3, { hx: 4.2, hz: 4.4, thick: 8, block: 1 }); put('lift', 'The Window Lift', -43, LIFT.lo, -5.6, { hx: 2, hz: 1.9, thick: .6, moves: 1 }); put('r2', 'Rooftop', -33, 20.6, -7.8, { hx: 4.6, hz: 3.8, thick: 8, block: 1 });
  put('l4', 'Neon Sign', -22, 22.8, -8, { hx: 2.2, hz: 2, thick: .7, sign: 2 }); put('l5', 'Neon Sign', -17.4, 25, .4, { hx: 2, hz: 2.2, thick: .7, sign: 3 });
  put('cove', 'Hidden Cove', 9, -1.6, -51, { r: 2 }); put('nook', 'Hidden Roof', -33, 19.4, -17.4, { hx: 1.9, hz: 1.9, thick: 5, block: 1 });
  TOWN.plan.forEach((row, j) => { for (const m of row.matchAll(/#+|a/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j), h = m[0] === 'a' ? TOWN.step : TOWN.wall; I.push(isle('The Shop Roofs', x, TOWN.y + h, z, { hx: n * CELL / 2, hz: CELL / 2, thick: h, house: 1, low: m[0] === 'a' ? 1 : 0 })); } });
  return { isles: I, pads: [] };
}
/* Who stands where. The thief is the champion, and always last.
   Japan is the ninjas [owner, Jan 1, 2027]: green ones are weak and come in groups; blue throws ice, red fire, yellow lightning, three at a time, then they must come close; black is the guard, fast, with a sword. */
const C = crewAt(4), GREEN = { style: 'sable', ways: { rush: .25, dodge: .15 } }, NINJA = (foe, shoot) => ({ foe, shoot, style: 'sable', ways: { dodge: .25, rush: .2 } }), PAIR = { zeal: 1.35, ways: { dodge: .4, rush: .4, follow: .8, block: .3 } };
export const RIVALS = [
  { post: 'a1', foe: 'green', ...C.weak, ...GREEN }, ...['green', 'green2', 'green'].map((foe, n) => ({ post: 'b1', trio: n + 1, foe, ...C.weak, lives: 2, ...GREEN })),
  { post: 'town', at: [7, 1], ...C.easy, ...NINJA('blue', 'ice') }, { post: 'town', at: [9, 6], ...C.easy, ...NINJA('yellow', 'bolt') }, { post: 'station', ...C.fighter, ...NINJA('red', 'fire'), ...PAIR }, { post: 'station', ...C.fighter, ...NINJA('blue', 'ice'), ...PAIR },
  ...['green', 'green2'].map(foe => ({ post: 'stop', foe, ...C.weak, ...GREEN })), { post: 'r1', foe: 'green', ...C.weak, ...GREEN }, { post: 'r2', foe: 'black', ...C.guard, weapon: 'sword', size: 1.02, tough: 1.1, style: 'sable', quick: .68, ways: { dodge: .6, rush: .65, follow: .9, block: .3 } },
  { post: 'top', bot: 'hard', lives: 2, tough: 1.25, zeal: 2, champion: true, frail: 1, master: { boss: 'oyama', bot: 'normal', tough: 1.2, zeal: 2, quick: .55, ways: sharpAt(4) } },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]], roof = (k, dx = 0, dz = 0) => ({ k, dx, dz }), run = (i, j, look = 0) => ({ c: [i, j], look });
/* The ways the thief runs. roof: a leap to that island. run: along an alley to that corner. look: stop there until you are close. end: worn out, the place to catch them. back: where they slip away to if you don't. */
export const WAYS = [
  [{ ...roof('garden', 0, 4.5), look: 1 }, { ...roof('a1'), look: 1 }, { ...roof('b1', 0, 2.6), look: 1 }, { ...roof('b2', 0, -1), look: 1 }, { hop: [5, 1], look: 1 }, run(1, 1, 1), run(1, 5), run(3, 5, 1), run(3, 7), { ...run(1, 7), end: 1, back: 10 }, { hop: [5, 7], look: 1 }, run(9, 7, 1), run(9, 1), { ...run(5, 1), look: 1, to: 5 }],
  [{ ...roof('station', -5, .6), look: 1 }, { ...roof('car0', -2.6, 0), end: 1, ride: 1 }, { ...roof('stop', -4, 0), end: 1 }],
  [{ ...roof('l1'), look: 1 }, { ...roof('l2'), look: 1 }, { ...roof('r1', 0, -2), look: 1 }, { ...roof('r2'), look: 1 }, { ...roof('l4'), look: 1 }, { ...roof('l5'), look: 1 }, { ...roof('top'), last: 1 }],
];
const PATH = ['garden', 'a1', 'b1', 'rail', 'b2', 'town', 'station', 'stop', 'l1', 'l2', 'r1', 'lift', 'r2', 'l4', 'l5', 'top'];
const STOPS = [['garden', 0], ['b1', 0], ['town', 0], ['station', 1], ['stop', 1], ['r2', 2], ['top', 2]]; // where you come back, once you have caught them that many times
const inTown = p => abs(p.x - TOWN.x) < 5.5 * CELL && abs(p.z - TOWN.z) < 4.5 * CELL && p.y < TOWN.y + 2 && p.y > TOWN.y - 1;

export const JAPAN = {
  name: 'japan', posts: POSTS.japan, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), [ox, oz] = cell(5, 3), N = at(w, 'nook');
    const q = w.quest = { t: 0, n: 0, leg: 0, at: 0, check: ISLE.garden, coins: [c('cove', at(w, 'cove').x, at(w, 'cove').z, -1.6), c('maze', ox, oz, TOWN.y), c('nook', N.x, N.z, N.y)],
      pads: [ // long throws across the open sky: from the hidden cove to the first roof, and off the shop roofs to the station once the thief has been caught there
        { x: at(w, 'cove').x - .2, y: -1.6, z: at(w, 'cove').z + 1.4, to: [at(w, 'a1').x, at(w, 'a1').y, at(w, 'a1').z], need: 0 }, { x: cell(10, 2)[0], y: TOWN.y + TOWN.wall, z: cell(10, 2)[1], to: [at(w, 'station').x + 1, at(w, 'station').y, at(w, 'station').z], need: 1 }],
      run: { way: 0, i: 0, st: 'stand', t: 0, bang: 1 }, bangs: [], bangT: 5, ex: { st: 'off', t: 0, x: 0, dir: 1, hit: new Set() }, exT: 1.6, train: { st: 'none', x: TRAIN.from, t: 0, hit: new Set() }, liftT: 0 };
    q.shop = null; if (HUNT.on) { const [x, z] = cell(SHOP.i, SHOP.j), H = CELL / 2, S = w.isles.findIndex(I => I.house && abs(I.x - x) < .1 && abs(I.z - z) < .1); q.shop = { x, y: TOWN.y, z, cell: CELL, wall: TOWN.wall, isle: S, t: 0, blink: 0, open: 0 }; w.isles.push(isle('The Shop Roofs', x - H + .12, TOWN.y + TOWN.wall, z, { hx: .12, hz: H, thick: TOWN.wall, house: 1, low: 0 })); // the wall behind the shop stays when the shutter opens
      Object.assign(q.coins[1], { x: x - .1, z, y: TOWN.y, shut: 1 }); q.coins.forEach((c, i) => { c.key = SETS.jp.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = q.shop.open = 9; w.isles[S].thick = .5; } }
    q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [wx, wz] = cell(9, 4), [hx, hz] = cell(7, 5); q.item('power', 'wings', wx, TOWN.y, wz); q.item('weapon', 'hammer', hx, TOWN.y, hz); q.item('weapon', 'gun', at(w, 'b2').x + 3.4, 4.8, at(w, 'b2').z + 2); q.item('weapon', 'sword', at(w, 'r1').x - 3, 14.5, 5.6); q.item('power', 'quick', at(w, 'a1').x + 3.4, 1.6, at(w, 'a1').z - 1.6);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'garden'); place(f, B.x, 0, B.z - 5); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.trio = c.trio || 0; f.champ = c.champion ? 1 : 0; f.arms = c.weapon; f.cell = c.at; const G = at(w, 'garden'), [x, z] = f.champ ? [G.x, G.z + 4.5] : this.spot(w, f, i); place(f, x, f.champ ? 0 : I.y, z); f.grounded = true; f.yaw = PI; if (c.weapon) { f.weapon = c.weapon; f.uses = 99; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.trio) return trioSpot(I, f.trio); if (f.cell) return cell(...f.cell); if (f.champ) return [I.x, I.z]; return [I.x + (k % 2 ? 2.6 : -2.6), I.z + (k % 2 ? 1 : -1)]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id + floor(w.t)); else if (I.key === 'town') [x, z] = cell(5, 1); else { const [dx, dz] = { garden: [0, -5], b1: [-2, -2], station: [3, -.6], stop: [2, -.6], r2: [2, 1], top: [5, -5] }[I.key]; x += dx; z += dz; }
    place(f, x, I.y + (I.key === 'town' ? 2.6 : 4.4), z); f.grounded = false; f.ride = 0; if (!f.id) { this.arm(f); const t = this.target(w); f.yaw = I.key === 'town' ? 0 : atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z); if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A shop or the tower stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.key === 'top') && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y, pad = -.5) { return w.isles.some(h => h.house && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > pad); },
  /* The marker stays on the thief. After a catch it shows the way out, then the train. */
  target(w) {
    const q = w.quest, p = w.f[0], c = champOf(w), r = q.run, tr = q.train, on = (say, o) => ({ x: c.x, y: c.y + 2.7, z: c.z, say, thief: 1, ...o }), to = (k, say) => { const I = at(w, k); return { x: I.x, y: I.y + 2.6, z: I.z, say }; }; if (q.leg > 3) return on('Beat Oyama');
    if (p.ride && tr.st === 'go') { const b = TRAIN.boards.find(b => b[0] < p.x - .3 && p.x - b[0] < 8); if (b) return on(b[1] === 'low' ? 'Low sign: jump!' : 'High sign: stay down!'); }
    if (r.st === 'end' && hypot(c.x - p.x, c.z - p.z) < 12 && abs(c.y - p.y) < 3) return on('Cornered! Hit the thief', { key: 1 });
    if (!q.n) return on(q.ex.st !== 'off' && abs(p.z - VIADUCT.z) < 9 ? 'Express train! Wait for it to pass' : q.at >= 5 ? 'Corner the thief in the alleys' : 'Chase the thief');
    if (q.n === 1) { if (inTown(p)) { const [x, z] = cell(5, 8.4); return { x, y: TOWN.y + 2.4, z, say: 'Find the way out to the station' }; } if (p.ride) return on('Catch the thief on the train'); if (q.at < 6) return to('station', 'Run to the station'); if (tr.st === 'wait' && p.x > 0) return { x: tr.x + 6, y: TRAIN.y + 2.4, z: TRAIN.z, say: 'Jump on the train' }; return on(p.x > 0 ? 'Here comes the night train' : 'Catch the thief'); }
    return on('Follow the thief up the tower');
  },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT; this.lift(w, q); this.train(w, q, p, ev);
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .3;
    if (stood) {
      const key = here.house ? 'town' : here.key, i = PATH.indexOf(key); if (i >= 0) q.at = i; const now = STOPS.findIndex(s => s[0] === key), was = STOPS.findIndex(s => ISLE[s[0]] === q.check);
      if (key === 'top' && q.n === 2) { q.n = 3; q.leg = 4; const c = champOf(w); if (c.y < TOP - .5 || c.st === 'leap') { const T = at(w, 'top'); Object.assign(c, { x: T.x, y: TOP, z: T.z, st: 'free', flyT: 0, vx: 0, vz: 0, vy: 0, grounded: true }); } this.master(w, c); c.inv = .3; for (const k of ['l4', 'l5']) at(w, k).state = 'gone'; ev('champion', { id: c.id }); } if (now > was && q.n >= STOPS[now][1]) { q.check = ISLE[key]; ev('checkpoint', { isle: q.check }); }
    }
    if (q.shop) this.shop(w, q, ev); for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    for (const b of q.pads) if (q.n >= b.need && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) this.launch(w, p, b, ev);
    if (q.leg < 4 && !w.over) this.thief(w, q, p, ev); this.bang(w, q, p, ev); this.express(w, q, p, ev);
    const K = w.isles[q.check].key, line = q.leg > 3 ? TOP - 5 : K === 'r2' ? 12 : K === 'stop' || K === 'station' ? 5.4 : -99, champ = champOf(w); if (!w.over) for (const f of q.leg > 3 ? [p, champ] : [p]) if (f.st !== 'dead' && f.y < line && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); }
    if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  shop(w, q, ev) {
    const s = q.shop; s.blink = max(0, s.blink - DT); if (!s.t) return; s.t += DT; if (s.t < SHOP.open || s.open) return;
    s.open = 1; w.isles[s.isle].thick = .5; delete q.coins[1].shut; ev('shopOpen', { x: s.x + CELL / 2, y: s.y + 1.2, z: s.z }); // only the roof is left of the block: you can walk in
  },
  /* A swing or a shot by the person playing. Anything but the stun gun only rattles the shutter, and the knock makes the sign blink: that is the clue. */
  struck(w, f, m) {
    const s = w.quest.shop; if (!s || s.t || f.id || f.hit.has('shop') || abs(f.y - s.y) > 2.4) return; const H = CELL / 2, door = [s.x + H, s.z], sign = [s.x + H + 1, s.z];
    const see = ([x, z], far, wide) => { const dx = x - f.x, dz = z - f.z, d = hypot(dx, dz); let a = atan2(dx, dz) - f.yaw; a = abs(atan2(sin(a), cos(a))); return d < far && a < wide && !this.walled(w, f, { x: x + .05, y: f.y, z }); };
    if (m.bolt) { if (!see(sign, SHOP.reach, .4) && !see(sign, 1.3, 1.6) && !see(door, 3.4, .7)) return; f.hit.add('shop'); s.t = DT; w.events.push({ type: 'shopPower', id: f.id, x: sign[0], y: s.y + 3, z: sign[1], from: [f.x, f.y + 1.3, f.z] }); }
    else if (!m.cast && see(door, m.reach + .5, 1.1)) { f.hit.add('shop'); s.blink = SHOP.blink; w.events.push({ type: 'shopKnock', id: f.id, x: door[0], y: s.y + 1.2, z: s.z }); }
  },
  /* The thief hands the medal over and is gone: from here the same place in the list is Oyama's, fresh and unhurt. */
  master(w, c) { const m = RIVALS.at(-1).master; Object.assign(c, { boss: m.boss, bot: this.hard ? 'hard' : m.bot, tough: m.tough * BOSS[m.boss].tough, zeal: m.zeal, brain: mind(this.hard ? { bot: 'hard', ways: harder(m.ways), quick: .8 } : m), weapon: 'none', uses: 0, move: null, dmg: 0, gauge: 0, guard: 100, hurtT: 0, shrug: 0 }); },
  spotOf(w, n) { if (n.k) { const I = at(w, n.k); return [I.x + n.dx, I.y, I.z + n.dz]; } const [x, z] = cell(...(n.c || n.hop)); return [x, TOWN.y, z]; },
  leapTo(w, c, x, y, z, slow = 1) { const G = w.tune.gravity, d = hypot(x - c.x, z - c.z), T = max(.75, min(2.1, d / THIEF.leap * slow, 2.1)); Object.assign(c, { st: 'leap', t: 0, flyT: T + .1, thru: 1, move: null, grounded: false, vx: (x - c.x) / T, vz: (z - c.z) / T, vy: G * T / 2 + (y - c.y) / T, yaw: atan2(x - c.x, z - c.z), ride: 0, dmg: q0(w) ? c.dmg : 0 }); c.y += .01; },
  /* The chase. You can only hit them where they can be caught: in the alleys, on the train, at the stop, and up the tower. */
  thief(w, q, p, ev) {
    const c = champOf(w), r = q.run, W = WAYS[r.way], n = W[r.i], d = hypot(p.x - c.x, p.z - c.z), near = p.st !== 'dead' && d < THIEF.near && abs(p.y - c.y) < 5; r.t += DT; c.lives = max(c.lives, 2);
    const fair = r.way === 2 || r.way === 1 && r.i > 0 || inTown(c) && c.grounded; if (!fair || r.safe > 0) c.inv = max(c.inv, .06); if (r.safe > 0) r.safe -= DT;
    if (fair && !(r.safe > 0) && c.hurtT > 0 && c.hurtBy === 0) { this.caught(w, q, c, r, ev); return; }
    if (c.y < -9 || c.st === 'dead') { const [x, y, z] = this.spotOf(w, n); Object.assign(c, { x, y, z, st: 'free', grounded: true, flyT: 0, vx: 0, vy: 0, vz: 0, dmg: 0, inv: .5 }); r.st = 'stand'; r.t = 0; }
    const go = i => { r.i = i; const m = W[i], [x, y, z] = this.spotOf(w, m); r.t = 0; if (m.c) r.st = 'run'; else { r.st = 'air'; this.leapTo(w, c, x, y, z); ev('hop', { x: c.x, y: c.y, z: c.z }); } };
    if (r.st === 'run') { const [x, y, z] = this.spotOf(w, n); if (hypot(x - c.x, z - c.z) < .45 && c.grounded) { r.st = n.end ? 'end' : 'stand'; r.t = 0; } else if (r.t > 5) this.leapTo(w, c, x, y, z), r.t = 0; }
    else if (r.st === 'air') { if (c.grounded && c.st === 'free' && r.t > .3) { r.st = n.end ? 'end' : 'stand'; r.t = 0; } else if (r.t > 4) { r.st = 'stand'; r.t = 0; } }
    else if (r.st === 'stand') {
      if (n.last) return; if (n.look && !(near && r.t > THIEF.look)) return; const to = n.to ?? r.i + 1; if (r.way === 1 && !r.i) { if (q.train.st !== 'wait') return; } go(to);
    } else if (r.st === 'end') {
      if (n.ride) { if (q.train.st === 'there' && r.t > .4) go(r.i + 1); return; } r.near = near && d < 5 ? (r.near || 0) + DT : r.near || 0; if (n.back && r.near > THIEF.tired) { r.near = 0; r.safe = .9; go(n.back); }
    }
    /* firecrackers behind them while you are on their heels */
    if ((r.bang -= DT) < 0 && ['run', 'air'].includes(r.st) && d < 13 && d > 3 && c.grounded) { r.bang = THIEF.bang; q.bangs.push({ x: c.x, y: c.y, z: c.z, t: 0 }); ev('drop', { x: c.x, y: c.y, z: c.z }); }
  },
  /* Got them: they wriggle free, but that is one catch, and the next part opens. */
  caught(w, q, c, r, ev) {
    ev('caught', { x: c.x, y: c.y, z: c.z, n: q.n }); Object.assign(c, { hurtT: 0, ripT: 0, st: 'free', inv: 1.2 }); r.near = 0; r.safe = 1.2;
    if (r.way === 2) { const up = min(r.i + 1, WAYS[2].length - 1), [x, y, z] = this.spotOf(w, WAYS[2][up]); c.dmg = min(60, c.dmg); r.i = up; r.st = 'air'; r.t = 0; this.leapTo(w, c, x, y, z); return; } // up the tower they always get away, to their master on the roof
    c.dmg = 0; q.n++; q.leg = q.n; r.way = q.n; r.i = 0; r.st = 'air'; r.t = 0; for (const e of w.f) if (e.id && !e.champ && e.post === ISLE[q.n === 1 ? 'town' : 'station']) e.lives = min(e.lives, 1);
    if (q.n === 1) { q.train.st = 'come'; q.train.t = -1; } else for (const k of SIGNS) at(w, k).state = 'safe';
    const [x, y, z] = this.spotOf(w, WAYS[q.n][0]); this.leapTo(w, c, x, y, z, .8); this.arm(w.f[0]);
  },
  bang(w, q, p, ev) {
    if (q.leg > 3 && !w.over && p.st !== 'dead' && champOf(w).st !== 'dead' && (q.bangT -= DT) < 0) { q.bangT = 6.5; const a = w.rng() * 6.28; for (let i = 0; i < 3; i++) { const T = at(w, 'top'), x = max(T.x - 7, min(T.x + 7, p.x + sin(a + i * 2.09) * 2)), z = max(T.z - 7, min(T.z + 7, p.z + cos(a + i * 2.09) * 2)); q.bangs.push({ x, y: TOP, z, t: -i * .14 }); } ev('drop', { x: p.x, y: TOP, z: p.z }); }
    for (const b of q.bangs) { b.t += DT; if (b.t < POP.fuse || b.done) continue; b.done = 1; ev('pop', { x: b.x, y: b.y, z: b.z }); if (p.st !== 'dead' && hypot(p.x - b.x, p.z - b.z) < POP.r && p.y < b.y + POP.high && p.y > b.y - 1) trapHit(w, p, POP.hit, atan2(p.x - b.x, p.z - b.z), 'bang'); } q.bangs = q.bangs.filter(b => !b.done);
  },
  express(w, q, p, ev) {
    const e = q.ex; if (e.st === 'off') { if (w.over || p.st === 'dead' || abs(p.z - VIADUCT.z) > 13 || p.y > 14 || (q.exT -= DT) > 0) return; e.st = 'warn'; e.t = 0; e.dir = -e.dir; e.x = VIADUCT.x - e.dir * (VIADUCT.hx + 40); e.hit.clear(); ev('bells', { x: p.x, y: VIADUCT.y, z: VIADUCT.z }); return; }
    e.t += DT; if (e.st === 'warn') { if (e.t > EXPRESS.warn) { e.st = 'go'; e.t = 0; ev('express', { x: p.x, y: VIADUCT.y, z: VIADUCT.z }); } return; } e.x += e.dir * EXPRESS.speed * DT;
    for (const f of w.f) if (f.st !== 'dead' && !f.champ && !e.hit.has(f.id) && abs(f.z - VIADUCT.z) < EXPRESS.wide + .3 && f.y < VIADUCT.y + EXPRESS.high && f.y > VIADUCT.y - 1.5) { const u = (e.x - f.x) * e.dir; if (u > -.5 && u < EXPRESS.len && trapHit(w, f, EXPRESS.hit, atan2(e.dir, f.z > VIADUCT.z ? .5 : -.5), 'train')) e.hit.add(f.id); }
    if ((e.x - VIADUCT.x) * e.dir > VIADUCT.hx + 40 + EXPRESS.len) { e.st = 'off'; q.exT = EXPRESS.every; }
  },
  lift(w, q) { const I = at(w, 'lift'), was = I.y; q.liftT += DT; const u = .5 - .5 * cos(q.liftT / LIFT.time * 2 * PI), k = max(0, min(1, (u - .12) / .76)); I.y = LIFT.lo + (LIFT.hi - LIFT.lo) * k; for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - was) < .3 && margin(I, f.x, f.z) > -.05) f.y = I.y; },
  /* The night train: pulls in, waits for you, carries everyone on its roof, and goes back for you if you fall. */
  train(w, q, p, ev) {
    const t = q.train, cars = [0, 1, 2].map(n => at(w, 'car' + n)); if (t.st === 'none') return; const was = t.x; t.t += DT; const c = champOf(w), aboard = f => f.st !== 'dead' && f.ride;
    for (const f of w.f) { if (f.st === 'dead') { f.ride = 0; continue; } if (f.grounded) { const I = isleAt(w, f.x, f.z, f.y); f.ride = I?.car !== undefined && abs(f.y - I.y) < .4 ? 1 : 0; } else if (f.y < TRAIN.y - 1.2 || f.flyT) f.ride = 0; }
    if (t.st === 'come') { const u = max(0, min(1, t.t / TRAIN.come)); t.x = TRAIN.from + (1 - u) ** 2 * 60; if (t.t > 0 && !t.said) { t.said = 1; ev('pull', { x: TRAIN.from, y: TRAIN.y, z: TRAIN.z }); } if (u >= 1) { t.st = 'wait'; t.t = 0; t.said = 0; } }
    else if (t.st === 'wait') { if (!(aboard(p) && (q.n > 1 || c.ride))) t.t = 0; if (t.t > TRAIN.wait) { t.st = 'go'; t.t = 0; t.off = 0; t.hit.clear(); ev('depart', { x: t.x, y: TRAIN.y, z: TRAIN.z }); } }
    else if (t.st === 'go') { const v = TRAIN.speed * min(1, .15 + t.t / 1.2, .15 + (t.x - TRAIN.to) / 5); t.x = max(TRAIN.to, t.x - v * DT); if (t.x <= TRAIN.to + .02) { t.st = 'there'; t.t = 0; ev('arrive', { x: t.x, y: TRAIN.y, z: TRAIN.z }); }
      if (p.st === 'dead') this.again(w, q, t, c); }
    else if (t.st === 'there') { if (p.st === 'dead' && w.isles[q.check].key === 'station') this.again(w, q, t, c); }
    const dx = t.x - was; cars.forEach((I, n) => { I.x = t.x + (n - 1) * TRAIN.car; I.state = t.st === 'come' && t.t < TRAIN.come * .6 ? 'gone' : 'safe'; }); for (const f of w.f) if (f.ride) f.x += dx;
    if (t.st === 'go') TRAIN.boards.forEach(([x, kind], n) => { for (const f of w.f) { const k = n * 20 + f.id; if (f.champ || f.st === 'dead' || !f.ride || t.hit.has(k) || abs(f.x - x) > .55) continue; const h = f.y - TRAIN.y; if (kind === 'low' ? h < 1 : h > .55) { t.hit.add(k); if (trapHit(w, f, TRAIN.hit, PI / 2, 'board')) ev('board', { x, y: TRAIN.y + 1, z: TRAIN.z }); } } });
  },
  again(w, q, t, c) { Object.assign(t, { st: 'come', t: 0, x: TRAIN.from + 60 }); if (q.n !== 1) return; const S = at(w, 'station'), r = q.run; r.i = 0; r.st = 'stand'; r.t = 0; Object.assign(c, { x: S.x - 5, y: S.y, z: S.z + .6, st: 'free', flyT: 0, vx: 0, vy: 0, vz: 0, grounded: true, ride: 0, dmg: 0 }); },
  /* Rivals wait at their posts until you come close. The thief runs. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 };
    if (f.champ && q.leg < 4) { const r = q.run; if (r.st === 'run' && f.st === 'free') { const [x, , z] = this.spotOf(w, WAYS[r.way][r.i]), l = hypot(x - f.x, z - f.z) || 1; return { ...stay, mx: (x - f.x) / l * THIEF.pace, mz: (z - f.z) / l * THIEF.pace }; } if (f.st === 'free' && f.grounded) f.yaw = atan2(p.x - f.x, p.z - f.z); return stay; }
    if (p.st === 'dead') return f.grounded ? stay : null; const d = hypot(p.x - f.x, p.z - f.z), maze = I.key === 'town', mine = f.champ || (maze ? d < 10 && abs(p.y - f.y) < 3 && !this.walled(w, f, p) : margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9);
    if (!a.awake) { if (mine || f.hurtT > 0) { a.awake = 1; a.wait = .5; } else return stay; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const l = hypot(f.x - I.x, f.z - I.z) || 1; if (!maze && margin(I, f.x, f.z) < 1) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    return null;
  },
};
const q0 = w => w.quest.n >= 2;
export { stars } from './brazil.js';
/* The treasure preview's short cut: on the roof before the alleys, with the stun gun a few steps away and the thief just ahead. */
export function skip(w) { const b = at(w, 'b2'), p = w.f[0], c = champOf(w), q = w.quest; q.at = 4; q.check = ISLE.b1; Object.assign(p, { x: b.x - 1.5, y: b.y, z: b.z - 1, yaw: .4, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); Object.assign(q.run, { way: 0, i: 5, st: 'stand', t: 0 }); for (const f of w.f) if (f.post === ISLE.b2) { f.st = 'dead'; f.lives = 0; } const [x, z] = cell(1, 1); Object.assign(c, { x, y: TOWN.y, z, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); }
