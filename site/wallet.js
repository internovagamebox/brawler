// Coins, and what they have bought. One list of entries is the only record; the balance is always worked out from it.
// Coins you win and coins you buy share one balance but are counted apart, so real payments can be added without changing the shop.
// The list is kept on this phone, and in the player's account if they signed in (account.js, saves.js). Before coins are sold, the server must award and spend
// them itself and send the list back, because a phone can be made to say anything.
import { ROSTER } from './roster.js'; import { FRESH } from './rooms.js'; import { past } from './saves.js'; import { GRAND, all, wearable } from './treasures.js'; import { NINJAS, INKS } from './maker.js';
export const ITEMS = { // [TEST] prices are first guesses
  me: { name: 'Ninja', hero: 1, free: 1, price: 0, about: 'Hood, mask and sword, red to start with.' }, // everyone's own, free, in red; the other colours are sold [owner, Jan 2, 2027]
  tarn: { name: 'Tarn', hero: 1, free: 1, price: 900, about: 'Good at everything, in a long blue coat.' },
  sable: { name: 'Sable', hero: 1, free: 1, price: 900, about: 'Light and quick, with the longest combos.' },
  rook: { name: 'Rook', hero: 1, price: 900, about: 'Slow, heavy punches from under the hood.' },
  juno: { name: 'Juno', hero: 1, price: 900, about: 'Fights with kicks that reach far.' },
  ninja: { name: 'Night Blade', hero: 1, night: 1, price: 2400, was: 600, about: 'The master ninja, in full armour with twin laser swords. Looks only: no stronger than the rest.' }, // once an outfit; whoever bought that has this [owner, Jan 2, 2027]
  sword: { name: 'Sword', arm: 1, price: 300, about: 'Quick and wide. Starts every stop in your hand. World Tour only: it wears out, and comes back when you lose a heart.' },
  hammer: { name: 'Hammer', arm: 1, price: 400, about: 'Slow and heavy, and sends rivals furthest. World Tour only: it wears out, and comes back when you lose a heart.' },
  gun: { name: 'Stun gun', arm: 1, price: 500, about: 'Fires a short laser that stops rivals in their tracks. World Tour only: it wears out, and comes back when you lose a heart.' },
  laser: { name: 'Laser Sword', arm: 1, price: 1500, about: 'Two blades of pure light, held from the middle. World Tour only: it wears out, and comes back when you lose a heart.' },
  pass: { name: 'World Tour Pass', pass: 1, price: 1, /* [TEST] 1 coin while we test; back to 2000 or the final price before the public launch [owner, Dec 30] */ about: 'Opens stops 2 to 8 of the World Tour, and lets you host rooms for up to 24 players. Flag cape included.' },
  champ: { name: 'Champion Pass', pass: 2, price: 0, about: 'Everything in the World Tour Pass, with Rook, Juno, Night Blade, five outfits and the Gold cape.' }, // only ever for money
  life: { name: 'Extra life', price: 50, about: 'One more heart when you run out. World Tour only.' },
  cape: { name: 'Flag cape', price: 300, about: 'Your country\u2019s flag on every character.' },
  crew: { name: 'Captain\u2019s cape', gift: 1, price: 0, about: 'For players who bring a friend. It is yours when someone new finishes their first online fight after your invitation.' }, // never sold [owner, Dec 31, 2026: a reward for bringing friends]
  regal: { name: 'Gold cape', top: 1, price: 0, about: 'Gold, with a crown. Only with the Champion Pass.' },
  marshal: { name: 'Sky Marshal', fit: 1, price: 1200, was: 600, about: 'A captain\u2019s coat with gold shoulders.' },
  silk: { name: 'Silk Storm', fit: 1, price: 1200, was: 600, about: 'Wide sleeves and a big sash.' },
  iron: { name: 'Iron Fang', fit: 1, price: 1200, was: 600, about: 'Plate armour with spiked shoulders.' },
  ring: { name: 'Ring Champ', fit: 1, price: 1200, was: 600, about: 'A ring jacket and the title belt.' },
  titan: { name: 'Titan Unit', fit: 1, price: 1200, was: 600, about: 'Heavy space armour, sealed from helmet to boots.' },
};
/* What the passes bring besides the World Tour [owner, Jan 2, 2027]. The World Tour Pass: one of these two heroes, your choice. The Champion Pass: all of this, by name, so what comes to the shop later is still sold for coins. Never any strength. */
export const PAIR = ['rook', 'juno'], CHAMP = [...PAIR, 'ninja', 'marshal', 'silk', 'iron', 'ring', 'titan', 'regal'];
/* The ninja's other colours, each bought once. Red is free [owner, Jan 2, 2027]. Not on the shelf: they are the round buttons under the ninja. */
export const INK = 200, inkOf = n => 'ink' + NINJAS[n][0].toLowerCase(); /* letters only: an account's list takes no others */ INKS.forEach(([name], i) => { if (i) ITEMS[inkOf(i)] = { name: name + ' Ninja', ink: i, price: INK, about: 'A new colour for your ninja, yours for good.' }; });
/* What a big Fight pays [owner, Jan 2, 2027]: a little every time, more for the first win of the day, and never more than `most` in a day. The server holds phones to the same (server/fair.js). */
export const PAY = { win: 25, top: 10, done: 5, first: 50, most: 150 };
export const dayOf = t => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const KEY = 'brawler-wallet', KINDS = ['won', 'test'];
export const onPhone = { load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }, deal(d) { try { if (d) localStorage.setItem('brawler-pass', JSON.stringify(d)); return JSON.parse(localStorage.getItem('brawler-pass')); } catch { return d || null; } } };
const good = e => e && typeof e.id === 'string' && Number.isInteger(e.won) && Number.isInteger(e.bought);
export class Wallet {
  constructor(store = onPhone, now = Date.now) {
    this.store = store; this.now = now; this.deal = store.deal?.() || {}; this.open(store.load());
  }
  open(d) {
    d ||= {}; this.log = Array.isArray(d.log) ? d.log.filter(good) : []; this.cape = d.cape === 'crew' || d.cape === 'regal' ? this.owns(d.cape) && d.cape : !!d.cape && this.owns('cape'); this.arm = this.owns(d.arm) && ITEMS[d.arm]?.arm ? d.arm : ''; this.gold = !!d.gold && all(k => this.found(k)); this.back = wearable(d.back, k => this.found(k)) ? d.back : ''; this.fits = {}; for (const k in d.fits) if (ITEMS[d.fits[k]]?.fit && this.owns(d.fits[k])) this.fits[k] = d.fits[k]; this.tour = d.tour && Array.isArray(d.tour.flags) ? d.tour : null; this.hard = d.hard && Array.isArray(d.hard.flags) ? d.hard : null; this.xp = past(d.xp); this.saved = true;
  }
  /* A big Fight is over for this player. Their first few don't count towards how strong they are: those were easier. place: their team's, 1 to 8. */
  fought({ place = 8, kos = 0, dealt = 0 } = {}) { const n = this.xp?.n || 0, s = this.xp?.s ?? 50, now = (8 - Math.max(1, Math.min(8, place || 8))) / 7 * 45 + Math.min(30, kos * 10) + Math.min(25, dealt / 12); this.xp = { n: n + 1, s: n < FRESH ? s : Math.round((s + (now - s) * .25) * 10) / 10 }; this.save(); }
  /* Coins for a big Fight this player saw to its end. place: theirs, 1 is the winner. Says what was paid, and how much of today's is used. */
  earn(place) { const day = dayOf(this.now()), key = `fight-${day}-`, used = () => this.log.reduce((t, e) => t + (e.id.startsWith(key) ? e.won : 0), 0), give = (id, n, why) => { n = Math.min(n, PAY.most - used()); return n > 0 && this.add(key + id, n, 'won', why) ? n : 0; };
    const base = give(this.now().toString(36), place === 1 ? PAY.win : place <= 3 ? PAY.top : PAY.done, 'Fight'), first = place === 1 ? give('first', PAY.first, 'First win of the day') : 0; return { base, first, total: base + first, today: used() }; }
  /* How often this World Tour stop has been won before, for its pay: 0 never, 1 yes, but today's half pay is still there, 2 that is taken too. A new tour starts the map again, not the pay. */
  again(n, hard = false) { const won = this.log.filter(e => e.kind === 'won' && (m => m && !!m[1] === hard && +m[2] === n)(/^tour-(h?)\w*-(\d)-\d+$/.exec(e.id))), day = dayOf(this.now()); return !won.length ? 0 : won.slice(1).some(e => dayOf(e.at) === day) ? 2 : 1; }
  /* The passes are sold for money: then only what the server says counts, never the coins. deal: { cash, country, coins, pass: { on, how, top } } top: the Champion Pass. What a pass lent goes back if its payment does. */
  strike(d) { this.deal = { ...this.deal, ...d }; this.store.deal?.(this.deal); let lost = false; if (this.cape && !this.owns(this.cape === true ? 'cape' : this.cape)) { this.cape = this.owns('cape'); lost = true; } for (const k in this.fits) if (!this.owns(this.fits[k])) { delete this.fits[k]; lost = true; } if (lost) this.save();
    for (const [on, worn, cape] of [[d.pass?.on && !this.cape, 'worn', 'cape'], [d.pass?.top, 'crowned', 'regal']]) if (on && !this.deal[worn]) { this.deal[worn] = 1; this.store.deal?.(this.deal); this.put_on(cape); } }
  save() { this.saved = this.store.save({ v: 1, log: this.log, ...(this.xp ? { xp: this.xp } : {}), cape: this.cape, ...(this.back ? { back: this.back } : {}), ...(this.gold ? { gold: true } : {}), fits: this.fits, arm: this.arm, tour: this.tour, hard: this.hard }) !== false; this.changed?.(); }
  sum(k) { return this.log.reduce((t, e) => t + e[k], 0); }
  get won() { return this.sum('won'); }
  /* Coins paid for with money live on the server, which says how many there were; the list here only holds what was spent of them. Never below none: after a payment was returned, or going from the test shop to the real one. */
  get bought() { return Math.max(0, (this.deal.coins || 0) + this.sum('bought')); }
  get coins() { return this.won + this.bought; }
  has(id) { return this.log.some(e => e.id === id); }
  /* Every entry has its own id: the same win or the same payment arriving twice counts once. */
  put(e) { if (this.has(e.id)) return false; this.log.push({ won: 0, bought: 0, at: this.now(), ...e }); this.save(); return true; }
  add(id, amount, kind, why) { if (!KINDS.includes(kind) || !Number.isInteger(amount) || amount <= 0) return false; return this.put({ id, why, kind, won: amount }); }
  count(item) { return this.log.reduce((t, e) => t + (e.item === item ? e.n : 0), 0); }
  /* A boss you have beaten once is yours to play as, for good. */
  unlock(boss) { return this.put({ id: 'boss-' + boss, why: 'Beat ' + ROSTER[boss].name, kind: 'prize', item: boss, n: 1 }); }
  /* Someone new came by your link and finished a first fight. Once for each player. */
  thank() { return this.put({ id: 'gift-crew', why: 'Brought a friend', kind: 'prize', item: 'crew', n: 1 }); }
  /* A treasure from a World Tour stage is kept from the moment you touch it, win or lose. */
  find(key) { return this.put({ id: 'find-' + key, why: 'Found a treasure', kind: 'prize' }); }
  found(key) { return this.has('find-' + key); }
  /* What a full country gives you to wear: looks only, never sold. */
  wear(back) { if (back && !wearable(back, k => this.found(k))) return false; this.back = back; this.save(); return true; }
  /* The golden outfit, for all 24 treasures. It goes over any hero, until you take it off or put on something from the shop. */
  wearGold(on = true) { if (on && !all(k => this.found(k))) return false; this.gold = on; this.save(); return true; }
  owns(item) { if (item === 'pass' && this.deal.cash) return !!this.deal.pass?.on; if (item === 'champ') return this.champion; return !!ITEMS[item]?.free || this.count(item) > 0 || this.champion && CHAMP.includes(item) || (item === 'cape' || !!item && item === this.chosen) && this.owns('pass'); } // Tarn and Sable are everyone's from the start [owner, Dec 30]
  get champion() { return !!this.deal.cash && !!this.deal.pass?.on && !!this.deal.pass.top; }
  /* The hero picked with the World Tour Pass, and whether that is still to do. */
  get chosen() { return this.log.find(e => e.id === 'pass-hero')?.item || ''; }
  get choosing() { return !!this.deal.cash && this.owns('pass') && !this.has('pass-hero') && PAIR.some(k => !this.owns(k)); }
  inks(n) { return !n || this.owns(inkOf(n)); }
  get lives() { return this.count('life'); }
  can(item) { const I = ITEMS[item]; return !I || I.pass === 2 && !this.deal.cash ? 'none' : I.top && !this.owns(item) ? 'top' : I.gift && !this.owns(item) ? 'gift' : item !== 'life' && this.owns(item) ? 'owned' : I.pass && this.deal.cash ? 'cash' : this.price(item) > 0 && this.coins < this.price(item) ? 'short' : 'ok'; }
  /* Spends coins you won before coins you bought. */
  buy(item, id = 'buy-' + item + (item === 'life' ? '-' + this.log.length + '-' + this.now().toString(36) : '')) { if (this.can(item) !== 'ok') return false; if (this.choosing && PAIR.includes(item)) return this.put({ id: 'pass-hero', why: 'With the World Tour Pass', kind: 'prize', item, n: 0 }); const p = this.price(item), w = Math.min(p, Math.max(0, this.won)); return this.put({ id, why: ITEMS[item].name, kind: 'spent', won: -w || 0, bought: w - p || 0, item, n: 1, ...(ITEMS[item].hero && !ITEMS[item].night && this.gift ? { gift: 1 } : {}) }); }
  /* The first time you win the World Tour, one hero of your choice is free. */
  get gift() { return this.has('champion') && !this.log.some(e => e.gift) && PAIR.some(k => !this.owns(k)); }
  price(item) { return ITEMS[item].hero && !ITEMS[item].night && (this.choosing || this.gift) ? 0 : ITEMS[item].price; }
  useLife(id = 'use-' + this.log.length + '-' + this.now().toString(36)) { return this.lives > 0 && this.put({ id, why: 'Extra life used', kind: 'used', item: 'life', n: -1 }); }
  /* An outfit is bought once and fits every hero; each hero remembers which one they have on. */
  put_on(item, look, on = true) { if (on && !this.owns(item)) return false; if (item === 'cape' || item === 'crew' || item === 'regal') this.cape = on && (item === 'cape' || item); else if (ITEMS[item].arm) this.arm = on ? item : ''; else if (on) { this.fits[look] = item; this.gold = false; } else if (this.fits[look] === item) delete this.fits[look]; this.save(); return true; }
  dress(look) { return { cape: this.cape, fit: this.gold ? GRAND.key : this.fits[look] || '' }; }
}
