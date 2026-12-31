// The painted look of every arena [owner, Dec 31, 2026]: one clear light from one side, warm on the lit side and cooler in the shade, on the fighters and the arena alike;
// brush marks and wear on whatever is built; a calmer, hazier distance, so the fighters are the brightest thing. Only the look: nothing here changes a fight.
import * as THREE from 'three';
const V = (...a) => ({ value: new THREE.Vector3(...a) });
/* What the light does to a fighter: colour of the sky and the floor on them, their lit side, their shade, the edge that faces the light; PEN is how thick the drawn line is. */
export const AIR = { airC: V(.62, .86, 1), floorC: V(.86, .74, .55), rich: { value: 1 }, lightC: V(1, 1, 1), shadeC: V(1, 1, 1), edgeC: V(0, 0, 0) }, PEN = { value: 1 }, SUN = new THREE.Vector3(.5, .78, .38).normalize();
/* The distance: how much colour is left in it, the haze over it, and how thick that is. lin: the same haze as light rather than as a picked colour. */
export const FAR = { calmS: { value: 1 }, hazeC: { value: new THREE.Color() }, hazeL: { value: new THREE.Color() }, hazeK: { value: 0 } };
const PLAIN = { sun: [.5, .78, .38], lit: [1, 1, 1], shade: [1, 1, 1], edge: [0, 0, 0], air: [.62, .86, 1], floor: [.86, .74, .55], pen: 1 };
export const MOODS = {
  day: { sun: [.64, .60, .48], lit: [1.14, 1.06, .93], shade: [0.90, 0.91, 1.00], edge: [.95, .78, .46], air: [.60, .80, 1], floor: [.80, .70, .56], pen: .72, sat: .74, haze: '#cfe0ea', k: .42, near: 44 },
  night: { sun: [.74, .46, .50], lit: [1.20, 1.03, .84], shade: [0.84, 0.80, 0.98], edge: [1.0, .68, .36], air: [.46, .42, .90], floor: [.46, .28, .62], pen: .68, sat: .78, haze: '#54466e', k: .20, near: 24 },
  tower: { sun: [.70, .46, .55], lit: [1.18, 1.02, .84], shade: [0.87, 0.84, 0.99], edge: [1.0, .66, .36], air: [.66, .60, .92], floor: [.80, .56, .50], pen: .70, sat: .72, haze: '#e8c3ae', k: .38, near: 50 },
  brazil: { sun: [.62, .60, .51], lit: [1.14, 1.06, .92], shade: [0.89, 0.91, 0.99], edge: [.95, .80, .46], air: [.60, .82, 1], floor: [.72, .72, .50], pen: .72, sat: .74, haze: '#cfe2e6', k: .40, near: 66 },
  nigeria: { sun: [.68, .52, .52], lit: [1.17, 1.04, .86], shade: [0.90, 0.86, 0.97], edge: [1.0, .72, .38], air: [.74, .70, .90], floor: [.84, .60, .46], pen: .72, sat: .74, haze: '#eed0b2', k: .38, near: 66 },
  mexico: { sun: [.66, .50, .56], lit: [1.18, 1.02, .86], shade: [0.87, 0.82, 0.99], edge: [1.0, .68, .40], air: [.62, .48, .90], floor: [.72, .42, .56], pen: .70, sat: .70, haze: '#a87aa0', k: .34, near: 66 },
  egypt: { sun: [.62, .56, .55], lit: [1.16, 1.06, .90], shade: [0.91, 0.87, 0.96], edge: [1.0, .82, .48], air: [.66, .76, .96], floor: [.88, .70, .50], pen: .72, sat: .72, haze: '#e2d3c6', k: .40, near: 66 },
  japan: { sun: [.70, .58, .34], lit: [1.17, 1.00, .92], shade: [0.85, 0.81, 1.00], edge: [1.0, .60, .66], air: [.56, .44, .94], floor: [.62, .36, .66], pen: .70, sat: .70, haze: '#7c5f96', k: .32, near: 66 },
  england: { sun: [.68, .52, .52], lit: [1.16, 1.05, .88], shade: [0.89, 0.89, 0.99], edge: [1.0, .80, .48], air: [.66, .76, .98], floor: [.78, .68, .54], pen: .72, sat: .74, haze: '#dcdde2', k: .40, near: 66 },
  iceland: { sun: [.72, .46, .52], lit: [1.15, 1.05, .92], shade: [0.86, 0.90, 1.02], edge: [1.0, .80, .52], air: [.52, .80, 1], floor: [.60, .76, .92], pen: .72, sat: .74, haze: '#a9ccd6', k: .36, near: 66 },
  usa: { sun: [.58, .46, .67], lit: [1.19, 1.03, .86], shade: [0.88, 0.84, 0.99], edge: [1.0, .68, .38], air: [.70, .62, .92], floor: [.82, .58, .52], pen: .70, sat: .74, haze: '#ecb9a4', k: .34, near: 70 },
};
let now = PLAIN; const wear = m => { SUN.set(...m.sun).normalize(); PEN.value = m.pen; for (const [k, q] of [['airC', 'air'], ['floorC', 'floor'], ['lightC', 'lit'], ['shadeC', 'shade'], ['edgeC', 'edge']]) AIR[k].value.set(...m[q]); };
/* The arena's light is on only while the arena itself is drawn, so cards, the shop and portraits keep their even light. */
export function setMood(scene, name) { now = MOODS[name] || MOODS.day; FAR.calmS.value = now.sat; FAR.hazeC.value.set(now.haze).convertLinearToSRGB(); FAR.hazeL.value.set(now.haze); FAR.hazeK.value = now.k; scene.onBeforeRender = () => wear(now); scene.onAfterRender = () => wear(PLAIN); wear(PLAIN); return now; }
export const brush = (scene, on) => { scene.fog.far = on ? 250.5 : 250; };
export const sunAt = (v, d) => v.set(...now.sun).normalize().multiplyScalar(d);
/* A far-off picture: paler and hazier towards its foot. */
export const distant = (m, sized = 1) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, FAR); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float calmS, hazeK; uniform vec3 hazeL;').replace('#include <opaque_fragment>', `outgoingLight = mix(vec3(dot(outgoingLight, vec3(.3, .59, .11))), outgoingLight, calmS);
  #ifdef USE_MAP
  outgoingLight = mix(outgoingLight, hazeL, hazeK * ${sized.toFixed(2)} * (1. - .75 * vMapUv.y));
  #endif
  #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'distant' + sized; return m; };

