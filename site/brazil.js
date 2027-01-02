// Brazil, the first World Tour stage: the rules only. No drawing, no sound, no browser calls. carnival.js draws it.
// Journey, drum, journey, drum, journey, drum, champion. Each drum has a golden sun above it that only a bounce can reach.
import { POSTS } from './posts.js';
import { HUNT, SETS } from './treasures.js';
import { DT, margin, groundAt, isleAt, trapHit, boost, ko, saved, armUp, champOf, crewAt, SHARP } from './sim.js';
const { hypot, atan2, sin, cos, sqrt, min, max, abs, PI, floor } = Math, wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
/* Every number here is a first guess, to be tuned with real players.
   low, high: how far a drum throws you, plain and with Jump pressed as you land (early, late: the seconds that count). hits: a plain hit cracks a sun once, a timed one twice. */
export const DRUM = { r: 2.9, h: 1, low: 5.3, high: 6.4, early: .32, late: .13, near: 3 }, SUN = { hits: 3, up: 8.2, r: 1.6, reach: 3.2 };
/* While a drum still has its sun you go straight up [owner, Dec 30, 2026: a running jump used to throw you off the front]. With the stick still you drift to the middle; pushing it walks you off slowly. */
const UP = { walk: 1.3, home: 1.6 };
function upright(f, d, inp) { const v = hypot(f.vx, f.vz), m = hypot(inp?.mx || 0, inp?.mz || 0); if (m < .25) { f.vx = (d.x - f.x) * UP.home; f.vz = (d.z - f.z) * UP.home; } else if (v > UP.walk) { f.vx *= UP.walk / v; f.vz *= UP.walk / v; } }
/* The confetti cannons: they turn after you, hiss for `fuse` seconds without turning, then fire straight across, low enough to bounce over. */
export const GUN = { aim: 2, fuse: 1.45, blow: .3, rest: 2.6, turn: 1.9, reach: 17, half: 1.25, high: 3.3, hit: { dmg: 6, kb: 12, gr: .025, lift: .6 } };
export const ROCK = { every: 1.5, fall: 1.15, r: 1, hit: { dmg: 7, kb: 6, gr: .03, lift: .9 } };
export const CAR = { speed: 3.7, wait: 1.6 }, FLOAT = { come: 3, wait: 1.4, speed: 6.6 }, GLIDE = 2.6, HOME = 4.5;
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the town: # is a house, letters are roofs you can climb, dots are alleys ---------- */
export const CELL = 2.6, TOWN = { x: 48, y: 6, z: 6, wall: 5.2, roofs: { a: 2.7, b: 5.5, c: 8.4, d: 11.3 }, plan: [ // the first row is the side you arrive on
  '###...###',
  '#.......#',
  '#.#####.#',
  '#.#o..#.#',
  '#.###.#.#',
  'a.....#..',
  'bcd####w#'] };
export const cell = (i, j) => [TOWN.x + (i - 4) * CELL, TOWN.z + (j - 3) * CELL];
export const townAt = c => { for (let j = 0; j < 7; j++) { const i = TOWN.plan[j].indexOf(c); if (i >= 0) return cell(i, j); } };

/* The carnival stall in the town's dead end [owner, Dec 29, 2026: a secret in every country]. Three lamps over its shut door blink four beats, over and over; the three drums in the floor before it, played in that order, open it.
   drums: from the way in to the door. tune: which drum, beat by beat; never the order you would run over them. idle: how long before your beats are forgotten. */
export const BAND = { i: 2, j: 3, drums: [[5, 3], [4, 3], [3, 3]], tune: [1, 0, 1, 2], r: 1, hop: 2, gap: .62, lit: .4, rest: 1.7, idle: 6, open: 1.2 };

