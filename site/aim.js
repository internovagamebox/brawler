// Where the camera helps you look [owner, Dec 30, 2026]: at the next place to go, and in a fight at the rival you are steering towards. No drawing or browser calls here (tests/aim.mjs).
const { abs, atan2, hypot, PI, max, min } = Math, wrap = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
export const AIM = { turn: 4.5, keep: 1.6, wait: .35, lead: .5, near: 4, free: 3, still: 2.4 }; // [TEST] turn: metres a rival behind you counts as further away; keep: metres in favour of the rival you have; wait: seconds between changes; lead: how far the view leans to the next place while you run; free: seconds you may look around by hand before it helps again
/* list: rivals you can see, as { id, x, z }. now: the id you have, or -1. way: where you steer (an angle), or null when the stick is still. fight: you are swinging or blocking. */
export function pick(me, list, now, { way = null, face = 0, fight = false } = {}) {
  let best = null, least = 1e9; const steer = way !== null, to = steer ? way : face; for (const e of list) { const d = hypot(e.x - me.x, e.z - me.z), off = abs(wrap(atan2(e.x - me.x, e.z - me.z) - to)), s = d + off / PI * AIM.turn * (steer ? 1.5 : fight ? .4 : 1) - (e.id === now ? AIM.keep : 0); if (s < least) { least = s; best = e; } }
  return best ? best.id : -1;
}
/* How far to turn from a course towards the next place: a little while you run roughly that way, not at all when you are heading elsewhere. */
export function lean(course, goal) { const a = wrap(goal - course); return abs(a) > 1.9 ? 0 : max(-AIM.lead, min(AIM.lead, a)); }
