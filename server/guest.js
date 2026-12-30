// What a phone says about its own player, checked against what the game really has. A made-up name would reach everyone else's phone and leave them unable to start.
import { LIST } from '../site/flags-data.js'; import { read } from '../site/maker.js'; import { ROSTER } from '../site/roster.js'; import { cleanName } from '../site/names.js'; import { SETS } from '../site/treasures.js';
export const HEROES = ['tarn', 'sable', 'rook', 'juno'], FITS = ['marshal', 'silk', 'iron', 'ring', 'ninja', 'titan', 'gold']; // the outfits a player can own (tests/guest.mjs holds them against the shop)
const LAND = new Set(LIST.map(l => l[0])), LOOK = new Set([...HEROES, ...Object.keys(ROSTER)]), FIT = new Set(FITS), PRIZE = new Set(Object.values(SETS).map(s => s.prize.key)), one = (v, set, or = '') => typeof v === 'string' && set.has(v) ? v : or;
/* Another fighter while they wait: who they play as and what that fighter wears, never the country or the name. */
export const change = m => { const { look, fit, cape, prize } = guest(m); return { look, fit, cape, prize }; };
export const guest = m => ({ flag: one(m.flag, LAND, 'us'), look: typeof m.look === 'string' && (LOOK.has(m.look) || read(m.look)) ? m.look : '', fit: one(m.fit, FIT), cape: m.cape ? 1 : 0, prize: one(m.prize, PRIZE), name: cleanName(m.name) });