export const PEAK = 36, ISLE = {}; // ISLE: name to number
const ring = (deg, d) => [sin(deg * PI / 180) * d, cos(deg * PI / 180) * d];
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; };
  put('peak', 'The Peak', 0, PEAK, 0, { r: 9 }); put('beach', 'The Beach', 26, 0, -56, { r: 9 });
  put('s1', 'Stepping stone', 26, 1.2, -41.2, { r: 2.5 }); put('s2', 'Stepping stone', 32, 2.4, -33, { r: 3.4 }); put('drum1', 'First Drum', 46, 3, -25, { r: 8.5 });
  put('town', 'The Town', TOWN.x, TOWN.y, TOWN.z, { hx: 4.5 * CELL + .3, hz: 3.5 * CELL + .3 }); put('drum2', 'Second Drum', 25, 11.5, 23, { r: 8.5 });
  for (let k = 0; k < 5; k++) { const [x, z] = ring(45 + k * 38, k > 3 ? 11.4 : 11); put('l' + (k + 1), k > 3 ? 'Cable Car' : 'The Climb', x, 14 + k * 2.4, z, { r: k > 3 ? 3.1 : 2.6 }); }
  put('drum3', 'Third Drum', -3, 24, -48, { r: 8.5 });
  put('cove', 'Hidden Cove', 13.4, -2, -64.4, { r: 2 }); { const [x, z] = ring(240, 11); put('nook', 'Hidden Nook', x, 21, z, { r: 1.9 }); }
  const s = I[ISLE.l5], q = I[ISLE.drum3]; put('car', 'Cable Car', s.x, s.y, s.z - 6.4, { hx: 2.2, hz: 3, thick: .8, moves: 1, a: [s.x, s.y, s.z - 6.4], b: [q.x, q.y, q.z + q.r + 3.3] });
  put('float', 'Carnival Float', q.x + q.r + 3, -40, q.z, { hx: 2.7, hz: 3.8, thick: 1.4, moves: 1, state: 'gone', a: [q.x + q.r + 3, q.y, q.z], b: [12, PEAK, 0] });
  put('rock', 'The Peak', 0, PEAK - 1.1, 0, { r: 6.4, thick: 60, wall: 1 });
  for (let n = 0; n < 3; n++) { const D = I[ISLE['drum' + (n + 1)]]; put('d' + n, 'Drum', D.x, D.y + DRUM.h, D.z, { r: DRUM.r, thick: DRUM.h, drum: n }); }
  for (const [n, deg] of [[1, 20], [2, 75], [2, 255]]) { const D = I[ISLE['drum' + (n + 1)]], [x, z] = ring(deg, 7); I.push(isle('Cannon', D.x + x, D.y + 1.1, D.z + z, { r: .85, thick: 1.1, wall: 1, gun: n })); }
  TOWN.plan.forEach((row, j) => { for (const m of row.matchAll(/#+|[abcd]/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j), h = TOWN.roofs[m[0]] || TOWN.wall; I.push(isle('The Rooftops', x, TOWN.y + h, z, { hx: n * CELL / 2, hz: CELL / 2, thick: h, wall: TOWN.roofs[m[0]] ? 0 : 1, house: 1, roof: TOWN.roofs[m[0]] ? m[0] : '' })); } });
  return { isles: I, pads: [] };
}
const TOP = TOWN.y + TOWN.wall;
/* The kick dancers: all feet, low sweeps, and a roll out of the way instead of a block. */
/* The first stop is where people learn the game [owner, Jan 1, 2027: too hard for level one]: everybody but Vento hits softer, waits longer between attacks, and of the crowd one comes at a time. */
const MILD = { mild: .62, quick: 1.45 }, C = Object.fromEntries(Object.entries(crewAt(0)).map(([k, c]) => [k, { ...c, ...MILD }])), DANCE = dodge => ({ style: 'juno', ways: { dodge, block: 0, low: dodge > .3 ? .6 : .3 } });
/* Who stands where. post: the island they guard. The champion is always last. */
export const RIVALS = [
  // Many weak ones first, then fewer who can fight, a quick breather on the climb, one tough guard, then Vento [owner, Dec 31, 2026]. Two lives on the first drum: when one goes, another drops in, never more than three at once.
  // The first stop teaches the game: footballers go down at once, the carnival crew comes in a crowd, the kick dancers sweep and roll away, and the chief swings a hammer.
  { post: 's2', foe: 'ball', ...C.weak }, { post: 'drum1', foe: 'party', ...C.weak, lives: 2 }, { post: 'drum1', foe: 'party2', ...C.weak, lives: 2 }, { post: 'drum1', foe: 'party3', ...C.weak, lives: 2 },
  { post: 'town', at: [3, 5], foe: 'kick', ...C.easy, ...DANCE(.15) }, { post: 'town', at: [7, 4], foe: 'kick2', ...C.easy, ...DANCE(.15) }, { post: 'drum2', foe: 'kick', ...C.fighter, ...DANCE(.35) }, { post: 'drum2', foe: 'master', ...C.fighter, ...DANCE(.35) },
  { post: 'l3', foe: 'ball2', ...C.weak }, { post: 'car', foe: 'ball', ...C.weak }, { post: 'drum3', foe: 'chief', ...C.guard },
  { post: 'peak', bot: 'normal', lives: 2, tough: 1.1, zeal: 1.4, quick: 1, ways: { ...SHARP, react: .16 }, champion: true, boss: 'vento' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]], ground = (w, f) => isleAt(w, f.x, f.z, f.y), overDrum = (w, f, n, k = 0) => { const d = at(w, 'd' + n); return hypot(f.x - d.x, f.z - d.z) < d.r + k && f.y > d.y - .6; };
/* The way through, in order, for the marker. */
const LEGS = [['s1', 's2', 'drum1'], ['town', 'roof', 'drum2'], ['l1', 'l2', 'l3', 'l4', 'l5', 'car', 'drum3'], ['float', 'peak']];
export const LINES = ['Reach the first drum', 'Get through the town and up to the high roof', 'Climb the peak and ride the cable car', 'Ride the carnival float'];

export const BRAZIL = {
  name: 'brazil', posts: POSTS.brazil, layout, blade: '',
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), [ox, oz] = townAt('o'), [wx, wz] = townAt('w'), D = n => at(w, 'drum' + n), q = w.quest = { t: 0, n: 0, suns: [SUN.hits, SUN.hits, SUN.hits], check: ISLE.beach, leg: 0, way: 0, coins: [c('cove', at(w, 'cove').x, at(w, 'cove').z, -2), c('maze', ox, oz, TOWN.y), c('nook', at(w, 'nook').x, at(w, 'nook').z, 21)], rocks: [], rockT: .6, rockN: 0, car: { k: 0, to: 0, t: 0 }, float: { on: 0, t: 0, k: 0 }, lost: 0, last: -9,
      guns: w.isles.filter(i => i.gun).map((i, k) => ({ n: i.gun, x: i.x, y: i.y, z: i.z, a: atan2(at(w, 'd' + i.gun).x - i.x, at(w, 'd' + i.gun).z - i.z), t: k === 2 ? -GUN.aim : 0, st: 'aim', hit: new Set() })) };
    q.shop = null; if (HUNT.on) { const [x, z] = cell(BAND.i, BAND.j), H = CELL / 2, S = w.isles.findIndex(I => I.house && abs(I.x - x) < .1 && abs(I.z - z) < .1); q.shop = { x, y: TOWN.y, z, cell: CELL, isle: S, t: 0, open: 0, got: 0, since: 9, clock: 0, beat: -1, lit: -1, flash: -1, last: -1 }; w.isles.push(isle('The Rooftops', x - H + .12, TOP, z, { hx: .12, hz: H, thick: TOWN.wall, wall: 1, house: 1, roof: '' })); // the wall behind the stall stays when the door opens
      Object.assign(q.coins[1], { x: x - .1, z, shut: 1 }); q.coins.forEach((c, i) => { c.key = SETS.br.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = q.shop.open = 9; w.isles[S].thick = .5; } }
    /* boosters: throw you to `to`, or straight up when there is none. need: how many suns must be broken. */
    const pad = (x, y, z, to, need, o) => ({ x, y, z, to, need, ...o }), edge = (n, k, side = 6.4) => { const A = D(n), B = at(w, k), a = atan2(B.x - A.x, B.z - A.z); return [A.x + sin(a) * side, A.y, A.z + cos(a) * side]; }, [ex, ez] = cell(5.6, 1);
    q.pads = [pad(...edge(1, 'town'), [TOWN.x, TOWN.y, TOWN.z - 2.6 * CELL], 1, { goal: 1 }), pad(...edge(2, 'l1'), [at(w, 'l1').x, at(w, 'l1').y, at(w, 'l1').z], 2, { goal: 2 }), pad(ex, TOWN.y, ez, null, 0, { up: 22 })];
    const item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; }; q.item = item;
    item('power', 'wings', wx, TOWN.y, wz); item('weapon', 'sword', D(1).x - 6, D(1).y, D(1).z + 1.5); item('weapon', 'gun', D(2).x + 6, D(2).y, D(2).z - 1.5); item('weapon', 'hammer', D(3).x - 5, D(3).y, D(3).z + 4);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'beach'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.champ = c.champion ? 1 : 0; f.arms = c.weapon; const [x, z] = c.at ? cell(...c.at) : this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; const B = at(w, 'beach'); f.yaw = f.champ ? atan2(B.x, B.z) : c.post.startsWith('l') ? atan2(x, z) - 1.6 : PI; if (c.weapon) { f.weapon = c.weapon; f.uses = 99; }
  },
  arm(f) { if (this.blade) armUp(f, this.blade); },
  spot(w, f, k) { const I = w.isles[f.post]; if (I.hx) return [I.x, I.z]; if (I.r < 5) return [I.x, I.z]; const a = k * 2.1 + 1, d = f.champ ? 0 : 5.4; return [I.x + sin(a) * d, I.z + cos(a) * d]; },
  open(w) { return [w.isles[w.quest.check]]; },
  /* A heart is gone: back to the last main island you reached. A rival drops in at their own post. */
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id + floor(w.t)); else if (q.check === ISLE.beach) z -= 4; else if (q.check === ISLE.town) z -= 2.6 * CELL; else if (I.key?.startsWith('drum')) { const a = I.key === 'drum1' ? PI + 1 : I.key === 'drum2' ? 1.3 : 0; x += sin(a) * 6; z += cos(a) * 6; } else if (q.check === ISLE.peak) x += 6;
    place(f, x, I.y + 4.4, z); f.grounded = false; if (!f.id) { this.arm(f); const t = this.target(w); f.yaw = atan2(t.x - x, t.z - z); } else { f.yaw = atan2(-x + I.x, -z + I.z); if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A house stands between two fighters. */
  walled(w, a, b) {
    if (a.y > TOP - .5 && b.y > TOP - .5 || abs(a.x - TOWN.x) > 14 || abs(a.z - TOWN.z) > 12) return false; const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if (h.house && a.y < h.y - .6 && b.y < h.y - .6) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y) { return w.isles.some(h => (h.house || h.gun) && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > -.5) || w.quest.pads.some(p => hypot(p.x - x, p.z - z) < 1.8); },
  /* What to do next: a point for the marker and a short line. */
  target(w) {
    const q = w.quest, p = w.f[0]; if (q.leg > 3 || q.float.done) return { x: 0, y: PEAK + 2.6, z: 0, say: 'Beat Vento' }; const [leg, way] = q.pos && q.pos[0] * 9 + q.pos[1] < q.leg * 9 + q.way ? q.pos : [q.leg, q.way], k = LEGS[leg][way], line = LINES[leg];
    if (!k) { const d = at(w, 'd' + leg); return { x: d.x, y: d.y + SUN.up + 2, z: d.z, say: 'Hit the sun! Bounce on the drum, then press Attack', sun: 1 }; }
    const b = q.pads.find(b => b.goal === leg && q.n >= b.need); if (b && !way && abs(p.y - b.y) < 6 && hypot(p.x - b.x, p.z - b.z) < 22) return { x: b.x, y: b.y + 2.4, z: b.z, say: 'Step on the booster' };
    if (k === 'roof') { const [x, z] = townAt('d'); return { x, y: TOWN.y + TOWN.roofs.d + 2.4, z, say: line }; } const I = at(w, k); return { x: I.x, y: (k === 'float' && !q.float.on ? at(w, 'drum3').y : I.y) + 2.6, z: I.z, say: k === 'drum2' ? 'Glide across to the second drum' : k === 'car' ? 'Hop on the cable car' : k === 'float' ? 'Hop on the carnival float' : line };
  },
  step(w, inputs) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT; const up = p.st !== 'dead', here = up ? ground(w, p) : null, stood = up && p.grounded && here && abs(p.y - here.y) < .3;
    this.carry(w, q, p, here, stood, ev);
    /* how far you have got */
    if (stood) {
      const key = here.drum !== undefined ? 'drum' + (here.drum + 1) : here.roof === 'd' ? 'roof' : here.key, L = LEGS[q.leg] || [], i = L.indexOf(key); { const a = here.house && !(here.roof === 'd') ? 'town' : key, l = LEGS.findIndex(e => e.includes(a)), n = l < 0 ? -1 : LEGS[l].indexOf(a) + 1; if (a === 'beach') q.pos = [0, 0]; else if (l >= 0) q.pos = n >= LEGS[l].length && l < q.n ? [l + 1, 0] : [l, n]; } // where you stand on the way, in case you dropped back
      if (i >= q.way) { q.way = i + 1; if (q.leg === 3 && key === 'peak') { q.float.done = 1; q.leg = 4; ev('champion', { id: champOf(w).id }); } }
      const K = ISLE[key], order = ['beach', 'drum1', 'town', 'drum2', 'l1', 'drum3', 'peak']; if (order.includes(key) && order.indexOf(key) > order.indexOf(w.isles[q.check].key)) { q.check = K; ev('checkpoint', { isle: K }); }
      if (here.key === 'town' || here.house) q.town = 1;
    }
    if (q.shop) this.band(w, q, p, ev); for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    /* boosters */
    for (const b of q.pads) for (const f of w.f) if (!f.bot && q.n >= b.need && f.grounded && f.st === 'free' && abs(f.y - b.y) < .3 && hypot(f.x - b.x, f.z - b.z) < 1.05) this.launch(w, f, b, ev); else if (!f.bot && hypot(f.x - b.x, f.z - b.z) > 1.6) b.idle = 0;
    this.drums(w, q, inputs, ev); this.cannons(w, q, p, ev); this.rocks(w, q, p, here, ev);
    /* leaving the peak in the last fight is a fall, even with a ledge below: otherwise the fight could never end */
    const champ = champOf(w); if (q.leg > 3 && !w.over) for (const f of [p, champ]) if (f.st !== 'dead' && f.y < PEAK - 5 && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); } if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* The stall: it plays its beats until you answer, then waits for you. Landing on the drum you just played changes nothing; a wrong one starts you again, from as much of the tune as still fits. */
  band(w, q, p, ev) {
    const s = q.shop, T = BAND.tune, at_ = n => cell(...BAND.drums[n]); if (s.t) { s.t += DT; s.lit = s.flash = -1; if (s.t >= BAND.open && !s.open) { s.open = 1; w.isles[s.isle].thick = .5; delete q.coins[1].shut; ev('shopOpen', { x: s.x + CELL / 2, y: s.y + 1.2, z: s.z }); } return; }
    s.since += DT; if (s.since > .35) s.flash = -1; if (s.since > BAND.idle) { s.got = 0; s.last = -1; }
    if (s.since > BAND.idle || !s.got && s.since > 1.4) { s.clock += DT; const all = T.length * BAND.gap + BAND.rest, u = s.clock % all, b = floor(u / BAND.gap); s.lit = b < T.length && u % BAND.gap < BAND.lit ? T[b] : -1; if (b !== s.beat) { s.beat = b; if (b < T.length) ev('lamp', { n: T[b], x: s.x + CELL / 2, y: s.y + 3, z: s.z }); } } else { s.clock = T.length * BAND.gap + BAND.rest - .2; s.beat = T.length + 2; s.lit = -1; }
    if (p.st === 'dead' || !p.grounded || abs(p.y - s.y) > .2 || !['free', 'attack', 'dive', 'lag'].includes(p.st)) return; const n = BAND.drums.findIndex((d, k) => { const [x, z] = at_(k); return hypot(p.x - x, p.z - z) < BAND.r; }); if (n < 0) return;
    Object.assign(p, { vy: sqrt(2 * w.tune.gravity * BAND.hop), grounded: false, coyote: 0, air: 0 }); p.y += .02; const [x, z] = at_(n), before = s.got; s.since = 0; s.flash = n;
    if (n !== s.last || !s.got) { const had = [...T.slice(0, s.got), n]; let k = min(T.length, had.length); while (k && T.slice(0, k).join() !== had.slice(had.length - k).join()) k--; s.got = k; s.last = n; }
    ev('tap', { n, got: s.got, good: s.got > before, slip: s.got < before, x, y: s.y, z }); if (s.got === T.length) s.t = DT;
  },
  /* Hitting the door only rattles it, and the lamps start their beats again. */
  struck(w, f, m) {
    const s = w.quest.shop; if (!s || s.t || f.id || m.bolt || m.cast || f.hit.has('shop') || abs(f.y - s.y) > 2.4) return; const x = s.x + CELL / 2, dx = x - f.x, dz = s.z - f.z, d = hypot(dx, dz); if (d > m.reach + .5 || d > .4 && (sin(f.yaw) * dx + cos(f.yaw) * dz) / d < .45) return;
    f.hit.add('shop'); s.got = 0; s.last = -1; s.since = 9; s.clock = 0; s.beat = -1; w.events.push({ type: 'shopKnock', id: 0, x, y: s.y + 1.2, z: s.z });
  },
  launch(w, f, b, ev) {
    const G = w.tune.gravity; if (b.up) { Object.assign(f, { vx: 0, vz: 0, vy: sqrt(2 * G * b.up), grounded: false, thru: 1, inv: max(f.inv, .3) }); boost(w, f); f.glideT = HOME; }
    else { const [x, y, z] = b.to, d = hypot(x - f.x, z - f.z), T = max(1.5, min(2.1, d / 13)); Object.assign(f, { st: 'leap', t: 0, flyT: T + .1, thru: 1, move: null, grounded: false, vx: (x - f.x) / T, vz: (z - f.z) / T, vy: G * T / 2 + (y - f.y) / T, yaw: atan2(x - f.x, z - f.z), inv: max(f.inv, .3) }); boost(w, f); }
    f.y += .01; ev('spring', { id: f.id, x: b.x, y: b.y, z: b.z });
  },
  /* The cable car goes to and fro, and waits for you once you are at its stop; the float comes when all three suns are broken, and carries you once. */
  carry(w, q, p, here, stood, ev) {
    const go = (I, k) => { const e = k * k * (3 - 2 * k), to = I.a.map((v, i) => v + (I.b[i] - v) * e), d = [to[0] - I.x, to[1] - I.y, to[2] - I.z]; for (const f of w.f) if (f.st !== 'dead' && f.grounded && f.y > I.y - .3 && f.y < I.y + .3 && margin(I, f.x, f.z) > -.05) { f.x += d[0]; f.y += d[1]; f.z += d[2]; } for (const i of w.items) if (abs(i.y - I.y) < .3 && margin(I, i.x, i.z) > 0) { i.x += d[0]; i.y += d[1]; i.z += d[2]; } [I.x, I.y, I.z] = to; };
    const A = at(w, 'car'), c = q.car, L = hypot(A.b[0] - A.a[0], A.b[1] - A.a[1], A.b[2] - A.a[2]) / CAR.speed, rider = stood && here === A;
    if (q.n >= 2) { c.t += DT; const wait = c.k === 0 ? rider ? .8 : stood && here.key === 'l5' ? 1e9 : 3 : rider ? 3 : CAR.wait; if (c.t > wait && (c.k === c.to)) { c.to = 1 - c.to; c.t = 0; ev('car', { x: A.x, y: A.y, z: A.z }); } if (c.k !== c.to) { c.t = 0; c.k = c.to > c.k ? min(1, c.k + DT / L) : max(0, c.k - DT / L); go(A, c.k); } }
    const F = at(w, 'float'), f = q.float; if (q.n < 3) return; f.t += DT;
    if (!f.on) { F.state = 'safe'; const k = min(1, f.t / FLOAT.come), e = 1 - (1 - k) ** 3; F.x = F.a[0] + (1 - e) * 26; F.y = F.a[1] + (1 - e) * 9 - (k < 1 ? .0 : 0); F.z = F.a[2] - (1 - e) * 20; if (k >= 1) { [F.x, F.y, F.z] = F.a; f.on = 1; f.t = 0; } return; }
    const len = hypot(F.b[0] - F.a[0], F.b[1] - F.a[1], F.b[2] - F.a[2]) / FLOAT.speed, on = stood && here === F; if (f.on === 1) { f.t = on ? f.t : 0; if (f.t > FLOAT.wait) { f.on = 2; ev('float', {}); } }
    else if (f.on === 2) { f.k = min(1, f.k + DT / len); go(F, f.k); if (f.k >= 1) f.on = 3; else if (!on && (p.st === 'dead' || f.away > 2.5)) { f.on = 4; } f.away = on ? 0 : (f.away || 0) + DT; }
    else if (f.on === 4) { f.k = max(0, f.k - DT / len * 2); go(F, f.k); if (!f.k) { f.on = 1; f.t = f.away = 0; } } // you fell off: it goes back for you
  },
  drums(w, q, inputs, ev) {
    const G = w.tune.gravity;
    for (const f of w.f) {
      if (f.st === 'dead') continue; const n = [0, 1, 2].find(n => overDrum(w, f, n, .2)), inp = f.id ? null : inputs[0]; if (n === undefined) { f.bounce = 0; continue; } const d = at(w, 'd' + n), h = f.y - d.y; if (!f.id && f.bounce && !f.grounded && q.suns[n] > 0 && ['free', 'attack'].includes(f.st)) upright(f, d, inp);
      if (inp?.jump) { if (f.bounced !== undefined && w.t - f.bounced < DRUM.late && !f.power) { f.power = 1; f.vy = max(f.vy, sqrt(2 * G * DRUM.high) - G * (w.t - f.bounced)); inp.jump = 0; ev('timed', { id: f.id, n }); } else if (f.vy < -3 && h < DRUM.near && !f.grounded) { f.timed = w.t; inp.jump = 0; } }
      if (f.grounded && abs(h) < .1 && f.st === 'free') {
        const timed = f.id ? 0 : w.t - (f.timed ?? -9) < DRUM.early || f.buf === 'jump'; if (f.buf === 'jump') f.buf = ''; Object.assign(f, { vy: sqrt(2 * G * (timed ? DRUM.high : DRUM.low)), grounded: false, coyote: 0, bounced: w.t, power: timed ? 1 : 0, struck: 0, bounce: 1, air: 0, timed: -9 }); if (!f.id && q.suns[n] > 0) f.vx = f.vz = 0; f.y += .02; q.beat = w.t; ev('bounce', { id: f.id, n, x: f.x, y: d.y, z: f.z, timed }); if (timed) ev('timed', { id: f.id, n });
      }
      const sun = q.suns[n] > 0 ? d.y + SUN.up : 0; if (!sun) continue; const off = hypot(f.x - d.x, f.z - d.z); if (off < SUN.r && f.y > sun - SUN.r - 1.6) { f.y = min(f.y, sun - SUN.r - 1.6); f.vy = min(f.vy, 0); }
      if (!f.id && !f.struck && ['attack', 'dive'].includes(f.st) && f.armed && !f.grounded && hypot(off, sun - f.y - 1) < SUN.reach) {
        f.struck = 1; q.suns[n] = max(0, q.suns[n] - (f.power ? 2 : 1)); f.vy = min(f.vy, 1); ev('crack', { id: 0, n, left: q.suns[n], x: d.x, y: sun, z: d.z, two: f.power });
        if (!q.suns[n]) { q.n++; q.leg = n + 1; q.way = 0; ev('sunBreak', { n, x: d.x, y: sun, z: d.z }); for (const e of w.f) if (e.id && e.post === ISLE['drum' + (n + 1)]) { e.lives = min(e.lives, 1); } const D = at(w, 'drum' + (n + 1)); q.item('power', n ? 'repair' : 'quick', D.x + 5.2, D.y, D.z - 2.6); this.arm(w.f[0]); }
      }
    }
  },
  cannons(w, q, p, ev) {
    for (const g of q.guns) {
      const I = at(w, 'drum' + (g.n + 1)), on = q.suns[g.n] > 0 && p.st !== 'dead' && hypot(p.x - I.x, p.z - I.z) < I.r + 1 && p.y > I.y - 1 && p.y < I.y + 12; if (!on && g.st === 'aim') { g.t = min(g.t, 0); continue; } g.t += DT;
      if (g.st === 'aim') { if (g.t > 0) { const to = wrap(atan2(p.x - g.x, p.z - g.z) - g.a), k = GUN.turn * DT; g.a += max(-k, min(k, to)); if (g.t > GUN.aim && abs(to) < .25) { g.st = 'fuse'; g.t = 0; ev('fuse', { x: g.x, y: g.y, z: g.z }); } } }
      else if (g.st === 'fuse') { if (g.t > GUN.fuse) { g.st = 'blow'; g.t = 0; g.hit.clear(); ev('cannon', { x: g.x, y: g.y, z: g.z, a: g.a }); } }
      else if (g.st === 'blow') { for (const f of w.f) { if (f.st === 'dead' || g.hit.has(f.id) || f.y < I.y - .5 || f.y > I.y + GUN.high) continue; const dx = f.x - g.x, dz = f.z - g.z, along = dx * sin(g.a) + dz * cos(g.a), across = dx * cos(g.a) - dz * sin(g.a); if (along > .2 && along < GUN.reach && abs(across) < GUN.half + .3 && trapHit(w, f, GUN.hit, g.a, 'cannon')) g.hit.add(f.id); } if (g.t > GUN.blow) { g.st = 'rest'; g.t = 0; } }
      else if (g.t > GUN.rest) { g.st = 'aim'; g.t = 0; }
    }
  },
  /* Rocks shake loose on the climb, by turns onto your ledge and the next. A ring on the ground shows where each will land. */
  rocks(w, q, p, here, ev) {
    if (p.st !== 'dead' && here && /^l[1234]$/.test(here.key || '') && p.y > here.y - 1 && (q.rockT -= DT) <= 0) { q.rockT = ROCK.every; const a = w.rng() * 6.3, d = w.rng() * .8, L = q.rockN % 2 ? w.isles[w.isles.indexOf(here) + 1] : here, mine = L === here, x = (mine ? p.x + p.vx * .3 : L.x) + sin(a) * d, z = (mine ? p.z + p.vz * .3 : L.z) + cos(a) * d; if (L.key === 'l5') q.rockN++; else if (margin(L, x, z) > .2) { q.rocks.push({ id: q.rockN++, x, y: L.y, z, t: ROCK.fall }); ev('rock', { x, y: L.y, z }); } }
    for (const o of q.rocks) if ((o.t -= DT) <= 0) { ev('rockDown', { x: o.x, y: o.y, z: o.z }); for (const f of w.f) { const dx = f.x - o.x, dz = f.z - o.z, d = hypot(dx, dz); if (d < ROCK.r + .3 && abs(f.y - o.y) < 1.8) trapHit(w, f, ROCK.hit, d > .1 ? atan2(dx, dz) : w.rng() * 6.3, 'stone'); } } if (q.rocks.some(o => o.t <= 0)) q.rocks = q.rocks.filter(o => o.t > 0);
  },
  /* Rivals wait at their posts until you come close, and those by a drum take turns to bounce up after you. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null;
    const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 }; if (p.st === 'dead') { a.up = false; return gone(f) ? null : stay; }
    const d = hypot(p.x - f.x, p.z - f.z), mine = I.r > 5 ? margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 11 : d < 10 && abs(p.y - f.y) < 4 && !this.walled(w, f, p); if (!a.awake) { if (f.champ ? q.leg > 3 : mine || f.hurtT > 0) { a.awake = 1; a.wait = .5; } else return stay; } if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const sx = f.x - I.x, sz = f.z - I.z; if (I.r > 5 && hypot(sx, sz) > I.r - 1.5) return { ...stay, mx: -sx / I.r, mz: -sz / I.r }; return stay; }
    const n = I.key === 'drum1' ? 0 : I.key === 'drum2' ? 1 : I.key === 'drum3' ? 2 : -1; if (n < 0 || f.st !== 'free' && !f.bounce) return null; const D = at(w, 'd' + n), dx = D.x - f.x, dz = D.z - f.z, l = hypot(dx, dz) || 1, busy = overDrum(w, p, n, 1.5) && w.t - q.beat < 2.5, turn = floor(w.t / 3.2 + f.id * .5) % 2 === 0;
    if (f.bounce && !f.grounded) { const e = abs(p.y - f.y) < 1.7 && d < 1.9, k = busy && turn ? [p.x - f.x, p.z - f.z] : [f.x - D.x || 1, f.z - D.z], m = hypot(...k) || 1, s = busy && turn ? min(1, m / 1.5) : 1; a.air = (a.air || 0) - DT; const hit = e && a.air <= 0 && f.noAtk <= 0 && p.inv <= 0; if (hit) a.air = f.bot === 'normal' ? .5 : .9; return { ...stay, mx: k[0] / m * s, mz: k[1] / m * s, light: hit ? 1 : 0, target: 0 }; }
    if (busy && turn && f.grounded && l > D.r - .5) return { ...stay, mx: dx / l, mz: dz / l, jump: l < D.r + 1.3 ? 1 : 0, target: 0 }; return null;
  },
};
const gone = f => !f.grounded;
/* Three stars: win; win with every heart left; find all three hidden coins. */
export const stars = w => [w.winner === 0, w.winner === 0 && w.f[0].falls === 0, w.winner === 0 && w.quest.coins.every(c => c.got)];
/* Straight to Vento, for a friend's time to beat: every sun is broken, nobody else is left, and you stand on the peak across from him. */
export function atBoss(w) { const q = w.quest, p = w.f[0], c = champOf(w), I = at(w, 'peak'); q.suns = [0, 0, 0]; q.n = q.leg = 3; q.way = LEGS[3].indexOf('peak'); q.pos = [3, q.way]; q.check = ISLE.peak; for (const f of w.f) if (f.id && f !== c && !f.pal) { f.st = 'dead'; f.lives = 0; } const a = Math.atan2(c.x - I.x, c.z - I.z) || 0, r = hypot(c.x - I.x, c.z - I.z) > 2 ? 3.2 : 6; Object.assign(p, { x: I.x - sin(a) * r, y: I.y, z: I.z - cos(a) * r, yaw: a, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); p.yaw = Math.atan2(c.x - p.x, c.z - p.z); }
/* The preview's short cut: in the back alley of the town, a few steps from the music, with nobody waiting there. */
export function skip(w) { const q = w.quest, p = w.f[0], [x, z] = cell(2, 5); q.suns[0] = 0; q.n = q.leg = 1; q.way = 1; q.check = ISLE.town; q.pos = [1, 1]; Object.assign(p, { x, y: TOWN.y, z, yaw: PI / 2, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); const [i, j] = cell(3, 5); for (const f of w.f) if (f.id && hypot(f.x - i, f.z - j) < 1) { f.st = 'dead'; f.lives = 0; } }
