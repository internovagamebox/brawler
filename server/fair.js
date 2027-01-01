// A phone awards its own World Tour coins, so it can be made to say anything. What is new in a save is held against what the game can really give, and the rest is left out:
// no win bigger than the best a stop pays, nothing for less than its price, no prize that is not one, and no test coins once the shop takes real money.
// This does not make won coins certain: a changed phone can still claim wins it never had. That only dresses up its own player. Coins and All-access paid for with money (buy.js), fights and the ranking (arena.js) never take a phone's word.
import { ITEMS } from '../site/wallet.js'; import { ROSTER } from '../site/roster.js'; import { STOPS, reward } from '../site/tour.js';
export const BEST = Math.max(...STOPS.map((_, n) => reward(n, 3, false, true).total)), TEST = 500;
/* save: tidied already (saves.js). was: what the account has, which is never judged again, so a new price can't take away what somebody bought. */
export function fair(save, was, real = false) {
  const have = new Set((was?.log || []).map(e => e.id)), all = [...(was?.log || []), ...save.log], champ = all.some(e => e.id === 'champion'); let gift = all.some(e => e.gift && have.has(e.id));
  return { ...save, log: save.log.filter(e => {
    if (have.has(e.id)) return true; const I = Object.hasOwn(ITEMS, e.item || '') ? ITEMS[e.item] : null, paid = -(e.won + e.bought);
    if (e.kind === 'won') return !e.item && !e.bought && e.won > 0 && e.won <= BEST; if (e.kind === 'test') return !real && !e.item && !e.bought && e.won > 0 && e.won <= TEST;
    if (e.won > 0) return false; if (e.kind === 'prize') return !paid && (!e.item || e.n === 1 && (e.item === 'crew' || Object.hasOwn(ROSTER, e.item) && !I));
    if (e.kind === 'used') return !paid && e.item === 'life' && e.n === -1; if (!I || I.gift || e.n !== 1) return false; if (e.gift) { if (!I.hero || !champ || gift) return false; return gift = true; } return paid >= I.price;
  }) };
}
