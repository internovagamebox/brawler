// World Tour: one player against eight nations. No drawing, sound or browser calls here, so a server can run the same rules later.
import { harder } from './sim.js'; import { ROSTER } from './roster.js';
/* second: hearts for the others, when only the first has `lives`. pals: squadmates beside you. squads: rival squads. per: fighters in each. lives: hearts for each rival. */
export const HEARTS = 3, SQUADMATE = 'normal';
export const STOPS = [ // [TEST] every number here is a first guess, to be tuned with real players
  { place: 'brazil', own: true, home: 'br', win: 80, note: 'Break the three golden suns above the drums, then beat Vento on the peak.', tip: 'press Jump just as you land on a drum to bounce higher and hit twice as hard.' }, // a stop with its own arena: place names the country, home is its flag
  { place: 'mexico', own: true, home: 'mx', win: 85, note: 'Break the three piñatas, carry each key to its lock, then beat El Trueno by the bell.', tip: 'block when a rival is close. Get knocked down and you drop the key.' },
  { place: 'nigeria', own: true, home: 'ng', win: 90, note: 'Switch on the three speakers, watch out for the buses, then beat Zuma on the top stage.', tip: 'keep hitting a speaker. If you stop, its lights go out one by one.' },
  { place: 'egypt', own: true, home: 'eg', win: 95, note: 'Find the golden key in the tomb, open the sun door, then beat Nefra on the pharaoh\'s crown.', tip: 'when the sandstorm blows, hold Block and you stand firm.' },
  { place: 'japan', own: true, home: 'jp', win: 100, note: 'Catch the medal thief in the neon alleys and on the night train, then beat Oyama on the tower roof.', tip: 'on the train, jump the low signs and stay down for the high ones.' },
  { place: 'england', own: true, home: 'en', win: 110, note: 'Wind the great clock, stay on its face for a minute, then beat Lady Sterling beside the bell.', tip: 'near the middle of the clock the hands are slower and easier to jump.' },
  { place: 'iceland', own: true, home: 'is', win: 130, note: 'Carry fire to the three beacons, over breaking ice and through the ice cave, then beat Freya Storm on the volcano.', tip: 'the ice breaks soon after you stand on it, so keep moving.' },
  { place: 'usa', own: true, home: 'us', win: 200, note: 'Hold the three big buttons, board the rocket before the countdown ends, then beat Severin on the way up to space.', tip: 'stay on a button until its ring is full. If you are hit, you wait a moment.' },
];
for (const id in ROSTER) { const s = STOPS.find(s => s.place === ROSTER[id].place); if (s) s.boss = id; } // who waits at the end. A boss whose stop is not in the tour yet is left out
/* An arena of its own is fetched when it is needed (packs.js). This hands its rules to the stop. */
export function arrive(place, R) { for (const s of STOPS) if (s.place === place) { s.stage = R[place.toUpperCase()]; s.crew = R.lineup; s.stars = R.stars; } }
export const LIFE_BONUS = 10, AGAIN = .5; // coins for each heart you have left; a stop you have already won pays half
/* Eight rival nations, never your own. Stop 7 has two squads, so a ninth joins it. */
export function rivals(all, mine, rng = Math.random) { const q = all.filter(f => f !== mine); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } return settle(q, mine).slice(0, STOPS.length + 1); }
/* A stop with its own arena is always against that country, even if it is yours [owner, Dec 29: the map must look the same for everybody]. Then the rivals wear its colours the other way round. Older saved tours are put right too. */
export const homeOf = (home, mine) => home === mine || home === 'en' && mine === 'gb'; // England has its own flag, and is the home game for players who picked the UK's
export function settle(q, mine) { STOPS.forEach((s, n) => { if (!s.home || q[n] === s.home) return; let at = q.indexOf(s.home); if (at < 0 && s.home === 'en') at = q.indexOf('gb'); if (at >= 0) q[at] = q[n]; q[n] = s.home; }); return q; }
/* The Hard Tour [owner, Dec 29, 2026] opens once you have won the World Tour. Every rival is one step cleverer and their Limit Break fills faster; nobody gets more health or hits harder. [TEST]
   The squadmate [owner, Dec 29, 2026] is offered free after STUCK losses in a row at the same stop: they always come back, stay with you, and cannot do the task for you. */
export const HARD = { up: { weak: 'weak', easy: 'normal', normal: 'hard', hard: 'hard' }, zeal: 1.25, pay: 1.5 }, STUCK = 3;
/* Rivals on the tour have a little less life than you [owner, Dec 30, 2026]: every hit counts for more, and ordinary ones also fly a little further. [TEST] */
export const FRAIL = { crew: 1.3, boss: 1.05, /* was 1.15: orbs in the boss fights help you now, so they last a little longer [owner, Dec 31] */ fly: .92 };
/* The fighters for a stop, you first and your squadmate last. */
export function lineup(n, mine, flags, { hard = false, pal = false } = {}) {
  const F = crewOf(n, mine, flags); for (const c of F) if (c.team) { c.frail = c.champion || c.boss ? c.frail || FRAIL.boss : c.frail || FRAIL.crew; if (!c.champion && !c.boss) c.tough = (c.tough || 1) * FRAIL.fly; } if (hard) for (const c of F) if (c.team) { c.bot = c.champion ? 'hard' : HARD.up[c.bot]; if (c.ways && c.champion) { c.ways = harder(c.ways); c.quick = Math.max(c.quick, .8); } /* hard fighters hardly wait as it is */ c.zeal = (c.zeal || 1) * HARD.zeal; } if (pal) F.push({ team: 0, flag: mine, bot: SQUADMATE, lives: 1, pal: 1 }); return F;
}
function crewOf(n, mine, flags) {
  const s = STOPS[n]; if (s.crew) return s.crew(mine, flags[n], HEARTS); const F = [{ team: 0, flag: mine, bot: null, lives: HEARTS }]; for (let i = 0; i < (s.pals || 0); i++) F.push({ team: 0, flag: mine, bot: SQUADMATE, lives: s.lives > 2 ? 2 : s.lives });
  for (let q = 0; q < (s.squads || 1); q++) for (let i = 0; i < s.per; i++) { const c = !q && !i && s.champion; F.push({ team: q + 1, flag: flags[q ? STOPS.length : n], bot: c ? c.level : s.level, lives: c ? c.lives : i && s.second || s.lives, tough: c?.tough, zeal: c?.zeal, champion: !!c, boss: c?.boss }); if (c?.boss) F.at(-1).champion = false; }
  return F;
}
export const worldOf = (n, blade = '', hard = false) => STOPS[n].stage ? { map: 'tower', timeline: false, hazards: false, drops: false, stage: { ...STOPS[n].stage, blade, hard }, tour: { stop: n, floor: 0, long: 900 } } : ({ map: STOPS[n].place === 'tower' ? 'tower' : 'arena', blade, timeline: false, hazards: STOPS[n].hazards, tour: { stop: n, floor: STOPS[n].floor || 0, long: STOPS[n].place === 'tower' ? 80 : 120 } });
/* What a win pays. before: 0 the first time, 1 half pay, once a day, 2 a few coins from then on [owner, Jan 2, 2027]. */
export const FEW = 10;
export function reward(n, hearts, before, hard = false) { if (before === 2) return { win: FEW, bonus: 0, total: FEW }; const k = (before ? AGAIN : 1) * (hard ? HARD.pay : 1), win = Math.round(STOPS[n].win * k), bonus = Math.round(hearts * LIFE_BONUS * k); return { win, bonus, total: win + bonus }; }
