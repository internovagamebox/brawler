// Nigeria, the second World Tour stage: the rules only. No drawing, no sound, no browser calls. party.js draws it.
// Journey, speaker, journey, speaker, journey, speaker, champion. Hit a speaker until every light is on; stop, and the lights go out one by one.
import { POSTS } from './posts.js';
import { crewAt, sharpAt, DT, margin, isleAt, groundAt, trapHit, ko, saved, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor } = Math;
/* Every number here is a first guess, to be tuned with real players.
   lights: how many each speaker needs. wait: seconds without a hit before they start going out, `fade` a second. */
export const SPEAKER = { lights: [8, 10, 12], wait: 2.4, fade: 1.6, reach: 1.7, thump: { r: 3.6, hit: { dmg: 2, kb: 6, gr: .01, lift: .5 } }, on: { r: 7.5, hit: { dmg: 6, kb: 13, gr: .02, lift: .8 } } };
/* Buses: one lane each way. The horn sounds and the lane turns red `horn` seconds before a bus drives on. You can ride on the roof. */
export const BUS = { speed: 15, every: 3.4, horn: 1.5, lane: 1.95, hx: 3, hz: 1.2, high: 2.8, hop: 1.3, from: 62, to: -48, hit: { dmg: 9, kb: 11, gr: .03, lift: .7 } };
/* The bass: the wall hums for `hum` seconds, then a ring runs out along the ground. Jump over it. */
export const BASS = { every: 4.6, top: 8, hum: 1.3, speed: 12, far: 17, high: .9, hit: { dmg: 4, kb: 10, gr: .015, lift: .35 }, soft: { dmg: 4, kb: 7, gr: .01, lift: .4 } };
export const SLAB = { hold: 1.5, away: 3.2 }, BAR = { rise: 2.2, bob: .75, turn: 1.7 };
/* The dark speaker beside the flyover (only when the treasures are on): too high for any jump from the road, near enough from the roof of a bus. */
export const AMP = { x: 12, y: 20.6, z: 6.4, r: 3, w: 1.3, high: 3, front: 5.75, rear: 4.1, lights: 8, hum: 2.8, buzz: 1.1, near: 30, open: 1.1, stop: { x: [-27, -13], speed: 4.5 } };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- the market: # is two shop containers high, a and b are boxes to climb, dots are alleys ---------- */
export const CELL = 2.6, MARKET = { x: 28, y: 3.6, z: -20, wall: 4.7, roofs: { a: 2.35 }, plan: [ // the first row is the side you arrive on
  '#..######',
  '#..a#...#',
  '#.###.#.#',
  '#.#...#.#',
  '#.#...#.w',
  '#.#...#.#',
  '#.##.##.#',
  '#.......#',
  '#########'] };
