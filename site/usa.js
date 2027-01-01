// The USA, the World Tour's last stage: the rules only. No drawing, no sound, no browser calls. launch.js draws it.
// Hold three big buttons to get the rocket ready: at the fuel yard, in the middle of mission control and on top of the launch tower. The third one starts the countdown: be on the rocket before it ends. Then the last fight, on the rocket, all the way up into space.
import { POSTS } from './posts.js';
import { crewAt, sharpAt, trioSpot, DT, margin, isleAt, groundAt, trapHit, ko, saved, champOf } from './sim.js';
import { BRAZIL } from './brazil.js';
import { HUNT, SETS } from './treasures.js';
const { hypot, atan2, sin, cos, min, max, abs, PI, floor, ceil } = Math;
/* Every number here is a first guess, to be tuned with real players.
   The buttons: seconds you must stand on each, and how near. A hit makes you wait a moment, and stepping off slowly loses it again. */
export const BUTTON = { hold: [2.6, 2.6, 1.2], r: 1.25, hurt: .7 };
/* The countdown: how long you have, and when each step swings away. Miss it and the launch is put off: press the button again. */
export const COUNT = { from: 24, drop: [11, 7, 3], again: 2 };
/* The small rocket: it lands by itself, counts to three when you stand on it, lifts you to mission control, and comes back. */
export const RIDE = { land: 3, count: 2.4, up: 3.2, stay: 4, down: 2.6, r: 2.5 };
/* Steam: it hisses, then blows, on a steady beat. */
export const STEAM = { beat: 3.4, warn: .7, blow: 1.3, r: .95, hit: { dmg: 4, kb: 5, gr: .008, lift: .6 } };
/* Walkways that slide in and out of the launch tower. */
export const ARMS = { beat: 6.4, out: 4, warn: .8, move: .45 };
/* The last fight. rise: seconds to reach space. lean: the rocket tips and everyone slides. light: how much weaker gravity is up there. Rocks fall once you are among the stars. */
/* The last fight starts on the launch pad. When Severin loses his first heart the rocket takes off, in a scene of its own: go = when it leaves the ground, ignite = the engines, act = when each camera shot ends. part: how high the four boosters fall away, and how long that shot is. */
export const BLAST = { calm: .7, late: 1.8, hold: .55, brace: 2.7, wait: 9, clear: .95, /* a blow lands and is held still for `hold`; then both stand back and stop, as the deck starts to shake, until `brace` [owner, Dec 31, 2026]. wait: if nobody lands one, it goes anyway. clear: how high it is, for the eye, once the boosters are gone, so there is only ever one Earth to see */ ignite: 3, go: 5.4, act: [3, 5.4, 9, 11.2, 13.4], part: .4, away: 3.8 };
export const FLIGHT = { off: 2.4, rise: 34, lean: { first: 7, every: 8.5, warn: 1.3, hold: 1.7, push: 3.2, air: 2 }, light: .4, stars: .62 };
export const ROCK = { every: 4.6, warn: 1.3, r: 1.7, hit: { dmg: 7, kb: 7, gr: .012, lift: 1.1 } };
/* The old radio dish on Launch Pad One (treasures only). Every hit turns it one step; left facing the satellite for a moment, it calls down a capsule, which only lands once the crates are off its target.
   at: the dish. to: the landing target. step: how far a hit turns it. from: how many steps round it starts. hold: seconds it must stay on the satellite. fall, hang: how the capsule comes down, and how high it waits. pile: hits to break the crates. */
export const SIGNAL = { at: [4.6, -19.7], r: .7, high: 2.4, reach: 2.5, step: PI / 4, from: 5, hold: 1.2, to: [8.6, -22.6], tr: 1.05, pile: 3, wide: 1.05, tall: 1.6, fall: 4, hang: 6.4, high0: 48, land: 2.4, rest: .9, open: .7 };
const isle = (name, x, y, z, o) => ({ name, x, y, z, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, thick: 1.2, ...o });

/* ---------- mission control: # is a wall, s blows steam, B is the button, g the way out ---------- */
export const CELL = 2.6, ROOMS = { x: 0, y: 14, z: 9.5, wall: 4, plan: [ // the first row is the side you arrive on
  '#####.#####',
  '#.........#',
  '#.#####s#.#',
  '#.#...#.#.#',
  '#.#.#B.s#s#',
  '#...#.#.#.#',
  '#.###.#.#.#',
  '#.###...#.#',
  '#####g#####'] };
