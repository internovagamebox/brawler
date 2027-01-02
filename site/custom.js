// Custom rooms: the rules a host can choose. No drawing and no browser calls: the match server checks every choice with this same file.
// Hosting is part of both passes; joining a friend's room is always free [owner].
import { ROOM } from './rooms.js';
const TEAM = 2, TEAMS = 4; // a room can still play in teams of two
export const SEATS = 24, LENGTH = { short: 150, normal: 210, long: 300 }; // players in one room; seconds until the hard stop
/* key: [name, { value: what the button says }] in the order the screen shows them. The arenas are the three online ones [owner: "use the existing arenas"]; World Tour stages have a boss and a goal, so they don't fit a free-for-all. */
export const CHOICES = {
  map: ['Arena', { day: 'Sky Ruins', night: 'Star Fleet', tower: 'The Spire' }],
  rivals: ['Rivals', { none: 'Off', easy: 'Easy', normal: 'Normal', hard: 'Hard' }],
  sides: ['Friends', { squads: 'In teams', solo: 'Solo' }],
  time: ['Length', { short: 'Short', normal: 'Normal', long: 'Long' }],
  hearts: ['Hearts', { 1: '1', 3: '3', 5: '5' }],
  arms: ['Weapons', { on: 'On', off: 'Off' }],
  traps: ['Surprises', { on: 'On', off: 'Off' }],
  orbs: ['Orbs', { on: 'On', off: 'Off' }],
};
export const USUAL = { map: 'day', rivals: 'normal', sides: 'solo', time: 'normal', hearts: '3', arms: 'on', traps: 'on', orbs: 'on' };
/* Whatever arrives, only real choices come out. */
export const clean = o => Object.fromEntries(Object.keys(CHOICES).map(k => { const v = String(o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : ''); return [k, Object.hasOwn(CHOICES[k][1], v) ? v : USUAL[k]]; }));
/* Rooms have a code that starts with A. Ordinary codes never do, so a link to a closed room can't open something else by mistake. */
export const isRoom = code => code[0] === 'A' || isParty(code);
/* Your own arena for friends: U, which ordinary codes never start with. Free for everyone, no clock, the usual rules, and whoever opened it presses Start [owner, Jan 2, 2027]. */
export const PARTY = 'U', isParty = code => code[0] === PARTY, seatsOf = code => isParty(code) ? ROOM.size : SEATS;
export const nextMap = m => { const l = Object.keys(CHOICES.map[1]); return l[(l.indexOf(m) + 1) % l.length]; }; // there the arenas take turns, as in a big Fight
/* And those of a Fight with E: the doorman (server/match.js) hands them out. */
export const MATCH = 'E', isMatch = code => code[0] === MATCH;
/* Who fights whom. n: how many friends. Returns the squad of each friend, in the order they joined. */
export function sides(r, n) {
  if (r.sides === 'solo') return Array.from({ length: n }, (_, i) => i);
  if (r.rivals === 'none') { const t = Math.max(2, Math.ceil(n / TEAM)); return Array.from({ length: n }, (_, i) => i % t); } // friends only: even squads
  return Array.from({ length: n }, (_, i) => i / TEAM | 0); // against the computer: fill one squad, then the next
}
/* How the computer fills a room: pairs up to four teams, or with Solo everyone alone, up to eight fighters as in a big Fight [owner, Jan 1, 2027]. Never more than 24. */
export const filled = (r, used) => r.sides === 'solo' ? { size: 1, total: Math.max(ROOM.size, used) } : { size: Math.max(1, Math.min(TEAM, Math.floor(SEATS / used))), total: Math.max(TEAMS, used) };
/* Without computer rivals somebody else has to be there. */
export const canStart = (r, n) => n > 0 && (r.rivals !== 'none' || n > 1);
/* The world these rules make. fighters: how many there are, so islands still fall as the arena empties. */
export function worldRules(r, fighters) {
  const stop = LENGTH[r.time], show = { short: 65, normal: 120, long: 200 }[r.time];
  return { lives: +r.hearts, drops: true, arms: r.arms === 'on', hazards: r.traps === 'on', orbs: r.orbs === 'on' ? {} : null, clock: { ...(r.time === 'normal' ? {} : { fall1: show / 2 + 2, showdown: show, fall2: show + 20, sudden: show + 45, shrinkEnd: stop - 15, stop }), count1: Math.floor(fighters * 2 / 3), count2: Math.floor(fighters / 3) } };
}