export const cell = (i, j) => [MARKET.x + (i - 4) * CELL, MARKET.z + (j - 4) * CELL];
export const ROAD = { y: 11, z: 14, hz: 4.2 }, TOP = 35, ISLE = {}; // ISLE: name to number
const PLAZA = cell(4, 4), WALL3 = [-24, -34.6], WALLT = [6, -1.2];
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; };
  put('stage', 'The Top Stage', 6, TOP, -8, { r: 9 }); put('park', 'The Bus Park', 0, 0, -58, { r: 9 }); put('s1', 'Stepping stone', 10, 1.2, -46, { r: 2.6 }); put('s2', 'Stepping stone', 19, 2.4, -40, { r: 3.6 });
  put('market', 'The Market', MARKET.x, MARKET.y, MARKET.z, { hx: 4.5 * CELL + .3, hz: 4.5 * CELL + .3 }); put('p1', 'Palm Island', 38, 9.6, 1.6, { r: 3.4 });
  put('rA', 'The Flyover', 34.25, ROAD.y, ROAD.z, { hx: 9.75, hz: ROAD.hz }); put('rB', 'The Flyover', 9.75, ROAD.y, ROAD.z, { hx: 9.75, hz: ROAD.hz }); put('toll', 'The Toll Gate', -16, ROAD.y, ROAD.z, { hx: 11, hz: 5.4 });
  put('b1', 'Broken Road', -20, 13.2, 3.2, { hx: 2.7, hz: 2.2, thick: .8 }); put('b2', 'Broken Road', -27.5, 15.4, -2.8, { hx: 2.7, hz: 2.2, thick: .8, slab: 1 }); put('b3', 'Broken Road', -24, 17.6, -10, { hx: 2.7, hz: 2.2, thick: .8 }); put('b4', 'Broken Road', -32, 19.8, -15.5, { hx: 2.7, hz: 2.2, thick: .8, slab: 1 });
  put('sound', 'The Speaker Wall', -24, 22, -28, { r: 9 }); for (let k = 0; k < 5; k++) { const d = 12 + k * 3, s = k % 2 ? 2.6 : -2.6; put('e' + (k + 1), 'Sound Bars', -24 + .832 * d - .555 * s, 24.2 + k * 2.4, -28 + .555 * d + .832 * s, { hx: 1.6, hz: 1.6, thick: 1, state: 'gone', bar: k + 1, moves: 1 }); I.at(-1).base = 24.2 + k * 2.4; }
  put('cove', 'Hidden Cove', -13, -2, -65.4, { r: 2 }); put('nook', 'Hidden Nook', -39.5, 18.4, -14, { r: 1.9 });
  I.push(isle('Speaker', PLAZA[0], MARKET.y + 2.7, PLAZA[1], { hx: .85, hz: .85, thick: 2.7, wall: 1, speaker: 0 }), isle('Speaker', -17, ROAD.y + 2.7, ROAD.z, { hx: .85, hz: .7, thick: 2.7, wall: 1, speaker: 1 }), isle('Speaker', WALL3[0], 22 + 6.8, WALL3[1], { hx: 3.6, hz: .9, thick: 6.8, wall: 1, speaker: 2 }), isle('Speaker', WALLT[0], TOP + 5.2, WALLT[1], { hx: 4.4, hz: .9, thick: 5.2, wall: 1 }));
  for (let k = 0; k < 2; k++) I.push(isle('Bus', 0, -60, ROAD.z, { hx: BUS.hx, hz: BUS.hz, thick: BUS.high, state: 'gone', bus: k, moves: 1 }));
  MARKET.plan.forEach((row, j) => { for (const m of row.matchAll(/#+|a/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j), h = m[0] === 'a' ? MARKET.roofs.a : MARKET.wall; I.push(isle('The Rooftops', x, MARKET.y + h, z, { hx: n * CELL / 2, hz: CELL / 2, thick: h, house: 1, low: m[0] === 'a' ? 1 : 0 })); } });
  return { isles: I, pads: [] };
}
/* Who stands where. post: the island they guard; off: where on it. The champion is always last.
   Nigeria is the crowd [owner, Jan 1, 2027]: the most people of any stop, nearly all of them weak. Footballers kick, dancers are quick and slip away, bouncers are slow and push hard. The chief's guard does not stand alone. */
const C = crewAt(2), BALL = { style: 'juno', ways: { follow: .5, low: .25 } }, MOVE = { style: 'sable', size: .92, ways: { dodge: .3, follow: .5 } }, DOOR = { style: 'rook', size: 1.08, ways: { block: .25, charge: .35, dodge: 0 } };
export const RIVALS = [
  { post: 's2', foe: 'ball', ...C.weak, ...BALL }, ...[[3, 3], [5, 3], [4, 5]].map((at, i) => ({ post: 'market', at, plaza: 1, foe: ['ball', 'ball2', 'dance'][i], ...C.weak, lives: 2, ...(i < 2 ? BALL : MOVE) })),
  { post: 'market', at: [1, 5], foe: 'dance2', ...C.weak, ...MOVE }, { post: 'market', at: [3, 7], foe: 'ball', ...C.weak, ...BALL }, { post: 'market', at: [6, 7], foe: 'ball2', ...C.weak, ...BALL },
  ...[[3, 4.4, 'door'], [-5, -4.4, 'door'], [-1, 4.4, 'dance'], [4, -4.4, 'ball'], [0, -4.4, 'dance2']].map(([x, z, foe]) => ({ post: 'toll', off: [x, z], foe, ...(foe === 'door' ? { ...C.easy, ...DOOR } : { ...C.weak, ...(foe[0] === 'b' ? BALL : MOVE) }) })),
  { post: 'b1', foe: 'ball', ...C.weak, ...BALL }, { post: 'b3', foe: 'dance', ...C.weak, ...MOVE },
  { post: 'sound', off: [-4.6, 3], foe: 'dance', ...C.weak, ...MOVE }, { post: 'sound', off: [4.6, 3], foe: 'dance2', ...C.weak, ...MOVE },
  { post: 'sound', foe: 'chief', ...C.guard, tough: 1, frail: 1.35, hp: 100, style: 'rook', size: 1.18, ways: { block: .5, counter: .15 } },
  { post: 'stage', bot: 'normal', lives: 2, tough: 1, zeal: 1.4, quick: .85, ways: sharpAt(2), champion: true, boss: 'zuma' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]], inPlaza = (x, z) => abs(x - PLAZA[0]) < 1.5 * CELL && abs(z - PLAZA[1]) < 1.5 * CELL, HOMES = ['market', 'toll', 'sound'];
/* The way through, in order, for the marker. */
const LEGS = [['s1', 's2', 'market', 'plaza'], ['p1', 'rA', 'rB', 'toll'], ['b1', 'b2', 'b3', 'b4', 'sound'], ['e1', 'e2', 'e3', 'e4', 'e5', 'stage']];
export const LINES = ['Reach the market', 'Cross the broken flyover', 'Climb the broken road', 'Climb the sound bars to the stage'];

export const NIGERIA = {
  name: 'nigeria', posts: POSTS.nigeria, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), [ox, oz] = cell(5, 1), [wx, wz] = cell(8, 4), P1 = at(w, 'p1'), px = PLAZA[0] + 2.4, pz = PLAZA[1] + 2.4;
    const q = w.quest = { t: 0, n: 0, leg: 0, way: 0, check: ISLE.park, lights: [0, 0, 0], idle: 9, coins: [c('cove', at(w, 'cove').x, at(w, 'cove').z, -2), c('maze', ox, oz, MARKET.y), c('nook', at(w, 'nook').x, at(w, 'nook').z, 18.4)],
      buses: [0, 1].map(k => ({ k, lane: k ? -1 : 1, dir: k ? 1 : -1, st: 'off', x: 0, t: 0, hit: new Set() })), busT: 1.2, busN: 0, waves: [], bassT: 2.6, hum: 0, slabs: ['b2', 'b4'].map(k => ({ k, t: 0, st: 'up', y: at(w, k).y })), barT: 0,
      pads: [{ x: px, y: MARKET.y, z: pz, to: [P1.x, P1.y, P1.z], need: 1, goal: 1 }] };
    q.shop = null; if (HUNT.on) { const A = AMP; w.isles.push(isle('The Old Speaker', A.x, A.y, A.z, { r: A.r, key: 'amp' })); const box = isle('Speaker', A.x, A.y + A.high, (A.front + A.rear) / 2, { hx: A.w, hz: (A.front - A.rear) / 2, thick: A.high, wall: 1 }); w.isles.push(box); q.shop = { ...A, most: A.lights, box, face: 0, t: 0, open: 0, lit: 0, idle: 9, hum: 1, buzz: 0 };
      Object.assign(q.coins[1], { x: A.x, y: A.y, z: A.front - .72, shut: 1 }); q.coins.forEach((c, i) => { c.key = SETS.ng.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { q.shop.t = 9; this.unlock(q); } }
    q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [sx, sz] = cell(4, 7); q.item('power', 'wings', wx, MARKET.y, wz); q.item('weapon', 'sword', sx, MARKET.y, sz); q.item('weapon', 'hammer', -8, ROAD.y, ROAD.z + 4.4); q.item('weapon', 'gun', -18, 22, -25);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'park'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.champ = c.champion ? 1 : 0; f.arms = c.weapon; f.plaza = c.plaza; f.off = c.off; f.cell = c.at; const [x, z] = this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; f.yaw = c.post === 'toll' || c.post === 'rB' ? PI / 2 : f.champ || c.post === 'sound' ? (f.champ ? PI : 0) : PI; if (c.weapon) { f.weapon = c.weapon; f.uses = 99; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.cell) return cell(...f.cell); if (f.off) return [I.x + f.off[0], I.z + f.off[1]]; if (I.key === 'toll') return [I.x + (k % 2 ? 3 : -5), I.z + (k % 2 ? 4.4 : -4.4)]; if (I.key === 'rB') return [I.x - 5, I.z - 3.2]; if (I.r < 5) return [I.x, I.z]; if (f.champ) return [I.x, I.z]; return [I.x + (k % 2 ? 4 : -4), I.z + 1]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id + floor(w.t)); else if (I.key === 'park') z -= 4; else if (I.key === 'market') [x, z] = q.n ? [PLAZA[0] - 2.4, PLAZA[1] + 2.4] : cell(1, 1); else if (I.key === 'toll') { x += 8.4; z += 4.4; } else if (I.key === 'sound') { x -= 3; z += 6; } else if (I.key === 'stage') { x -= 4; z -= 4.5; }
    place(f, x, I.y + 4.4, z); f.grounded = false; if (!f.id) { this.arm(f); const t = this.target(w); f.yaw = atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z); if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A container or a speaker stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.wall) && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y) { return w.isles.some(h => (h.house || h.wall) && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > -.5) || w.quest.pads.some(p => hypot(p.x - x, p.z - z) < 1.8); },
  /* What to do next: a point for the marker and a short line. */
  target(w) {
    const q = w.quest, p = w.f[0]; if (q.leg > 3) return { x: 6, y: TOP + 2.6, z: -8, say: 'Beat Zuma' }; const [leg, way] = q.pos && q.pos[0] * 9 + q.pos[1] < q.leg * 9 + q.way ? q.pos : [q.leg, q.way], k = LEGS[leg][way], line = LINES[leg], M = MARKET;
    if (!k || k === 'plaza') { const S = w.isles.find(i => i.speaker === leg); return { x: S.x, y: S.y + (leg === 2 ? -2 : 1.4), z: S.z, say: k ? 'Find the speaker in the market maze' : leg === 1 ? 'Hit the speaker to switch it on. Watch for buses' : leg === 2 ? 'Hit the speaker wall. Jump over the bass' : 'Hit the speaker to switch it on', speaker: 1 }; }
    const b = q.pads.find(b => b.goal === leg && q.n >= b.need); if (b && !way && abs(p.y - b.y) < 6 && hypot(p.x - b.x, p.z - b.z) < 22) return { x: b.x, y: b.y + 2.4, z: b.z, say: 'Step on the booster' };
    if (k === 'market') { const [x, z] = cell(1.5, 0); return { x, y: M.y + 2.6, z, say: line }; } const I = at(w, k); return { x: k === 'toll' ? I.x + 8 : k === 'rB' ? I.x + 7 : I.x, y: I.y + 2.6, z: I.z, say: line };
  },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT; this.traffic(w, q, p, ev); this.bars(w, q, ev);
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .3; this.slabs(w, q, stood && here, ev);
    if (stood) {
      const key = here.key === 'market' && inPlaza(p.x, p.z) ? 'plaza' : here.house ? 'market' : here.key, i = (LEGS[q.leg] || []).indexOf(key), l = LEGS.findIndex(e => e.includes(key)), n = l < 0 ? -1 : LEGS[l].indexOf(key) + 1; if (key === 'park') q.pos = [0, 0]; else if (l >= 0) q.pos = n >= LEGS[l].length && l < q.n ? [l + 1, 0] : [l, n]; // where you stand on the way, in case you dropped back
      if (i >= q.way) { q.way = i + 1; if (q.leg === 3 && key === 'stage') { q.leg = 4; q.bassT = 5; ev('champion', { id: champOf(w).id }); } }
      const order = ['park', 'market', 'p1', 'toll', 'sound', 'stage'], K = key === 'plaza' ? 'market' : key; if (order.indexOf(K) > order.indexOf(w.isles[q.check].key) && q.n >= [0, 0, 1, 1, 2, 3][order.indexOf(K)]) { /* never ahead of a speaker you still have to switch on */ q.check = ISLE[K]; ev('checkpoint', { isle: q.check }); }
    }
    if (q.shop) this.amp(w, q, p, ev); for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    for (const b of q.pads) if (q.n >= b.need && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) this.launch(w, p, b, ev);
    this.speakers(w, q, p, ev); this.bass(w, q, p, here, ev);
    /* leaving the stage in the last fight is a fall, even with a ledge below: otherwise the fight could never end */
    const champ = champOf(w); if (q.leg > 3 && !w.over) for (const f of [p, champ]) if (f.st !== 'dead' && f.y < TOP - 5 && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); } if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* The front swings open: only the back of the speaker still stands in the way. */
  unlock(q) { const s = q.shop; s.open = 1; s.box.hz = .1; s.box.z = s.rear + .1; delete q.coins[1].shut; },
  amp(w, q, p, ev) {
    const s = q.shop, o = { x: s.x, y: s.y + 1.4, z: s.front }, up = p.st !== 'dead'; if (s.t) { s.t += DT; if (s.t >= AMP.open && !s.open) { this.unlock(q); ev('shopOpen', { ...o, y: s.y }); } return; } s.buzz = max(0, s.buzz - DT / AMP.buzz); if (!s.lit && up && (s.hum -= DT) <= 0) { s.hum = AMP.hum; if (hypot(p.x - s.x, p.z - s.z, p.y - s.y) < AMP.near) { s.buzz = 1; ev('ampHum', o); } }
    s.idle += DT; if (s.idle > SPEAKER.wait && s.lit > 0) { const was = Math.ceil(s.lit); s.lit = max(0, s.lit - DT * SPEAKER.fade); if (Math.ceil(s.lit) < was) ev('ampFade', o); }
    const at = ['attack', 'dive'].includes(p.st); if (!p.armed || !at) p.rangA = 0; if (!at || p.rangA || margin(s.box, p.x, p.z) < -SPEAKER.reach || p.y < s.y - 1 || p.y > s.y + 3.4) return; const X = max(s.x - s.w, min(s.x + s.w, p.x)), Z = max(s.rear, min(s.front, p.z)), to = atan2(X - p.x, Z - p.z); if (!p.armed) { p.yaw = to; return; } if (cos(p.yaw - to) < .2 || p.st === 'dive' && !p.grounded) return;
    p.rangA = 1; s.idle = 0; s.lit = min(s.most, Math.ceil(s.lit) + (p.kind === 'light' ? 1 : 2)); ev('ampHit', { x: X, y: p.y + 1.1, z: Z, lit: s.lit, most: s.most }); if (s.lit >= s.most) { s.t = DT; ev('ampOn', o); }
  },
  speakers(w, q, p, ev) {
    const n = q.n; if (n > 2 || w.over) return; const S = w.isles.find(i => i.speaker === n), most = SPEAKER.lights[n], foot = S.y - S.thick, near = p.st !== 'dead' && margin(S, p.x, p.z) > -SPEAKER.reach && p.y > foot - 1 && p.y < foot + 3.4, px = max(S.x - S.hx, min(S.x + S.hx, p.x)), pz = max(S.z - S.hz, min(S.z + S.hz, p.z)), to = atan2(px - p.x, pz - p.z);
    q.idle += DT; if (q.idle > SPEAKER.wait && q.lights[n] > 0) { const was = Math.ceil(q.lights[n]); q.lights[n] = max(0, q.lights[n] - DT * SPEAKER.fade); if (Math.ceil(q.lights[n]) < was) ev('fade', { n, x: S.x, y: foot + 1.5, z: S.z }); }
    if (!p.armed || !['attack', 'dive'].includes(p.st)) p.rang = 0; if (!near || !['attack', 'dive'].includes(p.st)) return;
    const rival = w.f.some(e => e.team && e.st !== 'dead' && hypot(e.x - p.x, e.z - p.z) < 2.4 && abs(e.y - p.y) < 2); if (!p.armed) { if (!rival) p.yaw = to; return; } // with nobody else close, a swing turns to the speaker
    if (p.rang || cos(p.yaw - to) < .2 || p.st === 'dive' && !p.grounded) return; p.rang = 1; q.idle = 0; const k = p.kind === 'light' ? 1 : 2, was = q.lights[n]; q.lights[n] = min(most, Math.ceil(was) + k); const o = { n, x: px, y: p.y + 1.1, z: pz, lit: q.lights[n], most };
    const throwOff = m => { for (const e of w.f) if (e.team && e.st !== 'dead' && abs(e.y - foot) < 3 && hypot(e.x - S.x, e.z - S.z) < m.r) trapHit(w, e, m.hit, atan2(e.x - S.x, e.z - S.z), 'bass'); };
    if (q.lights[n] >= most) {
      q.n++; q.leg = n + 1; q.way = 0; ev('speakerOn', { n, x: S.x, y: foot, z: S.z }); throwOff(SPEAKER.on); for (const e of w.f) if (e.id && e.post === ISLE[HOMES[n]]) e.lives = min(e.lives, 1); const [x, y, z] = [[PLAZA[0] - 2.4, MARKET.y, PLAZA[1] - 2.4], [-22, ROAD.y, ROAD.z - 4.4], [-19, 22, -23]][n]; q.item('power', n ? 'repair' : 'quick', x, y, z); this.arm(p);
    } else { ev('ring', o); if (floor(q.lights[n] / 4) > floor(was / 4)) { ev('thump', { n, x: S.x, y: foot, z: S.z }); throwOff(SPEAKER.thump); } }
  },
  /* The buses. Anyone in the way is knocked aside; anyone on the roof goes along. */
  traffic(w, q, p, ev) {
    const on = p.st !== 'dead' && p.y > ROAD.y - 3 && p.y < ROAD.y + 9 && abs(p.z - ROAD.z) < 9 && q.leg < 4; if (on && (q.busT -= DT) <= 0) { const b = q.buses[q.busN % 2]; if (b.st === 'off') { q.busN++; q.busT = BUS.every; b.st = 'horn'; b.t = 0; b.x = b.dir > 0 ? BUS.to : BUS.from; b.hit.clear(); ev('horn', { k: b.k, x: p.x, y: ROAD.y, z: ROAD.z + b.lane * BUS.lane }); } }
    for (const b of q.buses) {
      const I = w.isles.find(i => i.bus === b.k); if (b.st === 'off') { I.state = 'gone'; continue; } b.t += DT; if (b.st === 'horn') { if (b.t > BUS.horn) { b.st = 'go'; I.x = b.x; I.y = ROAD.y + BUS.high; I.z = ROAD.z + b.lane * BUS.lane; } continue; }
      const wasX = I.x, wasY = I.y; b.slow = q.shop && b.dir > 0 && b.x > AMP.stop.x[0] && b.x < AMP.stop.x[1] && p.st !== 'dead' && p.y > ROAD.y + 2 && hypot(p.x + 17, p.z - ROAD.z) < 2.6 ? 1 : 0; /* with somebody waiting on top of the toll gate's speaker, the bus going back slows down like at a stop */ b.x += b.dir * (b.slow ? AMP.stop.speed : BUS.speed) * DT; let hop = 0; for (const g of [22, -2.5]) { const u = (b.x - g) / 5.5; if (abs(u) < 1) hop = BUS.hop * (1 - u * u); } const off = b.dir > 0 ? b.x - 46 : -29 - b.x; const y = ROAD.y + BUS.high + hop - (off > 0 ? off * off * .04 : 0);
      const riders = w.f.filter(f => f.st !== 'dead' && f.grounded && abs(f.y - wasY) < .3 && margin(I, f.x, f.z) > -.05); I.x = b.x; I.y = y; for (const f of riders) { f.x += I.x - wasX; f.y = y; } I.state = w.f.some(f => f.st !== 'dead' && f.y > y - 1 && hypot(f.x - I.x, f.z - I.z) < 7) ? 'safe' : 'gone'; if (riders.some(f => !f.id) && !b.rode) { b.rode = 1; ev('ride', {}); }
      if (off < 1) for (const f of w.f) if (f.st !== 'dead' && !b.hit.has(f.id) && f.y < y - .7 && f.y > y - BUS.high - 1 && margin(I, f.x, f.z) > -.38) { const side = f.z > I.z ? 1 : -1; if (trapHit(w, f, BUS.hit, atan2(b.dir, side * .45), 'bus')) b.hit.add(f.id); }
      if (b.dir > 0 ? b.x > BUS.from + 4 : b.x < BUS.to - 4) { b.st = 'off'; b.rode = 0; I.state = 'gone'; }
    }
  },
  /* Bass rings from the speaker wall, and from the wall at the back of the top stage in the last fight. */
  bass(w, q, p, here, ev) {
    const last = q.leg > 3, K = last ? 'stage' : 'sound', I = at(w, K), [x, z] = last ? WALLT : WALL3, on = !w.over && p.st !== 'dead' && (last || q.n === 2) && margin(I, p.x, p.z) > -2 && p.y > I.y - 1 && p.y < I.y + 9;
    if (on || q.hum) { q.bassT -= DT; if (q.bassT <= BASS.hum && !q.hum) { q.hum = 1; ev('hum', { x, y: I.y, z }); } if (q.bassT <= 0) { q.bassT = last ? BASS.top : BASS.every; q.hum = 0; if (on) { q.waves.push({ x, y: I.y, z, r: .5, last, hit: new Set() }); ev('drop', { x, y: I.y, z }); } } }
    for (const v of q.waves) { v.r += BASS.speed * DT; for (const f of w.f) { if (f.st === 'dead' || v.hit.has(f.id) || f.y > v.y + BASS.high || f.y < v.y - 1.2) continue; const dx = f.x - v.x, dz = f.z - v.z, d = hypot(dx, dz); if (abs(d - v.r) < .45) { v.hit.add(f.id); trapHit(w, f, v.last ? BASS.soft : BASS.hit, atan2(dx, dz), 'bass'); } } } if (q.waves.some(v => v.r > BASS.far)) q.waves = q.waves.filter(v => v.r <= BASS.far);
  },
  /* Two pieces of the broken road drop away a moment after you land on them, and come back. */
  slabs(w, q, here, ev) {
    for (const s of q.slabs) { const I = at(w, s.k); if (s.st === 'up') { if (here === I) { s.st = 'shake'; s.t = 0; ev('crack', { x: I.x, y: I.y, z: I.z }); } } else { s.t += DT; if (s.st === 'shake' && s.t > SLAB.hold) { s.st = 'down'; s.t = 0; I.state = 'gone'; ev('slab', { x: I.x, y: I.y, z: I.z }); } else if (s.st === 'down' && s.t > SLAB.away) { s.st = 'up'; I.state = 'safe'; } } }
  },
  /* With all three speakers on, five sound bars rise and move up and down with the beat. Once you are on the stage they sink again, so the last fight has nowhere to hide. */
  bars(w, q, ev) {
    if (q.n < 3) return; if (!q.barT) ev('bars', {}); q.barT += DT; for (const I of w.isles) if (I.bar) { if (q.leg > 3) { if (w.isles[q.check].key === 'stage') { I.state = 'gone'; I.y -= 14 * DT; } continue; } const k = min(1, max(0, (q.barT - I.bar * .18) / BAR.rise)), y = I.base - 16 * (1 - k) ** 3 + sin(q.barT * BAR.turn + I.bar * 1.9) * BAR.bob * k, dy = y - I.y; if (I.state === 'gone') { I.y = y; if (k > .9) I.state = 'safe'; continue; } for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - I.y) < .3 && margin(I, f.x, f.z) > -.05) f.y += dy; I.y = y; }
  },
  /* Rivals wait at their posts until you come close. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 }; if (p.st === 'dead') return f.grounded ? stay : null;
    const d = hypot(p.x - f.x, p.z - f.z), big = I.r > 5 || I.key === 'toll' || I.key === 'rB', mine = f.plaza ? (inPlaza(p.x, p.z) || d < 4 && !this.walled(w, f, p)) && p.y < I.y + 4 : big ? margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9 : d < 10 && abs(p.y - f.y) < 4 && !this.walled(w, f, p);
    if (!a.awake) { if (f.champ ? q.leg > 3 : mine || f.hurtT > 0) { a.awake = 1; a.wait = .5; } else return stay; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const m = margin(I, f.x, f.z), l = hypot(f.x - I.x, f.z - I.z) || 1; if (big && m < 1.4) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    if (f.champ && f.grounded && f.st === 'free' && q.waves.some(v => { const r = hypot(f.x - v.x, f.z - v.z) - v.r; return r > 0 && r < 2.4 && !v.told; }) && (f.id + q.waves.length + floor(w.t)) % 2) return { ...stay, jump: 1 }; return null; // the champion hears it coming about half the time
  },
};
export { stars } from './brazil.js';
/* The preview's short cut: at the toll gate with the first speaker on, nobody near, facing back along the flyover. */
export function skip(w) { const q = w.quest, p = w.f[0], I = w.isles[ISLE.toll]; q.n = q.leg = 1; q.lights[0] = SPEAKER.lights[0]; q.way = 4; q.check = ISLE.toll; q.pos = [1, 4]; Object.assign(p, { x: I.x + 2.5, y: I.y, z: I.z + 4, yaw: PI / 2, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); for (const f of w.f) if (f.id && ['toll', 'rB'].includes(w.isles[f.post].key)) { f.st = 'dead'; f.lives = 0; } }