/* ---------- brush marks ---------- */
/* One small picture that repeats: broad strokes in the red, scuffs in the green, soft clouds in the blue. Every built thing shows it, whatever its shape. */
function strokes() {
  const N = 256; let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, sheet = (base, f) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = base; x.fillRect(0, 0, N, N); f(x); return x.getImageData(0, 0, N, N).data; }, round = (px, py, g) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) g(px + a, py + b); };
  const R = sheet('#808080', x => { x.lineCap = 'round'; for (let i = 0; i < 420; i++) { const px = rnd() * N, py = rnd() * N, a = (rnd() < .7 ? .35 : 1.9) + (rnd() - .5) * .9, l = 14 + rnd() * 46, w = 3 + rnd() * 9, u = rnd() < .5 ? '#ffffff' : '#000000', k = .06 + rnd() * .13, h = (rnd() - .5) * 10; x.strokeStyle = u; round(px, py, (X, Y) => { x.globalAlpha = k; x.lineWidth = w; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * l * .5 - Math.sin(a) * h, Y + Math.sin(a) * l * .5 + Math.cos(a) * h, X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); x.globalAlpha = k * .8; x.lineWidth = 1; x.stroke(); }); } });
  const G = sheet('#000000', x => { x.lineCap = 'round'; x.strokeStyle = '#ffffff'; for (let i = 0; i < 70; i++) { const px = rnd() * N, py = rnd() * N, a = rnd() * 7, l = 5 + rnd() * 22; x.globalAlpha = .35 + rnd() * .65; x.lineWidth = .7 + rnd() * 1.2; round(px, py, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); }); } });
  const B = sheet('#808080', x => { for (let i = 0; i < 90; i++) { const px = rnd() * N, py = rnd() * N, r = 22 + rnd() * 52, u = i % 2 ? '255,255,255' : '0,0,0', k = .16 + rnd() * .22; round(px, py, (X, Y) => { if (X < -r || Y < -r || X > N + r || Y > N + r) return; const q = x.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(${u},${k})`); q.addColorStop(1, `rgba(${u},0)`); x.fillStyle = q; x.fillRect(X - r, Y - r, 2 * r, 2 * r); }); } });
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = R[i * 4]; d[i * 4 + 1] = G[i * 4]; d[i * 4 + 2] = B[i * 4]; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/* Every arena is built from the one drawn material (toonMat in stage.js), so the brush goes on there, once. */
{ const L = THREE.ShaderLib.toon, put = (k, a, b) => { if (!L[k].includes(a)) throw Error('mood: no ' + a); L[k] = L[k].replace(a, b); };
  L.uniforms = { ...L.uniforms, moT: { value: typeof document === 'undefined' ? null : strokes() } };
  put('vertexShader', '#include <common>', '#include <common>\nvarying vec3 moP, moN;');
  put('vertexShader', '#include <fog_vertex>', `#include <fog_vertex>
  moP = transformed; moN = normal;
  #ifdef USE_INSTANCING
  moP = (instanceMatrix * vec4(transformed, 1.)).xyz;
  #endif`);
  put('fragmentShader', '#include <common>', '#include <common>\nvarying vec3 moP, moN; uniform sampler2D moT;');
  /* Phones on the lower quality steps leave the brush out. The haze is the one number every one of these materials shares, so its far end says which: past 250 means paint. */
  put('fragmentShader', '#include <opaque_fragment>', `
  #ifdef USE_FOG
  if (fogFar > 250.2) { vec3 an = abs(moN); vec2 q = an.y > .6 ? moP.xz : an.x > an.z ? moP.zy : moP.xy; vec3 a = texture2D(moT, q * .17).rgb; float w = texture2D(moT, q * .037 + .31).b, close = smoothstep(46., 9., vViewPosition.z), far = smoothstep(16., 70., vViewPosition.z);
  outgoingLight *= 1. + (a.r - .5) * .74 * close + (w - .5) * .66; outgoingLight *= mix(vec3(.86, .93, 1.13), vec3(1.13, 1.02, .87), smoothstep(.32, .68, w)); outgoingLight *= 1. - a.g * .20 * close;
  outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .59, .11))), .10 * far); }
  #endif
  #include <opaque_fragment>`); }
