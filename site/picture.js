// Keeps the 3D picture alive. A phone short of graphics memory can take it away at any moment, or refuse to give it at all; without this the game carries on over a plain blue page.
// In order: ask again · wait for the phone to give it back · open the page afresh with a lighter picture, and go back to the same fight · say plainly what to do.
import * as THREE from 'three';
const $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), LOOK = 'brawler-look', TRIES = 'brawler-tries', BACK = 'brawler-back';
const get = (box, k) => { try { return JSON.parse(box()[k]); } catch { return null; } }, put = (box, k, v) => { try { box()[k] = JSON.stringify(v); } catch {} }, here = () => sessionStorage, phone = () => localStorage;
export const WAIT = 2500, AGAIN = 2, SPELL = 180e3; // [TEST] how long the phone gets to give the picture back; fresh starts in one spell; the length of a spell (ms)
let room = null; try { room = new BroadcastChannel('brawler-picture'); } catch {} const hello = () => room?.postMessage('here');
/* The first picture. Other tabs with the game open let go of theirs first. */
export async function picture(canvas) {
  hello();
  for (const [ms, o] of [[0, { antialias: true, powerPreference: 'high-performance' }], [500, { antialias: true }], [1200, { antialias: true }], [1500, { antialias: false }]]) {
    if (ms) { await wait(ms); const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } // a canvas that failed once never works again
    try { const gl = new THREE.WebGLRenderer({ canvas, ...o }); if (!gl.getContext().isContextLost()) return gl; } catch {}
  }
  const t = $('loadT'), b = document.createElement('button'), bar = $('loadB'); if (bar) bar.hidden = true; t.textContent = 'Your phone is short of memory for the 3D picture. Close your other tabs, then try again.'; b.className = 'go'; b.textContent = 'Try again'; b.style.cssText = 'display:block;margin:16px auto 0'; b.onclick = () => location.reload(); t.append(b); window.stuck = true; return new Promise(() => {});
}
/* The fight to go back to after a fresh start, if it was only just now. */
export function wasIn() { const b = get(here, BACK); try { delete sessionStorage[BACK]; } catch {} return b && Date.now() - b.at < 45e3 ? b.code : ''; }
/* where() is the code of the fight or room you are in, or nothing. */
export function guard(gl, where, now = () => gl.getContext().isContextLost()) {
  let timer = 0, given = false; const box = $('noPic'), say = (t, b) => { box.hidden = false; $('noPicT').textContent = t; $('noPicB').hidden = !b; };
  const fresh = () => { const code = where(); if (code) put(here, BACK, { code, at: Date.now() }); location.reload(); }; $('noPicB').onclick = fresh;
  const late = () => {
    timer = 0; if (!now()) return void (box.hidden = true); if (document.hidden) return; const t = (get(here, TRIES) || []).filter(x => Date.now() - x < SPELL);
    if (t.length >= AGAIN) return say('Your phone is short of memory for the 3D picture. Close your other tabs, then try again.', true);
    const s = get(phone, LOOK); put(phone, LOOK, { i: Math.min(6, Math.max(2, (s?.i || 0) + 2)), at: Date.now() }); put(here, TRIES, [...t, Date.now()]); fresh();
  };
  const check = () => { if (given || document.hidden) return; if (now()) { if (!timer && $('noPicB').hidden) { say('Getting the picture back', false); timer = setTimeout(late, WAIT); } } else if (!box.hidden) { clearTimeout(timer); timer = 0; box.hidden = true; $('noPicB').hidden = true; } };
  gl.domElement.addEventListener('webglcontextlost', () => setTimeout(check)); gl.domElement.addEventListener('webglcontextrestored', () => setTimeout(check)); setInterval(check, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; hello(); if (given) { given = false; gl.forceContextRestore(); } check(); });
  if (room) room.onmessage = () => { if (document.hidden && !given && !now()) { given = true; gl.forceContextLoss(); } }; // the game was opened in another tab: that one needs the memory
}
/* Gives back the graphics memory of everything that is put away: arenas you have left, fighters who are gone. Before this, every arena stayed for good (71 MB on the menu, 274 MB after four arenas).
   Nothing is lost: three.js sends a picture to the graphics chip again the next time it is drawn. */
const seen = new Set(); const each = (o, f) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { for (const k in m) if (m[k]?.isTexture) f(m[k]); for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v?.isTexture) f(v); else if (Array.isArray(v)) for (const t of v) if (t?.isTexture) f(t); } } };
export function letGo(scene) { const now = new Set(); for (const c of scene.children) { const out = !c.visible && !c.isMesh; c.traverse(o => each(o, t => { if (t.isRenderTargetTexture) return; seen.add(t); if (!out) now.add(t); })); } let n = 0; for (const t of seen) if (!now.has(t)) { t.dispose(); seen.delete(t); n++; } return n; }
