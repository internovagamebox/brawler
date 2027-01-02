// What the two passes cost, in US dollars, by the country somebody pays from [owner, Dec 30, 2026]. Never by the flag they play for. The payment company decides the country in the end; this only shows it beforehand.
export const BASE = 'brawler';
export const FULL = 899, ELSE = 499;
export const PRICE = {
  899: 'us ca gb ie fr de nl be lu at ch li mc se no dk fi is au nz ae qa sa kw sg il',
  699: 'jp kr tw hk mo es it pt gr pl cz sk si hu hr ee lv lt mt cy ro bg ad sm va',
  399: 'eg ma dz tn ly jo lb iq ye ps id ph vn kh la mm tl',
  299: 'ng gh ke ug tz rw bi et er dj so sd ss sn ml bf ne td cm cf ga gq cg cd ao zm zw mw mz mg km mu sc na bw ls sz bj tg ci gm gn gw sl lr cv st mr in pk bd lk np bt mv af',
};
/* A company in the USA may not sell in these countries. */
export const NOT = 'cu ir kp sy'.split(' '), sold = c => !NOT.includes(c);
const AT = Object.fromEntries(Object.entries(PRICE).flatMap(([p, l]) => l.split(' ').map(c => [c, +p])));
export const priceIn = c => AT[c] || ELSE, dollars = p => '$' + (p / 100).toFixed(2), less = (p, full = FULL) => Math.floor((1 - p / full) * 100); // rounded down, so it never promises more than it gives
/* The Champion Pass [owner, Jan 2, 2027: two levels, $8.99 and $24.99], by what the World Tour Pass costs in that country. Whoever has the first pays only the difference. */
const CHAMP = { 899: 2499, 699: 1899, 499: 1399, 399: 1099, 299: 799 };
export const champIn = c => CHAMP[priceIn(c)], upIn = c => champIn(c) - priceIn(c), CHAMPFULL = CHAMP[FULL];
/* Coin packs, in US cents, by what the World Tour Pass costs in that country [owner, Jan 1, 2027]. Bigger packs give more for the money, and the page says how much each really costs. */
export const PACKS = [[600, 'A hammer and a ninja colour'], [1700, 'An outfit and a stun gun'], [4000, 'Night Blade and an outfit']];
const COST = { 899: [199, 499, 999], 699: [179, 399, 799], 499: [149, 299, 599], 399: [129, 249, 499], 299: [99, 199, 399] };
export const packFull = n => COST[FULL][PACKS.findIndex(p => p[0] === n)], packIn = (n, c) => COST[priceIn(c)][PACKS.findIndex(p => p[0] === n)];
