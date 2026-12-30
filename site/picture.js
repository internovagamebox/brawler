// Keeps the 3D picture alive. A phone short of graphics memory can take it away at any moment, or refuse to give it at all; without this the game carries on over a plain blue page.
// In order: ask again · wait for the phone to give it back · open the page afresh with a lighter picture, and go back to the same fight · say plainly what to do.
import * as THREE from 'three'; import { SAFE, trial, step, fault } from './recorder.js';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), LOOK = 'brawler-look', TRIES = 'brawler-tries', BACK = 'brawler-back';
const get = (box, k) => { try { return JSON.parse(box()[k]); } catch { return null; } }, put = (box, k, v) => { try { box()[k] = JSON.stringify(v); } catch {} }, here = () => sessionStorage, phone = () => localStorage;
export const WAIT = 2500, AGAIN = 2, SPELL = 180e3; // [TEST] how long the phone gets to give the picture back; fresh starts in one spell; the length of a spell (ms)
let room = null; try { room = new BroadcastChannel('brawler-picture'); } catch {} const hello = () => room?.postMessage('here');
/* What happened, in one short line under the message, so that a photo of the screen is enough to find the cause. */
const T0 = Date.now(); let look = '', refused = ''; export const note = t => { look = t; }; addEventListener('webglcontextcreationerror', e => { refused = e.statusMessage || 'no reason given'; }, true);
const tale = why => { const s = document.createElement('small'), w = get(phone, 'brawler-lost'); s.style.cssText = 'display:block;margin-top:18px;font-size:12px;line-height:1.4;opacity:.7'; s.textContent = ['For the team: ' + why, look, Math.round((Date.now() - T0) / 1e3) + ' s', refused && 'refused: ' + refused.slice(0, 80), w && `lost ${w.n} times, first after ${w.after} s in ${w.where}, ${w.look}, ${w.at}`, (navigator.userAgent.match(/OS [\d_]+|Android [\d.]+/) || [''])[0]].filter(Boolean).join(' · '); return s; };
/* iPhones have a fault: after one lost picture the browser can refuse every new one, however small, until the whole app is closed (WebKit bug 286297). Closing tabs does not help then. */
const jammed = () => { try { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('webgl2', { antialias: false }), bad = !g || g.isContextLost(); g?.getExtension('WEBGL_lose_context')?.loseContext(); return bad; } catch { return true; } };
const advice = j => j ? 'Your browser has stopped showing 3D. Close the whole browser app: swipe it away, not only this tab. Then open the game again.' : 'Your phone is short of memory for the 3D picture. Close the whole browser app, then open the game again.';
/* The first picture. Other tabs with the game open let go of theirs first. */
export async function picture(canvas) {
  hello();
  for (const [ms, o] of [[0, { antialias: true, powerPreference: 'high-performance' }], [500, { antialias: true }], [1200, { antialias: true }], [1500, { antialias: false }], [3000, { antialias: false }], [5000, { antialias: false }]]) {
    if (ms) { await wait(ms); const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } // a canvas that failed once never works again
    try { const gl = new THREE.WebGLRenderer({ canvas, ...o, ...(SAFE > 1 ? { antialias: false } : {}) }); if (!gl.getContext().isContextLost()) { gl.debug.checkShaderErrors = location.hostname === 'localhost'; /* asking makes a phone stop and wait for every new effect */ step('3D ' + ms); return gl; } step('lost at once ' + ms); } catch { step('refused ' + ms); }
  }
  const t = $('loadT'), b = document.createElement('button'), bar = $('loadB'); if (bar) bar.hidden = true; const j = jammed(); fault('start: ' + (j ? 'all 3D refused' : 'small 3D allowed'), false); t.style.maxWidth = '340px'; t.textContent = advice(j); b.className = 'go'; b.textContent = 'Try again'; b.style.cssText = 'display:block;margin:16px auto 0'; b.onclick = () => location.reload(); t.append(b, tale('start, ' + (j ? 'all 3D refused' : 'small 3D allowed'))); window.stuck = true; return new Promise(() => {});
}
/* The fight to go back to after a fresh start, if it was only just now. */
export function wasIn() { const b = get(here, BACK); try { delete sessionStorage[BACK]; } catch {} return b && Date.now() - b.at < 45e3 ? b.code : ''; }
/* where() is the code of the fight or room you are in, or nothing. */
export function guard(gl, where, now = () => gl.getContext().isContextLost()) {
  let left = false; const handBack = () => { if (left) return; left = true; gl.render = gl.compile = () => {}; const c = gl.domElement; if (!now()) gl.forceContextLoss(); c.width = c.height = 1; }; addEventListener('pagehide', e => { if (!e.persisted) handBack(); }); // the page that opens next needs this memory at once
  let timer = 0, given = false, stuckNow = false; const box = $('noPic'), say = (t, b) => { box.hidden = false; $('noPicT').textContent = t; $('noPicB').hidden = !b; box.querySelector('small')?.remove(); if (b) box.append(tale('fight, ' + (stuckNow ? 'all 3D refused' : 'small 3D allowed') + `, ${gl.info.memory.textures} pictures, ${gl.info.programs?.length} painters`)); };
  const fresh = () => { const code = where(); if (code) put(here, BACK, { code, at: Date.now() }); handBack(); location.reload(); }; $('noPicB').onclick = fresh;
  const late = () => {
    if (trial) return; timer = 0; if (!now()) return void (box.hidden = true); if (document.hidden) return; const t = (get(here, TRIES) || []).filter(x => Date.now() - x < SPELL);
    if (t.length >= AGAIN) { stuckNow = jammed(); return say(advice(stuckNow), true); }
    const s = get(phone, LOOK); put(phone, LOOK, { i: Math.min(6, Math.max(2, (s?.i || 0) + 2)), at: Date.now() }); put(here, TRIES, [...t, Date.now()]); fresh();
  };
  const check = () => { if (left || given || document.hidden) return; if (now()) { if (!timer && $('noPicB').hidden) { if (!trial) say('Getting the picture back', false); timer = setTimeout(late, WAIT); } } else if (!box.hidden) { clearTimeout(timer); timer = 0; box.hidden = true; $('noPicB').hidden = true; } };
  gl.domElement.addEventListener('webglcontextlost', () => { if (!given && !left) { fault('3D lost'); const w = get(phone, 'brawler-lost') || { n: 0, after: Math.round((Date.now() - T0) / 1e3), look, at: new Date().toISOString().slice(8, 16), where: where() ? 'a fight' : document.getElementById('menu').hidden ? 'the game' : 'the menu' }; w.n++; put(phone, 'brawler-lost', w); } setTimeout(check); }); gl.domElement.addEventListener('webglcontextrestored', () => setTimeout(check)); setInterval(check, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; hello(); if (given) { given = false; gl.forceContextRestore(); } check(); });
  if (room) room.onmessage = () => { if (document.hidden && !given && !now()) { given = true; gl.forceContextLoss(); } }; // the game was opened in another tab: that one needs the memory
}
/* Gives back the graphics memory of everything that is put away: arenas you have left, fighters who are gone. Before this, every arena stayed for good (71 MB on the menu, 274 MB after four arenas).
   Nothing is lost: three.js sends a picture to the graphics chip again the next time it is drawn. */
const seen = new Set(); const each = (o, f) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { for (const k in m) if (m[k]?.isTexture) f(m[k]); for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v?.isTexture) f(v); else if (Array.isArray(v)) for (const t of v) if (t?.isTexture) f(t); } } };
export function letGo(scene) { const now = new Set(); for (const c of scene.children) { const out = !c.visible && !c.isMesh; c.traverse(o => each(o, t => { if (t.isRenderTargetTexture) return; seen.add(t); if (!out) now.add(t); })); } let n = 0; for (const t of seen) if (!now.has(t)) { t.dispose(); seen.delete(t); n++; } return n; }
