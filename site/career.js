// World Tour and the shop: the screens, and what is happening on this trip. The rules are in tour.js, the coins in wallet.js.
import { count as tally } from './count.js'; import { STOPS, HEARTS, LIFE_BONUS, rivals, settle, homeOf, lineup, worldOf, reward, STUCK } from './tour.js';
import { ITEMS, Wallet } from './wallet.js'; import { HUNT, ICONS, LANDS, SETS, TOTAL, countOf, full } from './treasures.js'; import { url } from './packs.js'; import { made } from './maker.js'; import { ROSTER, isBoss } from './roster.js';
const NATIONS = 'us ng gh jm br jp fr de gb za ke ca mx ar es it pt in kr eg ma sn cm tr se nl au cn'.split(' '), PLACE = { day: 'Sky Ruins', night: 'Star Fleet', tower: 'The Spire', brazil: 'Carnival Peak', nigeria: 'Speaker City', mexico: 'Lantern Town', egypt: 'Pharaoh\'s Crown', japan: 'Neon Rooftops', england: 'The Great Clock', iceland: 'The Three Beacons', usa: 'The Launch Pad' }; // well-known flags, so a rival is easy to tell
const PACKS = [[300, 'Handful'], [1000, 'Pouch'], [2500, 'Chest'], [6000, 'Vault']]; // [TEST] sizes only. Prices come with payments
const CUP = '<svg class="cup" aria-hidden="true"><use href="#i-cup"/></svg>';
const $ = id => document.getElementById(id), COIN = '<svg class="coin" aria-hidden="true"><use href="#i-coin"/></svg>', HEART = '<svg class="hrt" aria-hidden="true"><use href="#i-heart"/></svg>', count = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
export class Career {
  constructor(g) {
    this.g = g; this.wallet = new Wallet(); this.trip = null; this.tryOn = null; this.item = 'ninja'; this.stop = 0; this.turn = 0; this.sure = 0; this.hard = false; this.pal = false;
    $('tourB').onclick = () => this.openMap(); $('shopB').onclick = $('purse').onclick = () => this.openShop('menu');
    for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => this[b.dataset.go]();
    for (const b of $('tourH').children) b.onclick = () => { if (this.hard === !!b.dataset.v) return; this.hard = !!b.dataset.v; this.pal = false; this.g.snd('tap'); this.openMap(); };
    $('tourPal').onclick = () => { this.pal = !this.pal; this.g.snd('tap'); this.drawMap(); };
    $('stops').onclick = e => { const b = e.target.closest('button'); if (b) { this.stop = +b.dataset.n; this.drawMap(); } };
    $('goods').onclick = e => { const b = e.target.closest('button'); if (b) this.choose(b.dataset.v); };
    $('fitH').onclick = e => { const b = e.target.closest('button'); if (b) { g.pick.look = b.dataset.v === 'me' ? g.pick.mine : b.dataset.v; g.heroPicked(); this.show(); } };
    $('aisle').onclick = e => { const b = e.target.closest('button'); if (b) { this.choose(Object.keys(ITEMS).find(k => aisle(k) === b.dataset.v && (k !== 'pass' || g.online))); $('goods').scrollTop = 0; } };
    $('buy').onclick = () => this.act(); $('testC').onclick = () => { this.wallet.add('test-' + Date.now(), 500, 'test', 'Test coins'); g.snd('power'); this.purse(); this.drawShop(); };
    $('packs').innerHTML = PACKS.map(([n, name]) => `<div><b>${name}</b><span>${COIN}${n.toLocaleString('en')}</span><small>Not open yet</small></div>`).join('');
    const s = $('shop'); let from = null; s.addEventListener('pointerdown', e => { if (e.target.closest('button,#goods,#coins')) return; from = [e.pointerId, e.clientX]; s.setPointerCapture(e.pointerId); }); s.addEventListener('pointermove', e => { if (from?.[0] === e.pointerId) { this.turn += (e.clientX - from[1]) * .012; from[1] = e.clientX; } }); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => from = null);
    this.purse();
  }
  /* What the hero on the first screen and in the shop wears, and what you wear in a fight. */
  dress(look = this.g.pick.look) { return isBoss(look) ? { cape: false, fit: '' } : this.wallet.dress(made(look) ? 'me' : look); } // bosses keep their own clothes
  /* Who tries clothes on in the shop: a boss keeps their own, so your character does. */
  get doll() { const p = this.g.pick; return isBoss(p.look) ? p.mine : p.look; }
  /* Who stands on the first screen and in the shop: your character, or the hero you are looking at. */
  wears() { return this.tryOn && ITEMS[this.item].hero ? this.item : this.tryOn === null ? this.g.pick.look : this.doll; }
  shown() { const d = this.dress(this.wears()), I = ITEMS[this.item]; return this.tryOn ? { cape: d.cape || this.item === 'cape' || this.item === 'pass', fit: I.fit ? this.item : d.fit } : d; }
  /* What the one trying things on is holding. */
  holds() { return this.tryOn && ITEMS[this.item]?.arm ? this.item : ''; }
  purse() { const n = this.wallet.coins.toLocaleString('en'); document.querySelectorAll('.bal').forEach(b => b.textContent = n); $('purse').setAttribute('aria-label', n + ' coins. Open the shop'); const t = this.wallet.tour; $('tourW').textContent = t ? t.done.every(Boolean) ? 'You are the champion' : `Stop ${t.at + 1} of 8: ${this.g.FLAGS[t.flags[t.at]][0]}` : 'Beat 8 nations, win coins'; }
  /* ---------- the tour ---------- */
  /* The World Tour and the Hard Tour are kept side by side, each with its own place on the map. */
  get now() { return this.wallet[this.hard ? 'hard' : 'tour']; }
  set now(t) { this.wallet[this.hard ? 'hard' : 'tour'] = t; }
  get open() { return this.wallet.has('champion'); }
  /* How often in a row you have lost at a stop. */
  stuck(n) { return (this.now?.lost?.[n] || 0) >= STUCK; }
  fresh() { const g = this.g; this.now = { id: (this.hard ? 'h' : '') + Date.now().toString(36), flags: rivals(NATIONS, g.pick.flag), at: 0, done: STOPS.map(() => false), tries: 0 }; this.wallet.save(); this.stop = 0; }
  openMap() {
    const g = this.g, w = this.wallet; this.trip = null; g.leave(); if (!this.open) this.hard = false; if (!this.now) this.fresh(); const t = this.now, i = t.flags.findIndex((f, n) => !STOPS[n]?.home && homeOf(f, g.pick.flag)); if (i >= 0) { t.flags[i] = NATIONS.find(f => f !== g.pick.flag && !t.flags.includes(f)); } settle(t.flags, g.pick.flag); w.save(); // you changed country to one of your rivals
    this.stop = t.at; this.drawMap(); g.show('tour'); $('tourGo').focus({ preventScroll: true });
  }
  drawMap() {
    const g = this.g, t = this.now, n = this.stop, s = STOPS[n], won = t.done.every(Boolean), H = this.hard, r = reward(n, HEARTS, t.done[n], H); for (const b of $('tourH').children) { const on = !!b.dataset.v === H; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = !!b.dataset.v && !this.open; } $('tourL').hidden = this.open; $('tourN1').textContent = H ? 'Hard Tour' : 'World Tour'; $('tour').classList.toggle('hard', H); { const B = $('tourPal'), show = this.stuck(n); B.hidden = !show; if (!show) this.pal = false; B.textContent = 'Free teammate: ' + (this.pal ? 'on' : 'off'); B.classList.toggle('on', this.pal); B.setAttribute('aria-pressed', this.pal); }
    $('stops').replaceChildren(...STOPS.map((q, k) => { const b = document.createElement('button'), i = document.createElement('i'), open = k <= t.at; b.dataset.n = k; b.disabled = !open; b.className = 'stop' + (k === n ? ' on' : '') + (t.done[k] ? ' done' : ''); g.sprite(i, t.flags[k]); const p = document.createElement('small'), m = document.createElement('b'); m.textContent = k === 7 ? 'Final' : k + 1; p.textContent = g.FLAGS[t.flags[k]][0]; b.append(m, i, p); b.setAttribute('aria-label', `Stop ${k + 1}, ${p.textContent}${t.done[k] ? ', won' : open ? '' : ', locked'}`); return b; }));
    $('tourT').textContent = n === 7 ? 'The final' : 'Stop ' + (n + 1); $('tourR').textContent = this.facing(n) + (s.squads === 2 ? ' and ' + g.FLAGS[t.flags[8]][0] : ''); $('tourP').textContent = PLACE[s.place]; $('tourN').textContent = s.note + (s.boss && !this.wallet.owns(s.boss) ? ` Win to play as ${ROSTER[s.boss].name}.` : '');
    $('tourC').innerHTML = `${COIN}<b>${r.win}</b> for a win, <b>${reward(n, 1, t.done[n], H).bonus}</b> more for each heart left`; { const B = $('tourArm'), w = this.wallet, own = isBoss(g.pick.look) ? [] : Object.keys(ITEMS).filter(k => ITEMS[k].arm && w.owns(k)); B.hidden = !own.length; if (own.length) { const at = w.arm; B.innerHTML = `<svg aria-hidden="true"><use href="#i-${at || 'none'}"/></svg>${at ? ITEMS[at].name : 'No weapon'}`; B.classList.toggle('on', !!at); B.setAttribute('aria-label', `Weapon: ${at ? ITEMS[at].name : 'none'}. Tap to change`); B.onclick = () => { const to = [...own, ''][(own.indexOf(at) + 1) % (own.length + 1)]; w.put_on(to || at, '', !!to); g.snd('tap'); this.drawMap(); }; } } $('tourGo').textContent = t.done[n] ? 'Fight again' : 'Fight'; $('tourNew').hidden = !won; this.chest(n);
  }
  /* Every stop is held in its own country, even when that is yours. */
  facing(n) { const f = this.now.flags[n]; return homeOf(f, this.g.pick.flag) ? 'Your home stop' : 'You face ' + this.g.FLAGS[f][0]; }
  /* The way to the trophy room: this stop's three treasures, dark until found, and how many you have in all. */
  chest(n) { const B = $('tourRoom'), S = SETS[landOf(n)], n1 = countOf(HUNT.has); B.innerHTML = `${CUP}<b>Trophy room<small>${n1} of ${TOTAL}</small></b><span aria-hidden="true">${S.list.map(t => ICONS[t.key].replace('class="tr"', `class="tr${HUNT.has(t.key) ? '' : ' off'}"`)).join('')}</span>`; B.setAttribute('aria-label', `Trophy room. ${S.list.filter(t => HUNT.has(t.key)).length} of 3 treasures found here, ${n1} of ${TOTAL} in all`); }
  trophies() { this.g.trophies(); }
  /* The countries this fight completed: each wins something to wear. */
  prizes() { const F = this.trip?.found || []; return LANDS.filter(l => full(l, HUNT.has) && SETS[l].list.some(t => F.includes(t.key))).map(l => SETS[l].prize.name); }
  newTour() { this.fresh(); this.drawMap(); this.purse(); }
  fight() { this.go(this.stop); }
  go(n) { const g = this.g, t = this.now, how = { hard: this.hard, pal: this.pal && this.stuck(n) }; this.stop = n; t.tries++; this.wallet.save(); this.trip = { n, id: `tour-${t.id}-${n}-${t.tries}`, before: t.done[n], used: false, found: [], ...how }; const s = STOPS[n]; g.wait([g.place(s.place), g.boss(n), g.flag(t.flags[n]), g.fight()], { t: this.facing(n), s: s.note, flag: t.flags[n] }, () => { if (!how.hard && !t.done[n] && !(t.met ||= {})[n]) { t.met[n] = 1; this.wallet.save(); tally('reach-' + n); } g.goTo(s.place); const crew = lineup(n, g.pick.flag, t.flags, how); if (isBoss(g.pick.look)) crew[0].boss = g.pick.look; g.start(crew, worldOf(n, isBoss(g.pick.look) ? '' : this.wallet.arm, this.hard)); }); }
  again() { this.go(this.trip.n); }
  help() { this.pal = true; this.go(this.trip.n); }
  map() { this.openMap(); }
  home() { this.g.goHome(); }
  next() { const t = this.now; if (this.trip?.n === 7 && this.wallet.gift) return this.openShop('map', 'tarn'); if (t.done.every(Boolean)) return this.openMap(); this.go(t.at); }
  /* ---------- out of hearts ---------- */
  lost(world) {
    const w = this.wallet, p = ITEMS.life.price, T = this.trip, held = w.lives, q = world?.quest; if (!T.lost) { T.lost = true; const L = this.now.lost ||= {}; L[T.n] = (L[T.n] || 0) + 1; w.save(); } const pal = this.stuck(T.n) && !this.pal; $('lostP').hidden = !pal; $('lostA').textContent = pal ? 'Try again alone' : 'Try again, free'; $('lostB').hidden = $('lostN').hidden = T.used; $('lostB').disabled = !held && w.can('life') !== 'ok'; $('lostB').innerHTML = held ? `${HEART}Use an extra life` : `${HEART}Extra life ${COIN}${p}`; $('lostN').textContent = held ? `You have ${count(held, 'extra life').replace('lifes', 'lives')}. The fight carries on from here.` : w.can('life') === 'ok' ? `You have ${w.coins} coins. The fight carries on from here.` : `You have ${w.coins} coins. An extra life costs ${p}.`;
    /* one gold button: the free teammate, else an extra life you can use, else another go */ { const best = pal ? 'lostP' : T.used || $('lostB').disabled ? 'lostA' : 'lostB'; for (const k of ['lostP', 'lostB', 'lostA']) $(k).className = k === best ? 'go' : 'pick'; $('lost').classList.toggle('free', best === 'lostA'); }
    $('lostS').textContent = T.used ? 'One extra life for each stop. Have another go.' : 'Carry on, or have another go for free.'; if (T.found.length) $('lostS').textContent = `${T.found.length > 1 ? 'The treasures' : 'The treasure'} you found ${T.found.length > 1 ? 'are' : 'is'} yours to keep.`; else if (q && q.n < 3) $('lostS').textContent += ' Tip: ' + STOPS[T.n].tip; this.g.show('lost'); $('lost').querySelector('.go').focus({ preventScroll: true });
  }
  carry() { const w = this.wallet; if (this.trip.used || !w.lives && !w.buy('life') || !w.useLife()) return; this.trip.used = true; this.purse(); this.g.carryOn(); }
  /* ---------- the result ---------- */
  won(hearts, world) {
    const T = this.trip, w = this.wallet, t = this.now, r = reward(T.n, hearts, T.before, T.hard), last = T.n === 7; if (!T.hard && !T.before) tally('win-' + T.n); w.add(T.id, r.total, 'won', `${T.hard ? 'Hard' : 'World'} Tour stop ${T.n + 1}`); t.done[T.n] = true; if (t.lost) delete t.lost[T.n]; this.pal = false; const opened = last && !T.hard && !this.open; if (T.n === t.at && t.at < 7) t.at++; if (last) w.put(T.hard ? { id: 'champion-hard', why: 'Won the Hard Tour', kind: 'prize' } : { id: 'champion', why: 'Won the World Tour', kind: 'prize' }); const boss = STOPS[T.n].boss, met = boss && w.unlock(boss); w.save(); this.purse(); this.stop = t.at; const all = t.done.every(Boolean);
    $('wonT').textContent = last && !T.before ? T.hard ? 'Hard Tour champion!' : 'World champion!' : STOPS[T.n].boss ? `${ROSTER[STOPS[T.n].boss].name} beaten!` : 'You win!'; $('wonS').textContent = last ? T.hard ? 'You won the Hard Tour.' : `You won the World Tour.${w.gift ? ' Pick a hero to keep, free.' : ''}${opened ? ' The Hard Tour is open.' : ''}` : `Next: ${this.g.FLAGS[t.flags[t.at]][0]}, ${PLACE[STOPS[t.at].place]}`; $('wonS').hidden = all && !last || met; $('wonB').hidden = !met; if (met) { $('wonB').lastChild.textContent = `You can now play as ${ROSTER[boss].name}`; this.g.face($('wonB').firstChild, boss); }
    $('wonC').innerHTML = `<div><span>Win</span><b>${COIN}${r.win}</b></div><div><span>${hearts ? HEART.repeat(hearts) : 'No hearts'} left</span><b>${COIN}${r.bonus}</b></div><div class="sum"><span>You earned</span><b>${COIN}${r.total}</b></div>`; $('wonNext').textContent = last && w.gift ? 'Pick a hero' : all ? 'Tour map' : 'Next stop'; $('wonMap').hidden = all && !(last && w.gift); { const q = world?.quest, S = q && STOPS[T.n].stars(world), B = $('wonX'); B.hidden = !q; if (q) B.innerHTML = ['Beat the champion', 'Keep every heart', `Treasures: ${q.coins.filter(c => c.got).length} of 3`].map((t, i) => `<span class="${S[i] ? '' : 'off'}"><svg aria-hidden="true"><use href="#i-star"/></svg>${t}</span>`).join('') + `<b>${q.t / 60 | 0}:${String(q.t % 60 | 0).padStart(2, '0')}</b>` + this.prizes().map(n => `<em>New to wear: ${n}</em>`).join(''); } { const R = $('wonShop'), f = T.found.length; R.dataset.go = f ? 'trophies' : 'shop'; R.innerHTML = f ? CUP + 'Trophy room' : 'Shop'; } this.g.snd('power'); $('wonNext').focus({ preventScroll: true });
    if (!w.saved) $('wonS').textContent = 'This browser is not saving, so coins last until you close the page.';
  }
  /* ---------- the shop ---------- */
  openShop(back, item) { const g = this.g; this.back = back; if (item) this.item = item; this.trip = null; g.leave(); this.turn = 0; $('coins').hidden = true; g.show('shop'); this.choose(this.item); $('goods').querySelector('.on')?.focus({ preventScroll: true }); }
  shop() { this.openShop('map'); }
  shut() { this.tryOn = null; this.g.heroPicked(); this.back === 'map' ? this.openMap() : this.back === 'maker' ? this.g.maker() : this.g.goHome(); }
  async choose(v) { this.item = v; this.tryOn = v !== 'life'; this.sure = 0; const back = v === 'cape' || v === 'pass'; if (ITEMS[v].fit || ITEMS[v].hero || ITEMS[v].arm) this.turn = 0; if (back) this.turn = 2.95; this.drawShop(); await this.show(); }
  async show() { const v = this.item, P = this.g.packsFor(this.wears(), this.shown().fit); try { $('wearing').textContent = this.g.have(P) ? '' : 'Getting it ready…'; await this.g.need(P); if (v !== this.item) return; } catch { $('wearing').textContent = 'That did not load. Check your connection and tap it again.'; return; } $('wearing').textContent = ''; this.g.newStar(); this.drawShop(); }
  drawShop() {
    const w = this.wallet, g = this.g, on = this.dress(this.doll), wears = v => v === 'cape' ? on.cape : ITEMS[v].arm ? w.arm === v : ITEMS[v].hero ? g.pick.look === v : on.fit === v, box = $('goods');
    if (!box.children.length) box.innerHTML = Object.entries(ITEMS).filter(([k]) => k !== 'pass' || g.online).map(([k, I]) => `<button class="good" data-v="${k}"><span class="pic">${I.hero ? '<canvas width="144" height="144"></canvas>' : I.fit ? `<img alt="" src="${picture(k)}">` : k === 'life' ? HEART : I.pass ? CROWN : I.arm ? `<svg class="arm" aria-hidden="true"><use href="#i-${k}"/></svg>` : '<i></i>'}</span><b>${I.name}</b><em></em></button>`).join('');
    for (const b of $('aisle').children) { const on = b.dataset.v === aisle(this.item); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    for (const b of box.children) { const cv = b.querySelector('canvas'); if (cv) g.have('face-' + b.dataset.v) ? g.face(cv, b.dataset.v) : g.need(['face-' + b.dataset.v]).then(() => g.face(cv, b.dataset.v), () => {}); b.hidden = aisle(b.dataset.v) !== aisle(this.item); const v = b.dataset.v, own = v !== 'life' && w.owns(v), pass = ITEMS[v].pass; b.classList.toggle('on', v === this.item); b.setAttribute('aria-pressed', v === this.item); b.lastChild.innerHTML = own ? pass ? 'Yours' : wears(v) ? ITEMS[v].hero ? 'Playing' : ITEMS[v].arm ? 'With you' : 'Wearing' : 'Yours' : w.price(v) ? COIN + w.price(v) : 'Free'; b.classList.toggle('own', own); const f = b.querySelector('i'); if (f) g.sprite(f, g.pick.flag); }
    const v = this.item, I = ITEMS[v], can = w.can(v), B = $('buy'); $('aboutN').innerHTML = I.name + (I.pass ? '<small>One price, yours for good</small>' : I.fit ? '<small>Fits every character</small>' : I.arm ? '<small>World Tour only</small>' : I.hero && w.gift ? '<small>Your prize: pick one, free</small>' : ''); $('about').textContent = I.about + (v === 'life' && w.lives ? ` You have ${w.lives}.` : ''); B.className = 'go' + (this.sure ? ' sure' : ''); B.disabled = can === 'short'; B.innerHTML = can === 'owned' ? I.pass ? 'Host a room' : I.hero ? wears(v) ? 'Playing' : 'Play as ' + I.name : wears(v) ? I.arm ? 'Leave it behind' : 'Take off' : I.arm ? 'Take it with you' : 'Wear' : can === 'short' ? `${COIN}${w.price(v) - w.coins} more needed` : this.sure ? w.price(v) ? 'Tap again to buy' : 'Tap again to keep' : w.price(v) ? `Buy ${COIN}${w.price(v)}` : 'Keep ' + I.name; if (I.hero && can === 'owned' && wears(v)) B.disabled = true;
    const mine = [...$('fitH').children].filter(b => { b.classList.toggle('on', b.dataset.v === (made(this.doll) ? 'me' : this.doll)); return !(b.hidden = b.dataset.v !== 'me' && !w.owns(b.dataset.v)); }); $('fitH').hidden = !!I.hero || !!I.arm || mine.length < 2; // who to try it on: your own character and the heroes you own
  }
  act() {
    const w = this.wallet, g = this.g, v = this.item, I = ITEMS[v], look = made(this.doll) ? 'me' : this.doll, d = this.dress(this.doll), can = w.can(v);
    if (can === 'owned') { if (I.pass) return g.host(); if (I.hero) { g.pick.look = v; g.heroPicked(); g.snd('tap'); return this.show(); } const off = v === 'cape' ? d.cape : I.arm ? w.arm === v : d.fit === v; w.put_on(v, look, !off); this.tryOn = !off; this.g.snd('tap'); return this.show(); }
    if (can !== 'ok') return; if (!this.sure) { const n = this.sure = Date.now(); setTimeout(() => { if (this.sure === n) { this.sure = 0; this.drawShop(); } }, 3500); return this.drawShop(); }
    this.sure = 0; if (!w.buy(v)) return; if (I.hero) { g.pick.look = v; g.heroPicked(); } else if (I.pass) w.put_on('cape'); else if (v !== 'life') w.put_on(v, look); this.g.snd('power'); this.purse(); this.show();
  }
  coins() { $('coins').hidden = false; $('coins').querySelector('button').focus({ preventScroll: true }); }
  shutCoins() { $('coins').hidden = true; }
  escape(mode) { if (mode === 'shop') $('coins').hidden ? this.shut() : this.shutCoins(); else if (mode === 'tour') this.g.goHome(); }
}
const CROWN = '<svg class="arm" viewBox="0 0 40 40" aria-hidden="true"><path d="M4 12l8 7 8-13 8 13 8-7-3 18H7zM7 33h26v4H7z" fill="#ffc21a" stroke="#a35f00" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const landOf = n => LANDS.find(l => SETS[l].stage === STOPS[n].place);
const aisle = k => ITEMS[k].hero ? 'heroes' : ITEMS[k].fit ? 'outfits' : ITEMS[k].arm ? 'weapons' : 'extras';
const picture = k => url('art/fit-' + k + '.webp');
