// Fight rules only: no drawing, no sound, no browser calls.
// Fixed 60 steps a second, so the same file can later run on a match server.
// Units are metres and seconds. Yaw 0 faces +z. Numbers follow combat_system.md.

export const DT = 1 / 60;

export const DEFAULT_TUNE = {
  run: 8, jump: 1.9, gravity: 36, dodge: 15.5,
  kb: 1, growth: 1, dmg: 1, atk: 1, steer: 9.7,
};

export const RULES = {
  hold: .19, dodgeTime: .28, dodgeInv: .22, dodgeCd: .75, leap: 3.2, respawn: 1, spawnInv: 1.5, afterLaunch: .7,
  guardMax: 100, guardRefill: 20, guardWait: 1, blockDmg: .2, blockCost: { light: 10, trip: 10, fin: 25, sign: 35, spike: 25, heavy: 50, burst: 50, max: 999 }, breakStun: 1, blockedLag: .45,
  charge: { full: .9, max: 2.4, walk: 2.6, credit: .24, stun: .84 }, // hold Attack: the bar fills, stays ready, then lets go by itself
  gap: .15, chainReset: .5, uses: 20, ammo: 30, stride: 4.2, zapCd: 5, // ammo: shots in a gun; a big one costs 2, a full charge 5. stride: how fast you walk while firing
  swap: .12, swapCare: .5, swapAgain: 1.2, bought: 14, looseLife: 8, looseFly: .6, looseWait: 1.5, worn: 5, // changing weapons, and weapons left on the floor
  shield: 30, shieldTime: 10, surgeTime: 8, surgeDmg: 1.4, surgeKb: 1.25,
  down: .45, rise: .35, // after an uppercut: time flat on the back, then getting up. Nobody can hit them meanwhile.
  quickTime: 8, quickRun: 1.25, quickDodge: .5, repair: 40, unhurt: 5, rally: { heal: 15, time: 3, near: 8 }, wingsAt: -4.5, wingsInv: 1,
  powers: { surge: .20, quick: .195, shield: .18, repair: .18, wings: .125, rally: .12 }, // how often each one lands
  save: { below: -.8, up: 11, over: 1.4, fast: 13, again: 10, bots: { easy: 0, normal: .3, hard: .75 } }, // the last chance: with both air jumps gone, Jump once more throws you back at solid ground. up: from how far down it still reaches. again: seconds before it works a second time
  gaugeDeal: .6, gaugeTake: .4, gaugeBlock: 2,
  weaponEvery: 10, powerFirst: 15, powerEvery: 20, powerWarn: 5,
};

// s wind-up, a active, l time until the next hit may start, r recovery if the combo stops.
// Launches: kb speed at 0% damage, gr extra speed per 1%, lift share that goes upward.
const hit = (anim, s, a, l, r, dmg, reach, arc, o) => ({ anim, s, a, l, r, dmg, reach, arc, lunge: 5, ...o });
const go = (kb, gr, lift) => ({ kb: kb * 1.06, gr: gr * 1.06, lift, fin: 1 }), G = RULES.gap;
// step: hands, swords and hammers drive forward this fast (m/s) as they strike and push the rival along, so every hit gains ground. near: how close they come. hy: how high the hit lands.
// The stun gun has no step: it keeps its distance and works with laser bolts [owner].
const HIGH = { step: 11, hy: 1.5 }, LONG = { ...HIGH, near: 1.4 }, // punches stop at arm's length, so the arm is seen at full stretch
  CUT = { step: 10, near: 1.25 }, SMASH = { step: 9, near: 1.35, lunge: 4 }, LINE = { step: 10, near: 2.15 };
/* Mystery orbs [trial, owner Dec 29, 2026]: touch one, a slot spins, and the prize starts by itself. Off unless the world is made with `orbs`.
   again: how long before the same person can be frozen or shocked once more. Damage is meant to sit near one five-hit combo if about seven of the ten shots land [owner, Dec 31, 2026: "about 10", from three]. */
export const ORB = {
  first: 10, every: 24, full: { first: 5, every: 15, spots: 3, group: [.4, .4, .2] }, apart: [3.4, 6.5], /* in a match of 24, where one in 24 seconds was so rare that nobody met one: three islands at once with one, two or three orbs on each (group: how often), so rivals with powers meet, fire against ice. What is in each is chance, as ever [owner, Dec 31, 2026] */ warn: 3, spin: 1.2, shots: 10, range: 13, homing: 1.1,
  odds: { fire: .20, ice: .20, bolt: .20, shield: .15, fists: .11, limit: .08, fly: .063, swords: .07, beast: .06, tide: .05, genie: .045 }, behind: 1.5, ahead: .6, // the jackpot's odds, times this
  more: .2, guard: 9, power: { ...go(6.5, .055, .5), dmg: 7, wide: 1.25, ice: 4 }, /* every shot is bigger than the one before, and the last is a power shot: fire and lightning launch like a finisher, ice freezes solid once more [owner, Dec 31, 2026]. more: extra damage each shot. guard: what blocking a small one costs; ten in a row are more than a guard can take. */
  fire: { speed: 19, dmg: 1, stun: .12, burn: 3, rate: 2 }, ice: { speed: 23, dmg: 1, stun: .11, hold: 1.1, tap: .17, again: 5 }, bolt: { speed: 44, dmg: 1, stun: .10, hold: .6, again: 3, jump: 5.5, share: .5 },
  fists: 10, // seconds the golden fists last
};
/* Orbs in a World Tour boss fight [owner, Dec 31, 2026: "add the power ups to the fight so it has variation and an element of unpredictability"]. One at a time, any prize but the one before it. first, then gap: seconds until the next, drawn again each time. grace: how long it is yours alone; after that the boss may go for it. The boss never gets wings from one. [TEST] */
/* Rivals in the World Tour who throw an element themselves [owner, Jan 1, 2027: Japan's ninjas]: a few plain shots, then they must come close until the next lot. The glow in their hand says which it is. far: backs away from you until their hand is empty. first, rest: seconds until the first lot, and between lots. Never a growing or a power shot, and lightning never takes your weapon. [TEST] */
export const THROWS = { n: 3, first: .8, rest: 5.5 };
export const BOSSORB = { first: [3, 6], gap: [5, 10], warn: 1.2, grace: 3.5, clear: [3.6, 11] };
export const ELEMENTS = ['fire', 'ice', 'bolt'];
/* Spirits [plan agreed by the owner, Dec 31, 2026]: a rare orb gives you one; it waits until you tap the signature button. Never with the golden fists or the wings, and at most two out in one arena.
   swords: eight blades circle you. Every blow you land, with any weapon and in the air, sends one after it, and a finisher sends three. Blocks, dodges and distance beat them. fly: seconds to the rival. back: until that blade can go again. [TEST] */
/* swords, chip: what a sword costs a guard that stops it. One follows every blocked blow, so a block wears down sooner [owner, Dec 31, 2026]. */
export const SPIRIT = { most: 2, swords: { time: 12, n: 8, fly: .20, gap: .07, back: .75, dmg: 1.4, fin: 3, chip: 6 },
  /* The horned lion [owner, Dec 31, 2026]. It fights instead of you: a tap is a swipe, holding makes it crouch and letting go sends it off in a pounce, and a rival in the air is pulled down. Your weapon is put away meanwhile. It goes when the time is up or when its owner has been hit `hits` times (owner: "maybe 5"; tested against 3 and 7).
     run: metres a second. near: how close it stops. far: how far from its owner it will go. watch, warn: left alone this long, it swipes once by itself at a rival this close to its owner, so it guards you while you are caught. each claw: how long, when it lands, what it does. */
  beast: { time: 10, hits: 5, run: 15, near: 2.05, flank: 1.05, weave: .8, dash: 21, far: 11, away: 9, reach: 2.8, daze: .9, watch: .4, warn: 3.6, side: 1.95, rest: .4, cost: 20,
    claws: [{ len: .29, at: .12, dmg: 5 }, { len: .29, at: .13, dmg: 6 }, { len: .66, at: .28, dmg: 10, ...go(7.2, .064, .55) }],
    pounce: { least: .38, full: .80, most: 1.4, speed: 17, top: 1.5, dmg: 15, cost: 50, ...go(9.6, .083, .5) },
    /* Held until it blazes, the pounce is its power move [owner, Dec 31, 2026]: it tears through the rival three times, each time from another side, then bursts. cuts, end: when, in seconds. out: how far past them it runs. A dodge, a timed block or five hits on its owner still answer it. */
    power: { dmg: 4, cost: 60, hold: 1 }, cut: { dmg: 3, cost: 25, hold: 1 }, nova: { dmg: 11, cost: 60, ...go(10.2, .085, .55) }, rend: { cuts: [.17, .36, .55], turns: [.5, 4.0, -.6], end: 1.02, len: 1.42, out: 2.9, speed: 34 }, leap: { len: .42, dmg: 10, cost: 25, down: 13 } },
  /* The Storm goddess [owner, Dec 31, 2026]. She fights instead of you, from further off than the lion and with less harm, but her water pushes: rivals are carried towards the edge. A wave runs along the floor and can be jumped or side-stepped; a rival in the air is thrown down by a spout.
     stand: how near she goes to whip. swell: the third tap's wave. surge: the big one, held and let go. at: when it sets off. run: how far it goes; it never crosses an edge. wide: half its width. tall: jump higher than this and it passes under you. wet: seconds they stay wet: fire goes out, lightning hurts them more (shock), ice takes hold whatever the wait (cold: and longer). */
  tide: { time: 10, hits: 5, glide: 13, stand: 2.3, flank: 1.15, reach: 4.3, far: 11, away: 9, daze: .9, watch: .4, warn: 3.6, rest: .6, cost: 16, wet: 5, shock: 1.35, cold: 1.3,
    lashes: [{ len: .30, at: .12, dmg: 5 }, { len: .30, at: .12, dmg: 6 }],
    swell: { at: .17, len: .80, speed: 16, run: 8, wide: 2.0, tall: .95, dmg: 9, cost: 25, ...go(7.8, .067, .40) },
    draw: { least: .38, full: .85, most: 1.45 }, surge: { at: .12, len: .95, speed: 18, run: 12, wide: 3.2, tall: 1.25, dmg: 15, cost: 50, ...go(9.4, .082, .38) },
    /* Held until she blazes: the storm. A whirlpool opens under the rival (open: seconds of warning, to jump or run out of it), lifts them, lightning strikes three times, and the sea comes down on them. */
    drown: { dmg: 4, cost: 60, hold: 1 }, strike: { dmg: 4, cost: 25, hold: 1 }, crash: { dmg: 13, cost: 60, ...go(10.2, .085, .52) }, storm: { open: .45, wide: 2.2, bolts: [.80, 1.08, 1.36], end: 1.78, len: 2.2 },
    spout: { at: .22, len: .58, wide: 1.9, dmg: 10, cost: 25, down: 13 } },
  /* The genie [owner, Dec 31, 2026]. He rises from the lamp in your hand and grants three wishes: Attack is a giant fist, Block a shield for your whole squad (and you still block), Jump a clap that throws everybody near you back (with nobody near, it is only a jump). He is slow and the strongest of the four, and you can't punch while you hold the lamp, so rivals should rush you. He goes with you anywhere, being tied to the lamp.
     The last wish is the greatest: `last` is what changes. lock: when the fist's place is settled; from then until `at` it can be stepped away from. wide: how far round it reaches. */
  genie: { time: 16, hits: 5, wishes: 3, far: 10, rest: .16, daze: .9, side: 1.35, back: .5,
    fist: { lock: .34, at: .62, len: .95, wide: 1.75, dmg: 22, cost: 60, ...go(8.6, .076, .5) }, fistLast: { lock: .54, at: .88, len: 1.60, wide: 2.8, dmg: 32, cost: 80, ...go(10.6, .087, .55) },
    clap: { at: .44, len: 1.0, wide: 4.6, high: 3.2, near: 5.4, dmg: 14, cost: 45, ...go(8.8, .070, .42) }, clapLast: { at: .58, len: 1.35, wide: 6.2, high: 4.2, near: 5.4, dmg: 22, cost: 70, ...go(10.4, .082, .48) },
    ward: { at: .28, len: .75, reach: 14, shield: 30, time: 8 }, wardLast: { at: .28, len: .95, reach: 14, shield: 45, time: 10 } } };
const CALLING = hit('call', .34, .02, .02, .12, 0, -9, 0, { lunge: 0, firm: 1 });
const pet = f => f.beastT > 0 || f.tideT > 0 || f.genieT > 0, outNow = f => f.bladeT > 0 || pet(f); // a spirit is with them
export const canCall = (w, f) => !!f.spirit && !(f.fistT > 0 || f.soarT > 0 || outNow(f)) && w.f.reduce((n, e) => n + (outNow(e) ? 1 : 0), 0) < SPIRIT.most;
export const COMBOS = {
  none: [hit('jab', .066, .05, .05, .16, 3, 1.7, 110, LONG), hit('cross', .066, .05, .05, .16, 3, 1.7, 110, LONG), hit('kick', .083, .06, .04 + G, .16, 4, 1.8, 110, HIGH), hit('sweep', .10, .07, .04, .18, 4, 1.8, 200, { step: 9, hy: .4 }), hit('upper', .20, .08, .02, .26, 6, 1.7, 120, { ...go(7.5, .06, .5), step: 8, hy: 1.7 })],
  sword: [hit('slashR', .10, .07, .06, .16, 4, 2.4, 120, CUT), hit('slashL', .10, .07, .06, .16, 4, 2.4, 120, CUT), hit('rise', .10, .07, .06 + G, .18, 5, 2.4, 110, CUT), hit('spinW', .10, .08, .05, .20, 5, 2.4, 300, CUT), hit('launch', .26, .08, .02, .30, 8, 2.4, 140, { ...go(8, .07, .55), ...CUT })],
  hammer: [hit('slashR', .20, .08, .08, .24, 5, 2.8, 130, SMASH), hit('slashL', .20, .08, .08, .24, 6, 2.8, 130, SMASH), hit('pound', .22, .08, .07 + G, .26, 6, 2.8, 110, SMASH), hit('spinW', .18, .08, .07, .28, 7, 2.8, 300, SMASH), hit('launch', .42, .10, .02, .42, 10, 2.8, 140, { ...go(9, .06, .8), ...SMASH })],
  /* The spear [owner, Dec 31, 2026: held in both hands, with some one-handed jabs and swings, and a throw to end the Limit Break]. Called `pike` in the code, because `spear` is Nefra's own. The longest reach of the found weapons and the narrowest line: step off it and get inside. tests/pike.mjs holds it beside the sword. */
  pike: [hit('pJab', .09, .07, .05, .15, 4.2, 3.0, 66, LINE), hit('pThrust', .10, .07, .05, .17, 4.7, 3.0, 66, LINE), hit('pBack', .10, .07, .05 + G, .18, 5.2, 2.8, 150, LINE), hit('pTwirl', .10, .08, .05, .20, 5.2, 2.7, 300, { ...LINE, hy: .5 }), hit('pHeave', .26, .09, .02, .32, 8.4, 2.8, 100, { ...go(8.1, .070, .72), ...LINE, hy: 1.6 })],
/* The gun [owner, Jan 1, 2027: "slow ... needs more rapid firing and needs to be discarded after a while"]: a burst of four quick bolts and a big one, fired on the move. Each bolt is light; what counts is keeping it up. It has RULES.ammo shots, hit or miss, and then it is thrown away. */
  gun: [0, 1, 2, 3].map(k => hit('bolt', .03, .10, k === 2 ? G : 0, .12, 2.6, 6, 0, { bolt: 1, lunge: 0, stride: 1 })).concat(hit('blast', .12, .10, .02, .12, 7, 6, 0, { ...go(7.5, .065, .55), bolt: 2, zap: .6, lunge: 0, stride: 1 })),
  air: [hit('airkick', .07, .06, .05, .12, 3, 1.8, 130), hit('kick', .07, .06, .05, .12, 3, 1.8, 130), hit('spinkick', .07, .06, .05 + .08, .12, 3, 1.8, 200), hit('flip', .09, .06, .04, .14, 4, 1.8, 160), hit('smash', .14, .08, .02, .24, 5, 1.9, 130, { ...go(8.5, .07, .2), air: 1 })],
};
export const HEAVY = {
  none: hit('charge', .34, .08, .02, .28, 11, 1.9, 100, { ...go(8, .07, .55), lunge: 7, step: 12 }),
  sword: hit('wide', .36, .10, .02, .30, 15, 2.7, 160, { ...go(8.5, .095, .6), ...CUT, step: 12 }),
  hammer: hit('over', .58, .12, .02, .42, 24, 3.0, 120, { ...go(10, .115, .6), ...SMASH, step: 11 }),
  pike: hit('pDrive', .36, .10, .02, .33, 16, 3.5, 52, { ...go(8.4, .09, .4), ...LINE, lunge: 9, step: 13 }),
  gun: hit('blast', .45, .13, .02, .26, 12, 6, 0, { ...go(7.5, .06, .5), bolt: 2, lunge: 0 }),
};
/* The full charge: one for hands and feet (each hero shows it their own way, all equal) and one for each weapon.
   rise: upward speed, so the rival somersaults for the same time whatever hit them. far: how far ahead a wave of light carries, and how wide in degrees. */
const max_ = (anim, s, a, l, r, dmg, reach, arc, kb, gr, o) => hit(anim, s, a, l, r, dmg, reach, arc, { kb: kb * 1.06, gr: gr * 1.06, lift: 0, rise: 14.4, fin: 1, max: 1, ...o });
export const UNLEASH = {
  none: max_('unleash', .24, .12, .02, .42, 18, 2.3, 130, 5.4, .085, { lunge: 11 }),
  sword: max_('crescent', .22, .16, .02, .44, 23, 2.9, 360, 5.0, .120, { lunge: 3, far: [4.6, 60] }),
  hammer: max_('golf', .46, .14, .02, .52, 32, 3.2, 360, 4.2, .150, { lunge: 4 }),
  pike: max_('pPlant', .32, .16, .02, .48, 24, 3.2, 360, 4.8, .122, { lunge: 3 }),
  gun: max_('beam', .20, .26, .02, .44, 19, 8, 0, 4.8, .078, { bolt: 3, lunge: -3.5 }),
};
/* Three first hits chosen by what you are doing [owner, Dec 27, 2026: in the game]. moves: false makes a world without them. No new button, and each stands where a tap used to swing at nobody or start the same combo.
   RUSH: tap at full speed with nobody in arm's reach. A lunge that opens the combo; a miss leaves you open. Not with the stun gun, which keeps its distance.
   TRIP: pull the stick away from a rival close by and tap. A low sweep under a block. Jumping, dodging or any quicker hit beats it.
   SPIKE: the same in the air. Sends the rival straight down. */
const CAST = Object.fromEntries(Object.entries({ none: 'cross', sword: 'slashR', hammer: 'slashR', pike: 'pJab', gun: 'bolt' }).map(([k, n]) => [k, hit(n, .08, .04, .02, .08, 0, 0, 0, { cast: 1, lunge: 0 })])); // a quick burst, about one in a quarter of a second; the flinch in ORB is shorter than that gap, so the next shot can always be blocked [owner, Dec 31, 2026]
const POWER_CAST = Object.fromEntries(Object.entries(CAST).map(([k, m]) => [k, { ...m, s: .24, a: .06, r: .16 }])), powerNext = f => f.shots === 1 && !f.shoot; // a beat longer, so it can be seen coming
const rush = (anim, s, dmg, reach) => hit(anim, s, .18, .05, .40, dmg, reach, 110, { step: 15, near: 1.3, lunge: 10, hy: 1.3, rush: 1 });
export const RUSH = { none: rush('flykick', .16, 6, 1.8), sword: rush('thrust', .16, 7, 2.3), hammer: rush('ram', .22, 9, 2.3), pike: rush('pDash', .17, 7, 2.7) };
export const TRIP = hit('trip', .24, .10, .02, .34, 5, 2.1, 220, { step: 9, near: 1.2, lunge: 3, hy: .4, trip: 1 });
export const SPIKE = hit('axe', .26, .12, .02, .32, 9, 2.1, 150, { ...go(6, .09, 0), air: 1, lunge: 6, spike: 1 });
export const PULL = { back: 2.1, trip: 2.9, spike: 3.2, far: 2.5, again: 1.6 }; // how far round the stick must point (radians), how near the rival must be, and how long before the same rival can be tripped again
/* Two answers from behind a block [owner, Dec 27, 2026: in the game].
   COUNTER: press Block just before a hit lands. No damage, that one attacker staggers, and a tap of Attack strikes back. Pressing again too soon gives only a plain block. Sweeps, full charges and Limit Breaks beat it.
   BREAKOUT: hits you block fill a store, about three full combos' worth [owner, Dec 27, 2026: three times slower]. Dropping Block to recover does not lose it at once. Full, a tap of Attack while blocking (or just after) sweeps all round and rises through whoever it caught. Lost when the block breaks. */
/* A prize from an orb wears a block down instead of being stopped by it [owner, Dec 31, 2026]: Golden Fists, Power Surge and every attack on wings cost the guard twice as much, and more of the damage gets through. All ten shots of an element break it. A timed block still turns them. Limit Breaks, throws and full charges always beat a block. */
export const PRESS = { cost: 2, dmg: .35 };
export const BLOCK = { early: .2, again: .5, stagger: .8, fresh: .1, answer: .75, late: .35, near: 4, keep: 10, fade: 10, inv: .30, fill: { light: 6, fin: 11, heavy: 11, spike: 11, sign: 11 }, beats: ['trip', 'max', 'burst'] };
const answer = (anim, s, dmg, reach, o) => hit(anim, s, .10, .02, .24, dmg, reach, 130, { ...go(7.5, .065, .5), step: 13, near: 1.3, lunge: 7, hy: 1.3, ...o });
export const RIPOSTE = { none: answer('charge', .12, 9, 2.0), sword: answer('wide', .13, 11, 2.7), hammer: answer('launch', .18, 13, 3.0), pike: answer('pBack', .14, 10.5, 2.8), gun: answer('gunbash', .12, 9, 2.1) };
export const BREAKOUT = [hit('trip', .16, .12, 0, 0, 5, 2.4, 360, { lunge: 0, hy: .4, burst: 1 }), hit('skyrise', .06, .20, .02, .50, 11, 2.8, 360, { ...go(7, .07, .85), lunge: 0, hy: 1.4, burst: 2 })];
/* The grab [owner, Dec 31, 2026]: Attack from behind a block, when there is nothing to counter and no breakout ready. It takes hold of somebody who only blocks. Turn them with the stick, and they are thrown the way you face.
   Beaten by a jump, a dodge, any quicker hit, and by whoever is held tapping fast. taps: how many it takes. again: seconds before the same fighter can be taken hold of. */
/* Breaking a combo [owner, Dec 31, 2026]: while hits one to four hold you, a block held from before does nothing. Press Block afresh in the gap after the third hit: one try for each combo. keep: the block stays up this long, so a quick tap at the right moment is enough. Online the press reaches the server late: w.late(f) says by how many seconds, and that much is forgiven, so a slow line doesn't shut the gap. slack: how long after the next hit was due before the combo counts as dropped. bots: how often computer fighters time it right. */
export const BREAK = { keep: .2, slack: .05, bots: { easy: .06, normal: .2, hard: .3 } };
export const GRAB = hit('snatch', .15, .08, .02, .36, 0, 1.3, 100, { lunge: 5, grab: 1 }), HOLD = { time: .65, least: .22, taps: 3, again: 1.6, gap: .85, lag: .28, bots: { easy: .02, normal: .05, hard: .08 } }, THROW = { dmg: 10, ...go(6.8, .062, .75), rise: .38, high: 4, hang: .16, fall: 34, lag: .5 }, /* The air chase [owner, Dec 31, 2026]: after a launching fifth hit, Jump flies up after the rival; each tap of Attack lands one more of three hits, then they are slammed down into the floor. The game does the aiming. wait: how long the offer stands. back: how far past an edge it can still bring them in from. taps: what the rival needs to slip away before the slam. */
  CHASE = { wait: 1.25, /* was .85 [owner, Jan 2, 2027: "very hard to land the entire combo"] */ fly: .24, high: 3.2, gap: 1.05, reach: 9, back: 2.5, hits: [1.5, 1.5, 2], next: .30, wind: .15, taps: 5, dmg: 6, ...go(6.2, .055, .7), lag: .42, slip: { weak: 1, easy: 1.5, normal: 2.6, hard: 4 } /* a computer fighter's taps a second: it took them .7 s to get loose */, bots: { easy: .12, normal: .4, hard: .7 } }; // a leap straight up with the rival, then straight down into the floor with them [owner, Dec 31, 2026]
/* Bending a launch [owner, Dec 31, 2026]: hold the stick across the way you are thrown and your path turns, never your speed. It has to happen in the first moments. */
export const BEND = { most: .35, time: .2, least: 5 };
/* Signature moves [owner, Dec 31, 2026]: one for each fighter, all equal in strength, on a button of their own. wait: seconds to recharge, the same for everybody. first: seconds before the first one of each life.
   dash: a straight run through everybody in the way. blink: gone, and back behind the rival, so a block facing forward does not help. slam: the ground round you; a jump beats it. pull: drags everybody ahead to you, then a wide sweep throws them out again.
   near and far: from how far away a computer fighter uses it. tests/signs.mjs holds them to equal strength. */
export const SIGN = { wait: 9, first: 2, reach: 6.5 };
const sign = (anim, s, a, l, r, dmg, reach, arc, o) => hit(anim, s, a, l, r, dmg, reach, arc, { fin: 1, sign: 1, lunge: 0, hy: 1.1, ...o });
export const SIGNS = {
  dash: { name: 'Comet Dash', text: 'Runs straight through everybody in the way.', near: 1.5, far: 5, move: sign('sDash', .22, .28, .02, .34, 8, 1.4, 360, { ...go(6.6, .058, .55), lunge: 21, thru: 1 }) },
  blink: { name: 'Shadow Step', text: 'Vanishes, then strikes from behind.', near: 1.5, far: 6, move: sign('sBlink', .46, .10, .02, .32, 8, 1.8, 140, { ...go(6.6, .058, .5), blink: [.16, .32] }) },
  slam: { name: 'Earthshaker', text: 'Shakes everybody round you off their feet. Light hits can\u2019t stop it.', near: 0, far: 2.6, move: sign('sSlam', .30, .10, .02, .32, 9, 3.0, 360, { ...go(6.6, .058, .8), out: 1, firm: 1 }) },
  pull: { name: 'Riptide', text: 'Drags rivals to you, then sweeps them away.', near: 2.2, far: 6, move: sign('sPull', .22, .14, .02, .04, 4, 6.2, 64, { pull: 1.35, then: sign('sSweep', .16, .12, .02, .14, 9, 2.9, 360, { ...go(8.2, .074, .5), whirl: 1 }) }) },
};
const SIGN_OF = { tarn: 'dash', sable: 'blink', rook: 'slam', juno: 'pull', vento: 'dash', trueno: 'slam', zuma: 'slam', nefra: 'pull', oyama: 'slam', sterling: 'dash', freya: 'blink', orbit: 'blink' };
/* Characters players made themselves carry Tarn's or Sable's, the two free fighters': by the body they chose. */
export const signOf = look => SIGN_OF[look] || (typeof look === 'string' && look[0] === '@' ? look[1] === 'f' ? 'blink' : 'dash' : '');
export const BOLT_SPEED = 40;
export const DIVE = hit('dive', .25, .10, .02, .38, 12, 2.5, 360, { ...go(8, .07, .7), lunge: 0 });
/* The rolling landing [owner, Dec 28]: thrown across a gap, tap Attack just before you touch down and you land in a spinning roll that carries on along the floor.
   early: how long before landing the tap counts. late: the same just after. fast: sideways speed that makes it a crossing, so a throw straight up does not count. */
export const ROLLER = hit('roller', 0, .46, .02, .30, 14, 1.9, 360, { ...go(9, .09, .75), lunge: 10.5, hy: .9, roller: 1 }), LANDING = { on: true, early: .6, late: .14, fast: 4, inv: .4 };
export const LIMIT = { s: .5, a: .16, lag: .6, reach: 2.3, dmg: [5, 5, 6, 7, 12], every: .17, last: .34, ...go(13, .13, .6) };
/* The ten-hit Limit Break [owner, Dec 27, 2026]: gather light, nine power hits, a held breath, then an explosion. ten: false in createWorld brings back the old short one.
   Each hit: [pose, damage, seconds before it lands, side it comes from in degrees, heavy, lift given to the rival]. Every kit adds up to the same 35. Heavy hits and the blast also catch the crowd. */
export const TEN = {
  charge: .70, dash: .18, reach: 2.4, lag: .6, out: .5, crowd: 3, near: 2.5, splash: 3, shove: 5, blast: 4.4, blastDmg: 8, soft: .7, last: 15, pause: .52, ...go(13, .13, .6),
  none: { gap: 1.35, stand: 2.7, hits: [['jab', 2, .10, 0], ['cross', 2, .15, 0], ['body', 3, .24, 22, 1], ['kick', 1, .17, -24], ['backkick', 1, .18, 18], ['knee', 3, .25, 0, 1, 7.5], ['jab', 2, .15, -16], ['cross', 2, .13, 16], ['axe', 4, .28, 0, 1, -14]] },
  sword: { gap: 1.55, stand: 2.0, hits: [['slashR', 2, .10, 0], ['slashL', 2, .16, 65], ['spinW', 3, .24, -70, 1], ['rise', 1, .17, 40, 0, 5], ['wide', 1, .16, -110], ['thrust', 3, .24, 0, 1], ['slashR', 2, .15, 110], ['slashL', 2, .14, -60], ['spin2', 4, .30, 0, 1]] },
  hammer: { gap: 1.75, stand: 2.1, hits: [['slashR', 2, .12, 0], ['slashL', 2, .18, 25], ['pound', 3, .27, 0, 1], ['rise', 1, .18, -28, 0, 4], ['over', 1, .20, 18], ['spinW', 3, .22, 0, 1], ['spinW', 2, .15, 0], ['spinW', 2, .14, 0], ['launch', 4, .28, 0, 1, 8]] },
  pike: { gap: 1.95, stand: 3.9, end: ['pThrow', 1.25], hits: [['pJab', 2, .10, 0], ['pThrust', 2, .16, 0], ['pTwirl', 3, .25, -60, 1], ['pHeave', 1, .19, 30, 0, 5], ['pBack', 1, .16, 100], ['pDash', 3, .26, 180, 1], ['pJab', 2, .15, -40], ['pJab', 2, .12, 40], ['pDrive', 4, .30, 0, 1]] }, // and the last one is thrown, from where a leap back has landed
  gun: { gap: 4.4, stand: 4.4, far: 7.5, hits: [['bolt', 2, .14, 0], ['bolt', 2, .13, 0], ['bolt', 2, .13, 0], ['blast', 4, .30, 16, 1], ['bolt', 1, .20, 0], ['bolt', 1, .12, 0], ['bolt', 2, .12, 0], ['blast', 3, .28, -16, 1], ['blast', 3, .16, -16, 1]] },
};
/* The Laser Sword's own moves [owner, Dec 28, 2026: its own combo, Limit Break, downward strike and the rest; stronger than a normal sword but not unfair].
   Every move takes exactly as long as the sword's, so rivals get the same openings. What it adds: about 15% damage and a hand's width of reach, never a harder launch. tests/laser.mjs holds it to that. */
const LCUT = { step: 11, near: 1.45 };
export const LASER = {
  combo: [hit('lStab', .10, .07, .06, .16, 5, 2.6, 90, LCUT), hit('lBack', .10, .07, .06, .16, 5, 2.6, 130, LCUT), hit('lRise', .10, .07, .06 + G, .18, 5, 2.6, 110, LCUT), hit('lSpin', .10, .08, .05, .20, 6, 2.6, 300, LCUT), hit('lSky', .26, .08, .02, .30, 9, 2.6, 140, { ...go(8, .07, .55), ...LCUT })],
  air: [hit('lAirStab', .07, .06, .05, .12, 3.4, 2.0, 130), hit('lAirBack', .07, .06, .05, .12, 3.4, 2.0, 130), hit('lAirSpin', .07, .06, .05 + .08, .12, 3.4, 2.0, 200), hit('lAirFlip', .09, .06, .04, .14, 4.6, 2.0, 160), hit('lAirDrop', .14, .08, .02, .24, 5.8, 2.1, 130, { ...go(8.5, .07, .2), air: 1 })],
  heavy: hit('lCross', .36, .10, .02, .30, 17, 2.8, 160, { ...go(8.5, .095, .6), ...LCUT, step: 12 }),
  max: max_('lLance', .22, .16, .02, .44, 26, 3.0, 360, 5.0, .120, { lunge: 6, far: [6.4, 26] }), // a lance of lightning: longer than the sword's wave of light, and narrower
  rush: rush('lDash', .16, 8, 2.5), trip: { ...TRIP, anim: 'lLow', dmg: 6 }, spike: { ...SPIKE, anim: 'lFall', dmg: 10 }, riposte: answer('lTurn', .13, 12.5, 2.8),
  breakout: [{ ...BREAKOUT[0], anim: 'lLow', dmg: 6 }, { ...BREAKOUT[1], anim: 'lCyclone', dmg: 12.5 }], dive: { ...DIVE, anim: 'lPlunge', dmg: 14 },
  ten: { gap: 1.55, stand: 1.5, hits: [['lStab', 2, .10, 0], ['lStab2', 2, .14, -16], ['lBack', 3, .24, 60, 1], ['lRise', 1, .18, -50, 0, 5], ['lSpin', 2, .16, 40], ['lDash', 3, .26, 180, 1], ['lTurn', 2, .16, 100], ['lLow', 2, .15, -80], ['lCyclone', 5, .30, 0, 1, 8]] },
};
/* The bosses [owner, Dec 28, 2026]: each has a style of their own, and every strength is paid for, so none is simply better than an ordinary fighter. Single player only: `boss` on a fighter is set by World Tour stages and never by an online room.
   run, tough: speed, how hard they are to throw. grit: how many light hits they shrug off in a row while swinging. Their speed counts on foot only: jumps carry as far as anyone's, so every stop can be finished as any of them. They fight with what they were born with and pick up no weapons. tests/bosses.mjs holds them to it. */
const big = (anim, s, dmg, o) => hit(anim, s, .10, .03, .44, dmg, 2.6, 360, { ...go(8, .085, .7), lunge: 2, step: 5, hy: .8, ...o });
export const BOSS = {
  zuma: { name: 'Zuma', run: .78, tough: 1.04, grit: 1, wide: .20, // the bruiser: slow, and every hit is a heavy one
    combo: [hit('zHook', .15, .07, .06, .24, 4, 2.1, 120, HIGH), hit('zCross', .15, .07, .06, .24, 4, 2.1, 120, HIGH), hit('zHead', .17, .07, .06 + G, .26, 4.7, 1.9, 100, HIGH), hit('zBack', .17, .09, .05, .26, 4.7, 2.3, 240, { ...HIGH, step: 8 }), hit('zUp', .32, .09, .02, .40, 7.1, 2.1, 130, { ...go(7.9, .060, .6), step: 8, hy: 1.6 })],
    heavy: big('zPound', .50, 14.3, { ...go(7.4, .078, .7), reach: 2.8 }), max: max_('zQuake', .34, .16, .02, .56, 20.5, 3.2, 360, 4.8, .110, { lunge: 3, far: [5.2, 360] }),
    rush: rush('zRam', .22, 8, 2.1), riposte: answer('zBack', .16, 12, 2.4), dive: { ...DIVE, dmg: 14 },
    ten: { gap: 1.5, stand: 1.7, end: ['zQuake', 2.7], hits: [['zHook', 2, .13, 0], ['zCross', 2, .19, 0], ['zHead', 3, .26, 0, 1], ['zBack', 1, .20, 30], ['zHook', 1, .18, -30], ['zUp', 3, .28, 0, 1, 7], ['zBack', 2, .18, 0], ['zCross', 2, .16, 20], ['zPound', 4, .30, 0, 1, -12]] } },
  freya: { name: 'Freya Storm', run: 1.16, tough: .90, grit: 0, wide: 0, // the athlete: first in, first out, and light on her feet
    combo: [hit('fKnee', .056, .05, .04, .13, 2.6, 1.8, 110, HIGH), hit('fElbow', .056, .05, .04, .13, 2.6, 1.7, 110, HIGH), hit('fKick', .066, .06, .03 + G, .14, 3.4, 1.9, 120, HIGH), hit('fSpin', .080, .07, .03, .15, 3.6, 2.0, 240, HIGH), hit('fFly', .17, .10, .02, .24, 5.4, 2.0, 120, { ...go(7.1, .057, .55), step: 11, hy: 1.7 })],
    heavy: hit('fHeel', .30, .09, .02, .24, 9.5, 2.2, 200, { ...go(7.6, .067, .55), lunge: 8, step: 13 }), max: max_('fStorm', .20, .26, .02, .40, 16.5, 2.6, 360, 5.4, .080, { lunge: 9 }),
    rush: rush('fDash', .12, 5.6, 2.1), riposte: answer('fHeel', .10, 8, 2.1), dive: { ...DIVE, dmg: 11 },
    ten: { gap: 1.3, stand: 2.7, end: ['fComet', 3.0], hits: [['fKnee', 2, .09, 0], ['fElbow', 2, .13, 20], ['fKick', 3, .22, -40, 1], ['fSpin', 1, .15, 60], ['fKick', 1, .14, 150], ['fFly', 3, .24, 0, 1, 7.5], ['fElbow', 2, .14, -60], ['fSpin', 2, .13, 90], ['fHeel', 4, .28, 0, 1, -12]] } },
  oyama: { name: 'Oyama', run: .80, tough: 1.36, grit: 0, wide: .30, // the samurai with a great sword of his own (never lost, never picked up by anyone): hard to shift, good reach, shakes the ground. Slow, and each cut costs less than a found sword's
    combo: [hit('oCut', .13, .07, .05, .22, 3.6, 2.4, 150, HIGH), hit('oBack', .12, .07, .05, .22, 3.6, 2.4, 150, HIGH), hit('oBelly', .14, .08, .05 + G, .24, 4.2, 1.9, 140, { ...HIGH, hy: 1.1 }), hit('oRise', .13, .07, .05, .24, 4.4, 2.35, 120, HIGH), hit('oSweep', .28, .10, .02, .38, 7, 2.5, 320, { ...go(8.4, .066, .42), step: 9, hy: 1.3 })],
    heavy: big('oCleave', .46, 13, { reach: 2.8, hy: .8, ...go(7.8, .080, .9) }), max: max_('oCharge', .30, .16, .02, .56, 20, 2.8, 240, 5.6, .095, { lunge: 14.5 }),
    rush: rush('oRun', .18, 6.5, 2.3), riposte: answer('oBack', .15, 9.5, 2.4), dive: { ...DIVE, anim: 'oSeat', dmg: 13, reach: 2.8 },
    ten: { gap: 1.75, stand: 1.9, end: ['oDrop', 3.2], hits: [['oCut', 2, .11, 0], ['oBack', 2, .15, 0], ['oBelly', 3, .24, 0, 1], ['oRise', 1, .18, 0, 0, 4], ['oCut', 1, .16, 30], ['oSweep', 3, .26, 0, 1], ['oBack', 2, .16, -30], ['oRise', 2, .14, 0], ['oStomp', 4, .30, 0, 1, 6]] } },
  orbit: { name: 'Severin', run: 1.05, tough: 1.05, grit: 0, wide: .05, // the champion [owner: about 7 ft, muscular and athletic, black coat and a flame for hair]: the longest reach, boots that fly, and in his Limit Break one move from each boss before him (Oyama's sweep, Freya's flying knee, Zuma's pound). He pays with light cuts and a slow recovery
    combo: [hit('mCut', .075, .07, .05, .19, 3.1, 2.6, 120, HIGH), hit('mBack', .075, .07, .05, .19, 3.1, 2.6, 130, HIGH), hit('mKick', .095, .07, .04 + G, .21, 3.9, 2.2, 110, HIGH), hit('mRise', .095, .07, .04, .22, 4.1, 2.5, 110, HIGH), hit('mSky', .225, .09, .02, .40, 6.7, 2.5, 300, { ...go(8.1, .066, .75), step: 10, hy: 1.8 })],
    heavy: hit('mPierce', .40, .10, .02, .46, 13.5, 3.2, 60, { ...go(8.2, .085, .35), lunge: 9, step: 13, hy: 1.1 }), max: max_('mNova', .34, .16, .02, .58, 20, 3.1, 360, 5.5, .104, { lunge: 6 }),
    rush: rush('mJet', .14, 6, 2.2), riposte: answer('mBack', .13, 9, 2.6), dive: { ...DIVE, dmg: 12, reach: 2.6 },
    ten: { gap: 1.6, stand: 1.7, end: ['mStar', 3.8], hits: [['mCut', 2, .10, 0], ['mBack', 2, .14, 0], ['oSweep', 3, .26, 0, 1], ['mKick', 1, .16, 40], ['mRise', 1, .15, 0], ['fFly', 3, .26, 0, 1, 7.5], ['mBack', 2, .15, -40], ['mCut', 2, .14, 30], ['zPound', 4, .30, 0, 1, -12]] } },
  vento: { name: 'Vento', run: 1.10, tough: .96, grit: 0, wide: 0, // the kick dancer [owner, Dec 29, 2026: four more bosses]: his heels come from every side, so a block has to be early. Each one is light, and his hands never hit anyone
    combo: [hit('vMoon', .085, .06, .05, .17, 3.1, 2.1, 160, HIGH), hit('vBack', .085, .06, .05, .17, 3.1, 2.1, 130, HIGH), hit('vSweep', .095, .07, .04 + G, .18, 3.5, 2.1, 240, { ...HIGH, hy: .5 }), hit('vWheel', .12, .07, .04, .19, 4.0, 2.1, 120, { ...HIGH, step: 9 }), hit('vSky', .20, .09, .02, .32, 6.2, 2.0, 130, { ...go(7.4, .060, .75), step: 9, hy: 1.6 })],
    heavy: hit('vTwist', .36, .10, .02, .30, 11.5, 2.3, 160, { ...go(7.8, .074, .5), lunge: 8, step: 12, hy: 1.2 }), max: max_('vGale', .26, .28, .02, .46, 17.5, 2.8, 360, 5.2, .088, { lunge: 6 }),
    rush: rush('vSlide', .14, 5.8, 2.2), riposte: answer('vBack', .11, 8.5, 2.2), dive: { ...DIVE, dmg: 11.5 },
    ten: { gap: 1.45, stand: 2.3, end: ['vAxe', 3.2], hits: [['vMoon', 2, .10, 0], ['vBack', 2, .15, 30], ['vTwist', 3, .26, -40, 1], ['vSweep', 1, .16, 60], ['vMoon', 1, .16, 140], ['vSky', 3, .26, 0, 1, 7.5], ['vBack', 2, .15, -60], ['vSweep', 2, .15, 90], ['vTwist', 4, .30, 0, 1, -12]] } },
  trueno: { name: 'El Trueno', run: .94, tough: 1.16, grit: 0, wide: .16, // the wrestler: he throws his whole body at you and sends you a long way. The shortest reach of them all, and a miss leaves him on the floor
    combo: [hit('tChop', .115, .07, .05, .21, 3.6, 1.9, 130, HIGH), hit('tClaw', .115, .07, .05, .21, 3.6, 1.9, 130, HIGH), hit('tBoot', .13, .07, .05 + G, .23, 4.2, 2.0, 90, HIGH), hit('tLariat', .13, .08, .04, .24, 4.4, 2.0, 300, { ...HIGH, step: 8 }), hit('tDrop', .25, .09, .02, .44, 7, 2.1, 100, { ...go(8.6, .070, .45), step: 12, hy: 1.4 })],
    heavy: big('tPress', .48, 13.5, { ...go(8.4, .084, .6), reach: 2.4, lunge: 6, step: 9 }), max: max_('tThunder', .34, .16, .02, .58, 20.5, 3.0, 360, 5.4, .112, { lunge: 8 }),
    rush: rush('tSpear', .16, 7.5, 2.0), riposte: answer('tLariat', .14, 10.5, 2.1), dive: { ...DIVE, dmg: 13.5 },
    ten: { gap: 1.45, stand: 2.0, end: ['tFall', 3.6], hits: [['tChop', 2, .12, 0], ['tClaw', 2, .17, 0], ['tLariat', 3, .26, 0, 1], ['tBoot', 1, .18, 30], ['tChop', 1, .17, -30], ['tDrop', 3, .28, 0, 1, 7], ['tClaw', 2, .17, 20], ['tLariat', 2, .17, 0], ['tPress', 4, .32, 0, 1, -12]] } },
  nefra: { name: 'Nefra', run: 1.0, tough: 1.02, grit: 0, wide: 0, // the spear dancer: the longest reach on the tour, and nothing behind it. A thrust is a narrow line, so step off it and get inside
    combo: [hit('nJab', .078, .07, .05, .19, 3.6, 3.0, 64, HIGH), hit('nLow', .078, .07, .05, .19, 3.6, 2.8, 140, HIGH), hit('nRise', .088, .07, .04 + G, .20, 4.1, 2.8, 100, HIGH), hit('nTurn', .10, .08, .04, .22, 4.4, 2.7, 300, HIGH), hit('nVault', .22, .09, .02, .38, 7, 2.4, 110, { ...go(8.2, .068, .5), step: 10, hy: 1.6 })],
    heavy: hit('nSwing', .46, .10, .02, .48, 13.6, 3.5, 190, { ...go(8.2, .084, .35), lunge: 8, step: 12, hy: 1.1 }), max: max_('nSun', .32, .24, .02, .54, 19.8, 3.2, 360, 5.0, .100, { lunge: 4 }),
    rush: rush('nDash', .16, 6.2, 2.7), riposte: answer('nTurn', .14, 9, 2.7), dive: { ...DIVE, dmg: 12, reach: 2.7 },
    ten: { gap: 1.9, stand: 1.9, end: ['nFall', 3.8], hits: [['nJab', 2, .11, 0], ['nLow', 2, .16, 30], ['nTurn', 3, .26, 0, 1], ['nRise', 1, .17, -40, 0, 5], ['nLance', 1, .20, 90], ['nVault', 3, .28, 0, 1, 7], ['nLow', 2, .16, -60], ['nTurn', 2, .16, 0], ['nSwing', 4, .30, 0, 1]] } },
  sterling: { name: 'Lady Sterling', run: 1.08, tough: .88, grit: 0, wide: 0, // the fencer: the quickest blade and the sharpest answer from behind a block. Each touch costs little, and she flies when she is caught
    combo: [hit('yThrust', .066, .05, .04, .15, 2.4, 2.7, 60, HIGH), hit('yPair', .060, .05, .04, .15, 2.4, 2.7, 60, HIGH), hit('yCut', .080, .06, .04 + G, .16, 3.0, 2.6, 140, HIGH), hit('yDouble', .090, .06, .03, .17, 3.2, 2.6, 240, HIGH), hit('yFinale', .18, .09, .02, .28, 5.6, 2.5, 110, { ...go(7.3, .058, .6), step: 10, hy: 1.7 })],
    heavy: hit('yLunge', .34, .09, .02, .36, 10.5, 3.3, 45, { ...go(7.8, .072, .35), lunge: 11, step: 14, hy: 1.1 }), max: max_('yFlurry', .22, .34, .02, .48, 17, 3.0, 120, 5.2, .084, { lunge: 7, far: [4.8, 40] }),
    rush: rush('yFleche', .12, 5.8, 2.6), riposte: answer('yLunge', .10, 11, 3.0), dive: { ...DIVE, dmg: 11 },
    ten: { gap: 1.7, stand: 2.0, end: ['yStar', 3.6], hits: [['yThrust', 2, .09, 0], ['yPair', 2, .12, 0], ['yLunge', 3, .24, 0, 1], ['yCut', 1, .14, 60], ['yDouble', 1, .15, 140], ['yFleche', 3, .26, 180, 1], ['yPair', 2, .13, -40], ['yCut', 2, .14, 20], ['yFinale', 4, .28, 0, 1, 8]] } },
};
/* Everyone's own five hits with bare hands [owner, Dec 31, 2026], in every kind of fight. Tarn's are the ones everybody had. Different in feel, equal in strength: each is tuned until it wins about half its duels.
   The bosses use the combo they have in the World Tour with numbers of its own here; their toughness, speed and Limit Break stay there. Whoever carries a blade also swings it in the shared moves, at the shared strength. */
const START = .066, as = (m, anim) => ({ ...m, anim }), five = (id, k, { reach = 0, slow = 1, fly = 1, arc = 0 } = {}) => BOSS[id].combo.map((m, i) => ({ ...m, dmg: Math.round(m.dmg * k * 10) / 10, reach: m.reach + reach, arc: m.arc + arc, s: i ? m.s * slow : START, ...(i < 2 ? { near: 1.4 } : {}), ...(m.kb ? { limp: 1, kb: m.kb * fly, gr: m.gr * fly } : {}) }));
const armed = (heavy, max, dash, back) => ({ heavy: as(HEAVY.none, heavy), max: as(UNLEASH.none, max), rush: as(RUSH.none, dash), riposte: as(RIPOSTE.none, back) });
export const STYLES = {
  sable: { combo: [hit('kPalm', START, .05, .04, .14, 3.0, 1.8, 110, LONG), hit('kBack', .056, .05, .04, .14, 3.0, 1.8, 130, LONG), hit('kLow', .070, .06, .03 + G, .15, 3.7, 1.8, 160, { ...HIGH, hy: .5 }), hit('kHeel', .085, .07, .03, .16, 4.3, 1.8, 220, HIGH), hit('kFlip', .17, .09, .02, .26, 6.6, 1.7, 120, { ...go(7.4, .061, .7), step: 8, hy: 1.7, limp: 1 })] },
  rook: { combo: [hit('rBody', START, .06, .06, .26, 3.4, 1.8, 120, { ...LONG, hy: 1.1 }), hit('rElbow', .085, .06, .06, .26, 3.4, 1.8, 120, LONG), hit('rRam', .11, .07, .05 + G, .28, 4.0, 1.8, 100, { step: 12, hy: 1.3 }), hit('rSmash', .13, .08, .05, .28, 4.4, 1.9, 130, { step: 8, hy: 1.6 }), hit('rUp', .24, .09, .02, .38, 6.4, 1.8, 120, { ...go(7.3, .055, .55), step: 8, hy: 1.7, limp: 1 })] },
  juno: { combo: [hit('jSnap', START, .05, .05, .17, 2.5, 1.95, 90, LONG), hit('jTurn', .072, .06, .05, .17, 2.5, 1.95, 140, LONG), hit('jLow', .088, .07, .04 + G, .17, 3.0, 1.95, 240, { ...HIGH, hy: .4 }), hit('jWheel', .11, .07, .04, .18, 3.5, 1.95, 130, { ...HIGH, step: 9 }), hit('jFly', .20, .09, .02, .28, 5.2, 1.9, 110, { ...go(7.5, .060, .5), step: 9, hy: 1.6, limp: 1 })] },
  zuma: { combo: five('zuma', .74, { reach: -.2, slow: .8, fly: .9 }) }, freya: { combo: five('freya', 1.13, { fly: 1.04 }) }, vento: { combo: five('vento', .86) }, trueno: { combo: five('trueno', .80, { slow: .85, fly: .86 }) },
  oyama: { combo: five('oyama', .76, { reach: -.45, slow: .85, fly: .82, arc: -30 }), ...armed('oCleave', 'oCharge', 'oRun', 'oBack') }, orbit: { combo: five('orbit', 1.12, { fly: 1.08 }), ...armed('mPierce', 'mNova', 'mJet', 'mBack') },
  nefra: { combo: five('nefra', 1.05, { reach: -.2, fly: 1.04 }), ...armed('nSwing', 'nSun', 'nDash', 'nTurn') }, sterling: { combo: five('sterling', 1.25, { fly: 1.08, arc: 40 }), ...armed('yLunge', 'yFlurry', 'yFleche', 'yLunge') },
};
/* Which five somebody has: their own, or Tarn's or Sable's for a character a player made, by build. '' is Tarn's. */
export const styleOf = look => STYLES[look] ? look : typeof look === 'string' && look[0] === '@' && look[1] === 'f' ? 'sable' : '';
/* Golden fists [owner, Dec 31, 2026]: a rare prize from an orb. For ten seconds everybody fights with the same five, slower to miss with than a sword because the arms are short, and harder than anything else you can hold. A weapon in the hand waits until they fade. */
export const FISTS = {
  combo: [hit('gCross', START, .06, .05, .17, 4.5, 1.9, 110, LONG), hit('gHook', .072, .06, .05, .17, 5, 1.9, 140, LONG), hit('gBack', .095, .07, .05 + G, .19, 5.5, 1.95, 220, { ...HIGH, step: 12 }), hit('gPound', .125, .08, .05, .23, 6, 2.1, 150, { step: 10, hy: .9 }), hit('gRise', .22, .10, .02, .32, 10, 1.95, 130, { ...go(8.6, .075, .8), step: 10, hy: 1.8 })],
  air: COMBOS.air.map((m, i) => ({ ...m, anim: ['gAirCross', 'gAirHook', 'gAirBack', 'gAirRise', 'smash'][i], dmg: m.dmg * 1.45, reach: m.reach + .1 })),
  heavy: hit('gComet', .33, .10, .02, .30, 18, 2.2, 110, { ...go(9.2, .09, .55), lunge: 11, step: 15 }),
  max: max_('gQuake', .30, .16, .02, .50, 27, 3.3, 360, 5.2, .132, { lunge: 3 }),
  rush: rush('gComet', .16, 9, 1.95), riposte: answer('gBack', .12, 12, 2.1),
};
/* Flight [owner, Dec 31, 2026]: the rarest prize. Twenty seconds of real wings. Hold Jump to rise, let go to hover, hold Block to come down. Never higher than a jumping rival can reach.
   What brings a flyer down for a moment: lightning, a full charge, or the last hit of a combo in the air. Each weapon has a way of its own to fight from above.
   high: metres above the floor. side: speed. late: when the wings start to flicker. clip: how long they stay folded. dash: how fast an attack flies at its rival. from: how far away it may start. */
export const SOAR = { time: 20, high: 3.1, up: 5.6, down: 5, ease: [17, 15, 24], bob: [.95, 2.6], side: 8.6, /* they have weight in the air [owner, Dec 31, 2026]: slow to start and to stop (ease: up, down, sideways), and while they hover they drift up and down (bob: how fast, and how long a round takes) */ late: 3, clip: 2, dash: 17, from: 6.5, wait: .4, glide: 1.5 };
const fly = (anim, s, l, r, dmg, reach, o) => hit(anim, s, .08, l, r, dmg, reach, 360, { lunge: 4, gap: 1.0, above: .7, ...o }), last = o => ({ ...go(8.5, .07, .25), air: 1, ...o }), dive = (anim, dmg, reach, o) => hit(anim, .24, .10, .02, .40, dmg, reach, 360, { ...go(8, .07, .7), lunge: 0, plunge: 1, ...o });
export const FLIGHT = {
  none: { combo: [fly('wKickL', .08, .05, .12, 3, 1.8), fly('wKickR', .07, .05, .12, 3, 1.8), fly('wSpin', .08, .05 + .08, .13, 3.2, 1.9), fly('wHeel', .09, .04, .14, 4, 1.8), fly('wAxe', .15, .02, .24, 5.4, 1.9, last())], heavy: dive('wDive', 14, 2.4) }, // quick kicks, then a diving one
  sword: { combo: [fly('wPassR', .10, .05, .13, 3, 2.3, { pass: 1.7 }), fly('wPassL', .10, .05, .13, 3, 2.3, { pass: 1.7 }), fly('wPassR', .10, .05 + .08, .13, 3.2, 2.3, { pass: 1.7 }), fly('wWheel', .11, .04, .15, 4, 2.3), fly('wCross', .16, .02, .26, 5, 2.4, last({ pass: 1.9 }))], heavy: dive('wPlunge', 12, 2.6) }, // sweeps past and comes back from the other side
  hammer: { combo: [fly('wSwingR', .19, .07, .20, 3.6, 2.6), fly('wSwingL', .19, .07, .20, 3.8, 2.6), fly('wSwingR', .19, .07 + .08, .20, 4, 2.6), fly('wTurn', .19, .06, .22, 4.4, 2.7), fly('wOver', .32, .02, .36, 6, 2.7, last({ kb: 9.4 }))], heavy: dive('wDrop', 12.5, 3.3, { s: .34, r: .52, quake: 1, ...go(8.6, .085, .9) }) }, // slow and wide, and the floor shakes when it lands
  pike: { combo: [fly('wLance', .15, .08, .15, 3, 2.5, { pass: 1.9, lance: 1 }), fly('wLance', .15, .08, .15, 3.1, 2.5, { pass: 1.9, lance: 1 }), fly('wReel', .12, .05 + .08, .16, 3, 2.6), fly('wLance', .14, .04, .17, 3.6, 2.5, { pass: 1.9, lance: 1 }), fly('wCharge', .22, .02, .30, 4.8, 3.0, last({ pass: 2.4, lance: 1 }))], heavy: hit('wThrow', .44, .12, .02, .46, 12, 1.5, 360, { ...go(8.2, .085, .7), lunge: 0, spot: 6 }) }, // charges like a lance, then throws it straight down
  gun: { combo: [0, 1, 0, 1].map((k, i) => hit(k ? 'wShotL' : 'wShot', .13, .13, i === 2 ? .08 : .03, .20, 2.2, 7, 0, { bolt: 1, lunge: 0, free: 1 })).concat(hit('wBlast', .30, .13, .02, .30, 4.4, 7, 0, { ...go(5.6, .045, .5), bolt: 2, zap: .5, lunge: 0, free: 1 })), heavy: hit('wBlast', .42, .13, .02, .34, 9, 7, 0, { ...go(6.4, .05, .5), bolt: 2, lunge: 0, free: 1 }) }, // shoots on the move, and weaker, so nobody hides up there
};
/* Severin's second stage [owner, Dec 31, 2026], in the final of the World Tour only. When about 35% of his life is left (two hearts, so this much damage on the last one), or when he is first thrown off with his last heart, wings burst out and his fire turns purple.
   Blows from the floor pass under him; blows in the air hurt more, and the last hit of a combo up there drops him, stunned, for `stun` seconds. fierce: how much shorter he waits between attacks. */
export const SECOND = { boss: 'orbit', at: 45, act: [1.9, 3.7, 5.2], high: 2.7, air: 1.6, stun: 3, folded: 3.4, fierce: .55, strong: 1.15 };
const winged = f => f.soarT > 0 && !(f.clipT > 0) && !f.sky && !f.flyT && !f.pit && !f.roller && f.st !== 'dead';
export const soaring = f => winged(f) && !f.grounded;
const BLADED = ['oyama', 'orbit', 'sterling'], flightOf = f => FLIGHT[f.weapon !== 'none' ? f.weapon : BLADED.includes(f.boss || f.style) ? 'sword' : (f.boss || f.style) === 'nefra' ? 'pike' : 'none'];
const golden = f => f.fistT > 0 && f.weapon === 'none', hands = f => f.weapon !== 'none' ? null : f.fistT > 0 ? FISTS : f.boss ? BOSS[f.boss] : STYLES[f.style] || null;
const lit = f => f.blade === 'laser' && f.weapon === 'sword', kitOf = (f, k, d) => lit(f) ? LASER[k] : hands(f)?.[k] || d;
const comboOf = (f, set = f.set) => set === 'air' && soaring(f) ? flightOf(f).combo : lit(f) ? LASER[set === 'air' ? 'air' : 'combo'] : set === 'air' && golden(f) ? FISTS.air : set !== 'air' && hands(f)?.combo || COMBOS[set];
export const kitFor = (f, k) => k === 'max' ? kitOf(f, k, UNLEASH[f.weapon]) : kitOf(f, k, HEAVY[f.weapon]); // for the drawing: which move a hold or a full charge would be
export const tenOf = f => kitOf(f, 'ten', TEN[f.weapon]);
export const AIR_MULT = { none: 1, sword: 1.3, hammer: 1.7, pike: 1.3, gun: 1.1 };
export const WEAPONS = ['sword', 'hammer', 'pike', 'gun'];

export const ARENA = { name: "Test island", x: 0, z: 0, y: 0, hole: 0, hx: 0, hz: 0, springs: [], state: "safe",
  r: 9, floor: -14,
  plats: [{ x: 3.9, z: -2.4, r: 2.0, h: 1.2 }, { x: -3.9, z: 3.0, r: 1.5, h: .8 }, { x: -2.8, z: -4.6, r: 1.2, h: 1.6 }],
};

/* ---------- the arena: five islands. Numbers follow arena_match_flow.md ---------- */
/* launch: how hard every blow sends people on the islands; 1.25 since a life took 29 hits and 169 % [owner, Jan 1, 2027: "make launches 60% stronger"], .78 before. */
export const TIME = { fall1: 60, count1: 16, warn: 15, shake: 5, showdown: 120, count2: 8, fall2: 140, sudden: 165, shrinkEnd: 195, shrinkTo: 5, suddenEvery: 5, suddenKb: .1, stop: 210, launch: 1.25 };
/* After a boost: hold Jump to glide, tap it to jump. Attacks on the way down slow the fall too. */
export const AIR = { fall: 3.5, side: 7.5, grip: 60, brake: 170, time: 2.2, tap: .16, combo: 1.5, swoop: 13, high: 1.2, range: 4.5 };
const swoops = (w, f) => { const e = f.air && f.st === 'attack' && f.set === 'air' && w.f[f.aim]; return e && isEnemy(f, e) && f.y - e.y > AIR.high && horiz(e, f) < AIR.range ? e : null; };
export const PAD = { r: 1.05, wait: .12, centre: 1.15, side: 1.5, drift: 1.2 };
/* Sky boosters: straight up 50 m, then a long glide to any island. Up high you soar fast; the last metres are as gentle as any glide. [owner, Dec 27, 2026]
   hold: seconds of glide. sink: extra m/s down for each metre of height, up to `fast`. side: extra m/s sideways up high. drop: the fastest anyone falls. busy: until you slow to this, nothing can cut the climb short. again: seconds after landing before a booster takes you up again, so nobody can stay in the sky. */
export const SKY = { up: 50, hold: 16, sink: .3, fast: 20, side: 4.5, drop: 45, busy: 14, bot: .3, again: 3 };
export const skyTop = w => w.stage ? 0 : w.tall ? w.isles[4].y : 0, skyH = (w, f) => f.y - skyTop(w);
export function skyward(w, f) { Object.assign(f, { vx: 0, vz: 0, vy: sqrt(2 * w.tune.gravity * SKY.up) + w.tune.gravity * DT / 2, grounded: false, inv: max(f.inv, .4) }); boost(w, f); f.sky = 1; f.glideT = SKY.hold; f.y += .01; f.ai.sky = -1; f.ai.glide = true; w.events.push({ type: 'spring', id: f.id, x: f.x, y: f.y, z: f.z }); }
const isle = (name, x, z, o) => ({ name, x, z, y: 0, r: 0, hole: 0, hx: 0, hz: 0, plats: [], springs: [], state: 'safe', t: 0, ...o });
/* Platforms follow the crowd [owner, Jan 1, 2027]: up to `most` fighters get the middle and the four islands round it, nearer and each at its own height, like a climb round the middle (pair: which of two arrangements). With five places instead of three, five or more on one platform went from 12 % of the time to 5 % [owner: "more platform, less fighters will lead to less convergence"].
   The Spire closes its two lowest floors instead: open, they catch whoever falls, and a life lasts twice as long. Places left out are gone from the start (`out`), so everything else treats them like islands that have fallen. */
export const SMALL = { most: 12, pairs: [[2, 4, 1, 3], [3, 1, 4, 2]], near: .79, high: [2.6, 7.8, 5.2, 10], wait: 88 }; // wait: with nearly everybody still in, every platform stays until then, so nobody is squeezed together [TEST]
export function layout(pair) {
  const I = [
    isle('Centre Pitch', 0, 0, { r: 9 }),
    isle('Rooftops', 0, 38, { r: 9, plats: [[3.9, 2.4, 2.0, 1.2], [-3.9, -3.0, 1.5, .8], [-2.8, 4.6, 1.2, 1.6]] }),
    isle('The Ring', 39, 0, { r: 10, hole: 4 }),
    isle('The Bridge', 0, -33, { hx: 13, hz: 4 }),
    isle('Springs', -37, 0, { r: 8, springs: [[0, 0], [1.6, 3.9], [-3.4, -2.6]] }),
  ];
  const two = SMALL.pairs[pair]; if (two) I.forEach((i, k) => { const n = two.indexOf(k); if (n >= 0) Object.assign(i, { x: i.x * SMALL.near, z: i.z * SMALL.near, y: SMALL.high[n] }); else if (k) Object.assign(i, { state: 'gone', out: 1 }); });
  for (const i of I) { i.plats = i.plats.map(([x, z, r, h]) => ({ x: x + i.x, z: z + i.z, r, h: h + i.y })); i.springs = i.springs.map(([x, z]) => ({ x: x + i.x, z: z + i.z })); }
  const pads = [], put = (from, to, x, z) => { if (!I[from].out && !I[to].out) pads.push({ id: pads.length, from, to, x: I[from].x + x, y: I[from].y, z: I[from].z + z }); };
  for (let a = 1; a < 5; a++) {
    const A = I[a], in_ = atan2(-A.x, -A.z), at = (to, ang) => A.hx ? 0 : put(a, to, sin(ang) * (A.r - 1.6), cos(ang) * (A.r - 1.6)), sides = [a % 4 + 1, (a + 2) % 4 + 1];
    if (A.hx) { put(a, 0, 5, 2.4); put(a, 0, -5, 2.4); for (const b of sides) put(a, b, Math.sign(I[b].x) * 11.4, 0); } else { at(0, in_ - .35); at(0, in_ + .35); for (const b of sides) at(b, atan2(I[b].x - A.x, I[b].z - A.z)); }
    put(0, a, sin(in_ + PI) * 7.4, cos(in_ + PI) * 7.4);
  }
  return { isles: I, pads };
}
/* ---------- The Spire (map 'tower'): three floors round a hollow core, three small perches, and ways between them ----------
   Floors have a height (isle.y). You rise through a floor only on a lift; from below, any other floor is a ceiling.
   core: the round room in the middle of a floor, with two doorways at `doors` (radians). kind: up = lift, side = throw, zip = zip line. */
export const SPIRE = { thick: 1.2, tall: 1.8, wall: 3, half: .28, room: 2.72, door: .42, lintel: 2.4, hide: 6, tell: 1.5, zip: 15, hang: 2.25, over: 2.2, glide: 1.1, from: 2, push: .95, match: .85 };
export function spire(small) {
  const at = (deg, d) => [sin(deg * PI / 180) * d, cos(deg * PI / 180) * d], far = 20.5, perch = (name, deg, y) => isle(name, ...at(deg, far), { y, r: 4 });
  const I = [isle('The Crown', 0, 0, { y: 16, r: 9 }), isle('The Gallery', 0, 0, { y: 8, r: 8.2, doors: [0, PI] }), isle('The Cellar', 0, 0, { y: 0, r: 7.2, doors: [PI / 2, -PI / 2] }), perch('West Perch', 270, 12), perch('High Perch', 45, 20), perch('Low Perch', 135, 4)], pads = [];
  I[1].core = I[2].core = 1; if (small) for (const k of [2, 5]) Object.assign(I[k], { state: 'gone', out: 1 }); // pads keep their numbers; those on or to a closed floor are off
  const put = (kind, from, to, deg, d, o) => { const A = I[from], [x, z] = at(deg, d); pads.push({ id: pads.length, kind, from, to, x: A.x + x, y: A.y, z: A.z + z, ...o }); };
  put('up', 2, 1, 0, 1.55); put('up', 1, 0, 90, 1.55); // the lifts stand in the core rooms, a quarter turn apart, so each goes up one floor only
  put('side', 1, 3, 270, 6.6); put('side', 3, 0, 90, 2.4); put('side', 0, 4, 45, 7.4); put('side', 2, 5, 135, 5.6); put('side', 5, 1, 315, 2.4);
  put('side', 4, 0, 285, 2.5); // the High Perch needs its own way to the Crown for when the tower falls
  put('sky', 5, 5, 135, 2.3); // under open sky, so nothing is in the way
  const [bx, bz] = at(45, 6.2); put('zip', 4, 1, 225, 2.7, { bx, by: 8, bz });
  return { isles: I, pads };
}
const axis = f => hypot(f.x, f.z), doorway = (I, x, z) => I.doors.some(a => abs(wrap(atan2(x, z) - a)) < SPIRE.door);
/* Which core room somebody is in, or null. */
export const room = (w, f) => { if (!w.tall || axis(f) > SPIRE.room + .1) return null; const I = isleAt(w, f.x, f.z, f.y); return I.core && f.y > I.y - .4 && f.y < I.y + 6 ? I : null; };
/* Hiding: out of sight for everyone who is not in the room with you. */
export const seen = (w, a, b) => !w.tall || !b.hid || a.team === b.team || room(w, a) === room(w, b);
/* A core wall stands between two fighters. */
export function walled(w, a, b) {
  if (w.stage) return w.stage.walled(w, a, b); if (!w.tall) return false; const I = isleAt(w, a.x, a.z, a.y); if (!I.core || abs(a.y - b.y) > 5) return false;
  const A = axis(a) < SPIRE.wall, B = axis(b) < SPIRE.wall; if (A && B) return false; const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz || 1, m = a.x * dx + a.z * dz, c = a.x * a.x + a.z * a.z - SPIRE.wall ** 2, D = m * m - q * c; if (D <= 0) return false;
  return [(-m - sqrt(D)) / q, (-m + sqrt(D)) / q].some(k => k > 0 && k < 1 && !doorway(I, a.x + dx * k, a.z + dz * k));
}
const near = (w, a, b) => !w.tall && abs(a.y - b.y) < 9 || w.tall && abs(a.y - b.y) < 4 && seen(w, a, b) && !walled(w, a, b); // close enough in height, and in sight
const on = (w, I, f) => margin(I, f.x, f.z) > 0 && (!w.tall || isleAt(w, f.x, f.z, f.y) === I && f.y > I.y - .4);
const gnd = (w, x, z, y) => w.tall ? groundAt(w, x, z, y) : groundAt(w, x, z);
const above = (w, f) => { if (!w.tall) return f.y; const g = groundAt(w, f.x, f.z, f.y); return g === null ? 99 : f.y - g; };
/* Undersides stop you, sides and core walls push you out. Lifts and launch pads carry you through. */
function solids(w, f, px, py, pz) {
  const H = SPIRE; if (!f.thru) for (const C of w.isles) {
    const thick = C.thick || H.thick; if (C.state === 'gone' || py > C.y - .4 || f.y + H.tall < C.y - thick) continue; const m = margin(C, f.x, f.z), wall = w.stage && (C.house || C.wall || C.half), near = wall ? SKIN.wall : SKIN.side, want = wall ? skin(f) : near; if (m < -want) continue;
    if (margin(C, px, pz) < .3 || wall && f.y > C.y - thick - .3) { /* the second: a flight that came down inside a building */ const [nx, nz] = inland(C, f.x, f.z), k = max(m + near, min(m + want, SKIN.ease * DT)); f.x -= nx * k; f.z -= nz * k; const v = f.vx * nx + f.vz * nz; if (wall && f.st === 'free' && f.grounded && v > 0) { f.vx -= nx * v; f.vz -= nz * v; } /* no running on the spot against a wall */ } else if (f.vy > 0 || f.y > C.y - thick - H.tall) { f.y = min(f.y, C.y - thick - H.tall); if (f.vy > 6 && f.st === 'stun') w.events.push({ type: 'bonk', id: f.id, x: f.x, y: C.y - thick, z: f.z }); f.vy = min(f.vy, 0); }
  }
  if (w.stage) { if (!f.thru) for (const [x, y, z, r, h] of w.posts) if (f.y < y + h - .25 && f.y + 1 > y) { const dx = f.x - x, dz = f.z - z, q = r + SKIN.post, d = hypot(dx, dz); if (d < q) { const s = d || 1; f.x = x + (d ? dx / s : 1) * q; f.z = z + dz / s * q; } } return; } const d = axis(f); if (abs(d - H.wall) >= H.half + .3 || f.y > w.isles[1].y + 7 || f.y < -.8) return; const I = isleAt(w, f.x, f.z, f.y); if (!I.core) return;
  if (doorway(I, f.x, f.z) && f.y - I.y < H.lintel) return; const out = hypot(px, pz) > H.wall, to = H.wall + (out ? 1 : -1) * (H.half + .3), k = to / (d || 1), nx = f.x / (d || 1), nz = f.z / (d || 1), v = f.vx * nx + f.vz * nz; f.x *= k; f.z *= k; if (out ? v < 0 : v > 0) { const b = f.st === 'stun' ? 1.35 : 1; f.vx -= nx * v * b; f.vz -= nz * v * b; }
}
/* How near a body may come: to a floor's side, to a wall or a post, and to a wall while tumbling or lying down, when it is long. It eases out to that last one. */
const SKIN = { side: .4, wall: .6, post: .38, long: .95, ease: 5 }, skin = f => f.st === 'down' || f.st === 'stun' && !f.grounded ? SKIN.long : SKIN.wall;
/* How far inside an island's edge a point is; negative when outside. */
const solid = (i, x, z) => { const dx = x - i.x, dz = z - i.z; if (i.hx) return min(i.hx - abs(dx), i.hz - abs(dz)); const d = hypot(dx, dz); return i.hole ? min(i.r - d, d - i.hole) : i.r - d; };
/* Where a climb ends: .8 in from the rim, and beside any wall that stands there. Nothing when a wall stands right on the rim, for there is no floor to stand on. */
function rimSpot(w, R, y, x, z) {
  const walls = w.stage ? w.isles.filter(h => h !== R && (h.house || h.wall || h.half) && h.state !== 'gone' && h.y > y + .4 && h.y - (h.thick || SPIRE.thick) < y + SPIRE.tall) : []; let tx = x, tz = z;
  for (let n = 0; n < 3; n++) for (const h of walls) { const m = margin(h, tx, tz); if (m > -SKIN.wall) { const [a, b] = inland(h, tx, tz); tx -= a * (m + SKIN.wall); tz -= b * (m + SKIN.wall); } }
  return margin(R, tx, tz) > .1 && walls.every(h => margin(h, tx, tz) < -SKIN.side) ? { tx, tz } : null;
}
/* Climbs up over a rim. With no room up there they kick off the wall instead, with their jumps back, to try somewhere else. */
function scale(w, f, R, y, nx, nz, m) {
  const to = rimSpot(w, R, y, f.x + nx * (.8 - m), f.z + nz * (.8 - m)); if (!to) { if (f.kickT > w.t) return; Object.assign(f, { vy: max(f.vy, 9), jumps: 0, climbCd: .5, kickT: w.t + 3 }); return; }
  Object.assign(f, { st: 'climb', t: 0, cx: f.x, cy: f.y, cz: f.z, cb: y, ...to, vx: 0, vy: 0, vz: 0, move: null, inv: max(f.inv, .32), yaw: atan2(nx, nz) }); w.events.push({ type: 'climb', id: f.id });
}
/* An open vault counts as an edge too. */
const toPit = (q, x, z) => max(abs(x - q.x), abs(z - q.z)) - q.h;
export function margin(i, x, z) { const m = solid(i, x, z); return i.pit ? min(m, toPit(i.pit, x, z)) : m; }
/* The way inland from a point: towards the middle, the ring's middle line, or straight off the bridge's nearest side. */
export function inland(i, x, z) {
  const dx = x - i.x, dz = z - i.z, d = hypot(dx, dz) || 1, q = i.pit;
  if (q && toPit(q, x, z) < solid(i, x, z)) return abs(x - q.x) > abs(z - q.z) ? [Math.sign(x - q.x), 0] : [0, Math.sign(z - q.z) || 1];
  if (i.hx) { const ox = i.hx - abs(dx), oz = i.hz - abs(dz); if (ox < 0 && oz < 0) { const q = hypot(ox, oz); return [Math.sign(dx) * ox / q, Math.sign(dz) * oz / q]; } return ox < oz ? [-Math.sign(dx) || 1, 0] : [0, -Math.sign(dz) || 1]; }
  const k = i.hole && d < (i.r + i.hole) / 2 ? 1 : -1; return [k * dx / d, k * dz / d];
}
export function isleAt(w, x, z, y) {
  if (!w.tall) return flatAt(w, x, z); let b = null, s = -1e9; if (y === undefined) y = 99; // the floor you would land on; off the side, the rim you can still climb, or the nearest one below
  for (const i of w.isles) { if (i.state === 'gone') continue; const m = margin(i, x, z), up = i.y - y, q = m >= 0 ? up <= .4 ? 1000 + i.y : -1000 + m - up : up > 2.2 ? -1000 + m - up : m - (up > 0 ? up * .3 : -up * .08); if (q > s) { s = q; b = i; } } return b;
}
function flatAt(w, x, z) { if (w.secrets && inRoom(x)) return ROOM; let b = null, m = -1e9; for (const i of w.isles) if (i.state !== 'gone') { const q = margin(i, x, z); if (q > m) { m = q; b = i; } } return b || w.isles[0]; }
export const padOn = (w, p) => w.isles[p.from].state !== 'gone' && w.isles[p.to].state === 'safe';

/* ---------- traps: a pirate ship that comes by with a great hammer, and rocks from the sky ---------- */
export const STORM = { first: [20, 28], every: [30, 36], last: 12, alarm: 2.6, n: 16, gap: .28, fall: 1.15, fallBig: 1.45, r: 1.1, rBig: 2.1, small: { dmg: 8, kb: 5, gr: .035, lift: .9 }, big: { dmg: 16, kb: 8.5, gr: .07, lift: .75 } };
export const RAM = { cycle: 4, creak: 2.0, swing: 2.85, high: 9.2, arm: 7.9, max: 1.2, r: 1.15, hit: { dmg: 18, kb: 11, gr: .085, lift: .5 } };
/* The ship: when it first sets course for an island, how long it takes to arrive and to leave, swings a visit, and the pause before it picks another. */
export const SHIP = { first: [5, 9], come: 4.5, swings: 3, go: 4, every: [9, 15] };
/* The surprise slot: a spinning log to jump over, or a vault that drops open. One at a time.
   LOG: long: how far each arm reaches, by island. Turns are radians a second, first and last. VAULT: h is half its width. */
export const SLIP = { first: [13, 18], every: [20, 25] };
export const LOG = { rise: 1.8, spin: 8, sink: 1, turn: [.9, 1.45], y: .75, r: .36, clear: .85, long: { 0: 7.2, 2: 8.6, 3: 6.0 }, hit: { dmg: 8, kb: 8, gr: .06, lift: .6 } };
export const VAULT = { warn: 2.2, open: 2.6, shut: .5, h: 1.5 };
/* Where the hammer may hang: island, middle of its path, direction of the swing. */
export const RAMS = { 1: [.3, .3, 3 * Math.PI / 4], 2: [7, 0, Math.PI / 2], 3: [0, 0, 0], 4: [-4.4, 1.6, 0] };
export function ramAt(q) { const k = q.t < RAM.swing ? 0 : min(1, (q.t - RAM.swing) / (RAM.cycle - RAM.swing)), a = q.side * RAM.max * -cos(k * PI), s = sin(a) * RAM.arm; return { a, k, x: q.x + sin(q.dir) * s, y: (q.y || 0) + RAM.high - cos(a) * RAM.arm, z: q.z + cos(q.dir) * s }; }
function startSlip(w) {
  const pick = w.isles.flatMap((I, k) => I.state === 'safe' && k !== w.lastSlip && w.storm?.isle !== k && w.ram?.isle !== k ? Array(1 + w.f.filter(f => f.st !== 'dead' && margin(I, f.x, f.z) > 0).length ** 2).fill(k) : []); if (!pick.length) return false;
  const k = pick[Math.floor(w.rng() * pick.length)]; if (LOG.long[k] && w.slipKind !== 'log') return startLog(w, k), true; return openVault(w, k);
}
export function startLog(w, isle) { const I = w.isles[isle]; w.lastSlip = isle; w.slipKind = 'log'; w.slip = { kind: 'log', isle, x: I.x, y: I.y, z: I.z, long: LOG.long[isle], a: w.rng() * PI, side: w.rng() < .5 ? 1 : -1, t: 0 }; w.events.push({ type: 'log', isle, x: I.x, z: I.z }); }
export function openVault(w, isle, at) { // six in ten open near somebody; never by an edge, on a stone step, a spring, a pad or an item
  const I = w.isles[isle], h = VAULT.h, here = w.f.filter(f => f.st !== 'dead' && margin(I, f.x, f.z) > 0);
  for (let n = 0; n < 60 && !at; n++) { const f = w.rng() < .6 && here[Math.floor(w.rng() * here.length)], x = f ? f.x + (w.rng() - .5) * 4 : I.x + (w.rng() * 2 - 1) * (I.hx || I.r), z = f ? f.z + (w.rng() - .5) * 4 : I.z + (w.rng() * 2 - 1) * (I.hz || I.r); if (margin(I, x, z) > 2.4 && !I.plats.some(p => hypot(p.x - x, p.z - z) < p.r + h + .8) && !I.springs.some(p => hypot(p.x - x, p.z - z) < h + 1.7) && !w.pads.some(p => hypot(p.x - x, p.z - z) < h + 1.7) && !w.items.some(p => hypot(p.x - x, p.z - z) < h + 1)) at = { x, z }; }
  if (!at) return false; w.lastSlip = isle; w.slipKind = 'vault'; w.slip = { kind: 'vault', isle, x: at.x, y: I.y, z: at.z, h, t: 0 }; w.events.push({ type: 'vault', isle, ...at }); return true;
}
/* How fast the log turns at this moment. */
export const logTurn = q => q.t < LOG.rise || q.t > LOG.rise + LOG.spin ? 0 : LOG.turn[0] + (LOG.turn[1] - LOG.turn[0]) * (q.t - LOG.rise) / LOG.spin;
/* ---------- secrets [preview, owner Dec 29, 2026: found by putting two things together] ----------
   1. One stone block is cracked. A hammer chips it; a hammer with Power Gloves on breaks it, and a prize floats out.
   2. Some vaults leak golden light. The alarm is the same, so everybody runs, but under that one lies a room with a treasure, and it throws you back up.
   The room lies far off to the side, so the ordinary rules and the camera work in it. teach: a hammer and Gloves always turn up. */
export const SECRET = { isle: 1, stone: 2, first: 9, every: 11, open: 4, room: { x: 400, z: 400, h: 6 }, top: 9, deep: -3.2, stay: 14, after: 1.7, warn: .9, lift: 27, up: 17 };
export const openFor = q => q.gold ? SECRET.open : VAULT.open;
const ROOM = { name: 'Vault', x: SECRET.room.x, z: SECRET.room.z, y: 0, r: 0, hole: 0, hx: SECRET.room.h, hz: SECRET.room.h, plats: [], springs: [], state: 'safe', t: 0 };
export const inRoom = x => x > 300;
function atStone(w, f, m) { // a swing that reaches the cracked stone; only a person's counts, so nobody gives it away by accident
  const q = w.secrets.stone, p = q.p; if (q.gone || f.bot || inRoom(f.x) || f.hit.has('stone') || m.bolt) return; const d = hypot(p.x - f.x, p.z - f.z) - p.r; if (d > m.reach * .8 || d > .3 && abs(wrap(atan2(p.x - f.x, p.z - f.z) - f.yaw)) > 1.3 || f.y > p.h + 1) return;
  f.hit.add('stone'); const a = atan2(f.x - p.x, f.z - p.z), at = { id: f.id, x: p.x + sin(a) * p.r, y: max(.5, min(p.h, f.y + .9)), z: p.z + cos(a) * p.r, dir: a }, hammer = f.weapon === 'hammer', strong = f.surgeT > 0;
  if (!hammer) return void w.events.push({ type: 'stoneTap', strong, ...at });
  if (!strong) { q.chips = min(2, q.chips + 1); return void w.events.push({ type: 'stoneChip', n: q.chips, ...at }); }
  q.gone = 1; const I = w.isles[q.isle]; I.plats = I.plats.filter(o => o !== p); addItem(w, 'power', p.x, p.z, 1.5, 'limit'); w.items.at(-1).rise = 1; w.events.push({ type: 'stoneBreak', ...at, x: p.x, z: p.z });
}
function secrets(w) {
  const Q = w.secrets, C = SECRET; if (!w.traps) slips(w);
  if (!w.slip && !w.vault && (w.vaultT -= DT) <= 0) { w.vaultT = C.every; if (openVault(w, C.isle)) { w.slip.gold = Q.gold; Q.gold = Q.gold ? 0 : 1; } }
  if (Q.teach && (Q.t = (Q.t || 0) - DT) <= 0) { Q.t = .5; const me = w.f[0]; if (me.st !== 'dead' && !inRoom(me.x)) { if (me.weapon !== 'hammer' && !w.items.some(i => i.kind === 'hammer')) { const p = spotOn(w, w.isles[C.isle]); addItem(w, 'weapon', p.x, p.z, .8, 'hammer'); } if ((Q.gloves = (Q.gloves ?? 5) - .5) <= 0 && !(me.surgeT > 0) && !w.items.some(i => i.kind === 'surge')) { Q.gloves = 9; const p = spotOn(w, w.isles[C.isle]); addItem(w, 'power', p.x, p.z, 2, 'surge'); } } }
  const V = w.vault, h = C.room.h - .7; if (!V) return; let n = 0;
  for (const f of w.f) { if (f.st === 'dead' || !inRoom(f.x)) continue; n++; f.x = max(ROOM.x - h, min(ROOM.x + h, f.x)); f.z = max(ROOM.z - h, min(ROOM.z + h, f.z));
    if (V.got < 0 && !f.bot && f.y < 1.6 && hypot(f.x - ROOM.x, f.z - ROOM.z) < 1.7) { V.got = f.id; V.end = min(V.end, V.t + C.after + C.warn); w.events.push({ type: 'treasure', id: f.id, x: ROOM.x, y: 1.5, z: ROOM.z }); }
    if (V.t >= V.end && f.st !== 'limit') { if (!f.up) { interrupt(f, 0); Object.assign(f, { up: 1, st: 'free', vx: 0, vz: 0, vy: C.lift, grounded: false, air: 1, inv: 1.5 }); f.y += .05; w.events.push({ type: 'vaultLift', id: f.id }); } else if (f.y > C.top - 1) { // back out of the doors you fell through
      const I = w.isles[V.isle], J = I.state === 'gone' ? w.isles.find(i => i.state !== 'gone') : I, x = J === I ? V.x : J.x, z = J === I ? V.z : J.z, ev = { type: 'vaultOut', id: f.id, dx: x - f.x, dy: .4 - f.y, dz: z - f.z }; Object.assign(f, { x, y: .4, z, vx: 0, vz: 0, vy: C.up, up: 0, inv: 1.2 }); boost(w, f); w.events.push(ev); } }
  }
  const was = V.t; V.t += DT; if (was < V.end - C.warn && V.t >= V.end - C.warn) w.events.push({ type: 'vaultReady' }); if (!n && !w.slip) w.vault = null;
}
function intoRoom(w, f) {
  const q = f.pit; w.vault ||= { isle: SECRET.isle, x: q.x, z: q.z, t: 0, end: SECRET.stay, got: -1 }; const to = { x: ROOM.x + (f.x - q.x) * .5, y: SECRET.top, z: ROOM.z - 3.6 + (f.z - q.z) * .3 }, ev = { type: 'vaultIn', id: f.id, dx: to.x - f.x, dy: to.y - f.y, dz: to.z - f.z };
  Object.assign(f, to, { pit: null, trapT: 0, vx: 0, vz: 0, vy: -4, yaw: 0, up: 0, inv: 1, st: 'free', move: null }); w.events.push(ev);
}
function slips(w) {
  const q = w.slip; w.slipT -= DT;
  if (!q) { if (w.slipT <= 0) w.slipT = w.phase < 3 && w.t < w.clock.showdown - 12 && startSlip(w) ? between(w, SLIP.every) : 1; return; }
  const I = w.isles[q.isle]; q.t += DT; if (I.state === 'gone') { I.pit = null; w.slip = null; return; }
  if (q.kind === 'vault') {
    const V = VAULT; if (!q.on && q.t >= V.warn) { q.on = 1; I.pit = { x: q.x, z: q.z, h: q.h, gold: q.gold || 0 }; w.events.push({ type: 'vaultOpen', gold: q.gold || 0, x: q.x, z: q.z }); }
    if (I.pit && q.t >= V.warn + openFor(q)) { I.pit = null; w.events.push({ type: 'vaultShut', x: q.x, z: q.z }); } if (q.t >= V.warn + openFor(q) + V.shut) w.slip = null; return;
  }
  const v = logTurn(q), was = Math.floor(q.a / PI); q.a += v * q.side * DT; if (v && Math.floor(q.a / PI) !== was) w.events.push({ type: 'logTurn', x: q.x, z: q.z }); if (q.t > LOG.rise + LOG.spin + LOG.sink) { w.slip = null; return; } if (!v) return;
  const s = sin(q.a), c = cos(q.a); for (const e of w.f) { const dx = e.x - q.x, dz = e.z - q.z, along = dx * s + dz * c, across = dx * c - dz * s; if (abs(along) > .5 && abs(along) < q.long + .25 && abs(across) < LOG.r + .38 && e.y - I.y < LOG.clear && e.y - I.y > -1) { const k = Math.sign(along) * q.side; trapHit(w, e, LOG.hit, atan2(c * k, -s * k), 'log'); } }
}
/* Traps hurt anyone. They never take the credit: whoever hit you last gets the KO if you fall. */
export function trapHit(w, e, m, dir, kind) {
  if (e.st === 'dead' || e.inv > 0 || e.st === 'climb') return false; const at = { x: e.x, y: e.y + 1, z: e.z }, T = w.tune, say = o => w.events.push({ type: 'trap', id: e.id, kind, v: 0, dmg: 0, dir, ...at, ...o });
  if (e.st === 'limit') return false;
  if (e.shieldT > 0) { e.shield -= m.dmg; if (e.shield <= 0) e.shieldT = 0; e.inv = .4; say({ soak: 1 }); return true; }
  if (e.st === 'guard' && (kind === 'stone' || kind === 'fire')) { e.guard -= 25; e.guardWait = RULES.guardWait; e.inv = .15; if (e.guard > 0) { say({ block: 1 }); return true; } e.guard = RULES.guardMax / 2; }
  const d = m.dmg * T.dmg; e.dmg = min(999, e.dmg + d); gain(w, e, d * RULES.gaugeTake); const v = launchSpeed(m, e.dmg, T); interrupt(e, min(.85, .14 + v * .022)); fling(e, dir, v, v * m.lift); e.inv = RULES.afterLaunch; e.trapT = 5; say({ v, dmg: d }); return true;
}
/* ---------- The Spire's own surprises [owner, Dec 27, 2026] ----------
   ROLL: a boulder breaks out of the ceiling and rolls round a ring floor, then over the edge. path: how far from the middle, by floor. Jump it, or let it pass.
   VENT: the core builds up heat, then bursts out of both doorways; nobody can sit in a core room for ever.
   WYRM: a dragon hovers beside a floor and breathes fire along a marked lane, n times a visit. It returns once for the last stand. */
export const ROLL = { first: [9, 13], every: [17, 23], warn: 1.7, fall: .5, r: .9, speed: 6.8, laps: 1.4, clear: .45, path: { 1: 5.8, 2: 5.2 }, off: 2, hit: { dmg: 12, kb: 7.5, gr: .055, lift: .8 } };
export const VENT = { first: [24, 30], every: [20, 27], warn: 2.4, blow: 1, reach: 7.2, half: 1.1, high: 2.6, hit: { dmg: 12, kb: 8, gr: .06, lift: .75 } };
export const WYRM = { first: [15, 20], every: [13, 18], come: 3.6, warn: 1.5, burn: 1.1, rush: .3, gap: .8, n: 3, go: 3.4, half: 1.3, last: 10, hit: { dmg: 10, kb: 6.5, gr: .055, lift: .85 } };
const upHere = (w, I) => w.f.filter(f => f.st !== 'dead' && on(w, I, f)), busyFloor = (w, ok) => { const p = w.isles.flatMap((I, k) => I.state === 'safe' && ok(I, k) && ![w.roll, w.vent, w.wyrm].some(q => q && q.isle === k && !q.out) ? Array(1 + upHere(w, I).length ** 2).fill(k) : []); return p.length ? p[Math.floor(w.rng() * p.length)] : -1; };
export function startRoll(w, isle) { w.lastRoll = isle; const a = w.rng() * 2 * PI; w.roll = { isle, a, from: a, side: w.rng() < .5 ? 1 : -1, t: 0, d: ROLL.path[isle], y: 6.2, hit: new Set() }; w.roll.x = sin(a) * w.roll.d; w.roll.z = cos(a) * w.roll.d; w.events.push({ type: 'roll', isle, x: w.roll.x, z: w.roll.z }); }
export function startVent(w, isle) { w.lastVent = isle; w.vent = { isle, t: 0, hit: new Set() }; w.events.push({ type: 'vent', isle }); }
export function callWyrm(w, isle) { w.lastWyrm = isle; w.wyrm = { isle, t: 0, n: -1, a: w.rng() * 2 * PI, lane: null, hit: new Set() }; w.events.push({ type: 'wyrm', isle }); }
/* A lane of fire through somebody on the floor: straight across an open one, along one side of the core on a ring. dir: which way the fire runs. */
function newLane(w, q) {
  const I = w.isles[q.isle], who = upHere(w, I), f = w.rng() < .8 && who[Math.floor(w.rng() * who.length)]; let x = f ? f.x - I.x : (w.rng() - .5) * I.r, z = f ? f.z - I.z : (w.rng() - .5) * I.r, d = hypot(x, z) || .1; const lo = I.core ? SPIRE.wall + 1.7 : 0, hi = max(lo, I.r - (I.r > 5 ? 2 : 1.4)), k = max(lo, min(hi, d)) / d; x *= k; z *= k; d *= k;
  let dir = I.core ? atan2(x, z) + PI / 2 : q.a + PI + (w.rng() - .5) * 1.6; if (I.core && abs(wrap(dir + PI - q.a)) > PI / 2) dir += PI; const across = x * cos(dir) - z * sin(dir), half = sqrt(max(1, I.r ** 2 - across ** 2)); // from one rim to the other
  q.lane = { x: I.x + cos(dir) * across, z: I.z - sin(dir) * across, dir, half }; q.a = dir + PI; q.hit.clear(); w.events.push({ type: 'wyrmAim', isle: q.isle, x: q.lane.x, z: q.lane.z });
}
export const wyrmClock = q => { const c = WYRM.warn + WYRM.burn + WYRM.gap, t = q.t - WYRM.come; return t < 0 ? { n: -1, t } : { n: Math.floor(t / c), t: t % c }; };
function perils(w) {
  const r = w.roll, v = w.vent, q = w.wyrm, early = w.phase < 3 && w.t < w.clock.showdown - 6;
  if (!r && (w.rollT -= DT) <= 0) { const k = early ? busyFloor(w, (I, k) => ROLL.path[k] && (k !== w.lastRoll || w.isles[2].state !== 'safe')) : -1; if (k >= 0) startRoll(w, k); w.rollT = k < 0 ? 1 : between(w, ROLL.every); }
  if (r) {
    const I = w.isles[r.isle], K = ROLL; r.t += DT; const go = r.t - K.warn; if (I.state === 'gone' || go > K.laps * 2 * PI * r.d / K.speed + K.off) { w.roll = null; }
    else if (go < 0) r.y = r.t < K.warn - K.fall ? 6.2 : 6.2 * (1 - ((r.t - K.warn + K.fall) / K.fall) ** 2); else {
      if (!r.down) { r.down = 1; w.events.push({ type: 'rollDown', isle: r.isle, x: r.x, z: r.z }); } const len = K.laps * 2 * PI * r.d / K.speed;
      if (go < len) { r.y = 0; r.a = r.from + r.side * go * K.speed / r.d; r.x = sin(r.a) * r.d; r.z = cos(r.a) * r.d; r.dir = r.a + r.side * PI / 2; } else { r.x += sin(r.dir) * K.speed * DT; r.z += cos(r.dir) * K.speed * DT; if (margin(I, r.x, r.z) < 0) { r.vy = (r.vy || 0) - 24 * DT; r.y += r.vy * DT; } }
      for (const e of w.f) { const dx = e.x - r.x, dz = e.z - r.z; if (r.hit.has(e.id) || hypot(dx, dz) > K.r + .15 || e.y - I.y - r.y > K.clear || e.y - I.y - r.y < -.9) continue; const s = Math.sign(dx * cos(r.dir) - dz * sin(r.dir)) || 1; if (trapHit(w, e, K.hit, r.dir + s * .5, 'roll')) r.hit.add(e.id); } }
  }
  if (!v && (w.ventT -= DT) <= 0) { const k = early ? busyFloor(w, I => I.core) : -1; if (k >= 0) startVent(w, k); w.ventT = k < 0 ? 1 : between(w, VENT.every); }
  if (v) {
    const I = w.isles[v.isle], K = VENT; v.t += DT; if (I.state === 'gone' || v.t > K.warn + K.blow) w.vent = null; else if (v.t >= K.warn) { if (!v.on) { v.on = 1; w.events.push({ type: 'ventBlow', isle: v.isle }); }
      for (const e of w.f) { if (v.hit.has(e.id) || e.y < I.y - .5 || e.y > I.y + K.high) continue; const at = inVent(I, e.x, e.z, .3); if (at === null) continue; const inside = axis(e) < SPIRE.wall; if (!trapHit(w, e, inside ? { ...K.hit, kb: 12 } : K.hit, at, 'vent')) continue; v.hit.add(e.id); if (inside && e.st !== 'guard' && !(e.shieldT > 0)) { const s = sin(at), c = cos(at), a = max(.6, e.x * s + e.z * c), q = max(-.5, min(.5, e.x * c - e.z * s)); e.x = s * a + c * q; e.z = c * a - s * q; } } }
  }
  if (!q && (w.wyrmT -= DT) <= 0) { const last = w.phase === 3 && !w.lastStand, k = early ? busyFloor(w, (I, k) => k !== w.lastWyrm) : last ? 0 : -1; if (k >= 0) { callWyrm(w, k); if (last) w.lastStand = 1; } w.wyrmT = k < 0 ? 1 : between(w, WYRM.every); }
  if (q) {
    const I = w.isles[q.isle], K = WYRM; if (q.out) { if ((q.out += DT) > K.go) w.wyrm = null; return; } q.t += DT; const c = wyrmClock(q);
    if (I.state === 'gone' || c.n >= K.n || I.state === 'warn' && I.t < 3 || w.phase > 3) { q.out = DT; q.lane = null; w.events.push({ type: 'wyrmOff', isle: q.isle }); return; }
    if (c.n > q.n) { q.n = c.n; newLane(w, q); } const b = c.t - K.warn; q.lit = q.lane && b >= 0 && b < K.burn ? 1 : 0; if (!q.lit) return; if (q.fired !== q.n) { q.fired = q.n; w.events.push({ type: 'wyrmFire', isle: q.isle, x: q.lane.x, z: q.lane.z }); }
    const L = q.lane, s = sin(L.dir), o = cos(L.dir), front = L.half * (2 * min(1, b / K.rush) - 1); for (const e of w.f) { const dx = e.x - L.x, dz = e.z - L.z, along = dx * s + dz * o; if (q.hit.has(e.id) || abs(dx * o - dz * s) > K.half + .25 || along < -L.half - 1 || along > front || e.y < I.y - .5 || e.y > I.y + 1.9) continue; if (trapHit(w, e, K.hit, L.dir, 'fire')) q.hit.add(e.id); }
  }
}
/* Which doorway's blast a point is in (an angle), or null. */
export function inVent(I, x, z, slack = 0) { const d = hypot(x, z), near = I.doors.reduce((p, a) => abs(wrap(atan2(x, z) - a)) < abs(wrap(atan2(x, z) - p)) ? a : p); if (d < SPIRE.room + .1) return near; const along = x * sin(near) + z * cos(near), across = abs(x * cos(near) - z * sin(near)); return along < VENT.reach && across < VENT.half + slack ? near : null; }
/* Computer players notice these too, as often as they notice the main arena's. */
function waryTower(w, f, o, notice) {
  const a = f.ai, I = isleAt(w, f.x, f.z, f.y), k = w.isles.indexOf(I), saw = id => { if (a.perilId !== id) { a.perilId = id; a.perilSaw = w.rng() < notice; } return a.perilSaw; }, move = (x, z, p) => Object.assign(o, { mx: x, mz: z, light: 0, heavy: 0, charge: 0, guard: 0, ...p }), q = w.wyrm, r = w.roll, v = w.vent;
  if (v?.isle === k && v.t > .5) { const at = inVent(I, f.x, f.z, .6); if (at !== null && saw('v' + w.lastVent + Math.floor((w.t - v.t) * 2))) { a.lurk = 0; if (axis(f) < SPIRE.wall + .5) { const dx = sin(at) * 3.9 - f.x, dz = cos(at) * 3.9 - f.z, l = hypot(dx, dz) || 1; return move(dx / l, dz / l); } const s = Math.sign(f.x * cos(at) - f.z * sin(at)) || 1; return move(cos(at) * s, -sin(at) * s); } }
  if (q?.isle === k && q.lane && wyrmClock(q).t < WYRM.warn + .9) { const L = q.lane, s = sin(L.dir), c = cos(L.dir), dx = f.x - L.x, dz = f.z - L.z, across = dx * c - dz * s; if (abs(across) < WYRM.half + .7 && saw('w' + q.n + Math.floor((w.t - q.t) * 2))) { let n = across >= 0 ? 1 : -1; const need = n * (WYRM.half + 1.1) - across, bad = n => { const x = f.x + c * (n * (WYRM.half + 1.1) - across), z = f.z - s * (n * (WYRM.half + 1.1) - across); return margin(I, x, z) < .5 || I.core && hypot(x, z) < SPIRE.wall + .7; }; if (bad(n) && !bad(-n)) n = -n; return move(c * n, -s * n); } }
  if (r?.isle === k && r.down && r.dir !== undefined) { const dx = f.x - r.x, dz = f.z - r.z, d = hypot(dx, dz), ahead = dx * sin(r.dir) + dz * cos(r.dir); if (d < 3.4 && ahead > -.3 && saw('r' + Math.floor((w.t - r.t) * 2) + Math.floor(r.t / 4))) { const out = axis(f) - r.d, n = out >= 0 ? 1 : -1, far = margin(I, f.x, f.z), l = axis(f) || 1; if (abs(out) > ROLL.r + .6) return; if (d < 2.3) return move(0, 0, { jump: 1 }); if (n > 0 ? far > 1 : l > SPIRE.wall + .8) return move(f.x / l * n, f.z / l * n); } }
}
const between = (w, [a, b]) => a + (b - a) * w.rng();
export function startStorm(w, isle) { w.storm = { isle, t: 0, n: 0, stones: [] }; w.lastStorm = isle; w.events.push({ type: 'storm', isle }); }
export function hangRam(w, isle) { const I = w.isles[isle], [x, z, dir] = RAMS[isle]; w.ram = { isle, x: I.x + x, y: I.y, z: I.z + z, dir, side: 1, t: -SHIP.come, n: 0, out: 0, hit: new Set() }; w.lastShip = isle; w.events.push({ type: 'ship', isle, x: w.ram.x, z: w.ram.z }); }
function traps(w) {
  slips(w);
  const s = w.storm, q = w.ram, S_ = STORM;
  if (!s && (w.stormT -= DT) <= 0) { // busier islands are likelier; never one that is falling, never the same twice running
    const pick = w.phase >= 3 ? [0] : w.isles.flatMap((I, k) => I.state === 'safe' && k !== w.lastStorm && w.ram?.isle !== k && w.slip?.isle !== k ? Array(1 + w.f.filter(f => f.st !== 'dead' && margin(I, f.x, f.z) > 0).length ** 2).fill(k) : []);
    if (w.phase < 3 && w.t > w.clock.showdown - 12 || w.phase > 3 || w.lastStand) w.stormT = 1; else if (pick.length) { if (w.phase === 3) w.lastStand = 1; startStorm(w, pick[Math.floor(w.rng() * pick.length)]); w.stormT = between(w, S_.every); }
  }
  if (s) {
    const I = w.isles[s.isle]; s.t += DT; if (I.state === 'gone') { w.storm = null; return; }
    if (s.t >= S_.alarm && !s.broke) { s.broke = 1; w.events.push({ type: 'stormBreak', isle: s.isle }); }
    while (s.n < S_.n && s.t >= S_.alarm + s.n * S_.gap) { // four in ten aim near somebody, the rest fall anywhere
      const big = s.n % 6 === 5 ? 1 : 0, here = w.f.filter(f => f.st !== 'dead' && margin(I, f.x, f.z) > 0), f = w.rng() < .4 && here[Math.floor(w.rng() * here.length)]; let p = spotOn(w, I, .8);
      if (f) { const x = f.x + f.vx * .5 + (w.rng() - .5) * 2, z = f.z + f.vz * .5 + (w.rng() - .5) * 2; if (margin(I, x, z) > .3) p = { x, z }; } const T = big ? S_.fallBig : S_.fall; s.stones.push({ id: s.n++, x: p.x, z: p.z, y: groundAt(w, p.x, p.z) || 0, r: big ? S_.rBig : S_.r, big, t: T, T });
    }
    for (const o of s.stones) if ((o.t -= DT) <= 0) { w.events.push({ type: 'stone', x: o.x, y: o.y, z: o.z, big: o.big, r: o.r }); for (const e of w.f) { const dx = e.x - o.x, dz = e.z - o.z, d = hypot(dx, dz); if (d < o.r + .3 && e.y > o.y - 1 && e.y < o.y + 2.2) trapHit(w, e, o.big ? S_.big : S_.small, d > .1 ? atan2(dx, dz) : w.rng() * 6.28, 'stone'); } }
    s.stones = s.stones.filter(o => o.t > 0); if (s.n >= S_.n && !s.stones.length) w.storm = null;
  }
  if (!q && (w.shipT -= DT) <= 0) { // like the storm: busy islands are likelier, never a falling one, one with a storm, or the same twice running
    const pick = w.isles.flatMap((I, k) => k && I.state === 'safe' && k !== w.lastShip && w.storm?.isle !== k && w.slip?.isle !== k ? Array(1 + w.f.filter(f => f.st !== 'dead' && margin(I, f.x, f.z) > 0).length ** 2).fill(k) : []); if (pick.length && w.phase < 3) hangRam(w, pick[Math.floor(w.rng() * pick.length)]); else w.shipT = 1;
  }
  if (q) {
    if (q.out) { if ((q.out += DT) > SHIP.go) { w.ram = null; w.shipT = between(w, SHIP.every); } return; }
    if (w.isles[q.isle].state !== 'safe' && q.t < RAM.creak || q.n >= SHIP.swings) { q.out = DT; q.t = 0; return; } const was = q.t; q.t += DT;
    if (was < RAM.creak && q.t >= RAM.creak) w.events.push({ type: 'ramCreak', x: q.x, z: q.z }); if (was < RAM.swing && q.t >= RAM.swing) w.events.push({ type: 'ramSwing', x: q.x, z: q.z });
    if (q.t >= RAM.swing) { const h = ramAt(q); for (const e of w.f) if (!q.hit.has(e.id) && hypot(e.x - h.x, e.z - h.z) < RAM.r + .4 && h.y - e.y < 1.8 + RAM.r * .8 && h.y - e.y > -RAM.r * .8) { if (trapHit(w, e, RAM.hit, q.side > 0 ? q.dir : q.dir + PI, 'ram')) q.hit.add(e.id); } }
    if (q.t >= RAM.cycle) { q.t -= RAM.cycle; q.side *= -1; q.n++; q.hit.clear(); }
  }
}
/* Computer players step out of a circle or the hammer's path, if they notice in time. */
function wary(w, f, o) {
  if (!f.grounded || !['free', 'guard', 'charge'].includes(f.st) || f.bot === 'still') return; const a = f.ai, notice = { easy: .5, normal: .72, hard: .9 }[f.bot]; if (w.tall) return waryTower(w, f, o, notice);
  for (const s of w.storm ? w.storm.stones : []) { const dx = f.x - s.x, dz = f.z - s.z, d = hypot(dx, dz); if (d > s.r + .7 || s.t > s.T - .3) continue; if (a.sawId !== s.id + w.storm.isle * 100) { a.sawId = s.id + w.storm.isle * 100; a.saw = w.rng() < notice; } if (!a.saw) continue; const k = d || 1; let x = d < .1 ? 1 : dx / k, z = dz / k; const I = isleAt(w, f.x, f.z); if (margin(I, f.x + x * 1.8, f.z + z * 1.8) < .5) [x, z] = [z, -x]; if (margin(I, f.x + x * 1.8, f.z + z * 1.8) < .5) { x = -x; z = -z; } Object.assign(o, { mx: x, mz: z, light: 0, heavy: 0, charge: 0, guard: 0 }); return; }
  const v = w.slip; if (v?.kind === 'vault' && !v.on && v.t > .55 && abs(f.x - v.x) < v.h + .7 && abs(f.z - v.z) < v.h + .7) { // off the shaking doors
    if (a.slipT !== v) { a.slipT = v; a.slipSaw = w.rng() < notice; } if (a.slipSaw) { const dx = f.x - v.x, dz = f.z - v.z, x = abs(dx) > abs(dz); Object.assign(o, { mx: x ? Math.sign(dx) : 0, mz: x ? 0 : Math.sign(dz) || 1, light: 0, heavy: 0, charge: 0, guard: 0 }); return; } }
  if (v?.kind === 'log' && logTurn(v)) { const d = hypot(f.x - v.x, f.z - v.z), k = ((atan2(f.x - v.x, f.z - v.z) - v.a) * v.side % PI + PI) % PI / logTurn(v); if (d < v.long + .6 && d > .5 && k < .26 + .3 / max(1, d)) { const id = Math.floor(w.t / .7); if (a.logId !== id) { a.logId = id; a.logSaw = w.rng() < notice; } if (a.logSaw) { Object.assign(o, { jump: 1, light: 0, heavy: 0, charge: 0, guard: 0 }); return; } } }
  const q = w.ram; if (!q || q.t < RAM.creak - .3) return; const dx = f.x - q.x, dz = f.z - q.z, along = dx * sin(q.dir) + dz * cos(q.dir), across = dx * cos(q.dir) - dz * sin(q.dir); if (abs(across) > 2.1 || abs(along) > 6.5) return;
  const id = q.side + 10 * Math.floor(w.t / 3); if (a.ramId !== id) { a.ramId = id; a.ramSaw = w.rng() < notice; } if (!a.ramSaw) return; const s = across >= 0 ? 1 : -1; let k = s; if (margin(isleAt(w, f.x, f.z), f.x + cos(q.dir) * s * 2, f.z - sin(q.dir) * s * 2) < .4) k = -s; Object.assign(o, { mx: cos(q.dir) * k, mz: -sin(q.dir) * k, light: 0, heavy: 0, charge: 0, guard: 0 });
}

/* World Tour stages: many weak rivals first, then fewer and tougher ones, then the boss [owner, Dec 31, 2026]. A weak one goes flying after a combo's worth of hits, wherever they stand; the others have a breaking point too (hp), so a fight between walls ends as well. hits: how hard they hit. pay: how much of the usual Limit Break charge beating them gives. fly: how long they are in the air. turn: how long two of them hold the floor while the rest wait. */
export const WEAK = { hp: 24, hits: .55, pay: .4, fly: .42, push: 10, up: 9.5, turns: 2, turn: 3.2 };
/* The four kinds every stage is made of. Order in every country: one weak, a crowd of three with two lives each (when one goes another drops in), two easy, two who can fight, a breather or two on the climb, one tough guard, the boss. */
export const CREW = { weak: { bot: 'weak', lives: 1, weak: WEAK.hp, size: .9 }, easy: { bot: 'easy', lives: 1, frail: 1.5, hp: 80 }, fighter: { bot: 'normal', lives: 1, frail: 1.5, hp: 80 }, guard: { bot: 'normal', lives: 2, tough: 1.1, frail: 1.2, hp: 105, zeal: 1.4, weapon: 'hammer', size: 1.14, guard: 1 } };
/* The same four, a little tougher and quicker at every stop [owner, Jan 1, 2027: the tour must get harder as it goes]. n: 0 for the first. Each country adds what makes its own people different:
   ways: numbers of BOT that are theirs alone · quick: how much shorter or longer they wait between attacks · style: whose five hits they use. */
/* A boss plays well, not just fast [owner, Jan 1, 2027: beating a boss nine times in ten is no fun]: finishes combos, answers a block, rolls out of big swings. The measure is how often a computer fighter of middling skill beats them on flat ground: about 6 in 10 at the first stop, and less at every stop after. */
export const SHARP = { block: .7, dodge: .55, follow: .92, counter: .4, low: .5, rush: .6, react: .12 };
/* The same, better stop by stop: n is 1 at Mexico and 7 in the USA. In hard mode nobody plays worse than `hard`. */
export const sharpAt = n => { const k = n / 7, at = (a, b) => a + (b - a) * k; return { block: at(.7, .78), dodge: at(.55, .78), follow: at(.92, .98), counter: at(.4, .62), low: at(.5, .6), rush: at(.6, .75), react: at(.12, .08), charge: at(.3, .5) }; };
export const harder = ways => Object.fromEntries(Object.entries(ways).map(([k, v]) => [k, k === 'react' ? Math.min(v, BOT.hard[k]) : Math.max(v, BOT.hard[k])]));
export const crewAt = n => Object.fromEntries(Object.entries(CREW).map(([k, c]) => { const up = 1 + .07 * n; return [k, { ...c, ...(c.weak ? { weak: Math.round(c.weak * up) } : { hp: Math.round(c.hp * up) }), quick: 1 - .04 * n }]; }));
export const crowd = (post, turn = 0) => [0, 1, 2].map(n => ({ post, ...CREW.weak, lives: 2, trio: n + 1 + turn })); // turn: how far round the ring they stand, to be clear of what is there
/* A crowd stands in a ring, not on top of each other. */
export const trioSpot = (I, n) => { const a = n * 2 * PI / 3, r = min(I.r || 99, I.hx || 99, I.hz || 99) * .55; return [I.x + sin(a) * r, I.z + cos(a) * r]; };
export const BOT = {
  weak: { wait: [1.6, 3], heavy: .06, block: 0, dodge: 0, react: .6, follow: .2, charge: 0, low: 0, rush: .06, spike: 0, counter: 0, burst: 0, sign: 0, grab: 0 },
  still: { wait: [9, 9], heavy: 0, block: 0, dodge: 0, react: 1, follow: 0, charge: 0 },
  easy: { wait: [1.3, 2.4], heavy: .2, block: .1, dodge: .1, react: .3, follow: .6, charge: .12, low: .15, rush: .10, spike: .1, counter: .04, burst: .25, sign: .01, grab: .08 },
  normal: { wait: [.6, 1.3], heavy: .28, block: .3, dodge: .35, react: .22, follow: .82, charge: .25, low: .35, rush: .22, spike: .3, counter: .12, burst: .6, sign: .05, grab: .28 },
  hard: { wait: [.2, .6], heavy: .32, block: .5, dodge: .65, react: .14, follow: .95, charge: .4, low: .5, rush: .35, spike: .5, counter: .25, burst: .9, sign: .1, grab: .5 },
}; // low: sweeps under a block. rush: runs in swinging. spike, counter, burst: how often a rival takes the chance

export const mind = c => { const L = { ...BOT[c.bot], ...c.ways }; return { ...L, wait: L.wait.map(t => t * (c.quick || 1)) }; };
const { hypot, atan2, sin, cos, sqrt, min, max, abs, PI, ceil } = Math;
export const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const none = () => ({ mx: 0, mz: 0, light: 0, heavy: 0, charge: 0, jump: 0, hold: 0, guard: 0, limit: 0, sign: 0, target: -1 });
const horiz = (a, b) => hypot(a.x - b.x, a.z - b.z);

/* map 'arena': the five islands. timeline: false keeps every island up and starts everyone on Centre Pitch. Without a map: the single test island. */
/* The weapon you brought from the shop, on a World Tour stop without rules of its own. */
const bladeUp = (w, f) => { if (w.blade && f && !f.id && !f.boss) armUp(f, w.blade); };
/* Puts a shop weapon in someone's hand. The Laser Sword is a sword with a blade of its own. */
export function armUp(f, item) { f.weapon = item === 'laser' ? 'sword' : item; f.blade = item === 'laser' ? item : ''; f.uses = item === 'gun' ? RULES.ammo : RULES.bought; }
/* The champion of a World Tour stage: the last on the list who is not your squadmate. */
export const champOf = w => w.f.findLast(f => !f.pal);
export function createWorld({ fighters, lives = 3, tune = DEFAULT_TUNE, endless = false, drops = true, rng = Math.random, map = '', timeline = true, hazards = timeline, moves = true, ten = true, tour = null, stage = null, blade = '', orbs = null, arms = true, clock = null, near = null, melee = timeline && !stage && !tour && !endless, secrets = null, pair = null }) { // melee: the crowd rules, in every match but the World Tour's stages, whose difficulty was measured without them

  if (stage) timeline = hazards = false; const full = map === 'arena', tall = map === 'tower' || !!stage, few = timeline && !endless && !tour && !secrets && fighters.length <= SMALL.most && pair !== -1, two = few ? pair ?? (full ? Math.floor(rng() * 2) : 0) : -1, L = stage ? stage.layout() : tall ? spire(few) : full ? layout(two) : { isles: [Object.assign(ARENA, { state: 'safe' })], pads: [] };
  const w = { melee, few, pair: two, clock: { ...TIME, ...(few ? { count1: Math.floor(fighters.length * 2 / 3), count2: Math.floor(fighters.length / 3) } : {}), ...clock }, arms, near, moves, ten, isles: L.isles, pads: L.pads, full: (full || tall) && timeline && !endless, phase: 1, tall, push: tall && timeline && !endless ? SPIRE.match : tall ? SPIRE.push : full && timeline ? TIME.launch : 1, places: [], home: [], t: 0, tour, tune, endless, drops, rng, events: [], over: false, winner: -1, f: [], items: [], nextItem: 1, weaponT: 0, powerT: RULES.powerFirst - RULES.powerWarn };
  if (stage) { w.stage = stage; w.posts = stage.posts || []; stage.begin(w); } if (full && hazards) { w.traps = 1; w.stormT = between(w, STORM.first); w.shipT = between(w, SHIP.first); w.slipT = between(w, SLIP.first); }
  if (tall && !stage && hazards && (w.full || tour)) { w.traps = 1; w.rollT = between(w, ROLL.first); w.ventT = between(w, VENT.first); w.wyrmT = between(w, WYRM.first); }
  if (secrets && full) { w.secrets = { stone: { p: L.isles[SECRET.isle].plats[SECRET.stone], isle: SECRET.isle, chips: 0, gone: 0 }, gold: 0, teach: 0, ...secrets }; w.vaultT = SECRET.first; if (!w.traps) w.slipT = 1e9; }
  w.basePush = w.push; w.shots = []; w.blades = []; w.nextShot = 1; if (stage) { w.orbs = { ...ORB, next: '', last: '', every: 0, boss: 1, ...orbs }; w.orbT = between(w, BOSSORB.first); } else if (orbs) { w.orbs = { ...ORB, ...(w.melee && w.full ? ORB.full : {}), next: '', ...orbs }; w.orbT = w.orbs.first; }
  fighters.forEach((c, i) => {
    const a = i / fighters.length * 2 * PI, f = {
      id: i, team: c.team, flag: c.flag, bot: c.bot || null, lives: c.lives || lives, most: c.lives || lives, boss: BOSS[c.boss] && !w.full ? c.boss : '', pal: c.pal ? 1 : 0, shrug: 0, shrugT: 0, tough: (c.tough || 1) * (BOSS[c.boss] && !w.full ? BOSS[c.boss].tough : 1), zeal: c.zeal || 1, frail: c.frail || 1, weak: c.weak || 0, hp: c.hp || c.weak || 0, mild: c.mild || 1, outT: 0, kos: 0, falls: 0, dealt: 0, limits: 0, gauge: 0, sign: !moves || c.bot && !c.pal && (stage || tour) ? '' : c.sign ?? signOf(c.hero), brain: c.ways || c.quick ? mind(c) : null, shoot: c.bot && c.shoot || '', far: c.far ? 1 : 0, loadT: THROWS.first, style: !moves || c.bot && !c.pal && (stage || tour) ? c.foe && c.style || '' : c.style ?? styleOf(c.hero),
      ai: { wait: .8 + rng(), side: rng() < .5 ? 1 : -1, seen: '', guardT: 0, plan: 0, end: 0, on: -1 },
    };
    if (f.pal) beside(w, f, 1.6, 0); else if (stage) stage.start(w, f, i, place); else if (tall && w.full) perchSpot(w, fighters, f, i); else if (w.full) startSpot(w, fighters, f, i); else if (tall && tour) { const I = w.isles[tour.floor || 0], squads = fighters.at(-1).team + 1, n = w.f.filter(q => q.team === f.team).length, b = f.team / squads * 2 * PI + (n - .5) * .3; place(f, I.x + sin(b) * 5.8, I.y, I.z + cos(b) * 5.8); f.grounded = true; f.yaw = b + PI + 1.3; } else if (tall) { const h = [1, 0, 2, 0, 1, 2, 0, 1][f.team % 8], n = w.f.filter(q => q.team === f.team).length, b = f.team * 2.4 + n * .3 + (h ? .8 : 0), d = h ? 5.6 : 6; place(f, sin(b) * d, w.isles[h].y, cos(b) * d); f.grounded = true; f.yaw = atan2(-f.x, -f.z) + (h ? 1.4 : 0); } else { const d = full ? 5 : 6.5; place(f, sin(a) * d, 0, cos(a) * d); f.yaw = atan2(-f.x, -f.z); } f.inv = 1; if (!stage && c.weapon && c.weapon !== 'none') { f.weapon = c.weapon; f.uses = RULES.uses; } w.f.push(f);
  });
  if (blade && !stage) { w.blade = blade; bladeUp(w, w.f[0]); }
  if (w.full && !tall && drops) { // the first weapons are already lying between the squads
    if (arms) for (let a = 1; a < 5; a++) if (!w.isles[a].out) for (const k of [-1, 1]) { const i = w.isles[a], q = i.hole ? 7 : 1.6; addItem(w, 'weapon', i.x + (i.hx ? 0 : q * k * (a % 2 ? 1 : 0)), i.z + (i.hx ? 1.6 * k : q * k * (a % 2 ? 0 : 1)), 0); }
    if (arms) for (const k of [-1, 1]) addItem(w, 'weapon', 2.2 * k, 0, 0); w.weaponT = RULES.weaponEvery; w.powerT = RULES.powerFirst - RULES.powerWarn;
  }
  if (few && !tall && melee) { w.opening = 1; pairUp(w); }
  if (tall && drops && !stage) { if (arms) for (const k of [0, 1, 2]) if (!w.isles[k].out) for (const s of [-1, 1]) { const a = k * 1.1 + (s > 0 ? PI : 0), d = k ? 5.4 : 3.5; addItem(w, 'weapon', sin(a) * d, cos(a) * d, 0, '', w.isles[k].y + .5); } w.weaponT = RULES.weaponEvery; w.powerT = w.full ? RULES.powerFirst - RULES.powerWarn : 6; }
  return w;
}
/* A room of friends: their squads start in pairs, two to an island, so they meet. */
function meetUp(w, teams, spot) { [...w.near, ...teams.filter(t => !w.near.includes(t))].forEach((t, k) => w.home[t] = spot(k)); }
/* Which squad starts where: squads with real people are kept apart first, then squads of one country. spots: the places, two on each island; of(spot) is its island. */
function dealSpots(w, all, spots, of) {
  const teams = [...new Set(all.map(c => c.team))], flag = t => all.find(c => c.team === t).flag, real = t => all.some(c => c.team === t && !c.bot), many = t => teams.filter(q => flag(q) === flag(t)).length, put = [];
  teams.sort((a, b) => real(b) - real(a) || many(b) - many(a) || (flag(a) < flag(b) ? -1 : flag(a) > flag(b) ? 1 : a - b));
  for (const t of teams) { let to = 0, bd = 1e9; spots.forEach((p, k) => { const used = put.filter(q => q.k === k).length, here = put.filter(q => of(spots[q.k]) === of(p)), d = used * 1e4 + here.filter(q => flag(q.t) === flag(t)).length * 1e3 + (real(t) ? here.filter(q => real(q.t)).length * 100 : 0) + here.length * 10 + k * .01; if (d < bd) { bd = d; to = k; } }); put.push({ t, k: to }); w.home[t] = spots[to]; }
  return teams;
}
/* Two squads on opposite sides of each outer island, never two from the same country. */
function startSpot(w, all, f, i) {
  if (!w.home.length) { const at = [1, 2, 3, 4].filter(a => !w.isles[a].out), teams = dealSpots(w, all, [1, -1].flatMap(side => at.map(a => ({ a, side }))), p => p.a); if (w.near) meetUp(w, teams, k => ({ a: at[(k >> 1) % at.length], side: k % 2 ? -1 : 1 })) /* a big room can have more than 8 teams: they share a side */; }
  const h = w.home[f.team], I = w.isles[h.a], n = all.slice(0, i).filter(c => w.home[c.team].a === h.a && w.home[c.team].side === h.side).length - 1, d = I.hx ? 9.5 : I.hole ? (n ? 5.2 : 7) : I.r - 3, wide = I.hole ? 4.6 : 4.2, ns = h.a % 2; // squads face each other across the middle
  let x = I.x + (I.hx ? d * h.side - (n ? 2.4 * h.side : 0) : ns ? d * h.side : n * wide), z = I.z + (I.hx ? n * 2.2 : ns ? n * wide : d * h.side); for (const p of w.pads) { const q = hypot(x - p.x, z - p.z); if (p.from === h.a && q < PAD.r + .3) { const k = (PAD.r + .35) / (q || 1), c = hypot(p.x - I.x, p.z - I.z) || 1; if (q > .2) { x = p.x + (x - p.x) * k; z = p.z + (z - p.z) * k; } else { x -= (p.x - I.x) / c * (PAD.r + .35); z -= (p.z - I.z) / c * (PAD.r + .35); } } } /* nobody starts on a booster */ place(f, x, I.y, z); const g = groundAt(w, x, z); if (g) f.y = g; f.grounded = true; f.yaw = I.hole ? atan2(I.x + 7 * ns - x, I.z - z) : atan2(I.x - x, I.z - z);
}

/* The Spire: two squads on each big floor, one on the West and one on the Low Perch. Squads from one country start on different floors. */
const PERCHES = [[0, .4], [1, 1], [2, 0], [3, 0], [0, .4 + PI], [1, 1 + PI], [2, PI], [5, 0]], FEWP = [[0, .4], [1, 1], [0, .4 + PI], [1, 1 + PI]], SOLO = [[0, .4], [1, 1], [0, .4 + PI / 2], [1, 1 + PI / 2], [0, .4 + PI], [1, 1 + PI], [0, .4 + PI * 1.5], [1, 1 + PI * 1.5]]; // two floors when there are few: four places for pairs, eight when everyone is alone
function perchSpot(w, all, f, i) {
  if (!w.home.length) { const P = w.few ? new Set(all.map(c => c.team)).size > 4 ? SOLO : FEWP : PERCHES, h = P.length / 2, teams = dealSpots(w, all, P, p => p[0]); if (w.near) meetUp(w, teams, k => P[(k >> 1) % h + (k % 2 ? h : 0)]); }
  const [k, turn] = w.home[f.team], I = w.isles[k], n = all.slice(0, i).filter(c => w.home[c.team].join() === w.home[f.team].join()).length, d = I.r > 5 ? I.r - 2.2 : 1.6, step = I.r > 5 ? .3 : .8, way = (t, m) => t + (m - 1) * step, clear = t => [0, 1, 2].every(m => w.pads.every(p => p.from !== k || hypot(I.x + sin(way(t, m)) * d - p.x, I.z + cos(way(t, m)) * d - p.z) > PAD.r + .2));
  let t = turn; for (let q = 1; q < 64 && !clear(t); q++) t = turn + (q % 2 ? 1 : -1) * ceil(q / 2) * .1; const b = way(t, n); /* nobody starts on a booster */ place(f, I.x + sin(b) * d, I.y, I.z + cos(b) * d); f.grounded = true; f.yaw = I.r > 5 ? b + PI + (I.core ? 1.3 : 0) : atan2(-I.x, -I.z);
}

function place(f, x, y, z) {
  Object.assign(f, {
    x, y, z, vx: 0, vy: 0, vz: 0, yaw: f.yaw || 0, dmg: 0, st: 'free', t: 0, move: null, kind: '', idx: 0, set: '', hit: null, aim: -1, lag: 0,
    chain: 0, chainT: 0, buf: '', bufT: 0, grounded: y <= 0, coyote: 0, jumps: 1, leap: 1, airDodge: 1, saveT: 0, airDone: 0, inv: 0, stun: 0, noAtk: 0,
    dodgeCd: 0, climbCd: 0, hurtBy: -1, hurtT: 0, bowlT: 0, bowlBy: -1, bowlN: 0, pins: null, duel: -1, duelT: 0, comes: -1, by: -1, byT: 0, armed: 0, juggle: -1, guard: RULES.guardMax, guardWait: 0, gx: 0, gz: 0, zapCd: 0, store: 0, storeT: 0, parry: 0, parryCd: 0, ripT: 0, ripBy: -1, leftT: 0, prey: null,
    weapon: 'none', blade: '', uses: 0, shield: 0, shieldT: 0, surgeT: 0, quickT: 0, soarT: 0, clipT: 0, rage: 0, wings: 0, victim: -1, step: 0, back: 0, flyT: 0, roller: 0, rollT: 0, padT: 0, air: 0, sky: 0, skyCd: 0, glideT: 0, tapT: 0, glide: 0, ct: 0, held: 0, full: 0, swapId: -1, swapT: 0,
    slot: '', slotT: 0, fistT: 0, kept: null, el: '', shots: 0, burnT: 0, burnBy: -1, iceT: 0, iceCd: 0, shockT: 0, shockCd: 0, signT: SIGN.first, spirit: '', bladeT: 0, beastT: 0, tideT: 0, genieT: 0, wetT: 0, well: null, bhp: 0, bx: 0, bh: 0, bz: 0, byaw: 0, bst: '', bu: 0, bon: -1, bq: 0, bstep: 0, bhit: 0, bheld: 0, blen: 0, grab: -1, taps: 0, noGrab: 0, bendT: 0, bent: 0, chase: -1, chaseT: 0, comboT: 0, tried: 0, grd: 0, freshT: 0, keepT: 0, passT: -9, passBy: -1,
  });
}

export function groundAt(w, x, z, y = 99) {
  let g = null;
  if (w.secrets && inRoom(x)) return 0; if (w.tall) { for (const i of w.isles) if (i.state !== 'gone' && y >= i.y - .4 && margin(i, x, z) >= 0 && (g === null || i.y > g)) g = i.y; return g; }
  for (const i of w.isles) { if (i.state === 'gone' || margin(i, x, z) < 0) continue; if (y >= i.y - .4) g = i.y; for (const p of i.plats) if (hypot(x - p.x, z - p.z) <= p.r && y >= p.h - .4 && (g === null || p.h > g)) g = p.h; break; }
  return g;
}
export const isEnemy = (a, b) => a !== b && a.team !== b.team && b.st !== 'dead' && !b.stone; // stone: a statue, until it wakes
export function nearest(w, f, range) {
  let best = null, bd = range;
  for (const e of w.f) if (isEnemy(f, e) && near(w, f, e)) { const d = horiz(e, f); if (d < bd) { bd = d; best = e; } }
  return best;
}
/* Swords and hammers send people further [owner, Dec 30, 2026]: up to this much more speed on every hit that launches. Holding combo hits, the pop straight up and Limit Breaks stay as they were, and bosses are paid for in their own way. The Laser Sword counts as a sword. */
export const HEFT = { sword: 1.2, hammer: 1.25, pike: 1.15 }, heft = (f, m, dmg) => { const k = max(0, min(1, (dmg - 35) / 40)); return 1 + (f.boss || m.sign ? 0 : (HEFT[f.weapon] || 1) - 1) * (m.max ? k : .5 + k / 2); }; // half at first and all of it once they are hurt; a full charge starts from none. So nobody fresh, standing in the middle, is thrown off the island by one swing
export const launchSpeed = (m, dmg, T, surge) => (m.kb + m.gr * dmg * T.growth) * T.kb * (T.push || 1) * (surge ? RULES.surgeKb : 1);
const fill = (f, v) => { const was = f.gauge; f.gauge = min(100, f.gauge + v); return was < 100 && f.gauge >= 100; };
const gain = (w, f, v) => { if (f.st !== 'limit' && fill(f, v * f.zeal)) w.events.push({ type: 'full', id: f.id }); };

/* ---------- starting actions ---------- */
/* Online: where this player saw that rival, a moment ago. Aiming, stepping in and hitting go by it, so what looked like a hit is one. */
const spy = (w, f, e) => w.seenAt && e ? w.seenAt(f, e) : e;
/* ---------- flight ---------- */
const under = (w, f) => groundAt(w, f.x, f.z, f.y) ?? isleAt(w, f.x, f.z, f.y)?.y ?? 0;
function takeOff(w, f) { if (f.grounded && ['free', 'guard'].includes(f.st)) { f.st = 'free'; f.vy = 9; f.y += .01; f.grounded = false; f.coyote = 0; } w.events.push({ type: 'soar', id: f.id }); }
/* The wings fold and the flyer drops. They get their jumps back, so somebody over the edge still has a chance. */
function clip(w, e, by = -1, hard = 1) {
  const S = SECOND, big = e.rage; e.clipT = big ? S.folded : SOAR.clip; if (hard) { interrupt(e, big ? S.stun : .6); e.vx *= .15; e.vz *= .15; e.vy = -11; e.grounded = false; e.driven = 0; e.bendT = 0; if (!big) { e.back = gnd(w, e.x, e.z, e.y) === null ? 0 : 1; e.inv = RULES.afterLaunch; } } e.juggle = -1; e.jumps = e.leap = e.airDodge = 1; e.airDone = 0;
  w.events.push({ type: 'clip', id: e.id, by, x: e.x, y: e.y + 1.2, z: e.z });
}
function soarTick(w, f) {
  if (w.solo >= 0) { if (f.soarT > DT * 2) f.soarT -= DT; return; } /* the phone counts along, as the drift up and down goes by this clock; when they fold is the server's to say */ if (f.clipT > 0 && (f.clipT -= DT) <= 0) { f.clipT = 0; if (f.soarT > 0) w.events.push({ type: 'soar', id: f.id, again: 1 }); }
  if (f.rage) { f.soarT = 99; return; } if (f.soarT > 0 && (f.soarT -= DT) <= 0) { const up = !f.grounded; f.soarT = 0; if (up) { f.jumps = f.leap = 1; f.airDone = 0; boost(w, f); f.glideT = SOAR.glide; } w.events.push({ type: 'unwing', id: f.id }); }
}
/* Up, down or still. */
function hover(w, f, inp) {
  const low = f.y - under(w, f), top = f.rage ? SECOND.high + .5 : SOAR.high, drift = SOAR.bob[0] * sin((f.rage ? w.t : f.soarT) / SOAR.bob[1] * 2 * PI), want = inp.hold ? min(SOAR.up, (top - low) * 3.4) + drift * .4 : low > top + .1 ? (top - low) * 3.4 : inp.guard && hypot(inp.mx, inp.mz) < .3 ? -SOAR.down : low < 1.1 ? max(drift, .5) : drift, v = max(-14, want), a = SOAR.ease[f.vy < -SOAR.down ? 1 : v > f.vy ? 0 : 1] * (abs(f.vy) > 7 ? 3 : 1) * DT; f.vy += max(-a, min(a, v - f.vy));
}
/* An attack from the air flies at its rival, wherever they stand, and holds the blow until it is in reach. A pass carries on through to the other side. */
function swooping(w, f, m, t, inp) {
  const e = spy(w, f, w.f[f.aim]), go_ = (vx, vy, vz, a) => { const dx = vx - f.vx, dy = vy - f.vy, dz = vz - f.vz, d = hypot(dx, dy, dz), k = d < 1e-4 ? 0 : min(1, a * DT / d); f.vx += dx * k; f.vy += dy * k; f.vz += dz * k; };
  if (m.free || m.cast) { go_(inp.mx * SOAR.side * .75, 0, inp.mz * SOAR.side * .75, 60); if (e && w.f[f.aim].st !== 'dead') f.yaw = atan2(e.x - f.x, e.z - f.z); return; }
  if (m.spot || !e || w.f[f.aim].st === 'dead') return go_(sin(f.yaw) * (m.spot || t > m.s + m.a ? 0 : m.lunge), 0, cos(f.yaw) * (m.spot || t > m.s + m.a ? 0 : m.lunge), 60);
  const dx = e.x - f.x, dz = e.z - f.z, d = hypot(dx, dz), y = max(e.y + (m.above ?? .7), under(w, f) + .5) - f.y; if (t < m.s) { if (d > .3) f.yaw = atan2(dx, dz); if ((d > m.reach * .85 || abs(e.y - f.y) > 1.6) && d < SOAR.from && f.step < SOAR.wait / DT) { f.step++; f.t = min(f.t, m.s / w.tune.atk - DT * 1.5); } }
  if (m.pass && t >= m.s) return go_(sin(f.yaw) * (t < m.s + m.a + .06 ? m.pass * 8 : 0), 0, cos(f.yaw) * (t < m.s + m.a + .06 ? m.pass * 8 : 0), 320);
  if (t > m.s + m.a) return go_(0, 0, 0, 90); const far = max(0, d - (m.gap ?? 1.2)), v = min(SOAR.dash, max(far, abs(y)) * 11), l = hypot(far, y) || 1; go_(sin(f.yaw) * far / l * v, y / l * v, cos(f.yaw) * far / l * v, 260);
}
/* The final's last act. fell: he was thrown off, and comes back up on his new wings. */
/* It is a short scene [owner, Dec 31, 2026]: hurt and out of breath on one knee, then he charges up, then the wings, and he floats up. Everyone else holds still, nothing can hit anybody, and the fight goes on from there. act: when the charge, the wings and the fight begin. `skip` goes straight to the wings. */
function scene(w, inputs) {
  const s = w.scene, f = w.f[s.id], p = w.f[0], A = SECOND.act, I = w.isles[s.isle] || isleAt(w, f.x, f.z, f.y); if (s.hold > 0) return w.stage.show(w, s, inputs); /* the blow itself, held still for a moment */ if (!s.on) {
    s.on = 1; w.shots = []; const put = (e, x, z, yaw) => { if (e.grab >= 0 && w.f[e.grab]) unhand(w, e, w.f[e.grab]); interrupt(e, 0); Object.assign(e, { st: 'free', x, z, y: gnd(w, x, z, I.y + .4) ?? I.y, yaw, vx: 0, vy: 0, vz: 0, grounded: true, flyT: 0, glideT: 0, driven: 0, juggle: -1, noAtk: 0, guarding: 0 }); };
    let x = f.x, z = f.z; for (let k = 0; k < 40 && !(margin(I, x, z) > 2.6); k++) { x += (I.x - x) * .1; z += (I.z - z) * .1; } let at = null, a0 = hypot(p.x - x, p.z - z) > .2 ? atan2(p.x - x, p.z - z) : f.yaw; for (let k = 0; k < 16 && !at; k++) { const a = a0 + (k % 2 ? 1 : -1) * ceil(k / 2) * .4, r = k < 10 ? 4.6 : 3.2, q = { x: x + sin(a) * r, z: z + cos(a) * r, a }; if (margin(I, q.x, q.z) > 1.1) at = q; } at ||= { x: I.x, z: I.z, a: a0 };
    put(f, x, z, at.a); if (p.st !== 'dead') put(p, at.x, at.z, at.a + PI); if (s.show) return; f.st = 'ascend'; f.act = 1; s.y = f.y; w.events.push({ type: 'ascend', id: f.id, x, y: f.y, z });
  }
  if (s.show) return w.stage.show(w, s, inputs);
  if (inputs[0]?.skip && s.t < A[1]) s.t = A[1] - DT / 2; s.t += DT; f.t = s.t; const act = s.t < A[0] ? 1 : s.t < A[1] ? 2 : 3; if (act !== f.act) { f.act = act; w.events.push({ type: act === 2 ? 'stoke' : 'unfurl', id: f.id, x: f.x, y: f.y, z: f.z }); }
  if (act > 2) { const k = min(1, (s.t - A[1]) / 1.1), to = s.y + SECOND.high * k * k * (3 - 2 * k); f.vy = (to - f.y) / DT; f.y = to; f.grounded = false; }
  if (s.t >= A[2]) { w.scene = null; f.act = 0; f.vy = 0; f.st = 'free'; f.t = 0; f.inv = .3; f.noAtk = .8; if (p.st !== 'dead') p.inv = max(p.inv, .8); w.events.push({ type: 'onward', id: f.id }); }
}
const riser = (w, f) => w.stage?.name === 'usa' && f.boss === SECOND.boss && f.lives === 1 && !f.rage && !w.over;
function second(w, f, fell) {
  const I = isleAt(w, f.x, f.z, f.y); f.dmg = min(f.dmg, SECOND.at); f.rage = 1; f.soarT = 99; f.clipT = 0; f.burnT = f.iceT = f.shockT = 0; f.guard = RULES.guardMax; if (f.grab >= 0) { const g = w.f[f.grab]; if (g) unhand(w, f, g); }
  if (fell) { saved(w, f); w.events.pop(); } w.scene = { id: f.id, t: 0, on: 0, isle: w.isles.indexOf(I) };
}
function face(w, f, inp, keep) {
  const moving = hypot(inp.mx, inp.mz) > .3, ref = moving ? atan2(inp.mx, inp.mz) : f.yaw, range = f.weapon === 'gun' || soaring(f) ? 6.5 : 5;
  const old = w.f[f.aim], O = spy(w, f, old); // mid-combo, stay on the same rival so the stick is free to aim the finisher
  if (keep && old && isEnemy(f, old) && horiz(O, f) < 4) { f.yaw = atan2(O.x - f.x, O.z - f.z); return; }
  let e = w.f[inp.target]; if (!e || !isEnemy(f, e) || !near(w, f, e) || horiz(e, f) > range + 1) e = nearest(w, f, range);
  f.yaw = ref; f.aim = -1;
  if (e) { const E = spy(w, f, e), a = atan2(E.x - f.x, E.z - f.z); if (abs(wrap(a - ref)) < 1.75) { f.yaw = a; f.aim = e.id; } }
}
function begin(w, f, m, kind, set, idx, inp, keep) {
  face(w, f, inp, keep);
  Object.assign(f, { st: 'attack', t: 0, move: m, kind, set, idx, hit: new Set(), armed: 0, lag: 0 }); if (f.inv > .3 && f.inv <= RULES.spawnInv) f.inv = 0;
  if (kind !== 'light') w.events.push({ type: 'windup', id: f.id, kind });
}
function opener(w, f, inp, i) {
  if (!w.moves) return null; const ml = hypot(inp.mx, inp.mz); if (ml < .6) return null; const q = w.f[inp.target], ok = q && isEnemy(f, q) && near(w, f, q), e = ok && horiz(q, f) < 3.3 ? q : nearest(w, f, 3.3), d = e ? horiz(e, f) : 99, stick = atan2(inp.mx, inp.mz);
  const back = e && abs(wrap(stick - atan2(e.x - f.x, e.z - f.z))) > PULL.back;
  if (f.grounded) {
    if (back && d < PULL.trip && (!i || e.st === 'guard')) return [kitOf(f, 'trip', TRIP), 'trip', e]; // in the middle of a combo only against a block, so aiming the last hit backwards still works
    if (!i && RUSH[f.weapon] && d > PULL.far && hypot(f.vx, f.vz) > w.tune.run * .8 * (f.boss ? BOSS[f.boss].run : 1)) return [kitOf(f, 'rush', RUSH[f.weapon]), 'light', null];
  } else if (!i && back && d < PULL.spike) return [kitOf(f, 'spike', SPIKE), 'spike', e];
  return null;
}
/* Attack from behind a block: the counter first, since it will not wait, then the breakout. */
function fromBlock(w, f, inp) {
  if (!w.moves || f.buf !== 'light' || !f.grounded || f.noAtk > 0) return false;
  if (f.ripT > w.t) {
    const e = w.f[f.ripBy]; f.ripT = 0; begin(w, f, kitOf(f, 'riposte', RIPOSTE[f.weapon]), 'fin', 'heavy', 0, { ...inp, target: f.ripBy }, false); f.aim = e.id; f.yaw = atan2(e.x - f.x, e.z - f.z); w.events.push({ type: 'opener', id: f.id, kind: 'riposte' });
  } else if (f.store >= 100 && (f.st === 'guard' || w.t < f.leftT)) {
    f.store = 0; begin(w, f, kitOf(f, 'breakout', BREAKOUT)[0], 'burst', 'heavy', 0, inp, false); f.inv = max(f.inv, BLOCK.inv); f.prey = null; w.events.push({ type: 'opener', id: f.id, kind: 'burst' });
  } else if (f.st === 'guard' || f.leftT - w.t > BLOCK.late - DT * 4) begin(w, f, GRAB, 'grab', 'heavy', 0, inp, false);
  else return false;
  f.buf = ''; f.chain = 0; return true;
}
const toLand = f => f.flyT - .1 - f.t; // seconds until a thrown fighter touches down
export const canRoll = f => LANDING.on && f.st === 'leap' && f.flyT > 0 && !f.roller && hypot(f.vx, f.vz) > LANDING.fast && toLand(f) < LANDING.early;
function rollOut(w, f, inp) { const yaw = f.yaw; f.roller = 0; f.rollT = 0; f.buf = ''; begin(w, f, ROLLER, 'heavy', 'heavy', 0, { mx: 0, mz: 0, target: inp.target }); if (f.aim < 0) f.yaw = yaw; f.chain = 0; f.inv = max(f.inv, LANDING.inv); f.vx = sin(f.yaw) * ROLLER.lunge; f.vz = cos(f.yaw) * ROLLER.lunge; if (f.held === 1) f.held = 2; }
/* Where a rescue takes you: the edge you are nearest to in an arena, the last ground you stood on in a World Tour stage, so it never opens a short cut. */
const ledge = (w, f) => {
  if (w.stage) return f.stood && gnd(w, f.stood[0], f.stood[2], f.stood[1] + .5) !== null ? f.stood : null;
  const I = isleAt(w, f.x, f.z, f.y); if (!I || I.state === 'gone' || I.wall) return null; const m = margin(I, f.x, f.z), [nx, nz] = inland(I, f.x, f.z), k = max(0, 1.3 - m); return [f.x + nx * k, I.y, f.z + nz * k];
};
export const canSave = (w, f) => { if (f.grounded || f.jumps > 0 || f.leap || f.sky || f.pit || f.zk || w.t < f.saveT || f.st !== 'free' || f.vy > 2) return false; const g = ledge(w, f); return !!g && f.y < g[1] + RULES.save.below && f.y > g[1] - RULES.save.up; };
function rescue(w, f) {
  const R = RULES.save, G = w.tune.gravity, [x, y, z] = ledge(w, f), h = y - f.y + R.over, vy = sqrt(2 * G * h), time = vy / G + sqrt(2 * R.over / G), d = hypot(x - f.x, z - f.z), v = min(R.fast, d / time), a = d > .05 ? atan2(x - f.x, z - f.z) : f.yaw;
  Object.assign(f, { saveT: w.t + R.again, yaw: a, vx: sin(a) * v, vz: cos(a) * v, vy, st: 'leap', t: 0, buf: '', back: 0, move: null }); w.events.push({ type: 'save', id: f.id }); return true;
}
/* An empty gun is thrown away. */
function emptied(w, f) { if (f.weapon !== 'gun' || f.uses > 0) return; f.weapon = 'none'; f.uses = 0; f.chain = 0; f.chainT = 0; w.events.push({ type: 'snap', id: f.id }); }
function act(w, f, inp, inCombo) {
  const T = w.tune, b = f.buf; if (!b) return false; emptied(w, f);
  if ((b === 'light' || b === 'heavy' || b === 'limit' || b === 'sign') && f.noAtk > 0) return false;
  if (!inCombo && fromBlock(w, f, inp)) return true;
  if (b === 'jump') {
    if (f.grounded || f.coyote > 0) { f.vy = sqrt(2 * T.gravity * T.jump); f.coyote = 0; }
    else if (f.jumps > 0) { f.vy = sqrt(2 * T.gravity * T.jump * .85); f.jumps--; f.back = 0; }
    else if (f.leap) {
      const dir = hypot(inp.mx, inp.mz) > .3 ? atan2(inp.mx, inp.mz) : f.yaw;
      f.leap = 0; f.yaw = dir; f.vy = sqrt(2 * T.gravity * RULES.leap); f.vx = sin(dir) * T.run * 1.1; f.vz = cos(dir) * T.run * 1.1; f.st = 'leap'; f.t = 0; f.buf = '';
      w.events.push({ type: 'leap', id: f.id }); return true;
    } else if (canSave(w, f)) return rescue(w, f); else return false;
    f.grounded = false; f.st = 'free'; f.move = null; w.events.push({ type: 'jump', id: f.id });
  } else if (b === 'limit') {
    if (f.gauge < 100 || !f.grounded) return false;
    face(w, f, inp); Object.assign(f, { st: 'limit', t: 0, move: null, kind: 'limit', victim: -1, step: 0, armed: 0 }); f.limits++; w.events.push({ type: 'limit', id: f.id });
  } else if (b === 'sign') {
    if (f.gauge >= 100) return false; /* one button for three things: with a full bar it is the Limit Break's, for everybody [owner, Dec 31, 2026]; then a spirit waiting to be called; then the signature move */
    if (canCall(w, f)) return callUp(w, f, inp), true;
    if (!f.sign || f.signT > 0 || !f.grounded) return false; const m = SIGNS[f.sign].move, q = w.f[inp.target], e = q && isEnemy(f, q) && near(w, f, q) && horiz(q, f) < SIGN.reach ? q : nearest(w, f, SIGN.reach), ref = hypot(inp.mx, inp.mz) > .3 ? atan2(inp.mx, inp.mz) : f.yaw;
    begin(w, f, m, 'sign', 'heavy', 0, inp, inCombo); f.chain = 0; f.step = 0; f.signT = SIGN.wait;
    if (e && f.aim < 0 && !m.out) { const E = spy(w, f, e), a = atan2(E.x - f.x, E.z - f.z); if (m.blink || abs(wrap(a - ref)) < 1.3) { f.aim = e.id; f.yaw = a; } }
  } else if (b === 'heavy') {
    f.chain = 0;
    if (f.grounded) begin(w, f, kitOf(f, 'heavy', HEAVY[f.weapon]), 'heavy', 'heavy', 0, inp, inCombo);
    else if (soaring(f) && !flightOf(f).heavy.plunge) { begin(w, f, flightOf(f).heavy, 'heavy', 'heavy', 0, inp, inCombo); f.step = 0; }
    else { if (soaring(f)) face(w, f, inp); Object.assign(f, { st: 'dive', t: 0, move: soaring(f) ? flightOf(f).heavy : kitOf(f, 'dive', DIVE), kind: 'heavy', armed: 0, hit: new Set() }); w.events.push({ type: 'windup', id: f.id, kind: 'heavy' }); }
  } else if (b === 'light' && f.grounded && f.rollT > w.t) { rollOut(w, f, inp); return true;
  } else if (b === 'light' && f.shots > 0) { throwIt(w, f, inp);
  } else if (b === 'light') {
    const set = f.grounded ? f.weapon : 'air'; if (set === 'air' && f.airDone) return false; if (soaring(f)) f.step = 0;
    let i = f.chainT > 0 && f.set === set ? f.chain % 5 : 0;
    const o = opener(w, f, inp, i);
    if (o) {
      const [m, kind, e] = o, yaw = f.yaw; begin(w, f, m, kind, set, 0, inp, false); f.chain = kind === 'light' ? 1 : 0; f.chainT = 9; if (e) { f.aim = e.id; f.yaw = atan2(e.x - f.x, e.z - f.z); } if (kind === 'spike') { f.airDone = 1; f.vy = max(f.vy, 1); }
      w.events.push({ type: 'opener', id: f.id, kind: m.rush ? 'rush' : kind }); f.buf = ''; return true;
    }
    begin(w, f, comboOf(f, set)[i], i === 4 ? 'fin' : 'light', set, i, inp, i > 0); f.chain = i + 1; f.chainT = 9;
    if (set === 'air' && i === 4) f.airDone = 1;
  }
  f.buf = ''; return true;
}
/* Holding Attack. Letting go early gives the heavy, with the time already held taken off its wind-up; letting go when full unleashes. */
function letGo(w, f, inp) {
  const full = f.ct >= RULES.charge.full, spent = min(RULES.charge.credit, f.ct); f.ct = f.full = 0; f.chain = 0; f.st = 'free';
  begin(w, f, full ? kitOf(f, 'max', UNLEASH[f.weapon]) : kitOf(f, 'heavy', HEAVY[f.weapon]), full ? 'max' : 'heavy', 'heavy', 0, inp); if (!full) f.t = min(spent, f.move.s * .6);
}
function dodge(w, f, x, z) {
  if (f.dodgeCd > 0 || (!f.grounded && !f.airDodge)) return false;
  if (!f.grounded) f.airDodge = 0; const dir = atan2(x, z);
  Object.assign(f, { st: 'dodge', t: 0, yaw: dir, dodgeCd: RULES.dodgeCd * (f.quickT > 0 ? RULES.quickDodge : 1), inv: max(f.inv, RULES.dodgeInv), vx: sin(dir) * w.tune.dodge, vz: cos(dir) * w.tune.dodge, vy: max(f.vy, 0), move: null });
  w.events.push({ type: 'dodge', id: f.id }); return true;
}

/* ---------- landing hits ---------- */
function damage(w, f, e, amount) { if (pet(e) && e !== f && e.st !== 'guard' && e.bhp > 0) { e.bhp--; w.events.push({ type: 'fray', id: e.id, left: e.bhp }); } const d = amount * w.tune.dmg * (f.surgeT > 0 ? RULES.surgeDmg : 1) * (e.frail || 1) * (f.weak ? WEAK.hits : 1) * (f.mild || 1); e.dmg = min(999, e.dmg + d); f.dealt += d; gain(w, f, d * RULES.gaugeDeal * (e.weak ? WEAK.pay : 1)); gain(w, e, d * RULES.gaugeTake); if (e.hp && e.dmg >= e.hp && !e.outT) { e.outT = .01; e.outBy = f.id; } return d; }
/* A World Tour rival has had enough: off their feet, up and away from whoever did it, and out. */
function beaten(w, e) {
  const f = w.f[e.outBy], own = q => q.victim === e.id && q.st === 'limit' || q.grab === e.id && ['hold', 'toss', 'chase'].includes(q.st); if (e.outT < .02) { if (e.st === 'slung' || w.f.some(own)) return; const a = atan2(e.x - f.x, e.z - f.z); interrupt(e, 2); e.outT = .02; { const near = w.f.some(q => q.chase === e.id && q.chaseT > 0 && !q.bot); fling(e, a, near ? WEAK.push * .35 : WEAK.push, WEAK.up); } /* stays in reach of somebody who may go up after them */ e.back = 0; e.inv = 2; e.by = f.id; e.byT = 8; w.events.push({ type: 'beaten', id: e.id, by: f.id, dir: a, x: e.x, y: e.y + 1, z: e.z }); }
  if (e.st === 'slung' || w.f.some(q => q.grab === e.id && q.st === 'chase')) return; if (e.outT < WEAK.fly && e.outT + DT >= WEAK.fly && w.f.some(q => q.chase === e.id && q.chaseT > 0 && !q.bot && chaseTo(w, q))) return; /* the last hit of five may have done it: there is still time to go up after them for the slam */
  if ((e.outT += DT) > WEAK.fly + .02) ko(w, e);
}
function fling(e, dir, v, vy) { v /= e.tough; vy /= e.tough; e.bendT = v > BEND.least ? BEND.time : 0; e.bent = 0; e.vx = sin(dir) * v; e.vz = cos(dir) * v; e.vy = vy; e.grounded = false; e.coyote = 0; }
/* ---------- the grab, and the vanishing step ---------- */
function seize(w, f, m) {
  let best = null, bd = m.reach + .4; for (const e of w.f) {
    if (!isEnemy(f, e) || e.inv > 0 || !e.grounded || e.noGrab > w.t || ['limit', 'dodge', 'leap', 'climb', 'zip', 'held', 'hold', 'toss', 'slung', 'chase', 'down'].includes(e.st) || walled(w, f, e)) continue;
    const E = spy(w, f, e), d = hypot(E.x - f.x, E.z - f.z); if (d < bd && abs(E.y - f.y) < 1 && (d < .7 || abs(wrap(atan2(E.x - f.x, E.z - f.z) - f.yaw)) < m.arc * PI / 360)) { bd = d; best = e; }
  }
  if (!best) return; const e = best; f.yaw = atan2(e.x - f.x, e.z - f.z); interrupt(e, 0); Object.assign(e, { st: 'held', kind: '', grab: f.id, taps: 0, juggle: -1, by: f.id, byT: 8 }); Object.assign(f, { st: 'hold', t: 0, grab: e.id, move: null, buf: '', chain: 0, chainT: 0 });
  w.events.push({ type: 'grab', id: e.id, by: f.id, x: (e.x + f.x) / 2, y: e.y + 1.2, z: (e.z + f.z) / 2 });
}
const unhand = (w, e, f) => { e.noGrab = f.noGrab = w.t + HOLD.again; e.grab = f.grab = -1; };
/* How far out in front somebody can be held: nearer when a wall is in the way. */
const roomy = (w, f, k) => { if (!w.stage) return true; const x = f.x + sin(f.yaw) * k, z = f.z + cos(f.yaw) * k; return !w.isles.some(C => (C.house || C.wall || C.half) && C.state !== 'gone' && f.y < C.y - .4 && f.y + SPIRE.tall > C.y - (C.thick || SPIRE.thick) && margin(C, x, z) > -SKIN.wall); };
const armsLength = (w, f) => [HOLD.gap, .6, .35, .1].find(k => roomy(w, f, k)) ?? 0;
function holding(w, f, inp) {
  const e = w.f[f.grab]; f.vx = f.vz = f.vy = 0; if (hypot(inp.mx, inp.mz) > .35) f.yaw += wrap(atan2(inp.mx, inp.mz) - f.yaw) * min(1, 11 * DT); const away = f.t >= HOLD.time || inp.light && f.t > HOLD.least;
  if (w.solo >= 0) { if (away) leapUp(w, f); return; } // the phone starts its own leap; whether the rival is still held is the server's to say
  if (!e || e.st !== 'held' || e.grab !== f.id || groundAt(w, f.x, f.z, f.y + .1) === null) { f.st = 'free'; if (e) unhand(w, e, f); return; }
  const x = e.x, y = e.y, z = e.z; const out = armsLength(w, f); e.x = f.x + sin(f.yaw) * out; e.z = f.z + cos(f.yaw) * out; e.y = f.y; e.yaw = f.yaw + PI; e.vx = e.vz = e.vy = 0; e.inv = max(e.inv, DT * 2); if (w.tall || w.stage) solids(w, e, x, y, z); e.grounded = groundAt(w, e.x, e.z, e.y + .1) !== null; // held out over the edge, they are off the ground
  if (away) leapUp(w, f);
}
/* Is a body standing here inside the thickness of a floor, a roof or a wall? */
const inside = (w, x, y, z) => w.isles.some(C => C.state !== 'gone' && y < C.y - .4 && y + SPIRE.tall > C.y - (C.thick || SPIRE.thick) && margin(C, x, z) > -SKIN.side);
/* Where the two would meet: over solid ground, or brought back in over it from just past the edge. Null when there is nobody to go after. */
/* Still tumbling, lying where they fell, or not back on their feet yet. Once they stand, it is over. */
const reeling = (f, e) => e.lives > 0 && !(e.iceT > 0) && (e.st === 'stun' || e.st === 'down' || e.st === 'free' && !e.grounded && !(e.flyT > 0) && e.by === f.id);
export function chaseTo(w, f) {
  const e = w.f[f.chase]; if (!(f.chaseT > 0) || !e || !isEnemy(f, e) || !reeling(f, e)) return null; const E = spy(w, f, e), d = horiz(E, f); if (d > CHASE.reach || abs(E.y - f.y) > CHASE.reach || walled(w, f, e)) return null;
  const a = d > .3 ? atan2(E.x - f.x, E.z - f.z) : f.yaw; for (let k = 0; k <= min(CHASE.back, d); k += .5) { const x = E.x - sin(a) * k, z = E.z - cos(a) * k, g = groundAt(w, x, z, max(E.y, f.y) + .2); const y = max(E.y, g + CHASE.high); if (g !== null && !inside(w, x, y, z)) return { x, z, y, a }; } return null;
}
function flyAfter(w, f) {
  const p = chaseTo(w, f); if (!p) return false; const e = w.f[f.chase];
  Object.assign(f, { st: 'chase', t: 0, step: 0, kind: 'chase', grab: f.chase, chaseT: 0, taps: 0, yaw: p.a, cx: f.x, cy: f.y, cz: f.z, tx: p.x - sin(p.a) * CHASE.gap, cb: p.y, tz: p.z - cos(p.a) * CHASE.gap, move: null, buf: '', chain: 0, chainT: 0, lag: 0, grounded: false, vx: 0, vy: 0, vz: 0, air: 0, glide: 0, back: 0 }); f.inv = max(f.inv, CHASE.fly); if (f.bot) f.ai.chase = 0;
  w.events.push({ type: 'chase', id: f.id, on: e.id, x: f.x, y: f.y, z: f.z }); if (w.solo >= 0) return true;
  interrupt(e, 0); if (e.outT) e.outT = .01; Object.assign(e, { st: 'held', grab: f.id, taps: 0, juggle: -1, by: f.id, byT: 8, bendT: 0, kind: 'chase', vx: 0, vy: 0, vz: 0, inv: DT * 2 }); return true;
}
/* Up there: arrive, hit, hit, hit, and the slam. Waiting too long slams too, so one tap of Jump is already worth it. */
function chasing(w, f, inp) {
  const C = CHASE, e = w.f[f.grab], own = w.solo >= 0; f.vx = f.vy = f.vz = 0; f.inv = max(f.inv, DT * 2); /* nobody else can knock you out of it; the one you hold still can slip away */ if (inp.light || inp.heavy) f.taps = 1;
  if (f.step === 4 && hypot(inp.mx, inp.mz) > .35) f.yaw += wrap(atan2(inp.mx, inp.mz) - f.yaw) * min(1, 14 * DT); // the stick says which way they bounce
  if (!own && (!e || e.st !== 'held' || e.grab !== f.id)) { if (e && e.grab === f.id) unhand(w, e, f); Object.assign(f, { grab: -1, st: 'free', move: null }); return; }
  if (!f.step) { const k = min(1, f.t / C.fly), s = 1 - (1 - k) ** 2, x = f.x, y = f.y, z = f.z; f.x = f.cx + (f.tx - f.cx) * s; f.y = f.cy + (f.cb - f.cy) * s; f.z = f.cz + (f.tz - f.cz) * s; if (w.tall || w.stage) solids(w, f, x, y, z); }
  if (!own) {
    const out = C.gap, k = f.step ? 1 : min(1, DT / max(DT, C.fly - f.t)), x = f.tx + sin(f.yaw) * out, z = f.tz + cos(f.yaw) * out, bx = groundAt(w, x, z, f.cb) === null ? 0 : 1, px = e.x, py = e.y, pz = e.z;
    e.x += ((bx ? x : f.x) - e.x) * k; e.y += (f.cb + .1 - e.y) * k; e.z += ((bx ? z : f.z) - e.z) * k; e.yaw = f.yaw + PI; e.vx = e.vy = e.vz = 0; e.inv = max(e.inv, DT * 2); if ((w.tall || w.stage) && f.step) { solids(w, e, px, py, pz); if (inside(w, e.x, e.y, e.z)) { e.x = px; e.z = pz; } } // in a corner, one wall must not push them into the next
  }
  const L = comboOf(f, 'air'), strikes = i => { Object.assign(f, { step: i, t: 0, kind: 'light', idx: i - 1, set: 'air', move: L[i - 1], armed: 0, taps: 0 }); }, slam = () => Object.assign(f, { step: 4, t: 0, kind: 'chase', move: null, armed: 0 });
  if (!f.step) { if (f.t >= C.fly) strikes(1); return; }
  if (f.step < 4) {
    const m = f.move || L[0], t = f.t * w.tune.atk; if (t >= m.s && !f.armed) { f.armed = 1; w.events.push({ type: 'swing', id: f.id, kind: 'light' }); if (!own) { const d = damage(w, f, e, C.hits[f.step - 1]); e.hurtBy = f.id; e.hurtT = 1; e.by = f.id; e.byT = 8; w.events.push({ type: 'hit', id: e.id, by: f.id, v: 0, up: false, dmg: d, kind: 'light', dir: f.yaw, x: e.x, y: e.y + 1, z: e.z }); } }
    if (t >= m.s + m.a + m.l) { if (f.step === 3) slam(); else if (f.taps) strikes(f.step + 1); else if (f.t > (m.s + m.a + m.l) / w.tune.atk + C.next) slam(); } return;
  }
  if (f.t < C.wind) return; if (!own) { Object.assign(e, { st: 'slung', t: 0, vy: -THROW.fall, inv: 1 }); w.events.push({ type: 'hurl', id: f.id, on: f.grab }); }
  Object.assign(f, { st: 'lag', t: 0, lag: C.lag, vy: -4, buf: '' });
}
function leapUp(w, f) {
  Object.assign(f, { st: 'toss', t: 0, step: 0, kind: 'throw', vy: 2 * THROW.high / THROW.rise, grounded: false, buf: '' }); f.inv = max(f.inv, THROW.rise + THROW.hang); w.events.push({ type: 'toss', id: f.id, on: f.grab });
}
/* The throw: straight up together, then the rival is flung down into the floor and bounces off it the way the stick points. There is always floor under them, so the throw itself never drops anybody over the edge; the bounce can. */
function tossing(w, f, inp) {
  const e = w.f[f.grab]; f.vx = f.vz = 0; if (hypot(inp.mx, inp.mz) > .35) f.yaw += wrap(atan2(inp.mx, inp.mz) - f.yaw) * min(1, 11 * DT);
  if (!f.step) { const x = f.x, y = f.y, z = f.z; f.y += f.vy * DT; f.vy = max(0, f.vy - 2 * THROW.high / THROW.rise ** 2 * DT); if (w.tall) solids(w, f, x, y, z); }
  if (!(w.solo >= 0) && !f.step) {
    if (!e || e.st !== 'held' || e.grab !== f.id) { if (e && e.grab === f.id) unhand(w, e, f); f.grab = -1; f.st = 'free'; return; }
    const base = f.y - 1.2, far = [armsLength(w, f) * .8, 0].find(k => groundAt(w, f.x + sin(f.yaw) * k, f.z + cos(f.yaw) * k, base) !== null) ?? 0; Object.assign(e, { x: f.x + sin(f.yaw) * far, y: f.y + .3, z: f.z + cos(f.yaw) * far, yaw: f.yaw + PI, vx: 0, vz: 0, vy: 0, grounded: false }); e.inv = max(e.inv, DT * 2);
    if (f.t >= THROW.rise) { Object.assign(e, { st: 'slung', t: 0, vy: -THROW.fall, inv: 1 }); }
  }
  if (!f.step && f.t >= THROW.rise) { f.step = 1; f.vy = 0; if (!(w.solo >= 0)) w.events.push({ type: 'hurl', id: f.id, on: f.grab }); }
  if (f.step && f.t >= THROW.rise + THROW.hang) Object.assign(f, { st: 'lag', kind: 'throw', t: 0, lag: THROW.lag, vy: -6, buf: '' });
}
/* Flung down: straight to the floor, and off it again. */
function slung(w, e) {
  const f = w.f[e.grab], was = e.y, H = f?.kind === 'chase' ? CHASE : THROW; e.vx = e.vz = 0; e.y += e.vy * DT; const g = groundAt(w, e.x, e.z, was); if (g !== null && e.y <= g) e.y = g; if (w.solo >= 0) return;
  if (!f || e.t > .8) { if (f) unhand(w, e, f); e.grab = -1; e.st = 'free'; return; } if (g === null || e.y > g) return;
  const d = damage(w, f, e, H.dmg), v = launchSpeed(H, e.dmg, w.tune, f.surgeT > 0); unhand(w, e, f); if (H === CHASE && winged(e)) { clip(w, e, f.id); e.vy = 0; if (e.rage) { e.st = 'stun'; e.stun = SECOND.stun; e.t = 0; w.events.push({ type: 'hit', id: e.id, by: f.id, v: 0, up: false, dmg: d, kind: 'chase', dir: f.yaw, x: e.x, y: e.y + .4, z: e.z }); return; } } e.hurtBy = f.id; e.hurtT = 1; interrupt(e, min(.85, .14 + v * .022)); fling(e, f.yaw, v, v * H.lift); e.back = 1; e.inv = RULES.afterLaunch; if (w.melee) hurl(w, f, e);
  w.events.push({ type: 'hit', id: e.id, by: f.id, v, up: false, dmg: d, kind: H === CHASE ? 'chase' : 'throw', dir: f.yaw, x: e.x, y: e.y + .4, z: e.z });
}
/* Held: tap any button fast to get loose. */
function heldBy(w, f, inp) {
  const o = w.f[f.grab]; if (inp.light || inp.heavy || inp.jump || inp.limit || inp.sign || f.bot && w.rng() < (o?.st === 'chase' ? (CHASE.slip[f.bot] || 1) * DT : HOLD.bots[f.bot] || 0)) f.taps++; if (w.solo >= 0) return;
  const up = o?.st === 'chase' && o.grab === f.id; if (o?.st === 'toss' && o.grab === f.id || up && o.step === 4) return; if (!o || o.st !== 'hold' && !up || o.grab !== f.id) { if (o?.grab === f.id) o.grab = -1; f.st = 'free'; f.grab = -1; f.back = 0; return; }
  if (f.taps < (up ? CHASE.taps : HOLD.taps)) return; if (up) { f.back = 0; f.jumps = f.leap = f.airDodge = 1; } const a = atan2(f.x - o.x, f.z - o.z); unhand(w, f, o); interrupt(o, .4); interrupt(f, .15); for (const [q, s] of [[f, 1], [o, -1]]) { q.vx = sin(a) * 5 * s; q.vz = cos(a) * 5 * s; q.driven = 1; } o.noAtk = .4; f.inv = .2;
  if (groundAt(w, f.x, f.z, f.y + .1) === null) { f.x = o.x; f.z = o.z; f.vx = f.vz = 0; } // held out over the edge: back on solid ground first
  w.events.push({ type: 'slipOut', id: f.id, by: o.id, x: (f.x + o.x) / 2, y: f.y + 1.2, z: (f.z + o.z) / 2 });
}
/* Where a Shadow Step comes out: behind the rival if there is floor there, else beside them, else a few steps ahead. */
function blinkTo(w, f) {
  const e = w.f[f.aim], E = spy(w, f, e), from = [f.x, f.y, f.z], land_ = (x, z, y) => { const g = groundAt(w, x, z, y + .5); return g !== null && abs(g - y) < 1.2 ? g : null; }; let to = null;
  if (e && isEnemy(f, e) && horiz(E, f) < 9 && near(w, f, e)) for (const t of [PI, PI - .9, PI + .9, PI / 2, -PI / 2, 0]) { const a = (e.yaw || 0) + t, x = E.x + sin(a) * 1.25, z = E.z + cos(a) * 1.25, g = land_(x, z, max(E.y, f.y - 1)); if (g !== null && !walled(w, { x, y: g, z }, E)) { to = [x, g, z, atan2(E.x - x, E.z - z)]; break; } }
  if (!to) for (let d = 4; d > 0; d--) { const x = f.x + sin(f.yaw) * d, z = f.z + cos(f.yaw) * d, g = land_(x, z, f.y); if (g !== null && !walled(w, f, { x, y: g, z })) { to = [x, g, z, f.yaw]; break; } }
  if (to) [f.x, f.y, f.z, f.yaw] = to; f.vx = f.vz = 0; w.events.push({ type: 'appear', id: f.id, x: f.x, y: f.y, z: f.z, from });
}
/* e's timed block turns f's attack back. to: the way f was hitting. True when f was near enough to stagger. */
function turned(w, f, e, to, at) {
  e.parry = 0; gain(w, e, RULES.gaugeBlock * 2); const close = horiz(e, f) < BLOCK.near; if (close) { e.ripT = w.t + BLOCK.answer; e.ripBy = f.id; interrupt(f, BLOCK.stagger); f.noAtk = BLOCK.stagger; f.vx = -sin(to) * 5; f.vz = -cos(to) * 5; f.driven = 1; }
  w.events.push({ type: 'counter', id: e.id, by: f.id, close, ...at }); return close;
}
function interrupt(e, stun) { Object.assign(e, { iceT: 0, back: 0, air: 0, glide: 0, tapT: 0, ct: 0, full: 0, spin: 0, st: 'stun', t: 0, stun, move: null, buf: '', chain: 0, chainT: 0 }); }

/* ---------- fighting in a crowd (w.melee) [owner, Dec 29, 2026: a melee felt pointlessly random] ----------
   1. A launched fighter knocks down whoever is in the way, and they knock down the next one. 2. At most two computer fighters come at anyone at once; the others wait where they can be seen.
   aim: the finisher bends towards somebody standing within this many radians and metres. */
export const CROWD = { speed: 5, time: .9, wide: 1.15, tall: 2, dmg: 7, less: .7, chain: 3, pass: .62, up: 4.6, keep: .88, stun: .45, aim: .6, far: 8, turns: 2, turn: 3.2, rest: 1.6, ring: 4.3 };
/* Who somebody is fighting: a computer fighter's target, or whoever a player last traded hits with. */
const rivalOf = (w, x) => { const y = x.bot ? x.ai.on : x.duelT > w.t ? x.duel : -1; return y >= 0 && w.f[y] && w.f[y].st !== 'dead' && horiz(w.f[y], x) < 6 ? y : -1; };
const flows = (w, e, f) => w.melee && e.st === 'attack' && e.duelT > w.t && e.duel !== f.id && e.idx >= 1 || w.melee && f.aim !== e.id && e.duelT > w.t && e.duel !== f.id; // or clipped by a swing meant for somebody else; in the middle of a combo on somebody else
const bowls = (w, f, e, dir) => { let best = null, b = CROWD.aim; for (const o of w.f) { if (o === e || !isEnemy(f, o) || o.inv > 0 || abs(o.y - e.y) > 2.5) continue; const d = horiz(o, e), k = abs(wrap(atan2(o.x - e.x, o.z - e.z) - dir)); if (d < CROWD.far && k < b) { b = k; best = o; } } return best && atan2(best.x - e.x, best.z - e.z); };
const hurl = (w, f, e, n = 0) => { e.bowlT = w.t + CROWD.time; e.bowlBy = f.id; e.bowlN = n; e.pins = new Set([e.id]); };
/* A gentle start [owner, Dec 31, 2026: "go easy on real players for the first 15 seconds", then "make the gentle start 10 seconds"]: in a full match, or from the moment somebody joins one. One computer rival at a time, short light combos and longer pauses; nothing that sends them flying. Other people don't hold back. */
export const GENTLE = { time: 10, turns: 1, plan: 2, wait: [1.8, 3], near: 3.2 };
export const gentle = (w, e) => !!e && !e.bot && w.melee && w.full && w.t < (e.easyT ?? GENTLE.time);
/* On a World Tour stage nobody strikes at you while you are on the way to a new platform, nor in the first moments there [owner, Jan 1, 2027: "shouldn't be attacked before they land"]. It ends at once if you strike first.
   stay: how long after landing. back: seconds away after which a platform counts as new again. */
export const ARRIVE = { stay: 1.1, back: 8 };
function arriving(w) {
  const p = w.f[0], q = w.quest; if (!q || q.leg > 3 || p.st === 'dead') { p.calmT = 0; return; } const I = isleAt(w, p.x, p.z, p.y), k = w.isles.indexOf(I), at = (p.stoodAt ||= {});
  if (['attack', 'charge', 'dive', 'limit'].includes(p.st) && p.dealt > (p.dealtAt || 0)) p.calmT = 0; p.dealtAt = p.dealt;
  const fresh = at[k] === undefined || w.t - at[k] > ARRIVE.back; if (p.grounded) { if (fresh) p.calmT = w.t + ARRIVE.stay; at[k] = w.t; } else if (p.flyT > 0 || fresh || gnd(w, p.x, p.z, p.y) === null) p.calmT = w.t + .2;
}
export const sparing = (w, f) => !!w.stage && f.team !== w.f[0].team && w.t < (w.f[0].calmT || 0);
function soften(w, f, o) {
  if (sparing(w, f) && f.ai.on === 0) { o.light = o.heavy = o.charge = o.limit = o.sign = 0; f.ai.wait = max(f.ai.wait, .25 + w.rng() * .3); return o; }
  const e = w.f[f.ai.on], a = f.ai, mine = gentle(w, e); if (!f.bot || !mine && !w.f.some(p => gentle(w, p) && isEnemy(f, p) && abs(p.y - f.y) < 3 && horiz(p, f) < GENTLE.near)) return o; /* nor a big swing at somebody else right beside them */ o.heavy = o.charge = o.limit = o.sign = 0; a.snatch = 0; a.plan = min(a.plan, GENTLE.plan); a.end = 0; a.up = false; a.glide = false;
  if (o.light && mine) { if (!e.grounded || !f.grounded || f.shots > 0) o.light = 0; else if (f.st === 'free') { o.mx *= .5; o.mz *= .5; a.wait = GENTLE.wait[0] + w.rng() * (GENTLE.wait[1] - GENTLE.wait[0]); } } return o;
}
function crowded(w) {
  for (const f of w.f) f.comes = -1;
  for (const b of w.f) {
    if (!(b.bowlT > w.t)) continue; const sp = hypot(b.vx, b.vz), f = w.f[b.bowlBy]; if (b.st === 'dead' || b.st !== 'stun' || sp < CROWD.speed && b.grounded) { b.bowlT = 0; continue; } if (sp < CROWD.speed) continue;
    for (const o of w.f) {
      if (b.pins.has(o.id) || !isEnemy(f, o) || o.inv > 0 || o.st === 'limit' || o.st === 'dodge' || o.flyT || abs(o.y - b.y) > CROWD.tall || horiz(o, b) > CROWD.wide || walled(w, b, o)) continue; b.pins.add(o.id);
      const at = { x: o.x, y: o.y + 1, z: o.z }; if (o.shieldT > 0) { w.events.push({ type: 'soak', id: o.id, by: f.id, ...at }); continue; }
      const n = b.bowlN + 1, out = atan2(b.vx, b.vz), side = wrap(atan2(o.x - b.x, o.z - b.z) - out), dir = out + max(-.6, min(.6, side * .5)), v = sp * CROWD.pass, dealt = damage(w, f, o, CROWD.dmg * CROWD.less ** (n - 1)); o.by = f.id; o.byT = 8; o.hurtBy = f.id; o.hurtT = 1; o.driven = 0; interrupt(o, CROWD.stun); fling(o, dir, v, CROWD.up); o.back = 1; o.inv = RULES.afterLaunch;
      if (n < CROWD.chain) { hurl(w, f, o, n); o.pins = b.pins; } b.vx *= CROWD.keep; b.vz *= CROWD.keep; w.events.push({ type: 'bowl', id: o.id, via: b.id, by: f.id, n: b.pins.size - 1, v, dir, dmg: dealt, ...at });
    }
  }
  for (const e of w.f) { // whose turn it is to come at e
    const L = w.f.filter(q => q.bot && q.st !== 'dead' && q.ai.on === e.id && isEnemy(q, e)); for (const q of L) if (q.ai.turn && (q.ai.turnT <= w.t || q.ai.turnOn !== e.id) && q.st !== 'attack' && q.st !== 'limit') { q.ai.turn = 0; q.ai.restT = w.t + CROWD.rest; }
    const wait = L.filter(q => !q.ai.turn).sort((a, b) => ((a.ai.restT || 0) > w.t) - ((b.ai.restT || 0) > w.t) || horiz(a, e) - horiz(b, e)); let n = L.length - wait.length; if (gentle(w, e)) for (const q of L) if (n > GENTLE.turns && q.ai.turn && q.st !== 'attack' && q.st !== 'limit') { q.ai.turn = 0; n--; } for (const q of L) q.comes = q.ai.turn ? e.id : -1; for (const q of wait) { if (n >= (gentle(w, e) ? GENTLE.turns : CROWD.turns)) break; n++; q.ai.turn = 1; q.ai.turnOn = q.comes = e.id; q.ai.turnT = w.t + CROWD.turn * (.8 + w.rng() * .4); }
    let k = 0; for (const q of L) if (!q.ai.turn) q.ai.spot = k++;
  }
}
function strike(w, f, m, inp) {
  if (w.solo >= 0) return; if (m.grab) return seize(w, f, m); if (w.secrets) atStone(w, f, m); w.stage?.struck?.(w, f, m); const T = w.tune, R = RULES, at_ = max(0, f.t * T.atk - m.s), shotTo = m.bolt === 3 ? m.reach + .4 : 1.6 + BOLT_SPEED * at_; // a bolt reaches further each moment
  for (const e of w.f) {
    if (!isEnemy(f, e) || f.hit.has(e.id) || e.st === 'limit') { if (e.st === 'limit' && near(w, f, e) && isEnemy(f, e) && !f.hit.has(e.id) && horiz(e, f) < m.reach) { f.hit.add(e.id); damage(w, f, e, m.dmg * .5); } continue; }
    if (e.inv > 0 && !(e.juggle === f.id && e.st !== 'dodge')) continue;
    const c = m.spot ? { x: f.tx, y: f.cb, z: f.tz } : f, E = spy(w, f, e), dx = E.x - c.x, dz = E.z - c.z, d = hypot(dx, dz), to = d > .05 ? atan2(dx, dz) : f.yaw, off = wrap(to - f.yaw), lofty = soaring(e);
    const wave = m.far && d > m.reach + .4 && d < min(m.far[0], m.reach + 24 * at_) + .4 && abs(off) < m.far[1] * PI / 360;
    if (!wave && d > (m.bolt ? min(m.reach + .4, shotTo) : m.reach + .4) || abs(E.y - c.y) > (m.bolt && (m.free || lofty) ? 5 : m.bolt === 3 ? 1.8 : m.bolt ? 1.5 : 1.9)) continue;
    if (walled(w, f, e) || e.rage && f.grounded && soaring(e) && E.y - f.y > 1.1 || (m.trip || m.burst === 1 || m.out) && !e.grounded || m.burst === 2 && !f.prey?.has(e.id)) continue; // a sweep passes under anyone in the air
    if (m.bolt ? abs(sin(off)) * d > (m.bolt === 3 ? 1.25 : .85) || cos(off) < 0 : d > .7 && abs(off) > m.arc * PI / 360) continue;
    f.hit.add(e.id);
    if (f.weapon !== 'none' && f.weapon !== 'gun' && !m.trip && !m.sign && m.burst !== 1 && --f.uses <= 0) f.broke = 1;
    const again = m.trip && e.tripT > w.t, mult = f.set === 'air' || f.st === 'dive' ? AIR_MULT[f.weapon] : 1, pow = m.dmg * mult * (f.rage ? SECOND.strong : 1) * (e.rage && lofty && (f.set === 'air' || f.st === 'dive') ? SECOND.air : 1), at = { x: e.x, y: e.y + (m.hy || 1), z: e.z };

    if (e.st === 'guard' && (!m.trip || again) && abs(wrap(to + PI - e.yaw)) < PI / 2) { // blocked from the front
      if (w.moves && e.parry > w.t && !BLOCK.beats.includes(f.kind)) { // timed: nothing gets through, and whoever threw it staggers
        if (turned(w, f, e, to, at)) break; continue;
      }
      if (w.moves && BLOCK.fill[f.kind]) { const was = e.store; e.store = min(100, e.store + BLOCK.fill[f.kind]); e.storeT = BLOCK.keep; if (was < 100 && e.store >= 100) w.events.push({ type: 'primed', id: e.id }); }
      const hard = golden(f) || f.surgeT > 0 || soaring(f) ? 1 : 0, cost = R.blockCost[f.kind] * (f.weapon === 'hammer' ? 1.5 : 1) * (hard ? PRESS.cost : 1); e.guard -= cost; e.guardWait = R.guardWait; damage(w, f, e, pow * (hard ? PRESS.dmg : R.blockDmg)); gain(w, e, R.gaugeBlock);
      e.vx = sin(to) * 3; e.vz = cos(to) * 3; if (f.kind !== 'light') f.lag = R.blockedLag;
      if (e.guard <= 0) { e.store = 0; interrupt(e, R.breakStun); e.guard = R.guardMax / 2; e.by = f.id; e.byT = 8; w.events.push({ type: 'break', id: e.id, by: f.id, ...at }); }
      else { w.events.push({ type: 'block', id: e.id, by: f.id, hard, ...at }); if (f.bladeT > 0) sendBlades(w, f, e, 1); } continue;
    }
    if (e.shieldT > 0) { // plasma shield soaks it up
      e.shield -= pow * T.dmg * (f.surgeT > 0 ? R.surgeDmg : 1); if (e.shield <= 0) { e.shieldT = 0; w.events.push({ type: 'shieldBreak', id: e.id, by: f.id, ...at }); } else w.events.push({ type: 'soak', id: e.id, by: f.id, ...at }); continue;
    }
    const dealt = damage(w, f, e, pow); e.by = f.id; e.byT = 8; if (w.melee) { f.duel = e.id; f.duelT = w.t + 2; if (!(e.duelT > w.t)) { e.duel = f.id; e.duelT = w.t + 2; } }
    const other = e.hurtT > 0 && e.hurtBy !== f.id; e.hurtBy = f.id; e.hurtT = 1;
    let v = 0, up = false, dir = f.yaw + off * .5; if (e.rage && lofty && !f.grounded) w.events.push({ type: 'smart', id: e.id });
    if (m.trip && !again) { // feet gone: a short drop onto their back
      const sx = sin(dir), sz = cos(dir), v_ = groundAt(w, e.x + sx, e.z + sz, e.y) === null ? 0 : 1.6; e.driven = 0; interrupt(e, .5); fling(e, dir, v_, 4.4); e.back = 1; e.tripT = w.t + PULL.again;
    } else if (m.fin && lofty && f.set === 'air' && !m.bolt) { clip(w, e, f.id); // out of the sky
    } else if (m.spike) { // straight down: onto the floor if there is one, otherwise into the void
      v = launchSpeed(m, e.dmg, T, f.surgeT > 0); e.driven = 0; interrupt(e, min(.75, .10 + v * .024)); fling(e, dir, 1.2, -v); e.saveT = max(e.saveT, w.t + 3); /* no last chance from a smash straight down: it stays deadly at high damage */ e.back = gnd(w, e.x, e.z, e.y) === null ? 0 : 1; e.inv = R.afterLaunch;
    } else if (m.pull) { f.step = 1; // a short hop to right in front of the puller; the sweep follows only if somebody came
      const far = max(0, d - m.pull), up_ = 4.6, time = 2 * up_ / T.gravity; e.driven = 0; interrupt(e, .62); fling(e, to + PI, far / time, up_); e.bendT = 0; e.noAtk = .7;
    } else if (m.burst === 1) { // off their feet, straight into the rising hit
      (f.prey ||= new Set()).add(e.id); e.driven = 0; interrupt(e, .6); fling(e, to + PI, 1, 5);
    } else if (!m.fin && e.boss && BOSS[e.boss].grit && e.grounded && (e.st === 'attack' || e.st === 'charge') && (e.shrugT <= w.t || e.shrug < BOSS[e.boss].grit)) { // a boss with grit swings straight through a light hit or two
      e.shrug = e.shrugT > w.t ? e.shrug + 1 : 1; e.shrugT = w.t + 3; w.events.push({ type: 'shrug', id: e.id, by: f.id, ...at });
    } else if (!m.fin && e.move?.firm && e.st === 'attack') { w.events.push({ type: 'shrug', id: e.id, by: f.id, ...at }); // an Earthshaker on its way: light hits hurt, but don't stop it
    } else if (!m.fin && flows(w, e, f)) { w.events.push({ type: 'shrug', id: e.id, by: f.id, ...at }); // a passer-by's light hit hurts, but never breaks a combo you have going
    } else if (!m.fin) { // hits 1 to 4 hold the rival in place
      const next = comboOf(f)[f.idx + 1], gapHit = f.idx === 2, wait = (m.a + m.l + next.s) / T.atk;
      const dazed = e.rage && e.clipT > 0 && e.st === 'stun' ? e.stun - e.t : 0; interrupt(e, max(.1, max((gapHit ? wait - (f.set === 'air' ? .08 : R.gap) : wait + .08) * (other ? .5 : 1), dazed))); e.noAtk = e.stun + .2; if (w.moves) { if (!f.idx || !(e.comboT > 0)) e.tried = 0; if (f.idx === 3) { e.passT = w.t; e.passBy = f.id; } e.comboT = e.stun + (gapHit ? R.gap : 0) + BREAK.slack; if (e.bot && gapHit) e.tried = w.rng() < BREAK.bots[e.bot] ? 2 : 1; }
      const p = m.step && f.grounded ? 6.8 : m.pass ? .4 : 2; e.vx = sin(dir) * p; e.vz = cos(dir) * p; e.driven = 1;
      if (!f.grounded || !e.grounded) { e.vy = 3.4; e.grounded = false; if (!f.grounded) f.vy = 3.4; }
    } else {
      e.driven = 0; e.comboT = 0; v = launchSpeed(m, e.dmg, T, f.surgeT > 0);
      const push = hypot(inp.mx, inp.mz), can = e.juggle < 0 && f.st !== 'dive' && !m.sign && !m.air && !m.bolt && !m.max;
      if (f.st === 'dive' || m.burst || m.roller || m.thru || m.out || m.whirl) dir = m.roller || m.thru ? f.yaw + max(-1.1, min(1.1, off)) : to; else if (push > .35 && !m.bolt) dir = atan2(inp.mx, inp.mz); else if (m.max && !m.bolt) dir = to; else if (can) up = true; if (w.melee && !m.bolt) { const b = bowls(w, f, e, up ? f.yaw : dir); if (b !== null) { dir = b; up = false; } } // stick aims it, no stick sends them up
      if (!up) v *= heft(f, m, e.dmg); interrupt(e, min(.85, .14 + v * .022));
      if (up) { fling(e, dir, 1.2, min(9 + v * .3, 16)); e.juggle = f.id; e.stun = .75; }
      else if (m.max) { fling(e, dir, v, m.rise); e.stun = R.charge.stun; e.spin = 1; }
      else fling(e, dir, v, m.air && gnd(w, e.x, e.z, e.y) === null ? -4 : v * m.lift);
      if (m.anim === 'upper' || m.burst || m.limp) e.back = 1; // they come down flat on their back
      if (m.zap && e.zapCd <= 0) { e.stun = m.zap; e.zapCd = R.zapCd; w.events.push({ type: 'zap', id: e.id }); }
      if (w.moves && f.kind === 'fin' && f.idx === 4 && f.set !== 'air' && f.set !== 'heavy' && !m.bolt && !m.sign && !(f.chaseT > CHASE.wait - .2 && f.chase === f.aim)) { f.chase = e.id; f.chaseT = CHASE.wait; if (f.bot) f.ai.chase = 0; }
      e.inv = R.afterLaunch; if (m.max && lofty && !e.rage) clip(w, e, f.id, 0); if (m.max) disarm(w, e, f); if (w.melee && !up) hurl(w, f, e);
    }
    w.events.push({ type: 'hit', id: e.id, by: f.id, v, up, dmg: dealt, kind: f.kind, dir, ...at }); if (f.bladeT > 0) sendBlades(w, f, e, v > 0 || up || m.max ? SPIRIT.swords.fin : 1);
  }
  if (f.broke) { f.broke = 0; f.weapon = 'none'; f.uses = 0; w.events.push({ type: 'snap', id: f.id }); }
}

/* ---------- mystery orbs: the slot, the shots, and what they do ---------- */
/* An orb lands where it is a risk to fetch: close to an edge, or on a small platform to the side. */
function dropOrbs(w) {
  if ((w.orbT -= DT) > 0) return; w.orbT = w.orbs.every; const safe = open(w), n = w.f.filter(f => f.lives > 0).length, O = w.orbs, lying = w.items.filter(i => i.type === 'orb').length; if (!safe.length || w.phase > 2) return;
  if (O.spots) { // several islands at once
    for (let k = min(O.spots, max(1, ceil(n / 8))), left = 2 * O.spots - lying; k > 0 && safe.length && left > 0; k--) {
      const I = safe.splice(Math.floor(w.rng() * safe.length), 1)[0], at = [brink(w, I)], x = w.rng(), G = O.group, want = min(left, x < G[0] ? 1 : x < G[0] + G[1] ? 2 : 3); while (at.length < want) { const p = beyond(w, I, at); if (!p) break; at.push(p); }
      for (const p of at) { dropOrb(w, p.x, p.z, p.y + .5, O.warn); left--; }
    } return;
  }
  if (lying >= max(1, Math.round(n / 8))) return; const small = safe.filter(i => i.r < 5), I = small.length && w.rng() < .5 ? small[Math.floor(w.rng() * small.length)] : safe[Math.floor(w.rng() * safe.length)], p = brink(w, I); dropOrb(w, p.x, p.z, p.y + .5, O.warn);
}
/* The boss fight has begun once the stage says so (leg 4). The next orb waits until the last one is used up. */
function bossOrbs(w) {
  const q = w.quest, c = champOf(w), p = w.f[0]; if (!(q?.leg > 3) || w.over || !c || c.lives <= 0 || p.st === 'dead' || (q.aboard ?? q.fly) < 2.6) return; if (w.items.some(i => i.type === 'orb') || [p, c].some(f => f.slot || f.shots > 0 || f.fistT > 0 || f.soarT > 0)) return; if ((w.orbT -= DT) > 0) return;
  const I = isleAt(w, c.x, c.z, c.y); if (!I || I.state === 'gone' || gnd(w, c.x, c.z, c.y) === null) return; let at = null; const [a, b] = BOSSORB.clear; for (let k = 0; k < 30 && !at; k++) { const s = spotOn(w, I, 1.4), d = hypot(s.x - p.x, s.z - p.z); if (d > min(a, I.r ? I.r * .7 : a) && d < b && margin(I, s.x, s.z) > 1.3) at = s; }
  if (!at) return; w.orbT = between(w, BOSSORB.gap); dropOrb(w, at.x, at.z, at.y + .5, BOSSORB.warn); w.items.at(-1).own = w.t + BOSSORB.warn + BOSSORB.grace;
}
/* Orbs on the way to the boss as well [owner, Jan 1, 2027: "I did not get any powerups"]: one lands a few steps from you on the platforms with room for a fight, and the next one waits until you have used it up. Yours alone. No wings in them: those would fly past the stage. */
export const WAYORB = { first: 4, gap: [13, 20], room: 3.2, clear: [2.6, 9], stay: 22 };
function wayOrbs(w) {
  const q = w.quest, p = w.f[0]; if (!q || q.leg > 3 || w.over || p.st === 'dead' || !p.grounded) return; w.wayT ??= WAYORB.first; const lying = w.items.find(i => i.type === 'orb'); if (lying) { if (hypot(lying.x - p.x, lying.z - p.z) > 16 || abs(lying.y - p.y) > 6) { lying.gone = 1; w.wayT = 2; } return; }
  w.wayT -= DT; if (w.wayT > 0 || p.slot || p.shots > 0 || p.fistT > 0 || p.soarT > 0 || pet(p) || p.bladeT > 0) return;
  const I = isleAt(w, p.x, p.z, p.y); if (!I || I.state === 'gone' || I.moves || I.wall || I.drum !== undefined || (I.r || min(I.hx, I.hz)) < WAYORB.room || gnd(w, p.x, p.z, p.y) === null) return; let at = null; const [a, b] = WAYORB.clear;
  for (let k = 0; k < 30 && !at; k++) { const s = spotOn(w, I, 1.3), d = hypot(s.x - p.x, s.z - p.z); if (d > a && d < b && abs(s.y - p.y) < 1 && margin(I, s.x, s.z) > 1.2 && !w.stage.blocked?.(w, s.x, s.z, s.y) && !w.isles.some(h => h !== I && h.state !== 'gone' && h.y > s.y + .3 && h.y - (h.thick || 1) < s.y + 2 && margin(h, s.x, s.z) > -.8) && !walled(w, p, s)) at = s; }
  if (!at) { w.wayT = .5; return; } w.wayT = between(w, WAYORB.gap); dropOrb(w, at.x, at.z, at.y + .5, BOSSORB.warn); w.items.at(-1).own = 1e9;
}
const theirs = (w, f, i) => w.orbs?.boss && f.id && (f.pal || !f.boss || w.t < (i.own || 0)); // not theirs to take, or not yet
const brink = (w, I) => { let best = null, bm = 99; for (let k = 0; k < 14; k++) { const p = spotOn(w, I, 1.2), m = margin(I, p.x, p.z); if (m >= 1.1 && m < bm) { bm = m; best = p; } } return best || spotOn(w, I, 1.2); };
/* A place for the next orb of a group: near enough to see each other, too far to take two at once. */
const beyond = (w, I, at) => { for (let k = 0; k < 24; k++) { const p = spotOn(w, I, 1.2), D = at.map(a => hypot(p.x - a.x, p.z - a.z)); if (min(...D) >= ORB.apart[0] && min(...D) <= ORB.apart[1]) return p; } return null; };
export function dropOrb(w, x, z, y, wait = 0) { addItem(w, 'orb', x, z, wait, '?', y); }
/* Decided the moment it is touched, so the pictures can land on it. Whoever is behind has a better chance of the jackpot, never a sure one. */
export function pickPrize(w, f) {
  const O = w.orbs || ORB; if (O.next) return O.next; const foes = w.f.filter(e => e.team !== f.team && e.lives > 0), L = foes.length ? max(...foes.map(e => e.lives)) : f.lives, D = foes.length ? foes.reduce((a, e) => a + e.dmg, 0) / foes.length : f.dmg;
  const k = f.lives < L || f.lives === L && f.dmg > D + 30 ? O.behind : f.lives > L || f.dmg < D - 30 ? O.ahead : 1, odds = Object.entries(O.odds).map(([n, p]) => [n, n === 'limit' ? f.gauge >= 100 ? 0 : p * k : O.boss && (n === O.last || n === 'fly' && (f.boss || w.quest && w.quest.leg <= 3)) ? 0 : SPIRIT[n] && (f.spirit || outNow(f)) || ['fists', 'fly'].includes(n) && outNow(f) ? 0 : n === 'fly' && (f.fistT > 0 || f.soarT > 0) || n === 'fists' && f.soarT > 0 ? 0 : p]); let r = w.rng() * odds.reduce((a, [, p]) => a + p, 0);
  for (const [n, p] of odds) if ((r -= p) < 0) return n; return 'fire';
}
function openOrb(w, f, i) { f.slot = pickPrize(w, f); if (w.orbs?.boss) w.orbs.last = f.slot; f.slotT = ORB.spin; w.events.push({ type: 'orb', id: f.id, item: i, prize: f.slot }); }
const putAway = f => { if (f.weapon !== 'none') { f.kept = [f.weapon, f.blade, f.uses]; f.weapon = 'none'; f.blade = ''; f.uses = 0; } f.chainT = 0; }, takeBack = f => { if (f.kept) { [f.weapon, f.blade, f.uses] = f.kept; f.kept = null; } f.chainT = 0; };
function prize(w, f) {
  const k = f.slot; f.slot = ''; f.slotT = 0; if (ELEMENTS.includes(k)) { f.el = k; f.shots = ORB.shots; f.chain = 0; } else if (k === 'limit') { if (f.st !== 'limit' && fill(f, 100)) w.events.push({ type: 'full', id: f.id }); } else if (k === 'fists') { f.fistT = ORB.fists; f.surgeT = 0; putAway(f); } else if (k === 'fly') { f.soarT = SOAR.time; f.clipT = 0; takeOff(w, f); } else if (SPIRIT[k]) f.spirit = k; else power(w, f, k);
  w.events.push({ type: 'prize', id: f.id, kind: k });
}
/* The gold goes out, and the weapon that was put away is back in the hand. */
function fade(w, f) { f.fistT = 0; takeBack(f); w.events.push({ type: 'dim', id: f.id }); }
/* Attack throws one while any are left. It goes for the rival you are locked on to, bends a little after them, and can be blocked, dodged or side-stepped. */
function throwIt(w, f, inp) {
  const yaw0 = hypot(inp.mx, inp.mz) > .3 ? atan2(inp.mx, inp.mz) : f.yaw; begin(w, f, (powerNext(f) ? POWER_CAST : CAST)[f.weapon], 'cast', f.grounded ? 'cast' : 'air', 0, inp); f.chain = 0; const ok = e => e && isEnemy(f, e) && near(w, f, e) && horiz(e, f) < ORB.range; let e = w.f[inp.target]; if (!ok(e)) e = nearest(w, f, ORB.range);
  f.aim = -1; f.yaw = yaw0; if (e) { const a = atan2(e.x - f.x, e.z - f.z); if (abs(wrap(a - yaw0)) < 1.75) { f.yaw = a; f.aim = e.id; } }
}
/* A rival who throws fills their hand again after a while. */
function refill(w, f) { if (f.shots > 0 || w.stage && !f.ai.awake) return; if ((f.loadT -= DT) > 0 || f.st !== 'free' || f.iceT > 0) return; f.el = f.shoot; f.shots = THROWS.n; f.loadT = THROWS.rest; }
function letFly(w, f) {
  const e = w.f[f.aim], k = f.el, v = ORB[k].speed, s = { id: w.nextShot++, by: f.id, kind: k, x: f.x + sin(f.yaw) * .8, y: f.y + 1.35, z: f.z + cos(f.yaw) * .8, yaw: f.yaw, rise: 0, on: e ? e.id : -1, left: ORB.range + 1, n: f.shoot ? 0 : max(0, ORB.shots - f.shots), big: powerNext(f) ? 1 : 0 }; const steep = soaring(f) || e && soaring(e) ? 34 : 9; if (e) s.rise = max(-steep, min(steep, (e.y + 1.05 - s.y) / max(.05, (horiz(e, f) - .8) / v)));
  w.shots.push(s); if (--f.shots <= 0) { f.shots = 0; f.el = ''; } w.events.push({ type: 'cast', id: f.id, kind: k, shot: s, left: f.shots });
}
/* The spirit you kept is called. On the ground you raise a hand for a moment and nobody can stop it; in the air it simply comes. */
function callUp(w, f, inp) {
  const k = f.spirit; if (f.grounded && f.st === 'free') { begin(w, f, CALLING, 'call', 'heavy', 0, inp); f.inv = max(f.inv, .5); } f.chain = 0; f.spirit = ''; if (k !== 'swords') comeOut(w, f, k); else f.bladeT = SPIRIT[k].time; w.events.push({ type: 'summon', id: f.id, kind: k });
}
/* ---------- the horned lion ----------
   Where it is and what it does lie on its owner (bx to blen), so a phone and the server work them out alike. Only the server decides whom it hurts. */
const beastFloor = (w, f, x, z) => { const g = groundAt(w, x, z, f.bh + .5); return g !== null && abs(g - f.bh) < .9 ? g : null; }, turnB = (f, a, k) => { f.byaw += wrap(a - f.byaw) * min(1, k * DT); }, beastDo = (f, st) => { f.bst = st; f.bu = 0; f.bhit = 0; };
const besideMe = (w, f) => { const S_ = SPIRIT.beast.side; for (const [s, b] of [[1, -.3], [-1, -.3], [.7, -.8], [-.7, -.8], [0, -1.4], [0, .1]]) { const x = f.x + cos(f.yaw) * S_ * s + sin(f.yaw) * S_ * b, z = f.z - sin(f.yaw) * S_ * s + cos(f.yaw) * S_ * b, g = groundAt(w, x, z, f.y + .5); if (g !== null && abs(g - f.y) < 1.5) return [x, g, z]; } return null; };
function comeOut(w, f, k) { putAway(f); f[k + 'T'] = SPIRIT[k].time; f.bhp = SPIRIT[k].hits; f.bon = -1; f.bq = f.bstep = f.bheld = 0; if (k === 'genie') { f.bstep = SPIRIT.genie.wishes; lampAt(f); beastDo(f, 'in'); } else arriveB(w, f, 1); }
function arriveB(w, f, first) { const p = besideMe(w, f); [f.bx, f.bh, f.bz] = p || [f.x, first ? f.y : f.bh, f.z]; f.byaw = f.yaw; beastDo(f, 'in'); }
function leaveB(w, f, why) { f.beastT = f.tideT = f.genieT = 0; f.bst = ''; f.bon = -1; takeBack(f); w.events.push({ type: 'unbind', id: f.id, why, x: f.bx, y: f.bh, z: f.bz }); }
/* One step along the floor. It never runs off an edge: it slides along it, or stops. */
function pad(w, f, dx, dz) { for (const [x, z] of [[dx, dz], [dx, 0], [0, dz]]) { if (!x && !z) continue; const g = beastFloor(w, f, f.bx + x, f.bz + z); if (g !== null) { f.bx += x; f.bz += z; f.bh = g; return true; } } return false; }
const prey = (w, f) => { const e = w.f[f.bon]; return e && isEnemy(f, e) && hypot(e.x - f.x, e.z - f.z) < SPIRIT.beast.far + 2 && abs(e.y - f.bh) < 6 ? e : null; };
function beastTick(w, f, inp) {
  const B = SPIRIT.beast, own = w.solo >= 0; f.beastT -= DT; if (f.bst === 'rend') f.beastT = max(f.beastT, .1); if (f.beastT <= 0 || f.bhp <= 0) { if (own) f.beastT = DT; else return leaveB(w, f, f.bhp <= 0 ? 'hurt' : 'time'); }
  const caught = ['held', 'slung', 'toss', 'hold', 'chase', 'stun', 'limit', 'dead'].includes(f.st) || f.iceT > 0, able = !caught && f.st !== 'guard' && !inp.guard && f.noAtk <= 0; let tap = 0, held = 0, go_ = 0;
  if (able) { tap = inp.light; held = inp.charge; go_ = inp.heavy; } if (!caught) { if (f.st === 'charge') { f.st = 'free'; f.ct = f.full = 0; } inp.light = inp.heavy = inp.charge = 0; f.held = 0; if (f.buf === 'light' || f.buf === 'heavy') f.buf = ''; }
  const pick = () => { const ok = e => e && isEnemy(f, e) && near(w, f, e) && horiz(e, f) < B.far, q = w.f[inp.target], e = ok(q) ? q : nearest(w, f, B.far); f.bon = e ? e.id : -1; return e; };
  f.bu += DT; const t = f.bu, idle = f.bst === 'heel' || f.bst === 'run';
  if ((held || go_) && (idle || f.bst === 'rest' || f.bst === 'claw' && f.bhit && f.bstep < 2)) { pick(); beastDo(f, 'crouch'); f.bheld = held ? 1 : 0; f.bq = 0; w.events.push({ type: 'growl', id: f.id }); }
  else if (tap && ['rest', 'in', 'leap', 'pounce', 'rend'].includes(f.bst)) f.bq = 4; // too soon: it is remembered, and done next
  else if ((tap || f.bq === 4) && f.bst === 'heel' && pick()) { f.bq = 1; f.bstep = 0; beastDo(f, 'run'); } else if (tap && (f.bst === 'run' || f.bst === 'claw')) f.bq = min(3, f.bq + 1);
  if (f.bst === 'heel' && !tap && f.bq) f.bq = 0;
  if (f.bst === 'heel' && t > B.watch && !held && !go_) { const q = nearest(w, f, B.warn); if (q && !(q.inv > 0) && q.st !== 'stun' && q.st !== 'dodge') { f.bon = q.id; f.bq = 1; f.bstep = 0; beastDo(f, 'run'); } }
  const e = prey(w, f), dx = e ? e.x - f.bx : 0, dz = e ? e.z - f.bz : 0, d = hypot(dx, dz), to = e ? atan2(dx, dz) : f.byaw, high = e && e.y - f.bh > 1.15, line = e ? atan2(e.x - f.x, e.z - f.z) : to;
  /* it comes at a rival from the side, so its owner never stands in front of it; the blow itself sends them the way its owner is looking at them */
  const flank = () => { const s = (f.bx - f.x) * cos(line) - (f.bz - f.z) * sin(line) >= 0 ? 1 : -1; for (const k of [s, -s]) { const a = line + PI - k * B.flank, x = e.x + sin(a) * B.near, z = e.z + cos(a) * B.near; if (beastFloor(w, f, x, z) !== null) return [x - f.bx, z - f.bz]; } return [dx, dz]; };
  if (f.bst === 'in') { if (t > .45) beastDo(f, 'heel'); }
  else if (f.bst === 'heel') {
    const away = hypot(f.x - f.bx, f.z - f.bz), p = f.grounded ? besideMe(w, f) : null; if (away > B.away || f.grounded && f.st !== 'stun' && (abs(f.y - f.bh) > 1.2 || groundAt(w, f.bx, f.bz, f.bh + .5) === null)) { if (f.grounded) arriveB(w, f); return; }
    if (p) { const x = p[0] - f.bx, z = p[2] - f.bz, l = hypot(x, z), v = min(B.run * .85, l * 7) * DT; if (l > .12) { pad(w, f, x / l * v, z / l * v); } turnB(f, l > .9 ? atan2(x, z) : f.yaw, 10); }
  }
  else if (f.bst === 'run') {
    if (!e || t > 1.3) return beastDo(f, 'heel'); turnB(f, to, 18); if (high && d < 2.9) { f.blen = B.leap.len; return beastDo(f, 'leap'); }
    const [gx, gz] = high ? [dx, dz] : flank(), g = hypot(gx, gz); const swipe = () => { f.bstep = 0; f.blen = (f.bx - f.x) * cos(line) - (f.bz - f.z) * sin(line) >= 0 ? 1 : -1; beastDo(f, 'claw'); }; if (!high && (g < .3 || d < B.reach - .3 && t > .35)) return swipe(); const v = min(g, B.run * DT); if (g > .01 && !pad(w, f, gx / g * v, gz / g * v)) { if (d < B.reach && !high) swipe(); else beastDo(f, 'heel'); }
  }
  else if (f.bst === 'claw') {
    const C = B.claws[f.bstep]; if (!f.bhit) { turnB(f, to, 22); if (e) { const a = line + PI - f.blen * (f.bstep % 2 ? -1 : 1) * B.weave, x = e.x + sin(a) * B.near - f.bx, z = e.z + cos(a) * B.near - f.bz, l = hypot(x, z), v = min(l, B.dash * DT); if (l > .05) pad(w, f, x / l * v, z / l * v); } } // from one side of them to the other between the swipes
    if (!f.bhit && t >= C.at) { f.bhit = 1; w.events.push({ type: 'swipe', id: f.id, n: f.bstep, x: f.bx, y: f.bh, z: f.bz, yaw: f.byaw }); if (e && d < B.reach && abs(e.y - f.bh) < 1.7) maul(w, f, e, C, f.bstep === 2 ? 'fin' : 'claw', line); if (f.bst === 'daze') return; }
    if (t >= C.len) { if (f.bstep < 2 && f.bq > f.bstep + 1) { f.bstep++; beastDo(f, 'claw'); } else { f.bq = 0; beastDo(f, 'rest'); f.blen = f.bstep === 2 ? .25 : .06; } }
  }
  else if (f.bst === 'crouch') {
    if (e) turnB(f, to, 14); else turnB(f, f.yaw, 10); if (caught && !go_) return beastDo(f, 'heel'); if (!held) f.bheld = 0;
    if (t >= B.pounce.full && t - DT < B.pounce.full) w.events.push({ type: 'gleam', id: f.id }); if (t >= B.pounce.least && !f.bheld || t > B.pounce.most) { f.bstep = t >= B.pounce.full ? 3 : 0; const l = e ? min(d, 9) : 5; f.blen = max(.2, min(.55, l / B.pounce.speed)); beastDo(f, 'pounce'); w.events.push({ type: 'pounce', power: f.bstep ? 1 : 0, id: f.id, x: f.bx, y: f.bh, z: f.bz, yaw: f.byaw }); }
  }
  else if (f.bst === 'pounce') { // straight on from where it was looking, bending only a little: it can be side-stepped
    if (e) turnB(f, to, 2.2); pad(w, f, sin(f.byaw) * B.pounce.speed * DT, cos(f.byaw) * B.pounce.speed * DT); if (!f.bhit && e && d < 2.0 && abs(e.y - f.bh) < 2.4) { f.bhit = 1; const big = f.bstep === 3, was = e.dmg; maul(w, f, e, big ? B.power : B.pounce, big ? 'power' : 'pounce', f.byaw); if (f.bst === 'daze') return; if (big && e.st === 'stun' && e.dmg > was) { f.bstep = 0; f.blen = f.byaw; return beastDo(f, 'rend'); } f.blen = min(f.blen, t + .1); }
    if (t >= f.blen) { beastDo(f, 'rest'); f.blen = B.rest; }
  }
  else if (f.bst === 'rend') { // through them, and through them again, and then the burst
    const R = B.rend, n = f.bstep; if (!e || d > 7) { f.bstep = 0; beastDo(f, 'rest'); f.blen = B.rest; return; }
    if (n < 3) { const a = f.blen + R.turns[n], x = e.x + sin(a) * R.out - f.bx, z = e.z + cos(a) * R.out - f.bz, l = hypot(x, z), v = min(l, R.speed * DT); if (l > .1) { turnB(f, atan2(x, z), 40); pad(w, f, x / l * v, z / l * v); } if (t >= R.cuts[n]) { f.bstep++; w.events.push({ type: 'rend', id: f.id, n, x: e.x, y: e.y, z: e.z, yaw: f.byaw }); maul(w, f, e, B.cut, 'cut', f.byaw); } }
    else { turnB(f, to, 16); if (d > 2.1 && n === 3) pad(w, f, dx / d * min(d - 2.1, 7 * DT), dz / d * min(d - 2.1, 7 * DT)); if (n === 3 && t >= R.end) { f.bstep = 4; w.events.push({ type: 'nova', id: f.id, x: e.x, y: e.y, z: e.z, yaw: line }); maul(w, f, e, B.nova, 'nova', line); } }
    if (f.bst === 'rend' && t >= R.len) { f.bstep = 0; beastDo(f, 'heel'); }
  }
  else if (f.bst === 'leap') { turnB(f, to, 14); if (e && d > .9) pad(w, f, dx / d * min(d - .9, 9 * DT), dz / d * min(d - .9, 9 * DT)); if (!f.bhit && t >= B.leap.len * .5) { f.bhit = 1; if (e && d < 2.3 && e.y - f.bh < 4.6) maul(w, f, e, B.leap, 'leap', line); if (f.bst === 'daze') return; } if (t >= B.leap.len) { if (f.bq !== 4) f.bq = 0; beastDo(f, 'rest'); f.blen = .25; } }
  else if (f.bst === 'rest') { if (t >= f.blen) beastDo(f, 'heel'); }
  else if (f.bst === 'daze') { if (t >= B.daze) beastDo(f, 'heel'); }
}
/* ---------- the Storm goddess ----------
   Her place and what she does lie on her owner like the lion's. A wave is worked out from where and when she sent it, so nothing more has to be sent. */
const waveAt = (K, t) => max(0, (t - K.at) * K.speed);
function sendWave(w, f, K, st) { let l = 0; while (l < K.run && beastFloor(w, f, f.bx + sin(f.byaw) * (l + .5), f.bz + cos(f.byaw) * (l + .5)) !== null) l += .25; f.blen = l; beastDo(f, st); w.events.push({ type: 'swell', big: st === 'surge' ? 1 : 0, id: f.id, x: f.bx, y: f.bh, z: f.bz, yaw: f.byaw, len: l }); }
function washAt(w, f, K, kind) {
  const s = waveAt(K, f.bu); if (!s || s - K.speed * DT > f.blen) return; const sx = sin(f.byaw), cz = cos(f.byaw);
  for (const q of w.f) { if (!isEnemy(f, q) || q.st === 'dead' || f.bhit >> q.id & 1) continue; const x = q.x - f.bx, z = q.z - f.bz, on = x * sx + z * cz; if (on < s - 1.1 || on > s + .5 || abs(x * cz - z * sx) > K.wide || q.y - f.bh > K.tall || q.y - f.bh < -.9 || q.inv > 0 || q.st === 'dodge') continue; f.bhit |= 1 << q.id; maul(w, f, q, K, kind, f.byaw); if (f.bst === 'daze') return; }
}
function tideTick(w, f, inp) {
  const B = SPIRIT.tide, own = w.solo >= 0; f.tideT -= DT; f.burnT = 0; if (f.bst === 'storm') f.tideT = max(f.tideT, .1); if (f.tideT <= 0 || f.bhp <= 0) { if (own) f.tideT = DT; else return leaveB(w, f, f.bhp <= 0 ? 'hurt' : 'time'); }
  const caught = ['held', 'slung', 'toss', 'hold', 'chase', 'stun', 'limit', 'dead'].includes(f.st) || f.iceT > 0, able = !caught && f.st !== 'guard' && !inp.guard && f.noAtk <= 0; let tap = 0, held = 0, go_ = 0;
  if (able) { tap = inp.light; held = inp.charge; go_ = inp.heavy; } if (!caught) { if (f.st === 'charge') { f.st = 'free'; f.ct = f.full = 0; } inp.light = inp.heavy = inp.charge = 0; f.held = 0; if (f.buf === 'light' || f.buf === 'heavy') f.buf = ''; }
  const pick = () => { const ok = e => e && isEnemy(f, e) && near(w, f, e) && horiz(e, f) < B.far, q = w.f[inp.target], e = ok(q) ? q : nearest(w, f, B.far); f.bon = e ? e.id : -1; return e; };
  f.bu += DT; const t = f.bu, idle = f.bst === 'heel' || f.bst === 'glide';
  if ((held || go_) && (idle || f.bst === 'rest' || f.bst === 'lash' && f.bhit)) { pick(); beastDo(f, 'draw'); f.bheld = held ? 1 : 0; f.bq = 0; w.events.push({ type: 'well', id: f.id }); }
  else if (tap && ['rest', 'in', 'spout', 'swell', 'surge', 'storm'].includes(f.bst)) f.bq = 4;
  else if ((tap || f.bq === 4) && f.bst === 'heel' && pick()) { f.bq = 1; f.bstep = 0; beastDo(f, 'glide'); } else if (tap && (f.bst === 'glide' || f.bst === 'lash')) f.bq = min(3, f.bq + 1);
  if (f.bst === 'heel' && !tap && f.bq) f.bq = 0;
  if (f.bst === 'heel' && t > B.watch && !held && !go_) { const q = nearest(w, f, B.warn); if (q && !(q.inv > 0) && q.st !== 'stun' && q.st !== 'dodge') { f.bon = q.id; f.bq = 1; f.bstep = 0; beastDo(f, 'glide'); } }
  const e = prey(w, f), dx = e ? e.x - f.bx : 0, dz = e ? e.z - f.bz : 0, d = hypot(dx, dz), to = e ? atan2(dx, dz) : f.byaw, high = e && e.y - f.bh > 1.15, line = e ? atan2(e.x - f.x, e.z - f.z) : to, rest = l => { beastDo(f, 'rest'); f.blen = l; }, move = (x, z, v) => { const l = hypot(x, z); return l < .05 || pad(w, f, x / l * min(l, v * DT), z / l * min(l, v * DT)); };
  if (f.bst === 'in') { if (t > .5) beastDo(f, 'heel'); }
  else if (f.bst === 'heel') {
    const away = hypot(f.x - f.bx, f.z - f.bz), p = f.grounded ? besideMe(w, f) : null; if (away > B.away || f.grounded && f.st !== 'stun' && (abs(f.y - f.bh) > 1.2 || groundAt(w, f.bx, f.bz, f.bh + .5) === null)) { if (f.grounded) arriveB(w, f); return; }
    if (p) { const x = p[0] - f.bx, z = p[2] - f.bz, l = hypot(x, z); if (l > .12) move(x, z, min(B.glide * .85, l * 6)); turnB(f, l > 1.6 ? atan2(x, z) : f.yaw, 9); }
  }
  else if (f.bst === 'glide') {
    if (!e || t > 1.3) return beastDo(f, 'heel'); turnB(f, to, 18); if (high && d < 5 && !(e.inv > 0)) { f.well = [e.x, f.bh, e.z]; beastDo(f, 'spout'); w.events.push({ type: 'spout', id: f.id, x: e.x, y: f.bh, z: e.z }); return; }
    const s = (f.bx - f.x) * cos(line) - (f.bz - f.z) * sin(line) >= 0 ? 1 : -1, a = line + PI - s * B.flank, x = e.x + sin(a) * B.stand - f.bx, z = e.z + cos(a) * B.stand - f.bz; if (!high && (hypot(x, z) < .3 || d < B.stand + .5) || !move(x, z, B.glide)) { if (d < B.reach && !high) { f.bstep = 0; beastDo(f, 'lash'); } else if (!move(dx, dz, B.glide)) beastDo(f, 'heel'); }
  }
  else if (f.bst === 'lash') {
    const C = B.lashes[f.bstep]; if (!f.bhit) { turnB(f, to, 22); if (e && d > B.stand) move(dx, dz, 9); }
    if (!f.bhit && t >= C.at) { f.bhit = 1; w.events.push({ type: 'lash', id: f.id, n: f.bstep, x: f.bx, y: f.bh, z: f.bz, yaw: f.byaw }); if (e && d < B.reach && abs(e.y - f.bh) < 1.7) maul(w, f, e, C, 'lash', line); if (f.bst === 'daze') return; }
    if (t >= C.len) { if (f.bq > f.bstep + 1) { f.bstep++; if (f.bstep < 2) beastDo(f, 'lash'); else { f.bq = 0; f.byaw = to; sendWave(w, f, B.swell, 'swell'); } } else { f.bq = 0; rest(.06); } }
  }
  else if (f.bst === 'draw') {
    if (e) turnB(f, to, 14); else turnB(f, f.yaw, 10); if (caught && !go_) return beastDo(f, 'heel'); if (!held) f.bheld = 0; if (t >= B.draw.full && t - DT < B.draw.full) w.events.push({ type: 'brim', id: f.id });
    if (t >= B.draw.least && !f.bheld || t > B.draw.most) { if (t < B.draw.full || !e || high) return sendWave(w, f, B.surge, 'surge'); f.bstep = 0; f.well = [e.x, e.grounded ? e.y : f.bh, e.z]; beastDo(f, 'storm'); w.events.push({ type: 'maelstrom', id: f.id, x: e.x, y: f.well[1], z: e.z }); }
  }
  else if (f.bst === 'swell' || f.bst === 'surge') { const K = B[f.bst]; washAt(w, f, K, f.bst); if ((f.bst === 'swell' || f.bst === 'surge') && t >= K.len) rest(f.bst === 'surge' ? B.rest : .12); }
  else if (f.bst === 'spout') { const K = B.spout, p = f.well || [f.bx, f.bh, f.bz]; if (!f.bhit && t >= K.at) { f.bhit = 1; if (e && hypot(e.x - p[0], e.z - p[2]) < K.wide && e.y - f.bh < 4.8) maul(w, f, e, K, 'leap', line); if (f.bst === 'daze') return; } if (t >= K.len) rest(.2); }
  else if (f.bst === 'storm') {
    const R = B.storm, n = f.bstep, p = f.well || [f.bx, f.bh, f.bz]; turnB(f, atan2(p[0] - f.bx, p[2] - f.bz), 14);
    if (n === 0) { if (t < R.open || own) { if (own && t > R.open + .35) rest(B.rest); return; } const was = e ? e.dmg : 0; if (e && hypot(e.x - p[0], e.z - p[2]) < R.wide && abs(e.y - p[1]) < .9) maul(w, f, e, B.drown, 'drown', line); if (f.bst === 'daze') return; if (e && e.st === 'stun' && e.dmg > was) f.bstep = 1; else rest(B.rest); return; }
    if (!e || d > 13) { f.bstep = 0; return rest(B.rest); }
    if (n < 4) { if (e.st === 'stun') { e.vx = (p[0] - e.x) * 5; e.vz = (p[2] - e.z) * 5; } if (t >= R.bolts[n - 1]) { f.bstep++; w.events.push({ type: 'strike', id: f.id, n: n - 1, on: e.id, x: e.x, y: e.y, z: e.z }); maul(w, f, e, B.strike, 'strike', line); } }
    else if (n === 4 && t >= R.end) { f.bstep = 5; w.events.push({ type: 'downpour', id: f.id, x: e.x, y: e.y, z: e.z, yaw: line }); maul(w, f, e, B.crash, 'crash', line); }
    if (f.bst === 'storm' && t >= R.len) { f.bstep = 0; beastDo(f, 'heel'); }
  }
  else if (f.bst === 'rest') { if (t >= f.blen) beastDo(f, 'heel'); }
  else if (f.bst === 'daze') { if (t >= B.daze) beastDo(f, 'heel'); }
}
/* ---------- the genie ----------
   He floats at his owner's shoulder, so where he is needs no telling: only what he does, whom he looks at (bon) and how many wishes are left (bstep). */
const lampAt = f => { const G_ = SPIRIT.genie; f.bx = f.x + cos(f.yaw) * G_.side - sin(f.yaw) * G_.back; f.bz = f.z - sin(f.yaw) * G_.side - cos(f.yaw) * G_.back; f.bh = f.y; f.byaw = f.yaw; };
export const wishOf = f => SPIRIT.genie[f.bstep ? f.bst : f.bst + 'Last']; // the rules of the wish he is granting
function genieTick(w, f, inp) {
  const B = SPIRIT.genie, own = w.solo >= 0, busy = () => f.bst === 'fist' || f.bst === 'clap' || f.bst === 'ward'; f.genieT -= DT; if (busy()) f.genieT = max(f.genieT, .1);
  if (f.genieT <= 0 || f.bhp <= 0 || !f.bstep && !busy()) { if (own) { f.genieT = DT; if (!busy()) { inp.light = inp.heavy = inp.charge = 0; return; } } else { lampAt(f); return leaveB(w, f, f.bhp <= 0 ? 'hurt' : f.bstep ? 'time' : 'done'); } }
  const caught = ['held', 'slung', 'toss', 'hold', 'chase', 'stun', 'limit', 'dead'].includes(f.st) || f.iceT > 0, able = !caught && f.noAtk <= 0; let go_ = 0;
  if (!inp.charge) f.bheld = 0; if (able) go_ = inp.light || inp.heavy || inp.charge && !f.bheld; if (!caught) { if (f.st === 'charge') { f.st = 'free'; f.ct = f.full = 0; } inp.light = inp.heavy = inp.charge = 0; f.held = 0; if (f.buf === 'light' || f.buf === 'heavy') f.buf = ''; }
  f.bu += DT; const t = f.bu, ready = f.bst === 'heel' && able, wish = st => { f.bstep--; beastDo(f, st); w.events.push({ type: 'wish', id: f.id, kind: st, left: f.bstep }); }, fresh = inp.guard && !f.grd;
  if ((f.bst === 'in' && t > .5) || (f.bst === 'rest' && t >= B.rest) || (f.bst === 'daze' && t >= B.daze)) return beastDo(f, 'heel');
  if (go_ && f.bst !== 'heel' && f.st !== 'guard') f.bq = 4; // too soon: it is remembered
  if (ready) {
    if ((go_ || f.bq === 4) && f.st !== 'guard' && !inp.guard) { const ok = e => e && isEnemy(f, e) && near(w, f, e) && horiz(e, f) < B.far, q = w.f[inp.target], e = ok(q) ? q : nearest(w, f, B.far); f.bq = 0; if (e) { f.bon = e.id; f.bheld = 1; f.well = [e.x, e.y, e.z]; wish('fist'); } }
    else if (fresh && !(f.shieldT > 0)) wish('ward');
    else if (inp.jump && f.grounded && f.st === 'free' && w.f.some(q => isEnemy(f, q) && q.st !== 'dead' && horiz(q, f) < B.clap.near && abs(q.y - f.y) < B.clap.high)) { inp.jump = 0; f.bon = -1; wish('clap'); }
    return;
  }
  if (!busy()) return; const K = wishOf(f), done = () => { if (t < K.len) return; if (f.bstep) beastDo(f, 'rest'); else if (!own) { lampAt(f); leaveB(w, f, 'done'); } };
  if (f.bst === 'fist') {
    const e = w.f[f.bon], p = f.well || [f.x, f.y, f.z]; if (t < K.lock && e && e.st !== 'dead' && horiz(e, f) < B.far + 3) { p[0] = e.x; p[1] = max(e.y, f.y - 3); p[2] = e.z; f.well = p; } if (t >= K.lock && t - DT < K.lock) w.events.push({ type: 'aim', id: f.id, last: f.bstep ? 0 : 1, x: p[0], y: p[1], z: p[2], d: K.at - K.lock });
    if (!f.bhit && t >= K.at) { f.bhit = 1; const last = f.bstep ? 0 : 1, line = atan2(p[0] - f.x, p[2] - f.z); w.events.push({ type: 'slam', id: f.id, last, x: p[0], y: p[1], z: p[2], yaw: line }); for (const q of w.f) if (isEnemy(f, q) && hypot(q.x - p[0], q.z - p[2]) < K.wide && abs(q.y - p[1]) < 1.7) { maul(w, f, q, K, last ? 'fistLast' : 'fist', line); if (f.bst === 'daze') return; } }
  } else if (f.bst === 'clap') {
    if (!f.bhit && t >= K.at) { f.bhit = 1; const last = f.bstep ? 0 : 1; w.events.push({ type: 'boom', id: f.id, last, x: f.x, y: f.y, z: f.z }); for (const q of w.f) if (isEnemy(f, q) && horiz(q, f) < K.wide && abs(q.y - f.y) < K.high) { maul(w, f, q, K, 'clap', atan2(q.x - f.x, q.z - f.z)); if (f.bst === 'daze') return; } }
  } else if (!f.bhit && t >= K.at) { f.bhit = 1; const on = w.f.filter(q => !isEnemy(f, q) && q.st !== 'dead' && horiz(q, f) < K.reach); for (const q of on) if (!own || q === f) { q.shield = max(q.shieldT > 0 ? q.shield : 0, K.shield); q.shieldT = K.time; } w.events.push({ type: 'bless', id: f.id, on: on.map(q => q.id) }); }
  done();
}
/* What its claws, or her water, do. A block is worn down as by any prize; a timed block turns it away and leaves the lion, not its owner, reeling. */
function maul(w, f, e, K, kind, dir) {
  if (w.solo >= 0) return; const say = f.tideT > 0 ? 'soaked' : f.genieT > 0 ? 'smote' : 'maul', at = { x: e.x, y: e.y + 1, z: e.z }; if (e.st === 'dead' || e.st === 'dodge' || e.inv > 0 || walled(w, f, e)) return;
  if (e.st === 'limit') { w.events.push({ type: say, id: e.id, by: f.id, kind, dmg: damage(w, f, e, K.dmg * .5), dir, v: 0, ...at }); return; }
  if (e.st === 'guard' && abs(wrap(dir + PI - e.yaw)) < PI / 2) {
    if (w.moves && e.parry > w.t) { e.parry = 0; gain(w, e, RULES.gaugeBlock * 2); f.bq = 0; beastDo(f, 'daze'); w.events.push({ type: 'counter', id: e.id, by: f.id, close: 0, ...at }); return; }
    e.guard -= K.cost || SPIRIT.beast.cost; e.guardWait = RULES.guardWait; damage(w, f, e, K.dmg * PRESS.dmg); e.vx = sin(dir) * 3; e.vz = cos(dir) * 3; if (e.guard > 0) { w.events.push({ type: 'block', id: e.id, by: f.id, hard: 1, ...at }); return; } e.store = 0; e.guard = RULES.guardMax / 2; interrupt(e, RULES.breakStun); e.by = f.id; e.byT = 8; w.events.push({ type: 'break', id: e.id, by: f.id, ...at }); return;
  }
  if (e.shieldT > 0) { e.shield -= K.dmg * w.tune.dmg; if (e.shield <= 0) e.shieldT = 0; w.events.push({ type: e.shieldT > 0 ? 'soak' : 'shieldBreak', id: e.id, by: f.id, ...at }); return; }
  const aloft = soaring(e), dmg = damage(w, f, e, K.dmg); let v = 0; e.by = f.id; e.byT = 8; e.hurtBy = f.id; e.hurtT = 1; if (w.melee) { f.duel = e.id; f.duelT = w.t + 2; } gain(w, f, kind === 'claw' || kind === 'lash' || K.hold ? 3 : 6); if (f.tideT > 0) { e.wetT = SPIRIT.tide.wet; e.burnT = 0; }
  if (kind === 'leap') { if (aloft && !e.rage) clip(w, e, f.id); v = K.down; interrupt(e, .55); fling(e, dir, 1, -v); e.driven = 0; }
  else if (K.kb) { v = launchSpeed(K, e.dmg, w.tune, f.surgeT > 0); interrupt(e, min(.75, .10 + v * .024)); fling(e, dir, v, v * K.lift); e.driven = 0; e.inv = RULES.afterLaunch; if (w.melee) hurl(w, f, e); }
  else { const k = K.hold ? 0 : 2.2; interrupt(e, K.hold ? kind === 'drown' ? .8 : .62 : .5); e.vx = sin(dir) * k; e.vz = cos(dir) * k; e.driven = 1; }
  w.events.push({ type: say, id: e.id, by: f.id, kind, dmg, dir, v, ...at });
}
function sendBlades(w, f, e, n) {
  const B = SPIRIT.swords; n = min(n, B.n - w.blades.reduce((k, b) => k + (b.by === f.id), 0)); if (n <= 0) return; for (let i = 0; i < n; i++) w.blades.push({ by: f.id, on: e.id, t: B.fly + i * B.gap, back: B.back }); w.events.push({ type: 'blades', id: f.id, on: e.id, n });
}
function flyBlades(w) {
  for (const b of w.blades) { if (b.t > 0) { if ((b.t -= DT) <= 0) cut(w, w.f[b.by], w.f[b.on]); } else b.back -= DT; } if (w.blades.some(b => b.back <= 0)) w.blades = w.blades.filter(b => b.back > 0);
}
/* It only adds to the harm: it never holds anybody, so a combo is no easier to land and no harder to break. */
function cut(w, f, e) {
  const at = { x: e.x, y: e.y + 1.1, z: e.z }, dir = atan2(e.x - f.x, e.z - f.z), hurts = SPIRIT.swords.dmg; if (e.st === 'dead' || e.st === 'dodge' || e.inv > 0 && !(e.hurtBy === f.id && e.hurtT > 0)) return;
  if (e.st === 'guard' && abs(wrap(dir + PI - e.yaw)) < PI / 2) { e.guard -= SPIRIT.swords.chip; e.guardWait = RULES.guardWait; damage(w, f, e, hurts * PRESS.dmg); if (e.guard > 0) { w.events.push({ type: 'block', id: e.id, by: f.id, hard: 1, ...at }); return; } e.store = 0; e.guard = RULES.guardMax / 2; interrupt(e, RULES.breakStun); e.by = f.id; e.byT = 8; w.events.push({ type: 'break', id: e.id, by: f.id, ...at }); return; } if (e.shieldT > 0) { e.shield -= hurts * w.tune.dmg; if (e.shield <= 0) e.shieldT = 0; w.events.push({ type: e.shieldT > 0 ? 'soak' : 'shieldBreak', id: e.id, by: f.id, ...at }); return; }
  const dmg = damage(w, f, e, hurts); e.by = f.id; e.byT = 8; w.events.push({ type: 'cut', id: e.id, by: f.id, dmg, dir, ...at });
}
function flyShots(w) {
  for (const s of w.shots) {
    const f = w.f[s.by], e = w.f[s.on], v = ORB[s.kind].speed, was = { x: s.x, y: s.y - 1, z: s.z }; if (e && e.st !== 'dead') { const off = wrap(atan2(e.x - s.x, e.z - s.z) - s.yaw); if (abs(off) < 1.2) s.yaw += max(-ORB.homing * DT, min(ORB.homing * DT, off)); }
    s.x += sin(s.yaw) * v * DT; s.z += cos(s.yaw) * v * DT; s.y += s.rise * DT; s.left -= v * DT; const g = gnd(w, s.x, s.z, s.y);
    for (const q of w.f) if (!s.dead && isEnemy(f, q) && !(q.inv > 0) && hypot(q.x - s.x, q.z - s.z) < (s.big ? ORB.power.wide : .95) && abs(q.y + 1.05 - s.y) < 1.3) { s.dead = 1; struck(w, f, q, s); }
    if (!s.dead && (s.left <= 0 || g !== null && s.y < g + .15 || w.tall && walled(w, was, { x: s.x, y: s.y - 1, z: s.z }))) { s.dead = 1; w.events.push({ type: 'fizzle', id: s.by, kind: s.kind, x: s.x, y: s.y, z: s.z }); }
  }
  if (w.shots.some(s => s.dead)) w.shots = w.shots.filter(s => !s.dead);
}
function struck(w, f, e, s) {
  const K = ORB[s.kind], wet = e.wetT > 0, W = SPIRIT.tide, hurts = (wet && s.kind === 'bolt' ? W.shock : 1) * (s.big ? s.kind === 'ice' ? ORB.power.ice : ORB.power.dmg : K.dmg + (s.n || 0) * ORB.more), hold = (K.hold || 0) * (wet ? W.cold : 1), at = { x: e.x, y: e.y + 1, z: e.z }, dir = s.yaw, tell = o => w.events.push({ type: 'elem', id: e.id, by: f.id, kind: s.kind, n: s.n || 0, big: s.big || 0, dir, ...at, ...o });
  if (e.st === 'limit') return tell({ dmg: damage(w, f, e, hurts * .5) });
  if (e.st === 'guard' && abs(wrap(dir + PI - e.yaw)) < PI / 2) { e.guard -= s.big ? RULES.blockCost.fin : ORB.guard; e.guardWait = RULES.guardWait; damage(w, f, e, hurts * PRESS.dmg); if (e.guard > 0) { w.events.push({ type: 'block', id: e.id, by: f.id, hard: 1, ...at }); return; } e.store = 0; e.guard = RULES.guardMax / 2; interrupt(e, RULES.breakStun); w.events.push({ type: 'break', id: e.id, by: f.id, ...at }); return; }
  if (e.shieldT > 0) { e.shield -= hurts * w.tune.dmg; if (e.shield <= 0) e.shieldT = 0; w.events.push({ type: e.shieldT > 0 ? 'soak' : 'shieldBreak', id: e.id, by: f.id, ...at }); return; }
  const soar = soaring(e), dealt = damage(w, f, e, hurts); e.by = f.id; e.byT = 8; e.hurtBy = f.id; e.hurtT = 1; const cold = e.iceT, held = e.st === 'stun' ? max(cold, e.shockT) : 0; interrupt(e, max(K.stun, held)); e.iceT = cold; const push = held ? 0 : e.grounded ? 1.6 : 1; /* frozen stays frozen under the next shots, and ten in a row push nobody off */ e.vx = sin(dir) * push; e.vz = cos(dir) * push; e.driven = 1; let took = 0; const hop = [];
  if (s.kind === 'fire') { if (wet) e.wetT = 0; else { e.burnT = K.burn; e.burnBy = f.id; took = 1; } }
  else if (s.kind === 'ice') { if ((e.iceCd <= 0 || s.big || wet) && e.grounded) { took = 1; e.wetT = 0; e.stun = hold; e.iceT = hold; e.iceCd = hold + K.again; e.vx = e.vz = 0; } } // never frozen in the air: that would be a sure fall
  else if (e.shockCd <= 0) { took = 1; e.stun = e.shockT = hold; e.shockCd = K.again; e.vx = e.vz = 0; if (!f.shoot) disarm(w, e, f); let q = null, d = K.jump; for (const o of w.f) if (o !== e && isEnemy(f, o) && !(o.inv > 0) && o.st !== 'limit' && o.shieldT <= 0 && abs(o.y - e.y) < 3 && horiz(o, e) < d) { d = horiz(o, e); q = o; }
    if (q) { hop.push(q.id); const h = damage(w, f, q, hurts * K.share); q.by = f.id; q.byT = 8; if (q.shockCd <= 0) { interrupt(q, K.hold * .6); q.shockT = K.hold * .6; q.shockCd = K.again; } w.events.push({ type: 'elem', id: q.id, by: f.id, kind: 'bolt', from: e.id, took: 1, dmg: h, dir, x: q.x, y: q.y + 1, z: q.z }); } }
  if (s.kind === 'bolt' && soar && !e.rage && (took || s.big)) { clip(w, e, f.id); return tell({ dmg: dealt, took }); }
  if (s.big && s.kind !== 'ice') { const v = launchSpeed(ORB.power, e.dmg, w.tune, f.surgeT > 0); interrupt(e, min(.75, .10 + v * .024)); fling(e, dir, v, v * ORB.power.lift); e.driven = 0; e.inv = RULES.afterLaunch; return tell({ dmg: dealt, took, v }); }
  tell({ dmg: dealt, took });
}
/* Decides whether Block counts right now. */
function breaking(w, f, inp) {
  const was = f.grd; f.grd = inp.guard ? 1 : 0; if (f.keepT > 0 && (f.st === 'guard' || f.st === 'free')) inp.guard = 1; if (!(f.comboT > 0)) { if (f.grd && !was) f.freshT = BLOCK.fresh; return; }
  if (f.bot) { inp.guard = f.st === 'free' && f.tried === 2 ? 1 : 0; return; } // rolled when the third hit landed
  const now = f.grd && !was && !f.tried; if (f.grd && !was) f.tried = 1; if (f.st === 'guard') return; inp.guard = 0; const o = w.f[f.passBy]; if (now && f.st === 'stun' && o && w.t - f.passT < (w.late?.(f) || 0)) { interrupt(f, 0); f.yaw = atan2(o.x - f.x, o.z - f.z); Object.assign(f, { st: 'guard', gx: 0, gz: 0, comboT: 0, keepT: BREAK.keep }); w.events.push({ type: 'guard', id: f.id }); return turned(w, o, f, f.yaw + PI, { x: f.x, y: f.y + 1, z: f.z }); } if (now && f.st === 'free') { inp.guard = 1; f.freshT = BLOCK.fresh; f.keepT = BREAK.keep; f.comboT = 0; }
}
/* One fighter's slot, flames and ice. A tap of any button cracks the ice a little sooner. */
function orbTick(w, f, inp) {
  if (f.bladeT > 0 && (f.bladeT -= DT) <= 0) { if (w.solo >= 0) f.bladeT = DT; else { f.bladeT = 0; w.events.push({ type: 'sheathe', id: f.id }); } }
  if (f.beastT > 0) beastTick(w, f, inp); else if (f.tideT > 0) tideTick(w, f, inp); else if (f.genieT > 0) genieTick(w, f, inp);
  if (w.solo >= 0) { if (f.slotT > 0) f.slotT -= DT; } else { if (f.slot && (f.slotT -= DT) <= 0) prize(w, f); if (f.fistT > 0 && (f.fistT -= DT) <= 0) fade(w, f); }
  if (f.burnT > 0 && !(w.solo >= 0)) { f.burnT = max(0, f.burnT - DT); f.dmg = min(999, f.dmg + ORB.fire.rate * w.tune.dmg * DT); const k = w.f[f.burnBy]; if (k) k.dealt += ORB.fire.rate * w.tune.dmg * DT; } if (f.iceT <= 0) return;
  if (inp.light || inp.heavy || inp.jump || inp.limit || inp.sign || f.bot && w.rng() < .04) { f.iceT -= ORB.ice.tap; f.stun -= ORB.ice.tap; w.events.push({ type: 'iceCrack', id: f.id }); } f.iceT = max(0, f.iceT - DT); inp.sign = inp.mx = inp.mz = inp.light = inp.heavy = inp.jump = inp.limit = 0;
}

/* One of the crowd, caught by a heavy hit or by the explosion. A block or a Plasma Shield still helps them. */
function caught(w, f, q, amount, dir, v, lift) {
  const T = w.tune, at = { x: q.x, y: q.y + 1, z: q.z };
  if (q.st === 'limit') { damage(w, f, q, amount * .5); return; }
  if (q.st === 'guard' && abs(wrap(dir + PI - q.yaw)) < PI / 2) { q.guard -= RULES.blockCost.heavy; q.guardWait = RULES.guardWait; q.vx = sin(dir) * 3; q.vz = cos(dir) * 3; damage(w, f, q, amount * RULES.blockDmg); if (q.guard > 0) { w.events.push({ type: 'block', id: q.id, by: f.id, ...at }); return; } q.store = 0; q.guard = RULES.guardMax / 2; interrupt(q, RULES.breakStun); w.events.push({ type: 'break', id: q.id, by: f.id, ...at }); return; }
  if (q.shieldT > 0) { q.shield -= amount * T.dmg; if (q.shield <= 0) q.shieldT = 0; w.events.push({ type: q.shieldT > 0 ? 'soak' : 'shieldBreak', id: q.id, by: f.id, ...at }); return; }
  const d = damage(w, f, q, amount); q.by = f.id; q.byT = 8; q.hurtBy = f.id; q.hurtT = 1; interrupt(q, lift ? min(.85, .14 + v * .022) : .35); if (lift) { fling(q, dir, v, v * lift); q.inv = RULES.afterLaunch; } else { q.vx = sin(dir) * v; q.vz = cos(dir) * v; q.driven = 1; }
  w.events.push({ type: 'hit', id: q.id, by: f.id, v: lift ? v : 0, up: false, dmg: d, kind: 'limit', crowd: 1, dir, ...at });
}
const catchable = (w, f, q) => isEnemy(f, q) && q.inv <= 0 && q.st !== 'limit' && abs(q.y - f.y) < 1.9 && !walled(w, f, q);
/* Goes to a spot in the given time, by way of a small arc so it passes beside the rival rather than through them. Never over an edge. */
function toSpot(w, f, x, z, t) { if (groundAt(w, x, z, f.y) === null) { f.vx = f.vz = 0; return; } const k = 1 / max(t, DT * 2), v = hypot(x - f.x, z - f.z) * k, c = min(1, 22 / max(v, .01)) * k; f.vx = (x - f.x) * c; f.vz = (z - f.z) * c; }
function tenStep(w, f, inp) {
  const L = TEN, K = tenOf(f), T = w.tune, range = K.far || L.reach;
  if (f.victim < 0) {
    const e = w.f[f.aim]; if (e && isEnemy(f, e)) f.yaw += wrap(atan2(e.x - f.x, e.z - f.z) - f.yaw) * min(1, (f.t < L.charge ? 5 : 3) * DT);
    if (f.t < L.charge) { f.vx *= .8; f.vz *= .8; return; }
    if (!f.armed) { f.armed = 1; w.events.push({ type: 'limitGo', id: f.id }); }
    let best = null, bd = range; for (const q of w.f) if (catchable(w, f, q)) { const d = horiz(q, f), off = abs(wrap(atan2(q.x - f.x, q.z - f.z) - f.yaw)); if ((d < bd || q === e && d < range) && best !== e && (d < .8 || off < (K.far ? .5 : 1)) && (K.far || q === e || d < 1.3 || f.t >= L.charge + L.dash - DT * 2)) { bd = d; best = q; } } // the rival you aimed at first, unless somebody is right in the way
    if (best) { Object.assign(f, { victim: best.id, step: 0, t2: K.hits[0][2], gauge: 0, from: atan2(best.x - f.x, best.z - f.z), crowd: new Set() }); if (best.shieldT > 0) { best.shieldT = 0; w.events.push({ type: 'shieldBreak', id: best.id, by: f.id, x: best.x, y: best.y + 1, z: best.z }); } if (best.st !== 'dead') { interrupt(best, .5); best.vx = best.vz = 0; best.noAtk = 1; } return; }
    f.vx = sin(f.yaw) * (K.far ? 0 : 15); f.vz = cos(f.yaw) * (K.far ? 0 : 15);
    if (f.t >= L.charge + L.dash) { f.gauge = 50; f.st = 'lag'; f.t = 0; f.lag = L.lag; w.events.push({ type: 'miss', id: f.id }); }
    return;
  }
  const e = w.f[f.victim], n = f.step, last = n === K.hits.length, h = K.hits[n];
  if (e.st === 'dead' || horiz(e, f) > range + 3 || abs(e.y - f.y) > 4) { f.st = 'lag'; f.t = 0; f.lag = .3; f.vx = f.vz = 0; return; } // someone else sent them flying
  if (e.st === 'dodge' || e.st === 'free') interrupt(e, .5);
  const a = f.from + (last ? 0 : h[3]) * PI / 180, now = horiz(e, f), g = K.far ? max(3.4, min(now, 6)) : last ? K.stand : K.gap; e.vx = e.vz = 0; e.noAtk = 1;
  toSpot(w, f, e.x - sin(a) * g, e.z - cos(a) * g, last ? max(f.t2 - .16, .1) : max(f.t2 - .05, .03)); f.yaw = atan2(e.x - f.x, e.z - f.z);
  if ((f.t2 -= DT) > 0) return;
  const amount = last ? L.last : h[1], heavy = last || h[4], d = damage(w, f, e, amount); e.by = f.id; e.byT = 8; interrupt(e, last ? .85 : K.hits[n + 1] ? .6 : L.pause + .35); e.hurtBy = f.id; e.hurtT = 1; e.noAtk = 1;
  let v = 0, dir = f.yaw; const at = { x: e.x, y: e.y + 1, z: e.z };
  if (last) {
    if (hypot(inp.mx, inp.mz) > .35) dir = atan2(inp.mx, inp.mz); v = launchSpeed(L, e.dmg, T, f.surgeT > 0); fling(e, dir, v, v * L.lift); e.inv = RULES.afterLaunch; disarm(w, e, f); w.events.push({ type: 'blast', id: f.id, on: e.id, weapon: f.weapon, dir, x: at.x, y: gnd(w, e.x, e.z, at.y) ?? f.y, z: at.z });
    for (const q of w.f) if (q !== e && isEnemy(f, q) && q.inv <= 0 && q.st !== 'dead' && abs(q.y - f.y) < 2.5 && hypot(q.x - at.x, q.z - at.z) < L.blast && !walled(w, f, q)) { const to = atan2(q.x - at.x, q.z - at.z); caught(w, f, q, L.blastDmg, to, launchSpeed(L, q.dmg, T) * L.soft, L.lift); }
    f.st = 'lag'; f.t = 0; f.lag = L.out; f.vx = f.vz = 0;
  } else {
    if (h[5]) { e.vy = h[5]; if (h[5] > 0) { e.grounded = false; e.coyote = 0; } } else if (!e.grounded) e.vy = max(e.vy, 1.5);
    if (heavy) for (const q of w.f) if (q !== e && (f.crowd.has(q.id) || f.crowd.size < L.crowd) && catchable(w, f, q) && min(hypot(q.x - e.x, q.z - e.z), K.far ? 99 : horiz(q, f)) < L.near) { f.crowd.add(q.id); caught(w, f, q, L.splash, atan2(q.x - e.x, q.z - e.z), L.shove, 0); }
  }
  w.events.push({ type: 'hit', id: e.id, by: f.id, v, up: false, dmg: d, kind: 'limit', n: n + 1, heavy: heavy ? 1 : 0, blast: last ? 1 : 0, dir, ...at }); f.step++; f.armed = 0;
  if (!last) { f.t2 = K.hits[n + 1] ? K.hits[n + 1][2] : L.pause; if (!K.hits[n + 1]) w.events.push({ type: 'gatherLast', id: f.id, on: e.id }); }
}

function limitStep(w, f, inp) {
  const L = LIMIT, T = w.tune; let sp = 0;
  if (f.victim < 0) {
    const e = w.f[f.aim]; if (e && isEnemy(f, e) && f.t < L.s) f.yaw += wrap(atan2(e.x - f.x, e.z - f.z) - f.yaw) * min(1, 5 * DT);
    if (f.t > .16 && f.t < L.s + L.a * .5) sp = e && horiz(e, f) < 1.2 ? 0 : 11;
    if (f.t >= L.s && f.t < L.s + L.a) {
      let best = null, bd = L.reach + .4;
      for (const q of w.f) if (isEnemy(f, q) && q.inv <= 0 && q.st !== 'limit' && abs(q.y - f.y) < 1.9 && !walled(w, f, q)) { const d = horiz(q, f); if (d < bd && (d < .8 || abs(wrap(atan2(q.x - f.x, q.z - f.z) - f.yaw)) < 1)) { bd = d; best = q; } }
      if (best) { f.victim = best.id; f.step = 0; f.t2 = 0; f.gauge = 0; if (best.shieldT > 0) { best.shieldT = 0; w.events.push({ type: 'shieldBreak', id: best.id, by: f.id, x: best.x, y: best.y + 1, z: best.z }); } }
    } else if (f.t >= L.s + L.a) { f.gauge = 50; f.st = 'lag'; f.t = 0; f.lag = L.lag; w.events.push({ type: 'miss', id: f.id }); }
  } else {
    const e = w.f[f.victim]; if (e.st === 'dead') { f.st = 'free'; return 0; }
    f.yaw = atan2(e.x - f.x, e.z - f.z);
    if (f.t2 <= 0) {
      const last = f.step === 4, d = damage(w, f, e, L.dmg[f.step]); e.by = f.id; e.byT = 8; interrupt(e, last ? .85 : .6); e.vx = e.vz = 0; e.noAtk = 1; e.hurtBy = f.id; e.hurtT = 1;
      let v = 0, dir = hypot(inp.mx, inp.mz) > .35 ? atan2(inp.mx, inp.mz) : f.yaw;
      if (last) { v = launchSpeed(L, e.dmg, T, f.surgeT > 0); fling(e, dir, v, v * L.lift); e.inv = RULES.afterLaunch; f.st = 'lag'; f.t = 0; f.lag = .25; disarm(w, e, f); }
      w.events.push({ type: 'hit', id: e.id, by: f.id, v, up: false, dmg: d, kind: 'limit', dir, x: e.x, y: e.y + 1, z: e.z });
      f.step++; f.t2 = f.step === 4 ? L.last : L.every; f.armed = 0;
    } else f.t2 -= DT;
  }
  return sp;
}

/* ---------- one step of the world ---------- */
/* World Tour only: an extra life puts a player who is out straight back in, and the fight goes on where it was. Never used online [owner, Dec 28]. */
export function carryOn(w, id = 0) { const f = w.f[id]; if (!w.tour || f.lives) return false; f.lives = 1; f.st = 'dead'; f.t = 0; w.places = w.places.filter(t => t !== f.team); w.over = false; w.winner = -1; return true; }
/* w.solo: online, the phone works out only its own fighter this way, so it answers at once. Nothing it does touches anyone else: hits, items, orbs, falls and the clock wait for the match server. */
export function step(w, inputs = {}) {
  const solo = w.solo ?? -1;
  if (w.scene) return scene(w, inputs); const T = w.tune, R = RULES; T.push = w.push; w.t += DT; if (solo < 0) { if (w.stage) { w.stage.step(w, inputs); arriving(w); } if (w.full && !w.over) timeline(w); if (w.tour && w.t > w.tour.long) w.push = w.basePush * (1 + .1 * ceil((w.t - w.tour.long) / 10)); /* a slow fight ends itself: launches get stronger */ if (w.traps && !w.over) w.tall ? perils(w) : traps(w); if (w.drops) dropItems(w); if (w.orbs) { if (w.orbs.boss) { bossOrbs(w); wayOrbs(w); } if (w.orbs.every) dropOrbs(w); if (w.shots.length) flyShots(w); if (w.blades.length) flyBlades(w); } ageItems(w); }
  for (const f of w.f) {
    if (solo >= 0 && f.id !== solo) continue;
    if (f.shoot && solo < 0) refill(w, f); const inp = f.bot ? f.pal ? palThink(w, f) : w.stage && !w.over && f.st !== 'dead' && w.stage.think(w, f) || soften(w, f, think(w, f)) : { ...none(), ...inputs[f.id] }; if (f.bot && (w.traps || w.secrets)) wary(w, f, inp);
    if (f.st === 'dead') {
      f.t += DT; if (solo >= 0) continue;
      if (f.lives > 0 && f.t > R.respawn && !w.over) { comeBack(w, f); f.inv = R.spawnInv; w.events.push({ type: 'spawn', id: f.id }); }
      continue;
    }
    for (const k of ['inv', 'dodgeCd', 'climbCd', 'chainT', 'bufT', 'byT', 'coyote', 'hurtT', 'noAtk', 'guardWait', 'zapCd', 'shieldT', 'surgeT', 'quickT', 'trapT', 'skyCd', 'iceCd', 'wetT', 'shockT', 'shockCd', 'signT', 'bendT', 'chaseT', 'comboT', 'freshT', 'keepT']) if (f[k] > 0) f[k] -= DT;
    if (f.outT && solo < 0) { beaten(w, f); if (f.st === 'dead') continue; } if (w.orbs) orbTick(w, f, inp); if (f.soarT > 0 || f.clipT > 0) soarTick(w, f); if (solo < 0 && f.boss && f.dmg >= SECOND.at && riser(w, f) && !['held', 'slung', 'toss', 'hold', 'climb', 'leap', 'limit'].includes(f.st) && f.y > isleAt(w, f.x, f.z, f.y).y - .5 && gnd(w, f.x, f.z, f.y) !== null) second(w, f);
    if (w.moves) breaking(w, f, inp);
    if (f.guardWait <= 0 && f.st !== 'guard') f.guard = min(R.guardMax, f.guard + R.guardRefill * DT);
    if (f.store > 0 && f.st !== 'guard' && (f.storeT -= DT) <= 0) f.store = max(0, f.store - BLOCK.fade * DT); // it fades if you leave it
    if (f.bufT <= 0) f.buf = '';
    if (f.sky && f.vy > SKY.busy) { inp.light = inp.heavy = inp.limit = inp.sign = inp.guard = inp.charge = 0; if (!inp.hold) inp.jump = 0; f.buf = ''; if (f.tapT > 0 && !inp.hold) f.tapT = 0; }
    const aloft = soaring(f); if (aloft) { f.air = f.glide = f.airDone = 0; f.airDodge = 1; f.back = 0; if (inp.jump && !(f.chaseT > 0 && chaseTo(w, f))) { inp.jump = 0; if (f.st === 'free') { f.vy = max(f.vy, min(SOAR.up, f.vy * .5 + 3)); w.events.push({ type: 'flap', id: f.id }); } } }
    if (f.air && f.glideT > 0 && inp.jump && inp.hold && above(w, f) > .4) { inp.jump = 0; f.tapT = DT; } // a tap jumps, holding glides
    else if (f.tapT > 0) { if (!inp.hold) { inp.jump = 1; f.tapT = 0; } else if ((f.tapT += DT) > AIR.tap) f.tapT = 0; }
    if (f.flyT && f.st !== 'leap') f.flyT = 0; if (f.roller && f.st !== 'leap') f.roller = 0; // a launch cut short is over. Left on, a computer player stood still for good
    const wasGl = f.glide; f.glide = f.air && inp.hold && f.glideT > 0 && f.vy <= 0 && !(f.tapT > 0 && f.tapT < .07) && above(w, f) > .3 && !f.grounded && (f.st === 'free' || f.st === 'leap' && f.flyT > 0 && gnd(w, f.x, f.z, f.y) !== null) ? 1 : 0;
    if (f.glide) { f.glideT -= DT; if (f.flyT) { f.st = 'free'; f.flyT = 0; } if (!wasGl) w.events.push({ type: 'glide', id: f.id }); }
    for (const k of ['light', 'heavy', 'jump', 'limit', 'sign']) if (inp[k]) { f.buf = k; f.bufT = k === 'light' || k === 'heavy' || k === 'sign' ? .3 : .18; }
    const ml = hypot(inp.mx, inp.mz); if (ml > 1) { inp.mx /= ml; inp.mz /= ml; }
    f.t += DT;
    if (f.st === 'toss' || f.st === 'slung') { f.st === 'toss' ? tossing(w, f, inp) : slung(w, f); f.buf = ''; f.held = inp.charge ? 2 : 0; if (f.st === 'toss' || f.st === 'slung' || f.st === 'stun') continue; }
    if (f.chaseT > 0 && f.buf === 'jump' && (f.st === 'free' || f.st === 'attack') && (!f.bot || f.ai.chase)) flyAfter(w, f);
    if (f.st === 'chase') { chasing(w, f, inp); f.buf = ''; f.held = inp.charge ? 2 : 0; if (f.st === 'chase' || f.st === 'lag') continue; }
    if (f.st === 'hold' || f.st === 'held') { f.st === 'hold' ? holding(w, f, inp) : heldBy(w, f, inp); f.buf = ''; f.held = inp.charge ? 2 : 0; if (f.st === 'hold' || f.st === 'held') continue; }
    if (!inp.charge) { if (f.held === 1 && f.st !== 'charge') { f.buf = 'heavy'; f.bufT = .3; } if (f.st !== 'charge') f.held = 0; } else if (!f.held) f.held = 1; // held: 1 waiting to start, 2 used, so one press gives one charge
    if (f.held === 1 && inp.charge && f.noAtk <= 0 && f.buf !== 'limit' && f.buf !== 'jump') {
      const mid = f.st === 'attack' && f.kind === 'light' && f.grounded && f.lag <= 0 && f.t * T.atk >= f.move.s + f.move.a + f.move.l;
      if (f.grounded && (f.st === 'free' || mid)) { face(w, f, inp, mid); Object.assign(f, { st: 'charge', t: 0, ct: 0, full: 0, held: 2, move: null, chain: 0, chainT: 0, buf: '' }); if (f.inv > .3 && f.inv <= R.spawnInv) f.inv = 0; w.events.push({ type: 'charge', id: f.id }); }
      else if (f.st === 'free' && !f.glide) { f.held = 2; f.buf = 'heavy'; f.bufT = .1; }
    }

    if (f.st === 'climb') {
      const k = min(1, f.t / .2); f.x = f.cx + (f.tx - f.cx) * k; f.z = f.cz + (f.tz - f.cz) * k; f.y = f.cy + (f.cb - f.cy) * k + sin(k * PI) * .35;
      if (k >= 1) { f.st = 'free'; f.y = f.cb; land(f); f.climbCd = .5; } continue;
    }
    if (f.st === 'zip') { zipping(w, f, inp); continue; }
    if (f.st === 'free') {
      if (!act(w, f, inp) && inp.guard) {
        if (f.grounded) { if (w.moves) { if (w.t > f.parryCd && (f.bot ? f.ai.cue : f.freshT > 0)) f.parry = w.t + BLOCK.early; f.parryCd = w.t + BLOCK.again; } f.st = 'guard'; f.t = 0; f.gx = inp.mx; f.gz = inp.mz; w.events.push({ type: 'guard', id: f.id }); }
        else if (ml > .3) dodge(w, f, inp.mx, inp.mz);
      }
    
    } else if (f.st === 'charge') {
      f.ct += DT; if (!f.full && f.ct >= R.charge.full) { f.full = 1; w.events.push({ type: 'charged', id: f.id }); }
      const e = w.f[inp.target] && isEnemy(f, w.f[inp.target]) && horiz(w.f[inp.target], f) < 9 ? w.f[inp.target] : nearest(w, f, 7), to = e ? atan2(e.x - f.x, e.z - f.z) : ml > .3 ? atan2(inp.mx, inp.mz) : f.yaw; f.yaw += wrap(to - f.yaw) * min(1, 9 * DT);
      if (!f.grounded) { f.st = 'free'; f.ct = f.full = 0; } else if (inp.guard || f.buf === 'jump' || f.buf === 'limit') { f.st = 'free'; f.ct = f.full = 0; act(w, f, inp); } // change your mind: the charge is lost
      else if (!inp.charge || f.ct >= R.charge.max) letGo(w, f, inp);
    } else if (f.st === 'guard') { f.leftT = w.t + BLOCK.late; f.storeT = BLOCK.keep;
      if (hypot(inp.mx, inp.mz) < .25) f.gx = f.gz = 0;
      if (hypot(inp.mx - f.gx, inp.mz - f.gz) > .75 && ml > .5) dodge(w, f, inp.mx, inp.mz);
      else if (!inp.guard && f.t > .1) { f.st = 'free'; act(w, f, inp); }
      else if (f.buf === 'jump' || f.buf === 'limit' || f.buf === 'sign') act(w, f, inp); else fromBlock(w, f, inp);
      const e = w.f[inp.target] && isEnemy(f, w.f[inp.target]) ? w.f[inp.target] : nearest(w, f, 7); if (e && f.st === 'guard' && !(e.st === 'attack' && e.move.blink)) f.yaw += wrap(atan2(e.x - f.x, e.z - f.z) - f.yaw) * min(1, 9 * DT);
    }

    const steer = (tx, tz, acc) => { const dx = tx - f.vx, dz = tz - f.vz, d = hypot(dx, dz), k = d < 1e-4 ? 0 : min(1, acc * DT / d); f.vx += dx * k; f.vz += dz * k; };
    if (f.st === 'free') {
      const run = T.run * (f.quickT > 0 ? R.quickRun : 1) * (f.boss && f.grounded ? BOSS[f.boss].run : 1), fast = hypot(f.vx, f.vz) > run * 1.1;
      const side = AIR.side + (f.sky ? max(0, min(SKY.side, (skyH(w, f) - 5) * .15)) : 0);
      if (aloft) { const s = SOAR.side * (f.quickT > 0 ? R.quickRun : 1), M_ = isleAt(w, f.x, f.z, f.y), k = margin(M_, f.x, f.z), [ix, iz] = inland(M_, f.x, f.z), out = f.rage ? .8 : -20; steer(inp.mx * s + (k < out ? ix * 6 : 0), inp.mz * s + (k < out ? iz * 6 : 0), k < out ? 46 : SOAR.ease[2]); }
      else if (f.glide) steer(inp.mx * side, inp.mz * side, hypot(f.vx, f.vz) > side + 1 ? AIR.brake : AIR.grip);
      else if (f.grounded) steer(inp.mx * run, inp.mz * run, 85); else if (ml > .1 || fast) steer(inp.mx * run, inp.mz * run, fast ? 14 : 34);
      if (ml > .15) f.yaw += wrap(atan2(inp.mx, inp.mz) - f.yaw) * min(1, 20 * DT);
    } else if (f.st === 'guard') steer(0, 0, 45);
    else if (f.st === 'charge') steer(inp.mx * R.charge.walk, inp.mz * R.charge.walk, 45);
    else if (f.st === 'attack') {
      const prey = swoops(w, f); if (prey && f.t * T.atk < f.move.s) f.t = min(f.t, f.move.s / T.atk - DT * 1.5); // hold the strike until it can reach the rival below
      const m = f.move, t = f.t * T.atk, e = spy(w, f, w.f[f.aim]); if (aloft) { swooping(w, f, m, t, inp); if (m.spot && t >= m.s && !f.armed) { const q = e && horiz(e, f) < m.spot ? e : { x: f.x + sin(f.yaw) * 2.4, y: f.y, z: f.z + cos(f.yaw) * 2.4 }; f.tx = q.x; f.tz = q.z; f.cb = gnd(w, q.x, q.z, max(q.y, f.y)) ?? q.y; w.events.push({ type: 'impale', id: f.id, x: f.tx, y: f.cb, z: f.tz }); } } let l = t < m.s + m.a && !(m.lunge < 0 && t < m.s) ? m.step && f.grounded && t > m.s - .10 ? e ? m.step : m.step * .6 : m.lunge : 0; // a swing at nobody steps less far
      if ((m.roller || m.thru) && t < m.s + m.a) l = m.thru && t < m.s ? 0 : m.lunge; else if (e && horiz(e, f) < (m.step ? m.near || .95 : 1.15) && l > 0) l = 0; else if (prey) l = min(13, horiz(e, f) * 6);
      if (aloft) ; else if (m.stride && f.grounded) { steer(inp.mx * R.stride, inp.mz * R.stride, 60); if (e && e.st !== 'dead') f.yaw += wrap(atan2(e.x - f.x, e.z - f.z) - f.yaw) * min(1, 14 * DT); } else if (f.grounded) steer(sin(f.yaw) * l, cos(f.yaw) * l, m.thru ? 420 : m.step && t > m.s - .10 ? 190 : 70); else { steer(sin(f.yaw) * l, cos(f.yaw) * l, 40); if (f.vy < -3 && t < m.s + m.a) f.vy = -3; }
      if (m.blink && f.step < 2) { f.vx = f.vz = 0; if (!f.step && t >= m.blink[0]) { f.step = 1; f.inv = max(f.inv, m.blink[1] - m.blink[0] + .06); w.events.push({ type: 'vanish', id: f.id, x: f.x, y: f.y, z: f.z }); } else if (f.step && t >= m.blink[1]) { f.step = 2; blinkTo(w, f); } }
      if (m.cast) { if (t >= m.s && !f.armed) { f.armed = 1; if (f.shots > 0 && solo < 0) letFly(w, f); } }
      else if (t >= m.s && t < m.s + m.a) { if (!f.armed) { f.armed = 1; w.events.push({ type: 'swing', id: f.id, kind: f.kind }); if (m.bolt && f.weapon === 'gun') f.uses -= m.bolt === 3 ? 5 : m.bolt; } strike(w, f, m, inp); }
      if (f.st === 'attack') {
        const open = m.s + m.a + m.l;
        if (m.then && f.step && t >= open) begin(w, f, m.then, 'sign', 'heavy', 1, inp, false);
        else if (m.burst === 1 && t >= open) { const yaw = f.yaw; begin(w, f, kitOf(f, 'breakout', BREAKOUT)[1], 'burst', 'heavy', 0, inp, false); f.yaw = yaw; f.vy = 10; f.grounded = false; f.inv = max(f.inv, .25); }
        else if (t >= open && f.lag <= 0 && f.kind === 'light' && !(m.rush && !f.hit.size) && (f.buf === 'light' || f.buf === 'heavy' || f.buf === 'jump' || f.buf === 'sign')) act(w, f, inp, true);
        else if (t >= open + m.r + f.lag * T.atk) { f.st = 'free'; f.move = null; f.chainT = f.kind === 'light' ? R.chainReset : 0; act(w, f, inp); }
      }
    } else if (f.st === 'dive') {
      const m = f.move, q = m.plunge && aloft && w.f[f.aim]; if (m.plunge && !f.armed && !f.grounded && gnd(w, f.x, f.z, f.y) === null && f.y < isleAt(w, f.x, f.z, f.y).y + 1) { f.st = 'free'; f.move = null; } // nobody dives into the void on wings
      else if (f.t < m.s) { if (q && isEnemy(f, q) && horiz(q, f) < SOAR.from) { const E = spy(w, f, q), k = 1 / max(DT * 2, m.s - f.t), c = min(1, 15 / max(.1, hypot(E.x - f.x, E.z - f.z) * k)); f.yaw = atan2(E.x - f.x, E.z - f.z); f.vx = (E.x - f.x) * k * c / .85; f.vz = (E.z - f.z) * k * c / .85; } f.vx *= .85; f.vz *= .85; f.vy = 1; if (gnd(w, f.x, f.z, f.y) !== null && gnd(w, f.x + f.vx * DT * 2, f.z + f.vz * DT * 2, f.y) === null) f.vx = f.vz = 0; } else if (!f.armed) f.vy = -32;
      if (f.armed) { steer(0, 0, 80); if (f.t < f.armed + m.a) strike(w, f, m, inp); else if (f.t > f.armed + m.r + f.lag) { f.st = 'free'; f.lag = 0; } }
    } else if (f.st === 'limit' && solo >= 0) f.vx = f.vz = f.vy = 0;
    else if (f.st === 'limit' && w.ten) tenStep(w, f, inp);
    else if (f.st === 'limit') { const s = limitStep(w, f, inp); steer(sin(f.yaw) * s, cos(f.yaw) * s, 140); }
    else if (f.st === 'lag') { steer(0, 0, 45); if (f.t > f.lag) { f.st = 'free'; f.lag = 0; } }
    else if (f.st === 'dodge') { if (f.t >= R.dodgeTime) { f.st = 'free'; f.vx *= .5; f.vz *= .5; } }
    else if (f.st === 'leap') { if ((f.buf === 'light' || f.buf === 'heavy') && canRoll(f)) { f.roller = 1; f.buf = ''; w.events.push({ type: 'tuck', id: f.id }); } if (f.flyT) { const k = 2 * PAD.drift / f.flyT ** 2 * DT; f.vx += inp.mx * k; f.vz += inp.mz * k; } if (f.t > max(.28, f.flyT)) { f.st = 'free'; if (f.flyT) { f.flyT = 0; f.vx *= .15; f.vz *= .15; } } }
    else if (f.st === 'stun') { if (f.bendT > 0 && ml > .3) { const a = atan2(f.vx, f.vz), v = hypot(f.vx, f.vz), k = max(-BEND.most - f.bent, min(BEND.most - f.bent, sin(atan2(inp.mx, inp.mz) - a) * ml * BEND.most / BEND.time * 1.5 * DT)); f.vx = sin(a + k) * v; f.vz = cos(a + k) * v; if (abs(f.bent) < BEND.most / 2 && abs(f.bent + k) >= BEND.most / 2) w.events.push({ type: 'bend', id: f.id, dir: a + k, side: Math.sign(k) }); f.bent += k; } f.vx += inp.mx * T.steer * DT; f.vz += inp.mz * T.steer * DT; if (f.grounded) steer(0, 0, 40); if (f.t >= f.stun) f.st = 'free'; }

    else if (f.st === 'down') { steer(0, 0, 30); if (!f.grounded || f.t >= R.down + R.rise) f.st = 'free'; }
    if (f.back && f.st !== 'stun' && f.st !== 'free') f.back = 0;

    // Attacks and dodges stop at the edge while on the ground.
    if (f.st !== 'stun') f.driven = 0; // hits 1 to 4 drive a rival back, but never over the edge: only a launch does that
    if (f.grounded && (f.driven || ['attack', 'dodge', 'limit', 'guard', 'lag', 'charge'].includes(f.st)) && groundAt(w, f.x + f.vx * DT * 2, f.z + f.vz * DT * 2, f.y) === null) f.vx = f.vz = 0;

    if (aloft && f.st === 'free') hover(w, f, inp); else if (f.st !== 'dodge' && !(aloft && f.st === 'attack')) f.vy -= T.gravity * DT;
    const ease = v => { if (f.vy < -v) f.vy = min(-v, f.vy + T.gravity * DT * 5); };
    if (f.vy < -SKY.drop) f.vy = -SKY.drop;
    if (f.glide) ease(f.sky ? min(SKY.fast, AIR.fall + max(0, skyH(w, f) - 5) * SKY.sink) : AIR.fall); else if (f.air && f.st === 'attack' && f.set === 'air') ease(swoops(w, f) ? AIR.swoop : AIR.combo); // swoop to a rival below, then hang there while hitting
    const px = f.x, py = f.y, pz = f.z; f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT; if (w.tall) solids(w, f, px, py, pz);
    const I = isleAt(w, f.x, f.z, f.y), B = I.y; for (const p of I.state === 'gone' ? [] : I.plats) if (f.y < p.h - .4) { const dx = f.x - p.x, dz = f.z - p.z, d = hypot(dx, dz), q = p.r + .4; if (d < q && d > .01) { f.x = p.x + dx / d * q; f.z = p.z + dz / d * q; } }
    let m = I.state === 'gone' ? -99 : margin(I, f.x, f.z); const [nx, nz] = inland(I, f.x, f.z);
    if (f.y < B - .4 && !f.pit && I.pit && toPit(I.pit, f.x, f.z) < 0) { f.pit = I.pit; f.trapT = 5; } // down the vault: its walls are smooth, so only a quick jump gets you out
    if (f.pit) { const q = f.pit, k = q.h - .35; if (f.y > B - 2.5) { f.x = max(q.x - k, min(q.x + k, f.x)); f.z = max(q.z - k, min(q.z + k, f.z)); } if (f.y > B - .3) f.pit = null; else if (q.gold && f.y < SECRET.deep) { intoRoom(w, f); continue; } }
    else if (!w.tall && f.y < B - .4 && py < B && m > -.4) { f.x -= nx * (m + .4); f.z -= nz * (m + .4); m = -.4; } // the island's side
    const g = groundAt(w, f.x, f.z, max(py, f.y)), was = f.grounded;
    if (g !== null && f.y <= g && f.vy <= 0) {
      if (!was && f.vy < -5) w.events.push({ type: 'land', id: f.id, x: f.x, y: g, z: f.z, hard: f.vy < -25 ? 1 : 0 });
      const flat = f.back && !was; f.y = g; land(f); f.back = 0; if (flat) { Object.assign(f, { st: 'down', t: 0, buf: '', move: null, inv: max(f.inv, R.down + R.rise) }); w.events.push({ type: 'down', id: f.id, x: f.x, y: g, z: f.z }); }
      if (f.st === 'leap' && f.flyT) { const across = hypot(f.vx, f.vz) > LANDING.fast; f.flyT = 0; f.st = 'free'; if (f.roller) { f.yaw = atan2(f.vx, f.vz); rollOut(w, f, inp); } else { if (across && LANDING.on) f.rollT = w.t + LANDING.late; f.vx *= .15; f.vz *= .15; } }
      if (f.st === 'dive' && !f.armed) { f.armed = f.t; w.events.push({ type: 'swing', id: f.id, kind: 'dive' }); }
      if (f.st === 'attack' && f.set === 'air') { f.st = 'free'; f.move = null; f.chainT = 0; }
    } else if (was && f.vy <= 0 && g !== null && f.y - g < .15) { f.y = g; f.vy = 0; }
    else { if (was && f.vy <= 0) f.coyote = .1; f.grounded = false; }

    const R1 = w.stage && !f.grounded && !aloft && f.vy < 0 && m >= .1 ? w.isles.find(i => i !== I && !i.wall && i.drum === undefined && i.state !== 'gone' && f.y < i.y - .45 && f.y > i.y - 2.1 && abs(margin(i, f.x, f.z) + .42) < .52) : null; if (R1 && (f.st === 'free' || f.st === 'leap') && f.climbCd <= 0) { const [ax, az] = inland(R1, f.x, f.z), n = margin(R1, f.x, f.z); if (inp.mx * ax + inp.mz * az > .2) scale(w, f, R1, R1.y, ax, az, n); } // any rim beside you, such as a roof
    if (!f.grounded && !aloft && !f.pit && !I.wall && f.vy < 0 && (f.st === 'free' || f.st === 'leap') && f.climbCd <= 0 && m < .1 && m > -.95 && f.y < B - .45 && f.y > B - 2.1 && inp.mx * nx + inp.mz * nz > -.4) {
      scale(w, f, I, B, nx, nz, m);
    }
    if (w.stage && f.grounded && I.state !== 'gone' && margin(I, f.x, f.z) > .6) (f.stood ||= [0, 0, 0]).splice(0, 3, f.x, f.y, f.z);
    if (solo < 0) pickUp(w, f); if (f.grounded) ride(w, f, I);
    if (w.tall) { hiding(w, f); if (!f.grounded && !f.air && !aloft && f.st === 'free' && f.vy < -4 && (w.stage ? !f.bounce : f.y > w.isles[SPIRE.from].y + 3) && above(w, f) > 3) { boost(w, f); f.glideT = w.stage ? 2.6 : SPIRE.glide; } } // off a high floor there is a short glide, enough to reach the next one down
    if (solo >= 0) continue; const lost = f.y < ARENA.floor || !w.tall && m < -39 && f.y < 12 && !f.flyT && I.state !== 'gone'; if (f.wings && !w.over && (lost || f.y < R.wingsAt && f.vy <= 0 && !f.flyT)) { saved(w, f); continue; }
    if (f.y < ARENA.floor || !w.tall && m < -39 && f.y < 12 && !f.flyT && I.state !== 'gone') ko(w, f);
  }
  if (w.secrets) secrets(w);
  if (w.melee && !w.over && solo < 0) { crowded(w); if (w.full && w.phase < SPREAD.until && !(w.opening && w.t < OPENING) && (w.spreadT = (w.spreadT ?? 1.5) - DT) <= 0) { w.spreadT = SPREAD.every; spreadOut(w); } }
  for (let i = 0; i < w.f.length; i++) for (let j = i + 1; j < w.f.length; j++) {
    const a = w.f[i], b = w.f[j]; if (solo >= 0 && i !== solo && j !== solo) continue; if (a.st === 'dead' || b.st === 'dead' || abs(a.y - b.y) > 1.4 || a.st === 'dodge' || b.st === 'dodge' || a.move?.roller || b.move?.roller || a.move?.thru || b.move?.thru || a.grab >= 0 || b.grab >= 0 || w.ten && (a.st === 'limit' || b.st === 'limit') || a.juggle >= 0 || b.juggle >= 0 || (a.st === 'stun' && !a.grounded) || (b.st === 'stun' && !b.grounded)) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz); const room_ = .85 + ((a.boss ? BOSS[a.boss].wide : 0) + (b.boss ? BOSS[b.boss].wide : 0)) * .6; if (d > room_ || d < .001) continue;
    const p = (room_ - d) * .25; for (const [q, s] of [[a, -p / d], [b, p / d]]) if ((solo < 0 || q.id === solo) && (!q.grounded || groundAt(w, q.x + dx * s, q.z + dz * s, q.y) !== null)) { const x = q.x, z = q.z; q.x += dx * s; q.z += dz * s; if (w.stage) solids(w, q, x, q.y, z); }
  }
  return w;
}
export function boost(w, f) { f.air = 1; f.sky = 0; f.glideT = AIR.time; f.tapT = 0; if (f.bot) f.ai.glide = w.rng() < .6; }
function land(f) { if (f.sky) f.skyCd = SKY.again; f.spin = f.thru = f.sky = 0; f.air = f.glide = f.tapT = 0; f.vy = 0; f.grounded = true; f.jumps = f.leap = f.airDodge = 1; f.airDone = 0; f.juggle = -1; }

/* ---------- weapons and power-ups on the island ---------- */
export function spotOn(w, i, keep = 2) { let x = i.x, z = i.z; const free = (a, b) => !i.core || hypot(a, b) > SPIRE.wall + .9; if (i.core) { const a = w.rng() * 2 * PI; x = sin(a) * 5.5; z = cos(a) * 5.5; } if (i.r < 5) keep = min(keep, 1.2); for (let n = 0; n < 30; n++) { const R = i.hx ? 0 : i.r, a = i.x + (w.rng() * 2 - 1) * (i.hx || R), b = i.z + (w.rng() * 2 - 1) * (i.hz || R); if (margin(i, a, b) >= min(keep, i.hx ? 1.2 : i.hole ? 1.8 : keep) && free(a, b) && !w.pads.some(p => (!w.tall || w.isles[p.from] === i) && hypot(p.x - a, p.z - b) < 1.8) && !(w.slip?.kind === 'vault' && hypot(w.slip.x - a, w.slip.z - b) < 2.8)) { x = a; z = b; break; } } return { x, z, y: gnd(w, x, z, i.y + .5) || 0 }; }
function addItem(w, type, x, z, wait, kind, y) { const it = { id: w.nextItem++, type, kind: kind || WEAPONS[Math.floor(w.rng() * WEAPONS.length)], wait, x, z, y: gnd(w, x, z, y) || 0 }; w.items.push(it); w.events.push({ type: 'drop', item: it }); }
/* A weapon lying loose keeps the hits it has left, and vanishes if nobody takes it. `not` is who may not take it yet. */
function loose(w, f, p, wait, back) {
  const it = { id: w.nextItem++, type: 'weapon', kind: f.weapon, blade: f.blade || '', uses: f.uses, wait, fly: wait, life: RULES.looseLife, not: f.id, back, x: p.x, z: p.z, y: gnd(w, p.x, p.z, f.y + 1) || 0, from: [f.x, f.y + 1.2, f.z] };
  f.weapon = 'none'; f.uses = 0; w.items.push(it); return it;
}
/* A full charge or the last hit of a Limit Break knocks the weapon away: 2 to 3 m, always onto solid ground. */
function disarm(w, e, by) {
  if (e.weapon === 'none') return; const I = isleAt(w, e.x, e.z, e.y), a0 = w.rng() * 2 * PI; let p = null;
  const free = (x, z) => margin(I, x, z) > 1.1 && (!I.core || hypot(x, z) > SPIRE.wall + .9) && !w.stage?.blocked(w, x, z, e.y) && !w.pads.some(q => hypot(q.x - x, q.z - z) < 1.8) && !I.springs?.some(q => hypot(q.x - x, q.z - z) < 1.8) && !(w.slip?.kind === 'vault' && hypot(w.slip.x - x, w.slip.z - z) < 2.8);
  for (const r of [2.5, 2, 3, 4, 5.5, 7, 9, 12]) { for (let k = 0; k < 16 && !p; k++) { const a = a0 + k * PI / 8, x = e.x + sin(a) * r, z = e.z + cos(a) * r; if (free(x, z)) p = { x, z }; } if (p) break; }
  const it = loose(w, e, p || spotOn(w, I), RULES.looseFly, RULES.looseWait); w.events.push({ type: 'loose', id: e.id, by: by.id, item: it });
}
const open = w => w.stage ? w.stage.open(w) : w.isles.filter((i, k) => i.state === 'safe' && (w.tour && w.tall ? k === w.tour.floor : w.full || w.tall || !k)); // on a World Tour stop in The Spire everyone comes back to the same floor, so the fight stays together
function dropItems(w) {
  const living = w.f.filter(f => f.lives > 0).length, safe = open(w); if (!safe.length) return;
  w.weaponT -= DT; w.powerT -= DT;
  if (w.arms && w.weaponT <= 0) { w.weaponT = RULES.weaponEvery; const load = i => { const n = w.items.filter(q => q.type === 'weapon' && !q.life && on(w, i, q)).length, here = w.f.filter(f => f.st !== 'dead' && on(w, i, f)).length; return n * 3 - here; }; for (let n = w.items.filter(i => i.type === 'weapon' && !i.life).length; n < ceil(living / 3); n++) { const i = safe.reduce((a, b) => load(b) < load(a) ? b : a), p = spotOn(w, i); addItem(w, 'weapon', p.x, p.z, .8, '', p.y + .5); } }
  if (w.powerT <= 0) { w.powerT = RULES.powerEvery; if (w.phase < 3) for (const i of safe) if (!w.items.some(q => q.type === 'power' && on(w, i, q))) { const p = spotOn(w, i); addItem(w, 'power', p.x, p.z, RULES.powerWarn, pickPower(w), p.y + .5); } }
}
function ageItems(w) {
  for (const i of w.items) if (i.wait > 0) i.wait -= DT; else if (i.life) { if (i.back !== undefined) i.back -= DT; if ((i.life -= DT) <= 0) { i.gone = 1; w.events.push({ type: 'fade', item: i }); } }
  if (w.items.some(i => i.gone)) w.items = w.items.filter(i => !i.gone);
}
/* The first step of the shortest way between two floors of The Spire: a pad, or a drop to the floor below. */
const hop = (w, from, to) => { const seen = new Set([from]), line = [[from, null]]; for (const [k, first] of line) { if (k === to) return first; for (const p of w.pads) if (p.from === k && p.to !== k && padOn(w, p) && !seen.has(p.to)) { seen.add(p.to); line.push([p.to, first || p]); } if (w.tall && k < 2 && w.isles[k + 1].state !== 'gone' && !seen.has(k + 1)) { seen.add(k + 1); line.push([k + 1, first || 'drop']); } } return null; };
/* Launch pads throw you to another island; springs throw you up. */
function ride(w, f, I) {
  if (f.st !== 'free' || f.climbCd > 0) { f.padT = 0; return; }
  for (const q of f.skyCd > 0 ? [] : I.springs) if (hypot(q.x - f.x, q.z - f.z) < PAD.r) { if (f.bot && I.state !== 'warn') { if ((f.ai.shy || 0) > w.t) break; if (w.rng() > SKY.bot) { f.ai.shy = w.t + 5; break; } } return skyward(w, f); }
  const p = w.pads.find(q => hypot(q.x - f.x, q.z - f.z) < PAD.r && (!w.tall || w.isles[q.from] === I) && padOn(w, q) && (!f.bot || f.ai.pad === q.id) && !(q.kind === 'sky' && f.skyCd > 0)); if (!p) { f.padT = 0; return; }
  if ((f.padT += DT) < PAD.wait) return;
  if (p.kind) return leave(w, f, p);
  const A = w.isles[p.from], B = w.isles[p.to], a = atan2(A.x - B.x, A.z - B.z), d = B.hx ? 0 : B.hole ? 7 : B.springs.length ? 5.4 : B.r - 4.5, side = (w.rng() - .5) * (B.hx ? 9 : 3), tx = B.x + (B.hx ? (abs(A.x) > 1 ? Math.sign(A.x) * 6 : side) : sin(a) * d + cos(a) * side), tz = B.z + (B.hx ? 0 : cos(a) * d - sin(a) * side), T = p.from && p.to ? PAD.side : PAD.centre;
  Object.assign(f, { st: 'leap', t: 0, flyT: T + .1, padT: 0, move: null, grounded: false, vx: (tx - f.x) / T, vz: (tz - f.z) / T, vy: w.tune.gravity * T / 2 + ((groundAt(w, tx, tz) || 0) - f.y) / T, yaw: atan2(tx - f.x, tz - f.z), inv: max(f.inv, .25) }); f.y += .01; boost(w, f); f.ai.pad = -1; f.ai.stay = max(3 + w.rng() * 3, w.opening ? OPENING - w.t : 0); w.events.push({ type: 'pad', id: f.id, to: p.to, pad: p.id });
}
/* The Spire's own ways: a lift through the floor above, a throw across the gap, or a fast zip line you can be knocked off. */
function leave(w, f, p) {
  const A = w.isles[p.from], B = w.isles[p.to], G = w.tune.gravity, ev = { type: 'pad', id: f.id, to: p.to, pad: p.id, kind: p.kind }; f.padT = 0; f.ai.pad = -1; f.ai.stay = 3 + w.rng() * 3; f.ai.trip = (B.r < 5 ? 5 : 9) + w.rng() * 12; w.events.push(ev); if (f.bot && w.isles[p.to].core) f.ai.lurk = w.rng() < .3 ? 2 + w.rng() * 4 : 0;
  if (p.kind === 'sky') return skyward(w, f);
  if (p.kind === 'zip') { const L = hypot(p.bx - p.x, p.by - p.y, p.bz - p.z); Object.assign(f, { st: 'zip', t: 0, zip: p.id, zk: 0, zl: L, move: null, grounded: false, x: p.x, z: p.z, vx: (p.bx - p.x) / L * SPIRE.zip, vy: (p.by - p.y) / L * SPIRE.zip, vz: (p.bz - p.z) / L * SPIRE.zip, yaw: atan2(p.bx - p.x, p.bz - p.z) }); return; }
  let tx, tz, T, vy; const rise = B.y - f.y; if (p.kind === 'up') { vy = sqrt(2 * G * (rise + SPIRE.over)); T = (vy + sqrt(vy * vy - 2 * G * rise)) / G; const d = axis(p), k = B.core ? (d - .2) / d : 2.2; tx = p.x * k; tz = p.z * k; }
  else { T = 1.22; const c = hypot(B.x, B.z), a = atan2(A.x - B.x, A.z - B.z), d = c ? .4 : B.core ? 5.7 : 5.2; tx = B.x + sin(a) * d; tz = B.z + cos(a) * d; vy = G * T / 2 + rise / T; }
  Object.assign(f, { st: 'leap', t: 0, flyT: T + .1, thru: 1, move: null, grounded: false, vx: (tx - f.x) / T, vz: (tz - f.z) / T, vy, yaw: p.kind === 'up' ? f.yaw : atan2(tx - f.x, tz - f.z), inv: max(f.inv, .25) }); f.y += .01; boost(w, f);
}
function zipping(w, f, inp) {
  const p = w.pads[f.zip]; f.zk = min(1, f.zk + SPIRE.zip * DT / f.zl); f.x = p.x + (p.bx - p.x) * f.zk; f.y = p.y + (p.by - p.y) * f.zk + .02; f.z = p.z + (p.bz - p.z) * f.zk;
  if (inp.jump && f.t > .2 || f.zk >= 1) { const end = f.zk >= 1; f.st = 'free'; f.t = 0; f.climbCd = .4; f.vx *= .5; f.vz *= .5; f.vy = end ? 0 : 7; if (!end) { f.buf = ''; boost(w, f); } }
}
/* In a core room your life bar and map dot are gone for everyone outside it. Fighting gives you away, and so does staying too long: then you glow. */
function hiding(w, f) {
  const inside = room(w, f); f.hideT = inside ? (f.hideT || 0) + DT : max(0, (f.hideT || 0) - 3 * DT); f.told = ['attack', 'limit', 'charge', 'dive', 'stun', 'guard'].includes(f.st) ? SPIRE.tell : max(0, (f.told || 0) - DT);
  f.hid = inside && f.hideT < SPIRE.hide && f.told <= 0 ? 1 : 0; const g = inside && f.hideT >= SPIRE.hide ? 1 : 0; if (g && !f.glow) w.events.push({ type: 'glow', id: f.id }); f.glow = g;
}
/* The free squadmate in the World Tour: starts, and always comes back, next to you, or where you will come back if you are down. */
function beside(w, f, d, up) {
  const p = w.f[0], C = w.stage && p.st === 'dead' ? w.isles[w.quest.check] : p, y = gnd(w, C.x, C.z, C.y + 1) ?? C.y; let x = C.x, z = C.z; for (const a of [1.6, -1.6, 2.6, -2.6, 0]) { const q = C.x + sin((p.yaw || 0) + a) * d, r = C.z + cos((p.yaw || 0) + a) * d; if (abs((groundAt(w, q, r, C.y + .6) ?? 1e9) - y) < .6) { x = q; z = r; break; } }
  place(f, x, y + up, z); f.grounded = !up; f.yaw = p.yaw || 0; f.inv = 1; f.ai.apart = 0;
}
/* Return beside a living squadmate, on a safe island, as far from rivals as possible. In a full match also away from a crowd, and away from real people of other squads: another island is taken if the squadmate's is packed. */
export function comeBack(w, f, join = false) { // join: they have just come in from a friend's link or the queue, and land beside their team
  if (f.pal) return beside(w, f, 1.4, 4.4); if (w.stage) return w.stage.back(w, f, place);
  const safe = open(w), mate = w.f.find(q => q !== f && q.team === f.team && q.st !== 'dead' && safe.includes(isleAt(w, q.x, q.z, q.y)) && !(w.tall && q.y < -.5)), floors = w.tall && safe.filter(q => q.r > 5), busy = i => w.f.filter(e => e !== f && e.lives > 0 && e.st !== 'dead' && isleAt(w, e.x, e.z, e.y) === i).reduce((n, e) => n + (e.bot || e.team === f.team ? 1 : 2.5), 0), calm = !join && w.melee && w.full && w.phase < SPREAD.until && [...(w.tall ? floors : safe)].sort((a, b) => busy(a) - (mate && isleAt(w, mate.x, mate.z, mate.y) === a ? 2 : 0) - busy(b) + (mate && isleAt(w, mate.x, mate.z, mate.y) === b ? 2 : 0))[0], I = calm || (w.tall && w.rng() < .6 && floors.length ? floors[Math.floor(w.rng() * floors.length)] : mate ? isleAt(w, mate.x, mate.z, mate.y) : safe[Math.floor(w.rng() * safe.length)] || w.isles[0]); let best = null, bd = -1;
  for (let n = 0; n < 8; n++) { const p = spotOn(w, I, 3); let d = 30; for (const e of w.f) if (isEnemy(f, e)) d = min(d, hypot(e.x - p.x, e.z - p.z)); if (d > bd) { bd = d; best = p; } }
  place(f, best.x, I.y + (w.tall ? 4.4 : 6), best.z); f.grounded = false; f.hideT = f.glow = f.hid = 0; const [nx, nz] = inland(I, f.x, f.z); f.yaw = atan2(nx, nz); bladeUp(w, f);
}
/* ---------- the match clock: collapses, Final Showdown, sudden finish, hard stop ---------- */
const living = w => w.f.filter(f => f.lives > 0).length;
function timeline(w) {
  const n = living(w), K = w.clock, warn = list => { for (const k of list) { w.isles[k].state = 'warn'; w.isles[k].t = K.warn; } w.items = w.items.filter(i => !list.some(k => i.wait > 0 && on(w, w.isles[k], i))); w.events.push({ type: 'warn', isles: list }); };
  for (const [k, i] of w.isles.entries()) if (i.state === 'warn' && (i.t -= DT) <= 0) { const hit = new Set([...w.items, ...w.f].filter(q => on(w, i, q))); i.state = 'gone'; w.items = w.items.filter(q => !hit.has(q)); for (const f of w.f) if (f.grounded && hit.has(f)) { f.grounded = false; f.sunk = w.t; } w.events.push({ type: 'fall', isle: k }); }
  if (w.phase === 1 && (w.t >= K.fall1 - K.warn && (!w.few || n <= w.f.length * .75 || w.t >= SMALL.wait) || n <= K.count1)) { w.phase = 2; warn(w.few ? w.tall ? [3, 4] : (l => { const odd = w.rng() < .5 ? 0 : 1; return l.filter((_, i) => i % 2 === odd); })(SMALL.pairs[w.pair]) : w.tall ? [2, 5] : w.rng() < .5 ? [1, 3] : [2, 4]); }
  const outer = w.isles.slice(1), left = outer.filter(i => i.state === 'safe'), busy = outer.some(i => i.state === 'warn');
  if (w.phase === 2 && !busy && left.length && (n <= K.count2 || w.t >= K.fall2 - K.warn)) warn(w.isles.flatMap((i, k) => k && i.state === 'safe' ? [k] : []));
  if (w.phase === 2 && (outer.every(i => i.state === 'gone') || w.t >= K.showdown)) { w.phase = 3; w.stormT = STORM.last; w.wyrmT = WYRM.last; for (const f of w.f) if (f.lives > 1) { f.spare = f.lives - 1; f.lives = 1; } w.events.push({ type: 'showdown' }); }
  if (w.phase === 3 && !busy && left.length && (n <= K.count2 || w.t >= K.fall2 - K.warn)) warn(w.isles.flatMap((i, k) => k && i.state === 'safe' ? [k] : []));
  if (w.t >= K.sudden) { if (w.phase === 3) { w.phase = 4; w.events.push({ type: 'sudden' }); } w.push = (w.tall ? SPIRE.match : K.launch) + K.suddenKb * (1 + Math.floor((w.t - K.sudden) / K.suddenEvery)); w.isles[0].r = 9 + (K.shrinkTo - 9) * min(1, (w.t - K.sudden) / (K.shrinkEnd - K.sudden)); }
  if (w.t >= K.stop) { const teams = [...new Set(w.f.filter(f => f.lives > 0).map(f => f.team))], of = t => w.f.filter(f => f.team === t), up = t => of(t).filter(f => f.lives > 0), avg = t => up(t).reduce((a, f) => a + f.dmg, 0) / up(t).length, k = t => of(t).reduce((a, f) => a + f.kos, 0); teams.sort((a, b) => up(b).length - up(a).length || avg(a) - avg(b) || k(b) - k(a)); w.places.unshift(...teams); w.over = true; w.winner = teams[0]; w.events.push({ type: 'end' }); }
}
function pickPower(w) { let r = w.rng(), last; for (const [k, p] of Object.entries(RULES.powers)) { last = k; if ((r -= p) < 0) break; } return last; }
/* Power-ups work the moment they are touched. The three timed ones replace each other; Wings wait on your back until you fall. */
export const wants = (f, kind) => !(kind === 'wings' && f.wings || kind === 'surge' && f.fistT > 0 || kind === 'repair' && f.dmg < RULES.unhurt);
export function power(w, f, kind) {
  const R = RULES, timed = () => { f.shieldT = f.surgeT = f.quickT = 0; };
  if (kind === 'shield') { timed(); f.shield = R.shield; f.shieldT = R.shieldTime; } else if (kind === 'surge') { timed(); f.surgeT = R.surgeTime; } else if (kind === 'quick') { timed(); f.quickT = R.quickTime; }
  else if (kind === 'repair') f.dmg = max(0, f.dmg - R.repair); else if (kind === 'wings') f.wings = 1; else if (kind === 'limit') { if (f.st !== 'limit' && fill(f, 100)) w.events.push({ type: 'full', id: f.id }); }
  else if (kind === 'rally') return w.f.filter(q => q.team === f.team && q.st !== 'dead' && (q === f || horiz(q, f) < R.rally.near && abs(q.y - f.y) < 5)).map(q => { q.dmg = max(0, q.dmg - R.rally.heal); q.quickT = max(q.quickT, R.rally.time); return q.id; });
  return [f.id];
}
/* Wings: one fall is forgiven. They carry you back up to the nearest safe ground, and you can glide from there. */
export function saved(w, f) {
  const safe = open(w); let at = null, bd = 1e9; for (const I of safe.length ? safe : [w.isles[0]]) for (let n = 0; n < 14; n++) { const p = spotOn(w, I, 1.5), d = hypot(p.x - f.x, p.z - f.z, w.tall ? p.y - f.y : 0); if (d < bd) { bd = d; at = p; } }
  const T = max(1.05, min(1.7, bd / 24)), from = { x: f.x, y: f.y, z: f.z }; interrupt(f, 0);
  Object.assign(f, { st: 'leap', t: 0, flyT: T + .1, thru: 1, wings: 0, pit: null, sunk: 0, juggle: -1, driven: 0, grounded: false, vx: (at.x - f.x) / T, vz: (at.z - f.z) / T, vy: w.tune.gravity * T / 2 + (at.y - f.y) / T, yaw: atan2(at.x - f.x, at.z - f.z), inv: max(f.inv, RULES.wingsInv) });
  boost(w, f); w.events.push({ type: 'wings', id: f.id, ...from });
}
/* An empty hand takes a weapon by running over it. A full hand has to stand on it for a moment, and leaves the old one there. */
/* Orbs and power ups come to meet you [owner, Jan 1, 2027: "a little bit of a magnet effect"]. Only for real people, only while you run towards one you can use, never across a gap, and the nearest person gets it. Weapons stay where they are: nobody should be handed one they didn't want. */
export const MAGNET = { near: 2.9, slow: 3, fast: 11, aim: .15 }; // [TEST] near: metres; slow, fast: its speed far off and close by; aim: how squarely you have to head for it (1 is dead straight)
const usable = (w, f, i) => i.type === 'orb' ? !theirs(w, f, i) && !f.slot && !((f.shots > 0 || f.fistT > 0 || pet(f)) && w.orbs?.spots) : i.type === 'power' && wants(f, i.kind);
function magnet(w, f) {
  if (f.bot || f.weak || f.st === 'dead' || f.st === 'down') return; const M = MAGNET, v = hypot(f.vx, f.vz);
  for (const i of w.items) { if (i.type !== 'orb' && i.type !== 'power' || i.wait > 0 || i.gone || abs(i.y - f.y) > 1.6) continue; const dx = f.x - i.x, dz = f.z - i.z, d = hypot(dx, dz); if (d > M.near || d < .3 || !usable(w, f, i)) continue;
    if (v < 1.5 || -(f.vx * dx + f.vz * dz) / (v * d) < M.aim && !(i.drawn === f.id + 1)) continue; if (w.f.some(q => q !== f && !q.bot && q.st !== 'dead' && hypot(q.x - i.x, q.z - i.z) < d && usable(w, q, i))) continue;
    const s = min(d, (M.slow + (M.fast - M.slow) * (1 - d / M.near)) * DT), x = i.x + dx / d * s, z = i.z + dz / d * s, y = gnd(w, x, z, i.y + .3); if (y === null || abs(y - i.y) > .5) continue; i.x = x; i.z = z; i.y = y; i.drawn = f.id + 1; }
}
function pickUp(w, f) {
  magnet(w, f);
  if (f.boss && w.items.some(i => i.type === 'weapon')) { const all = w.items; w.items = all.filter(i => i.type !== 'weapon'); if (w.items.length) pickAll(w, f); w.items = [...all.filter(i => !i.gone)]; return; } pickAll(w, f);
}
/* Changing weapons [owner, Jan 1, 2027: "can't swap weapons generally"]: step onto another one and it is yours, the old one lies there instead. It used to need half a second of standing still. Only the laser sword (swapCare) still does, so it isn't lost by running past. */
function pickAll(w, f) {
  if (f.st === 'free') emptied(w, f); if (f.weak) return; // the good things are for you
  let on = null, fresh = null;
  for (const i of w.items) if (i.not === f.id && !(i.back > 0) && (i.back !== undefined || hypot(i.x - f.x, i.z - f.z) > 1.7)) i.not = -1;
  for (const i of w.items) if (i.wait <= 0 && !i.gone && hypot(i.x - f.x, i.z - f.z) < 1.1 && abs(i.y - f.y) < 1.3) {
    if (i.type === 'weapon') { if (i.not === f.id || f.fistT > 0 || pet(f) || f.st === 'attack' || f.st === 'charge') continue; const uses = i.uses || (i.kind === 'gun' ? RULES.ammo : RULES.uses), dear = f.blade;
      if (f.weapon !== 'none') {
        if (on || f.st !== 'free' || !f.grounded || f.swapAt > w.t || dear && hypot(f.vx, f.vz) > 2.5 || i.kind === f.weapon && (i.blade || '') === f.blade && uses <= f.uses) continue; on = i;
        if (f.swapId !== i.id) { f.swapId = i.id; f.swapT = 0; } if ((f.swapT += DT) < (dear ? RULES.swapCare : RULES.swap)) continue; fresh = loose(w, f, i, .3); on = null; f.swapAt = w.t + RULES.swapAgain;
      }
      f.weapon = i.kind; f.blade = i.blade || ''; f.uses = uses; f.chainT = 0; }
    else if (i.type === 'orb') { if (theirs(w, f, i) || f.slot || (f.shots > 0 || f.fistT > 0 || pet(f)) && w.orbs?.spots) continue; /* throw yours first: the others are for somebody else */ i.gone = 1; openOrb(w, f, i); continue; }
    else if (i.rise && f.bot || !wants(f, i.kind)) continue; // a prize out of the stone is a person's
    const who = i.type === 'power' ? power(w, f, i.kind) : [f.id];
    i.gone = 1; w.events.push({ type: 'pickup', id: f.id, item: i, swap: fresh ? 1 : 0, who });
  }
  if (!on) { f.swapId = -1; f.swapT = 0; }
  if (w.items.some(i => i.gone)) w.items = w.items.filter(i => !i.gone);
}

export function ko(w, f) {
  if (riser(w, f)) return second(w, f, 1);
  const k = f.byT > 0 ? w.f[f.by] : null; if (k) k.kos++;
  f.falls++; if (f.sunk && w.t - f.sunk < 4 && !k) w.sunk = (w.sunk || 0) + 1; if (!w.endless && !f.pal) f.lives--; f.gauge /= 2;
  w.events.push({ type: 'ko', id: f.id, trap: f.trapT > 0 ? 1 : 0, by: k ? k.id : -1, x: f.x, y: f.y, z: f.z });
  f.outT = 0; Object.assign(f, { st: 'dead', pit: null, t: 0, move: null, vx: 0, vy: 0, vz: 0, weapon: 'none', shieldT: 0, surgeT: 0, quickT: 0, wings: 0, slot: '', slotT: 0, fistT: 0, soarT: 0, clipT: 0, bladeT: 0, beastT: 0, tideT: 0, genieT: 0, wetT: 0, bst: '', bon: -1, kept: null, el: '', shots: 0, burnT: 0, iceT: 0, shockT: 0 }); /* a spirit you haven't called stays with you */
  const alive = new Set(w.f.filter(x => x.lives > 0 && !x.pal).map(x => x.team));
  if (!alive.has(f.team) && !w.places.includes(f.team)) { w.places.unshift(f.team); if (w.full && alive.size > 1) w.events.push({ type: 'squadOut', team: f.team, left: alive.size }); }
  if (alive.size <= 1 && !w.over) { if (alive.size && !w.places.includes([...alive][0])) w.places.unshift([...alive][0]); w.over = true; w.winner = alive.size ? [...alive][0] : f.team; w.events.push({ type: 'end' }); }
}

/* ---------- several small fights instead of one big one [owner, Dec 30, 2026: "Fights are best between 3-4 players"] ----------
   Twice a second the arena is looked over. Too many in one place: two computer rivals take their fight to a free spot. Somebody left alone: the nearest free computer rival comes. Real people are never moved; until the Showdown only. */
export const SPREAD = { every: .5, link: 4.2, best: 4, far: 7.5, alone: 6, time: 8, hop: 12, settle: 5, until: 3 };
/* In a small arena a whole platform counts as one place: two fights side by side on it still look like a crowd [owner, Jan 1, 2027: "still experienced fights against 4-6 fighters constantly"]. */
const floorOf = (w, f) => w.isles.indexOf(isleAt(w, f.x, f.z, f.y)), heads = (w, k) => w.f.filter(f => f.lives > 0 && !f.pal && (f.ai.post ? f.ai.post.isle : f.st === 'dead' ? -1 : floorOf(w, f)) === k).length;
const spotsOf = I => I.hx ? [-8, 0, 8].map(x => [I.x + x, I.z]) : I.hole ? [0, 1, 2].map(k => [I.x + sin(k * 2.094) * 7, I.z + cos(k * 2.094) * 7]) : I.r < 6 ? [[I.x, I.z]] : [-1, 1].map(k => [I.x + sin(.8) * k * (I.core ? 5 : I.r - 3.4), I.z + cos(.8) * k * (I.core ? 5 : I.r - 3.4)]);
export function knots(w) { // who stands with whom
  const L = w.f.filter(f => f.lives > 0 && f.st !== 'dead' && f.y > (w.tall ? -9 : -2)), seen = new Set(), all = []; if (w.few) for (const f of L) f.floor = floorOf(w, f);
  for (const f of L) { if (seen.has(f)) continue; const l = [], q = [f]; seen.add(f); while (q.length) { const a = q.pop(); l.push(a); for (const b of L) if (!seen.has(b) && (w.few ? a.floor === b.floor : abs(a.y - b.y) < 3 && horiz(a, b) < SPREAD.link)) { seen.add(b); q.push(b); } } for (const m of l) m.mob = l.length; all.push(l); } return all;
}
/* The first seconds on the islands [owner, Jan 1, 2027: two against two, then everyone moves freely]. Every squad lands alone; before this, all the computer fighters ran for the same platform and three or four rivals stood on yours after two seconds.
   Now squads are paired: one of the two, always one without a real person, goes over to the other, and the rest stay where they are until `open` has passed. Real people go where they like. */
export const OPENING = 10;
function pairUp(w) {
  const home = {}; for (const f of w.f) home[f.team] ??= w.isles.indexOf(isleAt(w, f.x, f.z, f.y)); const real = t => w.f.some(f => f.team === t && !f.bot), T = Object.keys(home).map(Number).sort((a, b) => real(b) - real(a)), go = {};
  while (T.length > 1) { const a = T.shift(), by = T.findIndex(t => home[t] === home[a]); if (by >= 0) { T.splice(by, 1); continue; } /* somebody is there already */ const from = t => w.pads.some(p => p.from === home[t] && p.to === home[a]) ? 0 : 1, b = T.filter(t => !(real(a) && real(t))).sort((x, y) => (home[x] !== home[a]) - (home[y] !== home[a]) || from(x) - from(y))[0]; if (b === undefined) continue; T.splice(T.indexOf(b), 1); if (home[b] !== home[a]) go[b] = home[a]; }
  for (const f of w.f) { f.ai.stay = OPENING; if (go[f.team] === undefined) continue; const I = w.isles[go[f.team]], a = atan2(-I.x, -I.z), d = I.hole ? 7 : I.hx ? 0 : 3; f.ai.post = { x: I.x + sin(a) * d, z: I.z + cos(a) * d, isle: go[f.team], till: OPENING }; }
}
function spreadOut(w) {
  const K = SPREAD, all = knots(w), isle = f => w.isles.indexOf(isleAt(w, f.x, f.z, f.y)), free = f => f.bot && f.bot !== 'still' && !f.ai.post && f.st === 'free' && f.grounded && !(f.ai.calm > w.t);
  for (const f of w.f) if (f.ai.post && (f.st === 'dead' || w.t > f.ai.post.till || w.isles[f.ai.post.isle].state !== 'safe')) f.ai.post = null;
  const spots = w.isles.flatMap((I, isle) => I.state === 'safe' ? spotsOf(I).map(([x, z]) => ({ x, z, isle, y: I.y || 0 })) : []);
  for (const p of spots) p.n = w.few ? heads(w, p.isle) : w.f.filter(f => f.lives > 0 && (f.ai.post ? f.ai.post.x === p.x && f.ai.post.z === p.z && f.ai.post.isle === p.isle : f.st !== 'dead' && abs(f.y - p.y) < 3 && hypot(f.x - p.x, f.z - p.z) < 5)).length;
  const best = (f, n, c) => { let to = null, b = 1e9; const k = isle(f); for (const p of spots) { if (p.n + n > K.best || c && p.isle === k && (w.few || hypot(p.x - c.x, p.z - c.z) < K.far)) continue; const d = hypot(p.x - f.x, p.z - f.z) + (p.isle === k ? 0 : K.hop) - (p.n ? n < 2 ? p.n === 2 ? 8 : 5 : 6 : 0); if (d < b && (p.n || n > 1)) { b = d; to = p; } } return to; };
  const send = (f, p) => { f.ai.post = { x: p.x, z: p.z, isle: p.isle, till: w.t + K.time }; f.ai.calm = w.t + K.time + 2; if (w.few) for (const q of spots) q.n = heads(w, q.isle); else p.n++; };
  for (const l of all.sort((a, b) => b.length - a.length)) { if (l.length <= K.best) break; const c = { x: l.reduce((n, f) => n + f.x, 0) / l.length, z: l.reduce((n, f) => n + f.z, 0) / l.length }, people = l.filter(f => !f.bot);
    const go = l.filter(free).sort((a, b) => horiz(b, c) - horiz(a, c) + (people.length ? min(...people.map(p => horiz(b, p))) - min(...people.map(p => horiz(a, p))) : 0)); let over = l.length - K.best + 1;
    while (over > 1) { const a = go.shift(), b = a && go.find(q => q.team !== a.team); if (!b) break; const p = best(a, 2, c); if (!p) break; go.splice(go.indexOf(b), 1); send(a, p); send(b, p); a.ai.on = b.id; b.ai.on = a.id; over -= 2; }
  }
  // nobody is left alone for long: a person first, then computer fighters
  const lonely = w.f.filter(f => f.lives > 0 && f.st !== 'dead' && f.y > -2 && !f.ai.post && !w.f.some(e => isEnemy(f, e) && abs(e.y - f.y) < 3 && horiz(e, f) < K.alone)).sort((a, b) => !!a.bot - !!b.bot);
  for (const f of lonely) { if (!f.bot) { if (w.f.some(q => q.ai.post?.who === f.id) || w.few && heads(w, isle(f)) >= K.best) continue; const q = w.f.filter(q => free(q) && isEnemy(f, q) && !(q.mob > 1 && q.mob < 4)).sort((a, b) => horiz(a, f) - horiz(b, f) + (isle(a) !== isle(f) ? K.hop : 0) - (isle(b) !== isle(f) ? K.hop : 0))[0], k = isle(f); if (q && w.isles[k].state === 'safe') { send(q, { x: f.x, z: f.z, isle: k, n: 0 }); q.ai.post.who = f.id; } }
    else if (free(f)) { const p = best(f, 1); if (p && hypot(p.x - f.x, p.z - f.z) > 4) send(f, p); } }
}

/* ---------- computer players ---------- */
/* Your squadmate stays with you, fights whoever comes near, and leaps across to you when you have gone on ahead. Only you can do the task of a stage. */
const PAL = { far: 10, high: 3, wait: 1, see: 7 };
function palThink(w, f) {
  const p = w.f[0], a = f.ai, o = none(); if (f.st === 'dead' || w.over) return o; if (f.flyT || !f.grounded && !f.bounce && f.st === 'free') return think(w, f);
  const foe = nearest(w, f, PAL.see), dx = p.x - f.x, dz = p.z - f.z, d = hypot(dx, dz) || 1, dy = abs(p.y - f.y), up = p.st !== 'dead'; if (foe && abs(foe.y - f.y) < 2.5 && (!up || d < PAL.far && dy < PAL.high)) { a.apart = a.tries = 0; return think(w, f); }
  if (!up || f.st !== 'free') return o; const go = d > 2.8, gap = go && groundAt(w, f.x + dx / d, f.z + dz / d, f.y) === null || go && walled(w, f, p); if (!go && dy < 1) a.tries = 0; a.apart = (p.grounded || p.bounce) && (d > PAL.far || dy > PAL.high || gap) ? (a.apart || 0) + DT : 0;
  if (a.apart > PAL.wait) { const k = max(0, 1 - 1.3 / d), T = max(.8, min(1.7, d / 14 + dy / 16)), top = max(0, p.y - f.y); a.apart = 0; if ((a.tries = (a.tries || 0) + 1) > 2) { a.tries = 0; beside(w, f, 1.4, 0); w.events.push({ type: 'spawn', id: f.id }); return o; } /* something is in the way: arrive like after a fall */ Object.assign(f, { st: 'leap', t: 0, flyT: T + .1, thru: 1, move: null, grounded: false, vx: dx * k / T, vz: dz * k / T, vy: w.tune.gravity * T / 2 + (p.y - f.y) / T, yaw: atan2(dx, dz), inv: max(f.inv, T) }); if (top > 0) f.y += .01; boost(w, f); return o; }
  if (go && !gap) { const k = d > 5 ? 1 : .6; o.mx = dx / d * k; o.mz = dz / d * k; } return o;
}
/* On wings: circle above a rival, swoop, and dive now and then. Land before they run out. */
function soarThink(w, f, o, I, m, inX, inZ) {
  const L = BOT[f.bot], a = f.ai, rnd = w.rng, low = f.y - under(w, f), top = f.rage ? SECOND.high : 2.5, rest = f.soarT < SOAR.late - 1; let e = null, bd = f.rage ? 40 : 15; if (f.bot === 'still') return null;
  for (const x of w.f) if (isEnemy(f, x) && abs(x.y - f.y) < 7 && (!w.tall || seen(w, f, x) || f.rage) && horiz(x, f) < bd) { bd = horiz(x, f); e = x; }
  if (f.grounded) { if (!e || rest || f.st !== 'free' || bd > 9 && !f.rage || rnd() > (f.rage ? .2 : .05)) return null; o.jump = o.hold = 1; return o; }
  a.wait -= DT; if (rest || !e) { if (m < 2) { o.mx = inX; o.mz = inZ; o.hold = f.y < I.y + .6 ? 1 : 0; } else if (rest) o.guard = 1; return o; } a.on = o.target = e.id; const dx = e.x - f.x, dz = e.z - f.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  if (f.st === 'attack') { if (f.kind === 'light' && f.move && f.t > f.move.s + f.move.a && f.buf === '' && f.hit.size && f.idx + 1 < 5) o.light = 1; if (f.move?.free || f.kind === 'cast') { o.mx = -uz * a.side; o.mz = ux * a.side; } if (f.kind === 'fin') { o.mx = -inX; o.mz = -inZ; } return o; }
  if (f.st !== 'free') return o; for (const x of w.f) if (isEnemy(f, x) && ['attack', 'dive'].includes(x.st) && !x.grounded && horiz(x, f) < 2.6) { const key = 'w' + x.id + ':' + Math.round((w.t - x.t) * 30); if (a.seen === key) continue; a.seen = key; if (rnd() < L.dodge * .5 && f.dodgeCd <= 0) { o.guard = 1; o.mx = -uz * a.side; o.mz = ux * a.side; return o; } }
  if (f.shots > 0 && d < 9 && e.iceT <= 0 && f.noAtk <= 0 && rnd() < .045) { o.light = 1; return o; }
  o.hold = low < top ? 1 : 0; const want = a.wait > 0 ? 3.6 : 2.2; if (rnd() < .006) a.side *= -1; if (d > want + .4) { o.mx = ux; o.mz = uz; } else if (d < want - .8) { o.mx = -ux * .7; o.mz = -uz * .7; } o.mx += -uz * a.side * .7; o.mz += ux * a.side * .7; if (m < 1.8 && (f.rage || d < 6)) { o.mx += inX * 1.4; o.mz += inZ * 1.4; }
  if (a.wait <= 0 && f.noAtk <= 0 && e.inv <= 0 && d < 5.2 && low > 1.2) { a.wait = (L.wait[0] + rnd() * (L.wait[1] - L.wait[0])) * (f.rage ? SECOND.fierce : 1) + .5; o.mx = ux; o.mz = uz; if (rnd() < (f.rage ? .45 : .35) && groundAt(w, e.x, e.z, e.y + .2) !== null) o.heavy = 1; else o.light = 1; }
  return o;
}
export function think(w, f) {
  const L = f.brain || BOT[f.bot], a = f.ai, o = none(), rnd = w.rng; if (f.st === 'dead' || w.over) return o;
  const I = isleAt(w, f.x, f.z, f.y), m = margin(I, f.x, f.z), [inX, inZ] = inland(I, f.x, f.z), out = e => { const [x, z] = inland(isleAt(w, e.x, e.z, e.y), e.x, e.z); return [-x, -z]; };
  if (f.flyT || f.st === 'zip') return o;
  if (f.sky && f.air && skyH(w, f) > 7) { // up in the sky: pick an island in reach and soar down to it
    let B = w.isles[a.sky]; if (!B || B.state !== 'safe') { const ok = open(w).filter(i => !w.tall || i.y > 9); let to = ok[Math.floor(rnd() * ok.length)] || w.isles[0]; for (const i of ok) if (hypot(i.x - f.x, i.z - f.z) > 62 && i === to) to = w.isles[0]; a.sky = w.isles.indexOf(to); B = to; }
    let tx = B.x, tz = B.z; if (B.hole) { const b = atan2(f.x - B.x, f.z - B.z); tx += sin(b) * 7; tz += cos(b) * 7; } const dx = tx - f.x, dz = tz - f.z, d = hypot(dx, dz) || 1, k = min(1, d / 5); o.mx = dx / d * k; o.mz = dz / d * k; o.hold = f.vy <= 0 ? 1 : 0; return o;
  }
  if (winged(f)) { const q = soarThink(w, f, o, I, m, inX, inZ); if (q) return q; }
  if (a.fall && f.grounded && I === w.isles[a.fall]) a.drop = a.fall = null;
  if (a.drop && a.fall && !f.grounded && gnd(w, f.x, f.z, f.y) === null && f.y > w.isles[a.fall].y + .5) { // on the way down to the floor below: out past the edge, then back in under it
    const A = w.isles[a.fall - 1], out = f.y > A.y - 2.2, l = hypot(f.x, f.z) || 1, k = out ? hypot(f.x, f.z) < A.r + .9 ? 1 : 0 : -1; o.mx = f.x / l * k; o.mz = f.z / l * k; return o;
  }
  if (gnd(w, f.x, f.z, f.y) === null || f.y < (w.tall ? 0 : I.y) - .4) { // get back to the island
    o.mx = inX; o.mz = inZ; const vy = f.vy; if ((w.tall || f.sky) && f.air) o.hold = 1;
    if (f.jumps || f.leap) a.save = undefined; else a.save ??= rnd() < (RULES.save.bots[f.bot] ?? .3); // not every computer fighter keeps their head
    if (f.st === 'free' && vy < -2 && f.y < I.y + 1.5 && (f.jumps > 0 || vy < -5) && (f.jumps || f.leap || a.save)) o.jump = 1; a.drop = null; return o;
  }
  if (f.bot === 'still') { if (m < 6 && I.r) { o.mx = inX * .5; o.mz = inZ * .5; } return o; }
  a.wait -= DT; a.guardT -= DT;
  const walk = (x, z, pad) => { // straight there, but round the Ring's hole and over a stone step if one blocks the way
    let ax = x - f.x, az = z - f.z; const q = hypot(ax, az) || 1; ax /= q; az /= q;
    if (I.core) { // round the core, or in and out by a doorway
      const cf = axis(f), ct = hypot(x, z), inF = cf < 3, inT = ct < 3, turn = (s, r) => { ax = f.z / cf * s; az = -f.x / cf * s; const k = (r - cf) * .3; ax += f.x / cf * k; az += f.z / cf * k; }, th = atan2(f.x, f.z), gap = I.doors.map(d => wrap(d - (inF ? atan2(x, z) : th))).reduce((p, c) => abs(c) < abs(p) ? c : p);
      if (inF !== inT) { const door = inF ? atan2(x, z) + gap : th + gap, off = wrap(door - th), go = (r, d = door) => { ax = sin(d) * r - f.x; az = cos(d) * r - f.z; const l = hypot(ax, az) || 1; ax /= l; az /= l; }; if (inF) go(abs(off) < .3 && cf > 1.6 ? 4.6 : 2.1); else if (abs(off) > .25) turn(Math.sign(off), 4.4); else go(2); }
      else if (!inF) { const k = max(0, min(q, -(f.x * ax + f.z * az))); if (hypot(f.x + ax * k, f.z + az * k) < 3.5) turn(Math.sign(wrap(atan2(x, z) - th)) || 1, 4.6); }
    }
    if (I.hole) { const cx = f.x - I.x, cz = f.z - I.z, c = hypot(cx, cz) || 1, t = max(0, min(q, -(cx * ax + cz * az))); if (hypot(cx + ax * t, cz + az * t) < I.hole + 1) { const s = cx * az - cz * ax > 0 ? 1 : -1; ax = -cz / c * s; az = cx / c * s; const fix = (7 - c) * .25; ax += cx / c * fix; az += cz / c * fix; } }
    o.mx = ax; o.mz = az; a.stuck = f.grounded && f.st === 'free' && hypot(f.vx, f.vz) < 2 ? (a.stuck || 0) + DT : 0; if (a.stuck > .3) { o.jump = 1; a.stuck = 0; } if (!pad && m < 1.4 && I.plats.length < 9) { o.mx += inX; o.mz += inZ; }
  };
  if (a.post && I.state !== 'warn' && f.st === 'free' && f.grounded) { // on the way to a fight of their own
    const p = a.post, k = w.isles.indexOf(I), who = p.who !== undefined && w.f[p.who]; if (who && who.st !== 'dead') { p.x = who.x; p.z = who.z; }
    if (k === p.isle) { if (hypot(p.x - f.x, p.z - f.z) < 2.6) { a.post = null; a.stay = max(SPREAD.settle, w.opening ? OPENING - w.t : 0); } else { walk(p.x, p.z); return o; } }
    else { const way = w.pads.length && hop(w, k, p.isle); if (way === 'drop') { const b = atan2(f.x, f.z); walk(sin(b) * (I.r + 1.2), cos(b) * (I.r + 1.2), true); return o; } if (way) { a.pad = way.id; walk(way.x, way.z, true); return o; } a.post = null; }
  }
  // Leave a falling island, or go where the fight is.
  if (w.pads.length) {
    a.stay = (a.stay || 0) - DT; if (w.tall && a.lurk > 0) { a.lurk -= DT; const c = room(w, f); if (c && f.st === 'free' && f.hid && !w.f.some(x => isEnemy(f, x) && abs(x.y - f.y) < 3 && horiz(x, f) < 4.2)) { const b = c.doors[a.side > 0 ? 0 : 1] + .95, gx = sin(b) * 2.1 - f.x, gz = cos(b) * 2.1 - f.z; if (hypot(gx, gz) > .4) { o.mx = gx; o.mz = gz; } return o; } } // lie in wait beside a doorway
    const here = w.f.some(x => isEnemy(f, x) && x.y > (w.tall ? 0 : I.y) - 2 && (w.tall || x.y < I.y + 12) && isleAt(w, x.x, x.z, x.y) === I && (!w.tall || seen(w, f, x) && abs(x.y - I.y) < 5) && margin(I, x.x, x.z) > -2), flee = I.state === 'warn' && I.t < (a.nerve ||= 6 + rnd() * 7);
    if (I.state !== 'warn') a.nerve = 0;
    if (w.tall && w.full && w.phase < 3) { a.trip = (a.trip ?? 6 + rnd() * 12) - DT; if (a.trip < -5) a.trip = 9 + rnd() * 12; } // in The Spire they move on now and then, so the fight travels up and down the tower
    let hold = false; if (w.tour && w.tall && !here && f.st === 'free' && f.grounded) { // on a tour stop everybody makes for the home floor, waits there a while, then goes to look for whoever stayed away
      const H = w.tour.floor, k = w.isles.indexOf(I); a.home = k === H ? (a.home ?? 8) - DT : 8; if (k === H && a.home > 0) hold = true;
      else { const t = w.f.filter(x => isEnemy(f, x) && x.st !== 'dead').map(x => w.isles.indexOf(isleAt(w, x.x, x.z, x.y))).filter(q => q !== k)[0], way = hop(w, k, k === H ? t ?? k : H); a.lurk = 0; if (way === 'drop') { if (!a.drop) { const b = atan2(f.x, f.z); a.drop = [sin(b) * (I.r + 1.2), cos(b) * (I.r + 1.2)]; a.fall = k + 1; } walk(...a.drop, true); return o; } a.drop = null; if (way) { a.last = way.from; a.pad = way.id; walk(way.x, way.z, true); return o; } }
    } else if (here) a.home = 8;
    if ((flee || !here && a.stay < 0 && !hold || a.trip < 0) && f.st === 'free' && f.grounded) {
      let p = w.pads[a.pad]; if (!p || w.isles[p.from] !== I || !padOn(w, p)) { const crowd = k => w.f.filter(x => isEnemy(f, x) && on(w, w.isles[k], x) && seen(w, f, x)).length, mates = k => w.f.filter(x => x !== f && x.team === f.team && x.st !== 'dead' && on(w, w.isles[k], x)).length, cost = q => hypot(q.x - f.x, q.z - f.z) * (flee ? 1 : .4) - (flee ? 0 : min(4, crowd(q.to)) * 2 + mates(q.to) * 3) + (w.few ? flee ? 0 : heads(w, q.to) >= SPREAD.best ? 30 : 0 : crowd(q.to) > (w.melee ? 4 : 7) ? 8 : 0) + (w.tall ? (a.last === q.to ? 6 : 0) + rnd() * 6 - (w.isles[q.to].r < 5 && !flee ? rnd() * (q.to === 5 ? 40 : 16) : 0) - (q.kind === 'sky' ? 6 : 0) : 0); if (w.tall && I.r > 5 && w.isles[w.isles.indexOf(I) + 1].state === 'safe' && I.y > 0 && rnd() < .35 + .15 * crowd(I.y > 9 ? 1 : 2)) { const b = atan2(f.x, f.z); a.drop = [sin(b) * (I.r + 1.2), cos(b) * (I.r + 1.2)]; a.stay = 3 + rnd() * 3; } p = w.pads.filter(q => w.isles[q.from] === I && padOn(w, q)).map(q => [cost(q), q]).sort((x, y) => x[0] - y[0])[0]?.[1]; a.pad = p ? p.id : -1; }
      if (a.drop && w.isles[w.isles.indexOf(I) + 1]?.state === 'safe') { walk(...a.drop, true); return o; } a.drop = null;
      if (p) { a.last = p.from; walk(p.x, p.z, true); return o; }
    } else if (here && !flee && !(a.trip < 0)) { a.pad = -1; a.drop = null; }
    if (a.drop) { if (f.grounded && f.st === 'free' && !here && w.isles[w.isles.indexOf(I) + 1]?.state === 'safe') { walk(...a.drop, true); return o; } a.drop = null; }
  }
  let e = null, bd = 99;
  for (const x of w.f) if (isEnemy(f, x) && (!w.pads.length || hypot(x.x - f.x, x.z - f.z) < 24) && (!w.tall && abs(x.y - f.y) < 12 || w.tall && abs(x.y - f.y) < 4 && seen(w, f, x))) { const others = w.f.filter(q => q !== f && q.bot && q.ai.on === x.id).length, d = horiz(x, f) + (w.melee ? (rivalOf(w, x) === f.id ? -5 : rivalOf(w, x) >= 0 ? 7 : 0) + (others > 1 ? 9 : others * 3) + (w.full && w.phase < SPREAD.until && x.mob >= SPREAD.best && horiz(x, f) > 3 ? 7 : 0) + (a.on === x.id ? -3 : 0) : others * 3 + (a.on === x.id ? -1.5 : 0)) + (x.y < -.5 ? 6 : 0); if (d < bd) { bd = d; e = x; } }
  if (!e) return o; a.on = o.target = e.id; let queue = w.melee && !(a.turn && a.turnOn === e.id); if (f.weak) { const L = w.f.filter(q => q.weak && q.st !== 'dead' && !q.outT && q.ai.on === e.id && horiz(q, e) < 9 && abs(q.y - e.y) < 3), n = L.length, k = L.indexOf(f), T = f.mild < 1 ? 1 : WEAK.turns, at = Math.floor(w.t / WEAK.turn) * T; if (n > T && k >= 0) { a.spot = k; queue = (k - at % n + n) % n >= T; } } if (queue) a.wait = max(a.wait, .6);
  const dx = e.x - f.x, dz = e.z - f.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, reach = f.weapon === 'gun' ? 2 : comboOf(f, f.weapon)[0].reach;

  if (w.tall && walled(w, f, e) && ['free', 'charge', 'guard'].includes(f.st)) { if (f.grounded) walk(e.x, e.z); return o; }

  if (w.moves) {
    if (f.ripT > w.t) { o.guard = 1; if (f.ripT < w.t + BLOCK.answer - .14) o.light = 1; return o; } // countered: strike back
    if (f.st === 'guard' && f.store >= 100) { const n = w.f.filter(x => isEnemy(f, x) && x.grounded && abs(x.y - f.y) < 1.2 && horiz(x, f) < 2.3).length; if (n) { a.nova ??= rnd() < L.burst ? w.t + .15 + rnd() * .35 : 1e9; o.guard = 1; if (w.t > a.nova) { o.light = 1; a.nova = null; } if (a.nova !== 1e9) return o; } } else a.nova = null;
    if (a.snatch) { if (w.t > a.snatch + .3 || f.st !== 'free' && f.st !== 'guard') a.snatch = 0; else { o.guard = 1; if (f.st === 'guard' && f.t > .04) o.light = 1; return o; } }
    const cue = a.cue; if (cue) { if (w.t > cue + .3 || f.st !== 'free' && f.st !== 'guard') a.cue = 0; else { o.guard = w.t >= cue ? 1 : 0; return o; } } // waiting to time a block
    for (const x of w.f) if (isEnemy(f, x) && x.st === 'attack' && x.move && f.st === 'free' && f.grounded && horiz(x, f) < x.move.reach + .8 && w.t > f.parryCd) {
      const key = x.id + ':' + Math.round((w.t - x.t) * 30), left = x.move.s / w.tune.atk - x.t; if (a.timed === key || x.kind === 'light' || BLOCK.beats.includes(x.kind) || left < .1) continue; a.timed = key;
      if (rnd() < L.counter) { a.seen = key; a.cue = w.t + left - .12; return o; }
    }
  }

  // Read incoming attacks once each: block combos, dodge heavies and Limit Breaks.
  for (const x of w.f) if (isEnemy(f, x) && ['attack', 'limit', 'dive'].includes(x.st) && horiz(x, f) < (x.st === 'limit' ? 5 : (x.move?.reach || 2) + .8) && x.t > (x.kind === 'light' ? 0 : L.react)) {
    const key = x.id + ':' + Math.round((w.t - x.t) * 30); if (a.seen === key) continue; a.seen = key; const p = rnd();
    if (x.kind !== 'light' && p < L.dodge && f.dodgeCd <= 0) a.roll = { t: .25, x: m < 3 ? inX : -uz * a.side, z: m < 3 ? inZ : ux * a.side };
    else if (x.kind !== 'limit' && p < L.block * (x.kind === 'light' ? .45 : 1)) a.guardT = .35 + rnd() * .5;
  }
  if (a.roll) { a.roll.t -= DT; o.guard = 1; if (f.st === 'guard' && f.t > .03) { o.mx = a.roll.x; o.mz = a.roll.z; } if (a.roll.t <= 0 || f.st === 'dodge') a.roll = null; return o; }
  if (a.guardT > 0 && f.guard > 20) { o.guard = 1; if (a.guardT < .05) a.wait = 0; return o; }

  if (f.st === 'attack' && ['trip', 'spike', 'burst', 'sign', 'grab'].includes(f.kind)) return o; if (f.st === 'hold' || f.st === 'toss' || f.st === 'chase') { [o.mx, o.mz] = out(e); return o; }
  if (f.chaseT > 0 && !w.stage && !w.tour && !gentle(w, w.f[f.chase]) && !queue && rnd() < CHASE.bots[f.bot] * DT * 1.8 && chaseTo(w, f)) { a.chase = 1; o.jump = 1; return o; }
  // Mid-combo: keep tapping to plan, sometimes swap in a heavy, and aim the last hit off the island.
  if (f.st === 'attack') {
    if (f.kind === 'fin' || f.kind === 'heavy' || f.kind === 'max') { if (!a.up || f.kind === 'max') [o.mx, o.mz] = out(e); }
    else if (f.hit.size || f.set === 'air') { if (f.t > f.move.s + f.move.a && f.buf === '') { if (e.st === 'guard' && f.idx >= 1 && f.grounded) o.heavy = 1; else if (f.idx + 1 < a.plan) o.light = 1; else if (a.end && f.grounded) { o.heavy = 1; a.end = 0; } } }
    return o;
  }
  if (f.st === 'limit') { [o.mx, o.mz] = out(e); return o; }
  if (f.st === 'charge') { // walk in, wait for the bar, let go when the rival is in reach; settle for the heavy if they come too close too soon
    const m = kitOf(f, 'max', UNLEASH[f.weapon]), hits = m.bolt ? 6 : m.far ? 4.6 : m.reach + m.lunge * (m.s + m.a) * .7; o.mx = ux * .8; o.mz = uz * .8;
    o.charge = f.full ? d > hits || e.inv > .2 || f.ct < a.let ? 1 : 0 : d < 1.6 && a.let > 1.15 && f.ct > .3 ? 0 : 1; return o;
  }
  if (f.st === 'free' && f.grounded && L.charge && a.wait <= .5 && d > (e.st === 'guard' || e.stun > .8 && e.st === 'stun' ? 0 : 2.4) && d < 6 && e.y > -.5 && m > 1 && f.noAtk <= 0 && rnd() < L.charge * DT * (e.st === 'guard' ? 5 : 1)) { a.let = .95 + rnd() * .45; a.wait = L.wait[1]; o.charge = 1; return o; }
  if (f.air && !f.grounded && f.vy < 0 && f.st === 'free') { // drifting down after a boost: glide at a rival and start a combo
    o.hold = a.glide && f.glideT > 0; o.mx = ux * min(1, d / 2); o.mz = uz * min(1, d / 2); if (m < 1.8) { o.mx += inX; o.mz += inZ; }
    if (d < 2.4 && abs(e.y - f.y) < 2.6 && f.noAtk <= 0 && e.inv <= 0 && !f.airDone) { o.light = 1; a.plan = 5; } return o;
  }
  if (w.moves && !f.grounded && f.st === 'free' && !f.airDone && f.noAtk <= 0 && e.inv <= 0 && !e.grounded && e.y > -1 && d < 2.3 && abs(e.y - f.y) < 1.7 && gnd(w, e.x, e.z, e.y) === null) { a.dunk ??= rnd() < L.spike; if (a.dunk) { o.light = 1; o.mx = -ux; o.mz = -uz; return o; } } else if (f.grounded) a.dunk = null;
  if (soaring(e) && !soaring(f)) { if (f.grounded && f.st === 'free' && d < 2.8 && e.y - f.y > .9 && f.noAtk <= 0 && !queue && rnd() < .05) { o.jump = 1; o.mx = ux; o.mz = uz; return o; } if (!f.grounded && f.st === 'free' && !f.airDone && f.noAtk <= 0 && e.inv <= 0 && d < 2.3 && abs(e.y - f.y) < 1.6) { o.light = 1; a.plan = 5; return o; } }
  if (!f.grounded && f.st === 'free' && e.juggle === f.id && d < 2.4 && abs(e.y - f.y) < 1.8) { o.light = 1; a.plan = 5; return o; }
  if (a.up && e.juggle === f.id && f.grounded && d < 3 && f.st === 'free') { o.jump = 1; o.mx = ux; o.mz = uz; return o; }

  if (f.grounded && f.st === 'free') for (const q of w.f) if (q.tideT > 0 && isEnemy(f, q)) { // a wave is coming, or the floor begins to turn: some jump
    const K = SPIRIT.tide[q.bst], x = f.x - q.bx, z = f.z - q.bz, on = x * sin(q.byaw) + z * cos(q.byaw); if ((q.bst === 'swell' || q.bst === 'surge') && abs(x * cos(q.byaw) - z * sin(q.byaw)) < K.wide + .4 && on > waveAt(K, q.bu) && on - waveAt(K, q.bu) < 3.2 && rnd() < L.sign * .5) { o.jump = 1; return o; }
    if (q.bst === 'storm' && !q.bstep && q.well && hypot(f.x - q.well[0], f.z - q.well[2]) < 2.2 && rnd() < L.sign * .4) { o.jump = 1; o.mx = ux; o.mz = uz; return o; } }
  if (f.spirit && f.gauge < 100 && !queue && f.st === 'free' && f.noAtk <= 0 && d < 5 && canCall(w, f) && rnd() < .04) { o.sign = 1; return o; }
  if (f.grounded && f.st === 'free') for (const q of w.f) if (q.genieT > 0 && q.bst === 'fist' && q.bon === f.id && isEnemy(f, q)) { const K = wishOf(q); if (q.bu > K.lock && q.bu < K.at - .04 && rnd() < L.sign * .10) { dodge(w, f, uz * a.side, -ux * a.side); return o; } } // the fist is on its way
  if (f.genieT > 0 && f.bst === 'heel' && !queue && f.st === 'free' && f.grounded && d < 9 && e.inv <= 0) { if (d < 4 && rnd() < .14) { o.jump = 1; return o; } if (!(f.shieldT > 0) && f.dmg > 45 && rnd() < .012) { o.guard = 1; return o; } if (d > 1.6 && rnd() < .16) { o.light = 1; return o; } }
  if (pet(f) && f.st === 'free' && f.grounded && d < 9) { // the lion does the work: stay out of reach, and send it in
const k = d < 3.2 ? 1 : d < 5 ? .5 : 0; o.mx = -ux * k + uz * a.side * .7; o.mz = -uz * k - ux * a.side * .7; if (m < 2.6) { o.mx += inX * 1.5; o.mz += inZ * 1.5; }
    if (!(f.genieT > 0) && f.bst === 'heel' && !queue && e.inv <= 0 && rnd() < .12) { if (e.st === 'stun' || e.st === 'guard' || rnd() < .35) { if (rnd() < .4) o.charge = 1; else o.heavy = 1; } else o.light = 1; } else if ((f.bst === 'crouch' || f.bst === 'draw') && f.bheld) { if (f.bu < SPIRIT.beast.pounce.full + .1) o.charge = 1; } else if ((f.bst === 'claw' || f.bst === 'lash') && f.bq < 3 && rnd() < .15) o.light = 1; return o;
  }
  if (f.sign && f.signT <= 0 && f.gauge < 100 && !queue && f.st === 'free' && f.grounded && f.noAtk <= 0 && e.inv <= 0 && e.grounded && abs(e.y - f.y) < 1 && d > SIGNS[f.sign].near && d < SIGNS[f.sign].far && m > (f.sign === 'dash' ? 1.5 : .6) && rnd() < L.sign * (e.st === 'guard' ? 2 : 1)) { o.sign = 1; o.mx = ux; o.mz = uz; a.wait = L.wait[0]; if (f.sign === 'pull') a.wait = 0; return o; }
  if (f.far && f.shots > 0 && f.st === 'free' && d < 5 && m > 1.6 && abs(e.y - f.y) < 3) { o.mx = -ux * .8; o.mz = -uz * .8; if (e.inv <= 0 && rnd() < .05) { o.light = 1; o.mx = ux * .2; o.mz = uz * .2; } return o; } // keeps away while there is something left to throw
  if (f.shots > 0 && !queue && f.st === 'free' && f.noAtk <= 0 && e.inv <= 0 && d < 9 && d > .8 && abs(e.y - f.y) < 3 && e.iceT <= 0 && rnd() < .045) { o.light = 1; o.mx = ux * .4; o.mz = uz * .4; return o; }
  // Go for a weapon or power-up when nobody is close.
  let goal = null; for (const i of w.items) if (!f.weak && i.wait < 1.2 && (i.type === 'orb' && !theirs(w, f, i) && !f.slot && !f.shots && !(f.fistT > 0) && !pet(f) || i.type === 'power' && wants(f, i.kind) && !(i.kind === 'repair' && f.dmg < 25) || i.type === 'weapon' && !f.boss && !(f.fistT > 0) && !pet(f) && i.not !== f.id && (f.weapon === 'none' || f.uses <= RULES.worn && d > 4 && (i.uses || RULES.uses) > f.uses + 5)) && on(w, I, i)) { const q = hypot(i.x - f.x, i.z - f.z); if (q < d + 1.5 && q < 9 && (!goal || q < goal.q)) goal = { i, q }; }
  if (goal && (d > 2.6 || goal.q < 2)) { if (goal.i.type !== 'weapon' || f.weapon === 'none' || goal.q > .6) walk(goal.i.x, goal.i.z); if (goal.i.y > f.y + .5 && goal.q < 3 && f.grounded) o.jump = 1; return o; }

  if (queue && f.st === 'free' && f.grounded) { // not my turn: wait in front of them, in plain sight, a step back
    const b = e.yaw + (a.spot % 2 ? -1 : 1) * (.45 + (a.spot >> 1) * .6), gx = e.x + sin(b) * CROWD.ring - f.x, gz = e.z + cos(b) * CROWD.ring - f.z, g = hypot(gx, gz) || 1, k = min(.75, g * .5); if (g > .6) { o.mx = gx / g * k; o.mz = gz / g * k; } else f.yaw += wrap(atan2(dx, dz) - f.yaw) * .2; if (d < 2.6) { o.mx -= ux * .9; o.mz -= uz * .9; } if (m < 1.8) { o.mx += inX * 1.4; o.mz += inZ * 1.4; } return o;
  }
  const crowd = w.f.some(q => q !== f && q.bot && q.team === f.team && q.ai.on === e.id && horiz(q, e) < d);
  const want = crowd ? 4 : a.wait > .3 ? 3.2 : reach * .7;
  if (d > want + .3) { if (I.hole || I.core) walk(e.x, e.z); else { o.mx = ux; o.mz = uz; } } else if (d < want - .8) { o.mx = -ux * .7; o.mz = -uz * .7; }
  if (a.wait > .15 && d < 6) { o.mx += -uz * a.side * .6; o.mz += ux * a.side * .6; if (rnd() < .006) a.side *= -1; }
  if (m < (I.hx ? 1.2 : 1.8)) { o.mx += inX * 1.4; o.mz += inZ * 1.4; }
  if (e.y > f.y + .7 && d < 4 && f.grounded && rnd() < .06) o.jump = 1;
  if (a.wait <= 0 && f.st === 'free' && f.noAtk <= 0 && e.inv <= 0) {
    if (f.gauge >= 100 && d < 4.5 && f.grounded && rnd() < .05 * f.zeal) { o.limit = 1; o.mx = ux; o.mz = uz; return o; }
    if (w.moves && RUSH[f.weapon] && f.grounded && d > PULL.far + .2 && d < 4 && m > 1 && e.grounded && e.y < f.y + .5 && hypot(f.vx, f.vz) > w.tune.run * .85 * (f.boss ? BOSS[f.boss].run : 1)) { if (a.dash !== e.id && rnd() < L.rush) { o.light = 1; o.mx = ux; o.mz = uz; a.plan = 5; a.end = 0; a.up = false; a.wait = L.wait[0] + rnd() * (L.wait[1] - L.wait[0]); a.dash = -1; return o; } a.dash = e.id; } else if (d > 4.5 || d < 2) a.dash = -1;
    if (w.moves && f.grounded && e.grounded && d < PULL.trip - .4 && e.tripT <= w.t && (e.st === 'guard' ? rnd() < L.low * .5 : d < reach + .4 && rnd() < L.low * .15)) { o.light = 1; o.mx = -ux; o.mz = -uz; a.wait = L.wait[0] * .5; return o; }
    if (w.moves && !w.stage && d < GRAB.reach + .5 && f.grounded && e.grounded && !(e.noGrab > w.t) && rnd() < L.grab * (e.st === 'guard' ? 1 : .12)) { a.snatch = w.t; o.guard = 1; o.mx = o.mz = 0; a.wait = L.wait[0] + rnd() * (L.wait[1] - L.wait[0]); return o; }
    if (d < reach + .4) {
      const x = rnd(); o.mx = ux; o.mz = uz; a.plan = 3; while (a.plan < 5 && rnd() < L.follow) a.plan++; a.up = rnd() < .2; a.end = a.plan < 5 && rnd() < L.heavy * 1.5;
      if (e.st === 'guard' ? x < .7 : x < L.heavy * .6) o.heavy = 1; else if (x > .93 && f.grounded) o.jump = 1; else o.light = 1;
      if (!o.jump) a.wait = L.wait[0] + rnd() * (L.wait[1] - L.wait[0]);
    } else if (f.weapon === 'gun' && d < 5.5 && rnd() < .12) { if (rnd() < .15) o.heavy = 1; else { o.light = 1; a.plan = 5; } o.mx = ux; o.mz = uz; a.wait = L.wait[1]; }
  }
  return o;
}
