// What All-access costs, in US dollars, by the country somebody pays from [owner, Dec 30, 2026]. Never by the flag they play for. The payment company decides the country in the end; this only shows it beforehand.
export const BASE = 'brawler';
export const FULL = 899, ELSE = 499;
export const PRICE = {
  899: 'us ca gb ie fr de nl be lu at ch li mc se no dk fi is au nz ae qa sa kw sg il',
  699: 'jp kr tw hk mo es it pt gr pl cz sk si hu hr ee lv lt mt cy ro bg ad sm va',
  399: 'eg ma dz tn ly jo lb iq ye ps id ph vn kh la mm tl',
  299: 'ng gh ke ug tz rw bi et er dj so sd ss sn ml bf ne td cm cf ga gq cg cd ao zm zw mw mz mg km mu sc na bw ls sz bj tg ci gm gn gw sl lr cv st mr in pk bd lk np bt mv af',
};
/* Paddle doesn't sell in these countries. */
export const NOT = 'af aq by cd cf cu cs ht ir kp ly ml mm ni ru so ss sd sy ve ye zw'.split(' '), sold = c => !NOT.includes(c);
const AT = Object.fromEntries(Object.entries(PRICE).flatMap(([p, l]) => l.split(' ').map(c => [c, +p])));
export const priceIn = c => AT[c] || ELSE, dollars = p => '$' + (p / 100).toFixed(2), less = p => Math.floor((1 - p / FULL) * 100); // rounded down, so it never promises more than it gives
