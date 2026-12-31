// The links friends send each other [owner, Dec 31, 2026]: an invitation to a fight, a time to beat, and a friend's own link. Phone and server share this file. No drawing.
// A link says everything itself, so nothing about it has to be kept anywhere: /i/K7QPW/Tomi/tarn/ab12cd34 · /c/1/83/Tomi/tarn/ab12cd34 · /u/Tomi/tarn/ab12cd34
import { cleanName } from './names.js'; import { ROSTER } from './roster.js';
const HEROES = ['tarn', 'sable', 'rook', 'juno'], CODE = /^[A-Z0-9]{5}$/, REF = /^[a-hjkmnp-z2-9]{8}$/;
export const isRef = r => typeof r === 'string' && REF.test(r), lookOf = l => HEROES.includes(l) || Object.hasOwn(ROSTER, l || '') ? l : '';
export const DARE = { stops: [0], least: 5, most: 1800 }; // the stops whose boss can be passed on: stop 1 is free for everybody. And the times that make sense, in seconds
export const clock = s => `${s / 60 | 0}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const who = o => [encodeURIComponent(cleanName(o.name) || '-'), lookOf(o.look) || '-', ...(isRef(o.by) ? [o.by] : [])].join('/');
export const inviteLink = o => `/i/${o.code}/${who(o)}`, dareLink = o => `/c/${o.stop + 1}/${Math.round(o.time)}/${who(o)}`, friendLink = o => `/u/${who(o)}`;
/* What a path says, or null. Anything odd in it is dropped, never shown. */
export function readLink(path) {
  let p; try { p = String(path || '').split('/').slice(1).map(decodeURIComponent); } catch { return null; } const end = (n, l, r) => ({ name: cleanName(n), look: lookOf(l), by: isRef(r) ? r : '' });
  if (p[0] === 'i') { const code = (p[1] || '').toUpperCase(); return CODE.test(code) ? { kind: 'i', code, ...end(p[2], p[3], p[4]) } : null; }
  if (p[0] === 'c') { const stop = +p[1] - 1, time = +p[2]; return DARE.stops.includes(stop) && Number.isInteger(time) && time >= DARE.least && time <= DARE.most ? { kind: 'c', stop, time, ...end(p[3], p[4], p[5]) } : null; }
  if (p[0] === 'u') { const e = end(p[1], p[2], p[3]); return e.by ? { kind: 'f', ...e } : null; } return null;
}
/* The game's own address for it, and back again. */
export const query = l => '/?' + new URLSearchParams(Object.entries({ room: l.code, dare: l.kind === 'c' ? `${l.stop + 1}-${l.time}` : '', friend: l.kind === 'f' ? 1 : '', from: l.name, as: l.look, by: l.by }).filter(e => e[1]));
export function readQuery(search) {
  const q = new URLSearchParams(search), g = k => q.get(k) || '-', tail = [encodeURIComponent(g('from')), g('as'), g('by')].join('/'), d = /^(\d+)-(\d+)$/.exec(q.get('dare') || '');
  return d ? readLink(`/c/${d[1]}/${d[2]}/${tail}`) : q.get('friend') ? readLink('/u/' + tail) : q.get('room') ? readLink(`/i/${encodeURIComponent(g('room'))}/${tail}`) : null;
}
/* What the message shows before anyone taps it. */
export function words(l) {
  const n = l.name || 'Your friend', boss = l.kind === 'c' && bossAt(l.stop);
  return l.kind === 'i' ? { title: `${n} wants to fight you`, text: 'Tap to join. It is free and there is nothing to install.' } : l.kind === 'c' ? { title: `${n} beat ${boss} in ${clock(l.time)}. Can you?`, text: 'Go straight to the boss and beat that time. It is free and there is nothing to install.' } : { title: `${n} wants to be friends`, text: 'See when you are both online and fight each other in Brawler World Cup.' };
}
const bossAt = n => (Object.values(ROSTER).find(r => r.place === ['brazil', 'mexico', 'nigeria', 'egypt', 'japan', 'england', 'iceland', 'usa'][n]) || {}).name || 'the boss';