export const cell = (i, j) => [ROOMS.x + (i - 5) * CELL, ROOMS.z + (j - 4) * CELL];
export const TOP = 34, R = 9, HUB = [0, 60], ISLE = {}, GAN = { x: -5, z: 36, hx: 15, hz: 3, y: 26.4 };
/* Where steam blows: four spots in mission control, two on top of the launch tower. */
export const JETS = [...ROOMS.plan.flatMap((row, j) => [...row].flatMap((c, i) => c === 's' ? [[...cell(i, j), ROOMS.y]] : [])), [-3.2, GAN.z, GAN.y], [-10.4, GAN.z, GAN.y]].map(([x, z, y], n) => ({ x, y, z, n, deck: y > 20 ? 1 : 0 }));
export const steamAt = (t, n) => { const u = (t + n * 1.15) % STEAM.beat, w = STEAM.beat - STEAM.blow; return u > w ? 1 : u > w - STEAM.warn ? (u - w) / STEAM.warn : -1; }; // 1 blowing, below 0 up to 0 hissing, -1 quiet
/* Platforms that travel: a to b and back, waiting a moment at each end. */
export const MOVERS = [{ k: 'crawl', a: [6.2, .8, -54.4], b: [-1.9, 1.2, -47.3], hx: 2.5, hz: 2.5, time: 8 }, { k: 'drone', a: [5.8, 14.3, 27.4], b: [11, 14.8, 31], hx: 1.9, hz: 1.9, time: 7 }];
/* The lids of three fuel tanks, pumping up and down. */
export const LIDS = [['l1', -2.4, 1.6, -36.3], ['l2', -.9, 2.3, -30.7], ['l3', 3.9, 3.1, -27.8]], lidAt = (t, n) => LIDS[n][2] + .85 - .85 * cos(t * 2 * PI / 4.4 + n * 1.5);
export const LEDGES = [['a1', 8.6, 16.8], ['a2', 3.2, 18.6], ['a3', -2.5, 20.4], ['a4', -8, 22.3], ['a5', -13.3, 24.3]];
export const HOPS = [['h1', -19.4, 28.2, 43.2], ['h2', -17.4, 30.1, 49.3], ['h3', -12.6, 32, 53.9]];
export function layout() {
  const I = [], put = (key, ...a) => { ISLE[key] = I.length; I.push(isle(...a)); I.at(-1).key = key; };
  put('top', 'The Big Rocket', ...[HUB[0], TOP, HUB[1]], { r: R, thick: 22 }); put('strip', 'Landing Pad', 15, 0, -62, { r: 8.4 }); put('yard', 'Fuel Yard', -8, 1.6, -42, { r: 5 }); put('sat', 'Old Satellite', -17, 3, -60, { r: 3.2 });
  for (const m of MOVERS) put(m.k, m.k === 'crawl' ? 'Crawler' : 'Drone', ...m.a, { hx: m.hx, hz: m.hz, thick: .9, moves: 1 }); LIDS.forEach(([k, x, y, z]) => put(k, 'Tank Lid', x, y, z, { r: 1.85, thick: .8, moves: 1 }));
  put('pad', 'Launch Pad One', 8, 4.4, -21, { r: 5.6 }); put('ride', 'Small Rocket', 4, 4.4, -13.2, { r: RIDE.r, thick: 8, moves: 1, state: 'gone', a: [4, 4.4, -13.2], b: [0, 14.1, -5.2] });
  put('rooms', 'Mission Control', ROOMS.x, ROOMS.y, ROOMS.z, { hx: 5.5 * CELL + .3, hz: 4.5 * CELL + .3 }); put('dock', 'Loading Dock', 0, 14, 24.4, { hx: 3.6, hz: 2.6 }); put('base', 'Tower Foot', 18, 15, 35, { r: 5 });
  put('gan', 'Launch Tower', GAN.x, GAN.y, GAN.z, { hx: GAN.hx, hz: GAN.hz, thick: 15, half: 1 }); for (const [k, x, y] of LEDGES) put(k, 'Walkway', x, y, GAN.z - GAN.hz - 1.5, { hx: k === 'a3' ? 2.3 : 2.1, hz: 1.5, thick: .8, ledge: 1, moves: 1 });
  put('net', 'Safety Net', -11.4, 15.2, 30.6, { hx: 2.2, hz: 1.6, thick: .6 }); for (const [k, x, y, z] of HOPS) put(k, 'Swing Arm', x, y, z, { r: 2, thick: .8 });
  ROOMS.plan.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) { const n = m[0].length, [x, z] = cell(m.index + (n - 1) / 2, j); I.push(isle('Mission Control Roof', x, ROOMS.y + ROOMS.wall, z, { hx: n * CELL / 2, hz: CELL / 2, thick: ROOMS.wall, house: 1 })); } const g = row.indexOf('g'); if (g >= 0) { const [x, z] = cell(g, j); put('gate', 'Blast Door', x, ROOMS.y + ROOMS.wall, z, { hx: CELL / 2, hz: CELL / 2, thick: ROOMS.wall, wall: 1 }); } });
  return { isles: I, pads: [] };
}
/* Who stands where. The champion is always last.
   The USA is a mix of everything [owner, Jan 1, 2027]: a street crew, weak and in groups; agents in black suits and dark glasses, always in pairs, who block and step aside; and two soldiers in front of the rocket, one with a stun gun and one with a hammer. */
const C = crewAt(7), AGENT = { style: 'sable', ways: { block: .5, dodge: .45, counter: .3, follow: .8 } };
export const RIVALS = [
  ...['crew', 'crew2', 'crew'].map((foe, n) => ({ post: 'yard', trio: n + 1.65, foe, ...C.weak, lives: 2 })), { post: 'pad', foe: 'crew', ...C.weak }, { post: 'pad', foe: 'crew2', ...C.weak },
  { post: 'rooms', at: [1, 4], foe: 'agent', ...C.easy, ...AGENT }, { post: 'rooms', at: [7, 6], foe: 'agent2', ...C.easy, ...AGENT }, { post: 'base', foe: 'agent', ...C.fighter, ...AGENT }, { post: 'base', foe: 'agent2', ...C.fighter, ...AGENT },
  { post: 'a3', foe: 'crew2', ...C.weak }, { post: 'gan', foe: 'army2', ...C.easy, hp: 60, weapon: 'gun', ways: { dodge: .3 } }, { post: 'gan', foe: 'army', ...C.guard, style: 'rook', size: 1.1, tough: .95, frail: 1.45, ways: { block: .35, dodge: .15 } },
  { post: 'top', bot: 'normal', lives: 2, tough: 1.35, zeal: 2, quick: .45, frail: .9, ways: sharpAt(7), champion: true, boss: 'orbit' },
];
export const lineup = (mine, theirs, hearts = 3) => [{ team: 0, flag: mine, bot: null, lives: hearts }, ...RIVALS.map(r => ({ ...r, team: 1, flag: theirs }))];

