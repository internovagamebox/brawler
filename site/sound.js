// Plays the game's sounds: layered recordings (sounds-data.js, made by tools/sounds.py), placed left or right and near or far.
import { part } from './packs.js';
let ac, out, strip, table, shift = 0, on = true, last = {}, live = 0;
export async function wake() { // phones only allow sound after a touch, so this runs on every first tap
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    ac = new A({ latencyHint: 'interactive' }); out = ac.createGain(); out.gain.value = on ? 1 : 0;
    const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.knee.value = 8; c.ratio.value = 5; c.attack.value = .004; c.release.value = .14; out.connect(c); c.connect(ac.destination); // busy fights stay loud without crackling
    const m = await part('sounds-data.js').catch(() => part('sounds-data.js', 1)), b = Uint8Array.from(atob(m.STRIP), q => q.charCodeAt(0)).buffer; const buf = await new Promise((y, n) => ac.decodeAudioData(b, y, n));
    const d = buf.getChannelData(0); let i = 0; while (i < 9000 && Math.abs(d[i]) < .2) i++; shift = i < 9000 ? i / buf.sampleRate : 0; table = m.TABLE; strip = buf;
  } catch (e) { console.warn('No sound:', e); }
}
export function mute(q) { on = !q; if (out) out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .02); }
/* Four sounds made on the spot: a lesson's "got it", a bus horn, a great bell, and a bass drop with enough above 150 Hz for a phone speaker. */
export function tone(kind, { vol = 1, pitch = 1, wait = 0 } = {}) {
  if (!on || !ac || ac.state !== 'running') return; const t = ac.currentTime + wait, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.connect(g); g.connect(out); const osc = (type, hz, v, stop) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = hz * pitch; a.gain.value = v; o.connect(a); a.connect(f); o.start(t); o.stop(stop); return o; };
  if (kind === 'horn') { f.frequency.value = 2200; for (const [hz, v] of [[415, .16], [523, .14], [830, .05]]) osc('sawtooth', hz, v, t + .85); g.gain.setValueAtTime(0, t); for (const [a, b] of [[0, .2], [.3, .8]]) { g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(vol, t + a + .02); g.gain.setValueAtTime(vol, t + b - .05); g.gain.linearRampToValueAtTime(0, t + b); } }
  else if (kind === 'bell') { f.frequency.value = 5200; for (const [k, v, d] of [[1, .3, 3.2], [2, .34, 2.6], [2.4, .22, 2.1], [3, .16, 1.6], [4.05, .14, 1.1], [5.4, .08, .7]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = 196 * k * pitch; a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(a); a.connect(f); o.start(t); o.stop(t + d); } g.gain.value = vol; }
  else if (kind === 'yes') { f.frequency.value = 6500; for (const [k, v, at] of [[1, .5, 0], [2, .16, 0], [1.5, .6, .08], [3, .18, .08]]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = 784 * k * pitch; a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(v, t + at); a.gain.exponentialRampToValueAtTime(.0005, t + at + .34); o.connect(a); a.connect(f); o.start(t + at); o.stop(t + at + .36); } g.gain.value = vol; } // got it right: two bright notes, up
  else if (kind === 'rocket' || kind === 'steam') { /* engines: noise with a crackle on top, high enough for a phone's speaker; steam: a soft hiss */
    const big = kind === 'rocket', D = big ? 11 : 3, R = ac.sampleRate, b = ac.createBuffer(1, R * 2, R), d = b.getChannelData(0); let low = 0, pop = 0; for (let i = 0; i < d.length; i++) { const r = Math.random() * 2 - 1; low += (r - low) * .06; if (big && Math.random() < .0011) pop = (Math.random() < .5 ? -1 : 1) * (.5 + Math.random()); pop *= .985; d[i] = big ? low * 2.6 + r * .10 + pop * .75 : r * .4; }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(f); f.type = big ? 'lowpass' : 'bandpass'; f.frequency.setValueAtTime(big ? 500 : 3200, t); if (big) { f.frequency.linearRampToValueAtTime(2400, t + 2.4); f.frequency.linearRampToValueAtTime(420, t + D); } g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol * (big ? .55 : .3), t + (big ? 1.4 : .4)); if (big) g.gain.linearRampToValueAtTime(vol * .9, t + 2.6); g.gain.setValueAtTime(vol * (big ? .9 : .3), t + D * .55); g.gain.linearRampToValueAtTime(.0001, t + D); s.start(t); s.stop(t + D); s.onended = () => g.disconnect(); }
  else { f.frequency.value = 900; for (const [ty, a, b, v] of [['sine', 150, 48, .7], ['triangle', 300, 110, .35], ['square', 210, 90, .1]]) { const o = osc(ty, a, v, t + .7); o.frequency.exponentialRampToValueAtTime(b * pitch, t + .4); } g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .65); }
}
export const context = () => ({ ac, out });
export const ready = () => !!strip;
/* name, then vol 0 to 1+, pan -1 to 1, rate for pitch, wait in seconds. Never the same take twice running, and a slightly different pitch each time. */
export function play(name, { vol = 1, pan = 0, rate = 1, wait = 0 } = {}) {
  const t = table?.[name]; if (!t || !on || ac.state !== 'running' || vol < .02 || live > 26 && vol < .5) return;
  let i = Math.random() * t.length | 0; if (t.length > 1 && i === last[name]) i = (i + 1) % t.length; last[name] = i;
  const s = ac.createBufferSource(), g = ac.createGain(), at = ac.currentTime + wait; s.buffer = strip; s.playbackRate.value = rate * (.96 + Math.random() * .08); g.gain.value = vol; s.connect(g);
  if (ac.createStereoPanner && pan) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
  live++; s.onended = () => { live--; g.disconnect(); }; s.start(at, t[i][0] + shift, t[i][1]);
}
