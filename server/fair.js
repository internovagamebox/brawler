// A phone awards its own World Tour coins, so it can be made to say anything. What is new in a save is held against what the game can really give, and the rest is left out:
// no win bigger than the best a stop pays, nothing for less than its price, no prize that is not one, and no test coins once the shop takes real money.
// This does not make won coins certain: a changed phone can still claim wins it never had. That only dresses up its own player. Coins and passes paid for with money (buy.js), fights and the ranking (arena.js) never take a phone's word.
import { ITEMS, PAIR, PAY, dayOf } from '../site/wallet.js'; import { ROSTER } from '../site/roster.js'; import { STOPS, reward } from '../site/tour.js';
export const BEST = Math.max(...STOPS.map((_, n) => reward(n, 3, false, true).total)), TEST = 500;
/* save: tidied already (saves.js). was: what the account has, which is never judged again, so a new price can't take away what somebody bought. */
export function fair(save, was, real = false, now = Date.now()) {
  const days = {}; for (const e of was?.log || []) { const d = /^fight-(\d{8})-/.exec(e.id)?.[1]; if (d) days[d] = (days[d] || 0) + e.won; }
  const have = new Set((was?.log || []).map(e => e.id)), all = [...(was?.log || []), ...save.log], champ = all.some(e => e.id === 'champion'); let gift = all.some(e => e.gift && have.has(e.id));
  return { ...save, log: save.log.filter(e => {
    if (have.has(e.id)) return true; const I = Object.hasOwn(ITEMS, e.item || '') ? ITEMS[e.item] : null, paid = -(e.won + e.bought);
    if (e.kind === 'won' && e.id.startsWith('fight-')) { const d = /^fight-(\d{8})-(first|\w{6,10})$/.exec(e.id)?.[1]; if (!d || e.item || e.bought || !(e.won > 0) || e.won > (e.id.endsWith('-first') ? PAY.first : PAY.win) || +d > dayOf(now + 864e5) || (days[d] || 0) + e.won > PAY.most) return false; days[d] = (days[d] || 0) + e.won; return true; } // no more in one day than a day gives, on all their phones together
    if (e.kind === 'won') return !e.item && !e.bought && e.won > 0 && e.won <= BEST; if (e.kind === 'test') return !real && !e.item && !e.bought && e.won > 0 && e.won <= TEST;
    if (e.won > 0) return false; if (e.id === 'pass-hero') return e.kind === 'prize' && !paid && e.n === 0 && PAIR.includes(e.item); /* only a choice: it is worth nothing without the pass, and that is never a phone's word */ if (e.kind === 'prize') return !paid && (!e.item || e.n === 1 && (e.item === 'crew' || Object.hasOwn(ROSTER, e.item) && !I));
    if (e.kind === 'used') return !paid && e.item === 'life' && e.n === -1; if (!I || I.gift || I.top || I.pass === 2 || e.n !== 1) return false; if (e.gift) { if (!I.hero || I.night || !champ || gift) return false; return gift = true; } return paid >= (I.was || I.price); /* was: what it cost before, so nobody who bought it then, without an account, loses it on signing in */
  }) };
}