const at = (w, k) => w.isles[ISLE[k]];
const PATH = ['strip', 'crawl', 'yard', 'l1', 'l2', 'l3', 'pad', 'ride', 'rooms', 'dock', 'drone', 'base', 'a1', 'a2', 'a3', 'a4', 'a5', 'gan', 'h1', 'h2', 'h3', 'top'], P = k => PATH.indexOf(k);
const STOPS = [['strip', 0], ['yard', 0], ['pad', 0], ['rooms', 1], ['base', 2], ['a3', 2], ['gan', 2], ['top', 3]]; // where you come back, once you are that far and that many buttons are lit
const inRooms = p => abs(p.x - ROOMS.x) < 5.5 * CELL && abs(p.z - ROOMS.z) < 4.5 * CELL && p.y < ROOMS.y + 2 && p.y > ROOMS.y - 1;

export const USA = {
  name: 'usa', posts: POSTS.usa, layout, blade: '', launch: BRAZIL.launch, arm: BRAZIL.arm,
  begin(w) {
    const c = (k, x, z, y) => ({ k, x, y, z, got: 0 }), S = at(w, 'sat'), N = at(w, 'net'), [ox, oz] = cell(9, 7), [bx, bz] = cell(5, 4), F = at(w, 'base'), a3 = at(w, 'a3');
    const q = w.quest = { t: 0, n: 0, leg: 0, at: 0, check: ISLE.strip, coins: [c('sat', S.x, S.z - 1, S.y), c('rooms', ox, oz + .3, ROOMS.y), c('net', N.x - .9, N.z, N.y)],
      buttons: [{ x: 10.4, y: 4.4, z: -18.6 }, { x: bx, y: ROOMS.y, z: bz }, { x: -17.4, y: GAN.y, z: GAN.z + .4 }].map(b => ({ ...b, k: 0, on: 0 })), hold: 0, dmg: 0, ride: { st: 'away', t: 0, n: 0 }, count: 0, wait: 0, fly: -1, high: 0, aboard: 0, due: 0, up: 0, fire: 0, part: 0, lean: { st: 'off', t: FLIGHT.lean.first, a: 0 }, rocks: [], rockT: 2, rockN: 0,
      pads: [ // long throws across the open sky: to the old satellite, on to the fuel yard, past the first walkways, and from the tower straight onto the rocket
        { x: 10, y: 0, z: -65.6, to: [S.x + 1, S.y, S.z], need: 0 }, { x: S.x + 1.2, y: S.y, z: S.z + 1.7, to: [-7.4, 1.6, -43], need: 0 }, { x: F.x + 2.4, y: F.y, z: F.z - 2, to: [a3.x, a3.y, a3.z], need: 2 }, { x: N.x + 1, y: N.y, z: N.z, to: [a3.x - .6, a3.y, a3.z], need: 0 }, { x: 8, y: GAN.y, z: GAN.z + 1, to: [1, TOP, 55], need: 3 }] };
    q.shop = q.dish = null; if (HUNT.on) { const A = SIGNAL, y = at(w, 'pad').y; /* one palm and a small dish made room on the pad, and the lights stand on masts */ w.posts = [...POSTS.usa.filter(([a, b, c]) => b !== y || hypot(a - 3.71, c + 23.43) > .1 && hypot(a - 7.15, c + 25.92) > .1), [11.96, y, -23.88, .14, 6], [S.x + .6, S.y, S.z - 2.2, .14, 6], [17.4, 0, -69, .14, 6]]; q.dish = { x: A.at[0], y, z: A.at[1], aim: atan2(S.x - A.at[0], S.z - A.at[1]), n: A.from, hold: 0, ok: 0 }; q.shop = { x: A.to[0], y, z: A.to[1], face: PI, st: 'none', u: 0, h: A.high0, pile: A.pile, t: 0 }; q.coins = [q.coins[0], { ...c('capsule', A.to[0], A.to[1], y), shut: 1 }, q.coins[1]]; q.coins.forEach((c, i) => { c.key = SETS.us.list[i].key; c.got = HUNT.has(c.key) ? 1 : 0; }); if (q.coins[1].got) { Object.assign(q.shop, { st: 'land', h: 0, pile: 0, t: 9 }); q.dish.n = 0; q.dish.ok = 1; delete q.coins[1].shut; } }
    q.item = (type, kind, x, y, z) => { const i = { id: w.nextItem++, type, kind, wait: 0, x, y, z }; w.items.push(i); return i; };
    const [wx, wz] = cell(1, 7), [px, pz] = cell(9, 2); q.item('weapon', 'hammer', wx, ROOMS.y, wz); q.item('power', 'wings', px, ROOMS.y, pz); q.item('weapon', 'gun', -10.4, 1.6, -40.4); q.item('weapon', 'sword', F.x - .4, F.y, F.z + 3); q.item('power', 'shield', 5, 4.4, -23.4); q.item('power', 'quick', -14.4, GAN.y, GAN.z + 1.2); if (HUNT.on) q.item('power', 'shield', N.x - .9, N.y, N.z);
  },
  start(w, f, i, place) {
    if (!i) { const B = at(w, 'strip'); place(f, B.x, 0, B.z - 4); f.grounded = true; f.yaw = 0; this.arm(f); return; }
    const c = RIVALS[i - 1], I = at(w, c.post); f.post = ISLE[c.post]; f.trio = c.trio || 0; f.champ = c.champion ? 1 : 0; f.cell = c.at; const [x, z] = this.spot(w, f, i); place(f, x, I.y, z); f.grounded = true; f.yaw = PI; f.arms = c.weapon; if (f.arms) { f.weapon = f.arms; f.uses = 99; }
  },
  spot(w, f, k) { const I = w.isles[f.post]; if (f.trio) return trioSpot(I, f.trio); if (f.cell) return cell(...f.cell); if (f.champ) return [I.x, I.z + 2.5]; if (I.key === 'gan') return [k % 2 ? -6.6 : -13.6, I.z]; if (I.key === 'base') return [I.x + (k % 2 ? 1.6 : -1.6), I.z + 1.4]; return [I.x + (k % 2 ? 1.9 : -1.9), I.z + 1]; },
  open(w) { return [w.isles[w.quest.check]]; },
  back(w, f, place) {
    const q = w.quest, I = w.isles[f.id ? f.post : q.check]; let x = I.x, z = I.z; if (f.id) [x, z] = this.spot(w, f, f.id); else if (I.key === 'rooms') [x, z] = cell(5, 1); else { const [dx, dz] = { strip: [0, -4], yard: [.8, -1.4], pad: [-1.4, -1], base: [-1, -1], a3: [0, 0], gan: [-9.4, 0], top: [0, -5.6] }[I.key]; x += dx; z += dz; }
    place(f, x, I.y + (I.key === 'rooms' ? 2.6 : 4.4), z); f.grounded = false; if (!f.id) { q.hold = 0; this.arm(f); const t = this.target(w); f.yaw = I.key === 'rooms' ? 0 : atan2(t.x - x, t.z - z); } else { f.yaw = atan2(I.x - x, I.z - z) || PI; if (f.arms) { f.weapon = f.arms; f.uses = 99; } }
  },
  /* A wall or the launch tower stands between two fighters. */
  walled(w, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const h of w.isles) if ((h.house || h.wall || h.half) && h.state !== 'gone' && a.y < h.y - .6 && b.y < h.y - .6 && a.y > h.y - h.thick - 1 && b.y > h.y - h.thick - 1) { let lo = 0, hi = 1; for (const [p, d, c, r] of [[a.x, dx, h.x, h.hx], [a.z, dz, h.z, h.hz]]) { if (abs(d) < 1e-6) { if (abs(p - c) > r) { hi = -1; break; } continue; } const u = (c - r - p) / d, v = (c + r - p) / d; lo = max(lo, min(u, v)); hi = min(hi, max(u, v)); } if (hi > lo) return true; }
    return false;
  },
  blocked(w, x, z, y, pad = -.5) { return w.isles.some(h => (h.house || h.wall || h.half) && h.state !== 'gone' && h.y - h.thick < y + .5 && y < h.y - .5 && margin(h, x, z) > pad); },
  /* What to do next: a point for the marker and a short line. Mission control has no marker until you have looked for a while. */
  target(w) {
    const q = w.quest, p = w.f[0]; if (q.leg > 3) { const T = champOf(w), L = q.lean; return { x: T.x, y: T.y + 4.4, z: T.z, boss: 1, say: L.st === 'warn' ? 'It is tipping! Run uphill' : 'Beat Severin', thief: 1 }; }
    const to = (k, say, up = 2.6) => { const I = at(w, k); return { x: I.x, y: I.y + up, z: I.z, say }; }, btn = (n, say) => { const b = q.buttons[n]; return { x: b.x, y: b.y + 2.8, z: b.z, say, speaker: 1 }; }, on = q.hold > .1 && q.n < 3;
    if (q.n > 2) { const s = `Board the rocket: ${ceil(q.count)}`; return q.at < P('h1') ? to('h1', s) : to(PATH[min(q.at, P('h3')) + 1], s); }
    if (on) return btn(q.n, 'Stay on it until the ring is full');
    if (!q.n) { if (q.at >= P('pad')) return btn(0, 'Stand on the big button'); const k = PATH[q.at + 1]; return to(k, k === 'crawl' ? 'Ride the crawler to the fuel yard' : k[0] === 'l' ? 'Hop across the fuel tanks' : k === 'pad' ? 'Get to the launch pad' : 'Get to the fuel yard'); }
    if (q.n === 1) { const r = q.ride.st; if (!inRooms(p) && q.at < P('rooms')) return to('ride', r === 'away' || r === 'land' ? 'A rocket is landing. Stand clear' : r === 'count' ? 'Hold on!' : r === 'up' || r === 'stay' && q.at === P('ride') ? 'Jump off at mission control' : r === 'down' || r === 'stay' ? 'It is coming back down' : 'Stand on the rocket', 2.6); return q.look > 40 ? btn(1, 'The button is in the middle') : { x: p.x, y: p.y, z: p.z, hide: 1, say: 'Find the button. Cross when the steam stops' }; }
    if (q.at >= P('gan')) return btn(2, q.wait > 0 ? 'Too late! Wait for the button' : 'Start the countdown'); if (q.at < P('dock')) return to('dock', 'The blast door is open'); const k = PATH[q.at + 1]; return to(k, k === 'drone' || k === 'base' ? 'Take the drone to the launch tower' : k === 'gan' ? 'Climb onto the tower' : 'Walkways slide away. Keep climbing');
  },
  /* Everything that travels takes whoever stands on it along. */
  move(w, I, x, y, z) { const d = [x - I.x, y - I.y, z - I.z]; for (const f of w.f) if (f.st !== 'dead' && f.grounded && abs(f.y - I.y) < .3 && margin(I, f.x, f.z) > -.05) { f.x += d[0]; f.y += d[1]; f.z += d[2]; } I.x = x; I.y = y; I.z = z; },
  step(w) {
    const q = w.quest, p = w.f[0], ev = (type, o) => w.events.push({ type, ...o }); if (!w.over) q.t += DT; q.beat = (q.beat || 0) + DT; if (q.wait > 0) q.wait -= DT;
    if (q.leg < 4) { this.movers(w, q); this.ride(w, q, p, ev); this.arms(w, q, p, ev); }
    const up = p.st !== 'dead', here = up ? isleAt(w, p.x, p.z, p.y) : null, stood = up && p.grounded && here && here.state !== 'gone' && abs(p.y - here.y) < .35; if (inRooms(p) && q.n === 1) q.look = (q.look || 0) + DT;
    if (stood) {
      const key = here.house || here.wall ? 'rooms' : here.key, i = P(key); if (i >= 0) q.at = i; const now = STOPS.findIndex(s => s[0] === key), was = STOPS.findIndex(s => ISLE[s[0]] === q.check);
      if (key === 'top' && q.n === 3 && q.leg < 4) this.liftOff(w, q, ev); if (now > was && q.n >= STOPS[now][1]) { q.check = ISLE[key]; ev('checkpoint', { isle: q.check }); }
    }
    for (const c of q.coins) if (!c.got && !c.shut && up && hypot(c.x - p.x, c.z - p.z) < 1.1 && abs(c.y - p.y) < 1.8) { c.got = 1; ev('coin', { key: c.key, x: c.x, y: c.y, z: c.z, n: q.coins.filter(c => c.got).length }); }
    for (const b of q.pads) if (q.n >= b.need && q.leg < 4 && p.grounded && p.st === 'free' && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < 1.05) this.launch(w, p, b, ev); else if (hypot(p.x - b.x, p.z - b.z) > 1.6) b.idle = 0;
    if (q.shop && q.leg < 4) this.signal(w, q, p, ev); if (q.leg < 4) { this.press(w, q, p, stood, ev); this.steam(w, q, p, ev); this.clock(w, q, ev); } else this.flight(w, q, p, ev);
    /* off the tower or the rocket is a fall, even with something below: nobody should have to walk the whole way again */
    const K = w.isles[q.check].key, line = q.leg > 3 ? TOP - 5 : q.n === 3 ? 23 : K === 'a3' || K === 'gan' ? 12.6 : K === 'base' ? 11 : -99, champ = champOf(w); if (!w.over) for (const f of q.leg > 3 ? [p, champ] : [p]) if (f.st !== 'dead' && f.y < line && !f.flyT) { if (f.wings) saved(w, f); else ko(w, f); }
    if (!champ.lives && champ.st === 'dead' && !w.over) { for (const f of w.f) if (f.team) { f.lives = 0; f.st = 'dead'; } w.over = true; w.winner = 0; w.places = [0, 1]; ev('end', {}); }
  },
  /* The dish, the crates and the capsule. Nothing here can go wrong for good: the dish turns round and round, and the capsule waits overhead for as long as it takes. */
  signal(w, q, p, ev) {
    const A = SIGNAL, D = q.dish, s = q.shop, up = p.st !== 'dead', dist = o => hypot(o.x - p.x, o.z - p.z), faces = (o, r) => up && abs(p.y - o.y) < 1.8 && dist(o) < r && cos(p.yaw - atan2(o.x - p.x, o.z - p.z)) > .3; if (up) s.face = atan2(p.x - s.x, p.z - s.z);
    if (!p.armed || !['attack', 'dive'].includes(p.st)) p.rang = 0; else if (!p.rang) { const big = p.kind === 'light' ? 0 : 1, k = s.pile && faces(s, A.wide + 1.5), d = faces(D, A.reach); if (k && !(d && dist(D) < dist(s))) { p.rang = 1; s.pile = max(0, s.pile - 1 - big); ev(s.pile ? 'pileHit' : 'pileBreak', { x: s.x, y: s.y + .8, z: s.z }); } else if (d) { p.rang = 1; if (!D.ok) { D.n = (D.n + 1) % 8; D.hold = 0; } ev('dishHit', { x: D.x, y: D.y + 1.4, z: D.z, off: min(D.n, 8 - D.n), ok: D.ok }); } }
    if (!D.ok) { D.hold = D.n ? 0 : D.hold + DT; if (D.hold > A.hold) { D.ok = 1; s.st = 'come'; s.u = 0; ev('signal', { x: D.x, y: D.y + 1.6, z: D.z }); } }
    const solid = (x, z, r, y, h) => { for (const f of w.f) if (f.st !== 'dead' && f.y < y + h && f.y > y - 1) { let a = f.x - x, b = f.z - z, l = hypot(a, b); if (l < .01) { a = 0; b = l = 1e-2; } const m = r + .35; if (l < m) { f.x = x + a / l * m; f.z = z + b / l * m; } } }; solid(D.x, D.z, A.r, D.y, A.high); if (s.pile) solid(s.x, s.z, A.wide, s.y, A.tall);
    if (s.t) { s.t += DT; if (s.t > A.open) delete q.coins[1].shut; return; } if (s.st === 'none') return; s.u += DT; const go = st => { s.st = st; s.u = 0; };
    if (s.st === 'come') { const k = 1 - min(1, s.u / A.fall); s.h = A.hang + (A.high0 - A.hang) * k * k; if (!k) { go(s.pile ? 'hang' : 'down'); if (s.pile) ev('capHang', { x: s.x, y: s.y + s.h, z: s.z }); } } else if (s.st === 'hang') { if (!s.pile) go('down'); else if (s.u > 2.4) { s.u = 0; ev('capHang', { x: s.x, y: s.y + s.h, z: s.z }); } } else if (s.st === 'down') { const k = min(1, s.u / A.land); s.h = A.hang * (1 - k * (2 - k) * .5 - k * .5); if (k >= 1) { s.h = 0; go('land'); ev('capLand', { x: s.x, y: s.y, z: s.z }); } } else if (s.u > A.rest) { s.t = DT; ev('capOpen', { x: s.x, y: s.y + 1, z: s.z }); }
    if (s.h < 2.4) solid(s.x, s.z, A.tr, s.y, 2);
  },
  /* Stand on the button of the moment until its ring is full. */
  press(w, q, p, stood, ev) {
    const b = q.buttons[q.n]; if (p.dmg > q.dmg + .01) q.sore = BUTTON.hurt; q.dmg = p.dmg; if (q.sore > 0) q.sore -= DT; if (!b || q.wait > 0) { q.hold = 0; return; } const on = stood && abs(p.y - b.y) < .3 && hypot(p.x - b.x, p.z - b.z) < BUTTON.r, was = q.hold;
    if (on && !(q.sore > 0)) q.hold += DT; else if (!on) q.hold = max(0, q.hold - DT * .7); b.k = min(1, q.hold / BUTTON.hold[q.n]); if (on && !was) ev('press', { x: b.x, y: b.y, z: b.z }); if (on && floor(was * 3) !== floor(q.hold * 3)) ev('fill', { x: b.x, y: b.y, z: b.z, k: b.k }); if (b.k < 1) return;
    b.on = 1; const n = q.n++; q.leg = q.n; q.hold = 0; ev('button', { x: b.x, y: b.y, z: b.z, n }); if (n === 0) { q.ride.st = 'land'; q.ride.t = 0; const I = at(w, 'ride'); [I.x, I.y, I.z] = [I.a[0], I.a[1] + 40, I.a[2]]; I.state = 'safe'; ev('incoming', { x: I.a[0], y: I.a[1], z: I.a[2] }); q.check = ISLE.pad; } if (n === 1) at(w, 'gate').state = 'gone'; if (n === 2) { q.count = COUNT.from; q.check = ISLE.gan; } this.arm(p);
  },
  /* The countdown. The steps to the rocket swing away one by one; at zero the launch is put off and you start it again. */
  clock(w, q, ev) {
    if (q.n < 3) return; const was = ceil(q.count); q.count -= DT; const now = ceil(q.count); if (now !== was && now > 0) ev('second', { n: now }); HOPS.forEach(([k], n) => { const I = at(w, k); if (I.state !== 'gone' && q.count < COUNT.drop[n]) { I.state = 'gone'; ev('swing', { x: I.x, y: I.y, z: I.z }); } });
    if (q.count <= 0) { q.n = q.leg = 2; q.count = 0; q.wait = COUNT.again; q.buttons[2].on = q.buttons[2].k = 0; for (const [k] of HOPS) at(w, k).state = 'safe'; q.at = min(q.at, P('gan')); ev('scrub', {}); }
  },
  movers(w, q) { MOVERS.forEach((m, n) => { const u = .5 - .5 * cos(q.beat / m.time * 2 * PI + n), k = max(0, min(1, (u - .1) / .8)); this.move(w, at(w, m.k), ...m.a.map((v, i) => v + (m.b[i] - v) * k)); }); LIDS.forEach(([k, x, , z], n) => this.move(w, at(w, k), x, lidAt(q.beat, n), z)); },
  /* The small rocket. It comes down out of the sky onto its pad (stand clear of the ring), then carries you up and comes back for you. */
  ride(w, q, p, ev) {
    const r = q.ride, I = at(w, 'ride'), O = RIDE; if (r.st === 'away') return; r.t += DT; const go = st => { r.st = st; r.t = 0; }, on = p.st !== 'dead' && p.grounded && abs(p.y - I.y) < .3 && margin(I, p.x, p.z) > 0, A = I.a, B = I.b, set = k => { const e = k * k * (3 - 2 * k); this.move(w, I, ...A.map((v, i) => v + (B[i] - v) * (i === 1 ? e : max(0, e - .35) / .65))); };
    if (r.st === 'land') { const k = min(1, r.t / O.land), u = 1 - k; this.move(w, I, A[0], A[1] + 40 * u * u, A[2]); if (u < .35) for (const f of w.f) if (f.st !== 'dead' && hypot(f.x - A[0], f.z - A[2]) < O.r + .4 && f.y < I.y - 1 && f.y > A[1] - 1) trapHit(w, f, ROCK.hit, PI, 'stone'); if (k >= 1) { go('wait'); ev('touch', { x: I.x, y: I.y, z: I.z }); } }
    else if (r.st === 'wait') { if (on) { go('count'); r.n = 3; ev('beep', { n: 3 }); } }
    else if (r.st === 'count') { if (!on) return go('wait'); const n = 3 - floor(r.t / O.count * 3); if (n !== r.n && n > 0) { r.n = n; ev('beep', { n }); } if (r.t > O.count) { go('up'); ev('lift', { x: I.x, y: I.y, z: I.z }); } }
    else if (r.st === 'up') { set(min(1, r.t / O.up)); if (r.t >= O.up) go('stay'); } else if (r.st === 'stay') { if (r.t > (on ? O.stay * 2 : O.stay)) { go('down'); ev('sink', { x: I.x, y: I.y, z: I.z }); } } else { set(1 - min(1, r.t / O.down)); if (r.t >= O.down) go('wait'); }
  },
  /* The tower's walkways slide in, wait, and slide out again, two at a time. The middle one stays, to rest on. */
  arms(w, q, p, ev) {
    LEDGES.forEach(([k], n) => { if (n === 2) return; const I = at(w, k), u = (q.beat + 20 - n * 2) % ARMS.beat, A = ARMS, home = GAN.z - GAN.hz - 1.5, out = u < A.out ? 1 : u < A.out + A.move ? 1 - (u - A.out) / A.move : u > A.beat - A.move ? (u - A.beat + A.move) / A.move : 0; I.warn = u > A.out - A.warn && u < A.out ? 1 : 0; if (I.warn && !I.said) { I.said = 1; if (abs(p.x - I.x) < 6 && abs(p.y - I.y) < 5) ev('buzz', { x: I.x, y: I.y, z: I.z }); } if (!I.warn) I.said = 0; this.move(w, I, I.x, I.y, home + (1 - out) * 2.9); I.state = out > .25 ? 'safe' : 'gone'; });
  },
  steam(w, q, p, ev) {
    for (const j of JETS) { const s = steamAt(q.beat, j.n), near = p.st !== 'dead' && hypot(p.x - j.x, p.z - j.z) < 9 && abs(p.y - j.y) < 4; if (s === 1 && !j.on && near) ev('steam', { x: j.x, y: j.y, z: j.z }); j.on = s === 1; if (s < 1) continue; for (const f of w.f) { const dx = f.x - j.x, dz = f.z - j.z; if (f.st !== 'dead' && hypot(dx, dz) < STEAM.r + .15 && f.y - j.y < 2.6 && f.y - j.y > -.5) trapHit(w, f, STEAM.hit, hypot(dx, dz) > .15 ? atan2(dx, dz) : f.yaw + PI, 'fire'); } }
  },
  liftOff(w, q, ev) { q.leg = 4; q.fly = 0; q.count = 0; for (const f of w.f) if (f.team && !f.champ) { f.lives = 0; f.st = 'dead'; } for (const I of w.isles) if (I.key !== 'top') I.state = 'gone'; w.items = w.items.filter(i => i.y > TOP - 2); ev('champion', { id: champOf(w).id }); },
  /* The launch and the boosters falling away, one tick at a time while nobody can move. sim.js calls it instead of the fight. */
  show(w, s, inputs) {
    const q = w.quest, B = BLAST, ev = (type, o) => w.events.push({ type, x: HUB[0], y: TOP, z: HUB[1], ...o }), end = () => { w.scene = null; for (const f of w.f) if (f.st !== 'dead') { f.inv = max(f.inv, .8); if (f.id) f.noAtk = .9; } ev('onward', { id: s.id }); };
    if (s.show === 'brace') { if (!s.t) ev('brace'); const was = s.hold; s.t += DT; s.hold -= DT; if (was > 0 && s.hold <= 0) ev('rumble'); q.count = B.brace - s.t + B.go; if (s.t < B.brace && !inputs[0]?.skip) return; if (s.hold > 0) { s.hold = 0; s.skip = 1; return; } s.show = 'launch'; s.skip = s.t < B.brace; s.t = 0; return; }
    if (s.show === 'part') { if (!s.t) { q.part = DT; q.high = max(q.high, B.clear); ev('apart'); } s.t += DT; q.part += DT; q.fly += DT; q.fire += DT; if (s.t >= B.away || inputs[0]?.skip) end(); return; }
    const was = s.t; if ((inputs[0]?.skip || s.skip) && s.t < B.act[3]) { s.skip = 0; s.t = B.act[3]; s.cut = 1; } s.t += DT; const past = t => was < t && s.t >= t, n = ceil(B.go - s.t); if (!s.t || was === 0) ev('countdown'); if (n > 0 && n !== ceil(B.go - was)) ev('second', { n }); q.count = max(0, B.go - s.t);
    if (past(B.ignite)) ev('ignite', { cut: s.cut }); if (past(B.go)) { q.up = 1; ev('liftoff', { cut: s.cut }); } q.fire = max(0, s.t - B.ignite); q.fly = max(0, s.t - B.go); this.climb(q); if (s.t >= B.act[4]) end();
  },
  climb(q) { if (q.fly > FLIGHT.off) q.high = min(1, q.high + DT / FLIGHT.rise); },
  /* The last fight: the rocket climbs until the sky is black. It tips now and then; among the stars you jump higher and rocks come down. */
  flight(w, q, p, ev) {
    const c = champOf(w), F = FLIGHT, L = q.lean, free = f => f.st === 'free' && f.grounded; q.aboard += DT;
    if (!q.up) { const busy = f => ['held', 'slung', 'toss', 'hold', 'climb', 'leap', 'limit', 'chase'].includes(f.st); if (c.lives < 2 && !w.over && (q.due = c.st === 'dead' || p.st === 'dead' ? 0 : q.due + DT) > BLAST.calm && ([[c, p], [p, c]].some(([a, b]) => a.hurtT > .96 && a.hurtBy === b.id) || q.due > BLAST.wait) && !busy(p) && !busy(c) && c.y > TOP - .5 && p.y > TOP - .5) q.due = 0, w.scene = { show: 'brace', id: c.id, t: 0, on: 0, hold: BLAST.hold, isle: ISLE.top }; return; }
    q.fly += DT; q.fire += DT; if (q.part) q.part += DT; this.climb(q); if (w.over) return; if (!q.part && q.high >= BLAST.part && p.st !== 'dead' && c.st !== 'dead' && (free(p) || (q.due += DT) > BLAST.late * 2)) { w.scene = { show: 'part', id: c.id, t: 0, on: 1, isle: ISLE.top }; return; } const all = [p, c].filter(f => f.st !== 'dead');
    L.t -= DT; if (L.st === 'off') { if (L.t <= 0) { L.st = 'warn'; L.t = F.lean.warn; L.a = floor(w.rng() * 8) * PI / 4; ev('tip', { a: L.a }); } } else if (L.st === 'warn') { if (L.t <= 0) { L.st = 'on'; L.t = F.lean.hold; ev('lean', { a: L.a }); } } else { const k = min(1, L.t / .3, (F.lean.hold - L.t) / .3 + .1); for (const f of all) if (f.st !== 'guard' && !f.flyT) { const v = (f.grounded ? F.lean.push : F.lean.air) * k * DT; f.x += sin(L.a) * v; f.z += cos(L.a) * v; } if (L.t <= 0) { L.st = 'off'; L.t = F.lean.every - F.lean.warn - F.lean.hold; } }
    if (q.high < F.stars) return; if (!q.space) { q.space = 1; ev('space', {}); } for (const f of all) if (!f.grounded && f.st === 'free' && !f.glide) f.vy += w.tune.gravity * F.light * DT;
    if (p.st !== 'dead' && (q.rockT -= DT) <= 0) { q.rockT = ROCK.every; for (const f of all) { let x = f.x - HUB[0], z = f.z - HUB[1]; if (f.id) { const a = w.rng() * 6.3; x += sin(a) * 2.6; z += cos(a) * 2.6; } const d = hypot(x, z) || 1, k = min(1, (R - 1.6) / d); q.rocks.push({ id: q.rockN++, x: HUB[0] + x * k, y: TOP, z: HUB[1] + z * k, t: 0 }); } ev('rock', { x: p.x, y: TOP, z: p.z }); }
    for (const o of q.rocks) { o.t += DT; if (o.t < ROCK.warn || o.hit) continue; o.hit = 1; ev('crash', { x: o.x, y: o.y, z: o.z }); for (const f of all) { const dx = f.x - o.x, dz = f.z - o.z, d = hypot(dx, dz); if (d < ROCK.r + .2 && f.y < TOP + 2) trapHit(w, f, ROCK.hit, atan2(HUB[0] - f.x, HUB[1] - f.z), 'stone'); } } q.rocks = q.rocks.filter(o => !o.hit);
  },
  /* Rivals wait at their posts until you come close. The captain steps off a warning ring and runs uphill, mostly. Returns null to fight as usual. */
  think(w, f) {
    if (!f.id) return null; const p = w.f[0], q = w.quest, a = f.ai, I = w.isles[f.post], stay = { mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, target: -1 }; if (I.state === 'gone') return stay;
    if (f.grounded && f.st === 'free' && f.champ && q.leg > 3) { const o = q.rocks.find(v => hypot(v.x - f.x, v.z - f.z) < ROCK.r + .7), X = f.x - I.x, Z = f.z - I.z; if (o) { if (a.rock !== o) { a.rock = o; a.step = w.rng() < .7; } if (a.step) { let dx = f.x - o.x, dz = f.z - o.z; if (hypot(X, Z) > R - 2.5) { dx = -X; dz = -Z; } const l = hypot(dx, dz) || 1; return { ...stay, mx: dx / l, mz: dz / l }; } } if (q.lean.st === 'on' && X * sin(q.lean.a) + Z * cos(q.lean.a) > R - 4) return { ...stay, mx: -sin(q.lean.a), mz: -cos(q.lean.a) }; }
    if (p.st === 'dead') return f.grounded ? stay : null; const d = hypot(p.x - f.x, p.z - f.z), maze = I.key === 'rooms', mine = f.champ ? q.leg > 3 && q.aboard > .8 : maze ? d < 10 && abs(p.y - f.y) < 3 && !this.walled(w, f, p) : margin(I, p.x, p.z) > -1 && p.y > I.y - 2 && p.y < I.y + 9;
    if (!a.awake) { if (mine || f.hurtT > 0 && !f.champ) { a.awake = 1; a.wait = .5; } else return stay; }
    if (!mine && f.grounded && groundAt(w, f.x, f.z, f.y) !== null) { if (d > 14) a.awake = 0; const l = hypot(f.x - I.x, f.z - I.z) || 1; if (!maze && margin(I, f.x, f.z) < 1) return { ...stay, mx: -(f.x - I.x) / l, mz: -(f.z - I.z) / l }; return stay; }
    return null;
  },
};
/* For testing: on Launch Pad One with nobody else about, the dish between you and the old satellite. */
export function skip(w) { const q = w.quest, p = w.f[0]; q.at = P('pad'); q.check = ISLE.pad; Object.assign(p, { x: 7.5, y: at(w, 'pad').y, z: -18.2, yaw: -2.3, vx: 0, vy: 0, vz: 0, grounded: true, st: 'free' }); for (const f of w.f) if (f.post === ISLE.pad) { f.st = 'dead'; f.lives = 0; } }
export { stars } from './brazil.js';
