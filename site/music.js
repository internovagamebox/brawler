// The home menu's theme, the battle theme with a faster version for the Final Showdown, and a victory theme. Made by tools/music.py.
import { have, need, pack, part, soon } from './packs.js';
let ac, bus, on = true, now = null, want = ''; const raw = {}, bufs = {};
for (const [k, kb] of [['menu', 860], ['battle', 870], ['final', 555], ['victory', 315]]) pack('music-' + k, kb, again => part('parts/music-' + k + '.js', again).then(d => { raw[k] = d; }));
/* A track is fetched when it is first wanted, and starts as soon as it arrives. It is unpacked only then, because an unpacked track takes a lot of memory. */
async function ready(k) { try { await need(['music-' + k]); if (!ac || bufs[k]) return; const t = raw[k], b = Uint8Array.from(atob(t.data), q => q.charCodeAt(0)).buffer; t.opening ||= new Promise((y, n) => ac.decodeAudioData(b, y, n)); bufs[k] ||= { buf: await t.opening, loop: t.loop }; if (k === want) begin(k); } catch (e) { console.warn('No music:', e); } }
export function start({ ac: c, out } = {}) { if (!c || !out || ac) return; ac = c; bus = ac.createGain(); bus.gain.value = on ? 1 : 0; bus.connect(out); if (want && on) ready(want); } // after the first tap, once the sounds are ready
export const ahead = (...ks) => { if (on) soon(ks.map(k => 'music-' + k)); };
export const all = () => Promise.all(['menu', 'battle', 'final', 'victory'].map(ready));
function begin(k, fade = .05) {
  if (now?.k === k) return; stop(fade * 4 + .1); const t = bufs[k]; if (!t) { if (ac && on) ready(k); return; } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = t.buf; s.loop = true; [s.loopStart, s.loopEnd] = t.loop.map(q => q + .06); g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(LEVEL[k] || LOUD, ac.currentTime + fade); s.connect(g); g.connect(bus); s.start(); now = { k, s, g };
}
const LOUD = .34; // under the hits, never over them
const LEVEL = { victory: .5, menu: .42 }; // no fight to stay under
function stop(fade = .6) { if (!now) return; const { s, g } = now; now = null; g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, fade / 3); s.stop(ac.currentTime + fade * 1.5); }
/* 'menu', 'battle', 'final', 'victory', or '' for silence. */
export function play(k) { if (want === k) return; want = k; k ? begin(k) : stop(1.4); }
export function allow(q) { on = q; if (on && ac && want && !now) begin(want); if (bus) bus.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .05); }
export const state = () => ({ want, playing: now?.k || '', loop: now && [now.s.loopStart, now.s.loopEnd], ready: Object.keys(bufs) });
