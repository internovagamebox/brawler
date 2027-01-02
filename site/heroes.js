// Fighters: loads the sculpted heroes, paints them (cel shading, ink outline, faces) and hangs them on a skeleton.
// The sculpts are made by tools/sculpt.py. Weapons are built here.
import { spare, LITE } from './spare.js';
import * as THREE from 'three'; import { Bones, hang } from './bones.js';
import { AIR, PEN, SUN } from './mood.js'; export { AIR }; import { HAIRS, made, read, looks } from './maker.js'; import { pack, part as fetchPart } from './packs.js';
const { abs, max, min, hypot, atan2, sin, cos, PI } = Math;

export const LOOKS = ['tarn', 'sable', 'rook', 'juno'];
export const HERO = {
  tarn: { name: 'Tarn', skin: '#f0c3a0', hair: '#1f7f8c', eye: '#23b7c9', brow: '#125560' },
  sable: { name: 'Sable', skin: '#d99c70', hair: '#332a52', eye: '#a25be8', brow: '#241c3c', fem: 1 },
  rook: { name: 'Rook', skin: '#94603f', hair: '#e4e6ee', eye: '#f0ab1e', brow: '#c9ccd8', mask: 1 },
  juno: { name: 'Juno', skin: '#7a4a32', hair: '#3a221c', eye: '#27c48f', brow: '#20110d', fem: 1 },
};
/* The World Tour's bosses [owner, Dec 28, 2026]: their own body, colours and moves (rules in sim.js, BOSS). They never join LOOKS, so no online cast or shop shelf picks them.
   size: how big the whole figure stands. wear: their own colours, whatever country they fight for. Sculpts: tools/bosses.py. */
export const BOSSES = ['vento', 'trueno', 'zuma', 'nefra', 'oyama', 'sterling', 'freya', 'orbit'];
Object.assign(HERO, {
  zuma: { name: 'Zuma', skin: '#6b3f28', hair: '#191114', eye: '#ffb52e', brow: '#120b0c', face: 'sharp', size: 1.11, wear: ['#0f8f56', '#f3f0e4', '#24453a', '#3a2a24', '#15120f', '#6d7a92', '#f5b431', '#efe6d2', '#0a5a37', '#5a3422'] },
  freya: { name: 'Freya Storm', skin: '#f3cdb4', hair: '#f3e6b8', eye: '#37b6ff', brow: '#b99a58', fem: 1, face: 'sharp', size: 1.06, wear: ['#2f6fd6', '#c9293e', '#27365c', '#4a3a3c', '#1a1a22', '#9db3d0', '#f0bd48', '#fbfaf6', '#1d4796', '#6d4630'] },
  oyama: { name: 'Oyama', skin: '#d9a27a', hair: '#15131a', eye: '#ffd23a', brow: '#15131a', mask: 1, face: 'sharp', size: 1.08, wear: ['#3d3d58', '#6d34bd', '#34304a', '#2a2a3a', '#14141c', '#3a3d56', '#f0b83f', '#efe0ba', '#26263a', '#573624'] },
  orbit: { name: 'Severin', skin: '#e2b08c', hair: '#5cc4ff', eye: '#4fdcff', brow: '#141a30', fire: ['#f2fbff', '#5cc4ff', '#2450e0', '#0b1250'], mask: 1, face: 'sharp', size: 1.32, wear: ['#1d1e2a', '#343748', '#191a24', '#13141c', '#0c0d13', '#3b3f50', '#c3cddf', '#c3cddf', '#14151e', '#0f1017'] }, // all in black, silver at the edges [owner]
  vento: { name: 'Vento', skin: '#b87a4e', hair: '#2a1914', eye: '#27d07a', brow: '#1f120e', face: 'sharp', size: 1.08, wear: ['#1f5be0', '#16a45c', '#f6f2e6', '#7a4a2c', '#1a1416', '#c8d2e0', '#ffc62e', '#f1e6cc', '#153f9e', '#5b3420'] },
  trueno: { name: 'El Trueno', skin: '#c78a60', hair: '#f0641c', eye: '#ffd83a', brow: '#17307a', face: 'sharp', size: 1.085, wear: ['#1c5cf0', '#ff9a2c', '#1b2354', '#20264a', '#12131f', '#d3dcec', '#ffcf2e', '#f6f1e4', '#123c9f', '#23203a'] },
  nefra: { name: 'Nefra', skin: '#8f5a3a', hair: '#17131c', eye: '#2fe0d0', brow: '#120d12', fem: 1, face: 'sharp', size: 1.075, wear: ['#f7f1e2', '#10a7ad', '#0d4f5e', '#c98f2c', '#2a1c14', '#cfd8e6', '#f7bd35', '#fbf6ea', '#d8cdb4', '#d2402c'] },
  sterling: { name: 'Lady Sterling', skin: '#f6d2b8', hair: '#c4562a', eye: '#39c07a', brow: '#8a3a1c', fem: 1, face: 'sharp', size: 1.05, wear: ['#0e5340', '#b5223a', '#ece5d6', '#2b2430', '#141218', '#d5deea', '#e9ba4c', '#fdfaf2', '#0a3a2c', '#5e3524'] },
});
const PAINT = { zuma: { 5: '#6a3d2b', 7: '#c2c2ca', 8: '#e8b95a' }, oyama: { 5: '#33343c' }, orbit: { 5: '#1c1d22' }, freya: { 1: '#fbe7a2' }, sterling: { 1: '#d4582a' }, juno: { 0: '#7a4a32', 5: '#33333a' }, tarn: { 0: '#dcab8c', 5: '#2f2f35' }, sable: { 0: '#c98d62', 1: '#4b4163', 5: '#33333a' }, rook: { 0: '#94603f', 5: '#33333a' } }; // models from Tripo keep the game's own fists: these make them match
export const sizeOf = look => HERO[look]?.size || 1;
/* A character a player made joins the list under its code. `kin` is the name to look up moves and colours by. */
export const kin = look => made(look) ? 'me' : look;
export function enlist(code) { if (HERO[code]) return true; const c = read(code); if (!c) return false; HERO[code] = looks(c); return true; }
const shapeOf = look => HERO[look].shape || look;
/* Hair that is a flame [owner, Dec 29, 2026: Severin]. One clock for all; the flame's colours belong to the hero: heart, body, edge, outline. */
export const FIRE = { value: 0 }; const FIRE_MOVE = `if (fire > .5 && int(sa.x + .5) == 1) { float up = clamp((position.y - 1.74) / .60, 0., 1.), h = up * (.75 + .35 * up), ph = position.x * 19. + position.z * 14., q = fireT * 10.5 - position.y * 13.; /* each tongue leaps and drops on its own beat, and a bend runs up through it, as a real flame's does */
  float leap = sin(fireT * 9.3 + ph) * .50 + sin(fireT * 14.9 + ph * 1.7) * .30 + sin(fireT * 5.3 + ph * .6) * .35; transformed.y += h * (.030 + .115 * leap); transformed.x += h * (sin(q + ph * .35) * .060 + sin(fireT * 3.1) * .030); transformed.z += h * cos(q * .83 + ph * .5) * .050; }`;
/* Where the flame has burnt away: holes that climb and break the tips into loose licks. The same sum for the flame and for its outline. */
const BURNT = 'bool burnt(vec3 p){ float up = clamp((p.y - 1.84) / .50, 0., 1.); return up > 0. && n3(vec3(p.x * 17., p.y * 9. - fireT * 5.2, p.z * 17.)) * .72 + n3(vec3(p.x * 38., p.y * 20. - fireT * 9., p.z * 38.)) * .28 < .20 + up * .33 - (1. - smoothstep(0., .25, up)) * .3; }';
const C = h => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }; // colours stay exactly as picked
export const rgb = C;
const mixC = (a, b, k) => C(a).lerp(C(b), k);

/* ---------- cel shader, shared by fighters and weapons ---------- */
const VERT = skinned => `
#include <common>
#include <skinning_pars_vertex>
attribute vec2 sa; varying vec3 vN, vV, vW, vP; varying vec2 vUv2; varying float vS, vA, vK; uniform float fire, fireT;
void main(){
  ${skinned ? '#include <skinbase_vertex>' : ''}
  vec3 objectNormal = normal; vec3 transformed = position; ${skinned ? FIRE_MOVE : ''}
  ${skinned ? '#include <skinnormal_vertex>\n#include <skinning_vertex>' : ''}
  vP = position; vK = floor(sa.y * .5 + .2); vS = sa.x; vA = sa.y - vK * 2.; vUv2 = uv; vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
uniform vec3 pal[12]; uniform vec3 sun, glowC; uniform float flash, glow; uniform sampler2D face, skin, bump; uniform float paint; uniform vec4 dye; uniform vec2 faceAt; varying vec3 vN, vV, vW, vP; varying vec2 vUv2; varying float vS, vA, vK; uniform vec3 airC, floorC, lightC, shadeC, edgeC; uniform float rich, fire, fireT, gilt; uniform vec3 fireC[4];
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
${BURNT}
void main(){
  /* Painted models run the very same steps as the others, and their picture is blended in with plain sums. */
  float own = step(.5, vK); vec4 skinT = texture2D(skin, vUv2); int s = int(vS + .5); vec3 c = pal[0]; for (int i = 1; i < 12; i++) if (i == s) c = pal[i];
  vec3 k2 = mix(pal[2], pal[3], smoothstep(.4, .6, skinT.b / max(skinT.r + skinT.b, .01))); k2 = mix(vec3(dot(k2, vec3(.3, .59, .11))), k2, .84) * max(skinT.r, skinT.b);
  vec3 coat = mix(skinT.rgb, k2, step(1.5, vK) * max(smoothstep(.42, .64, (skinT.r - max(skinT.g, skinT.b * .5)) / max(skinT.r, .01)), smoothstep(.08, .34, (skinT.b - max(skinT.r, skinT.g)) / max(skinT.b, .01)))); if (dye.a > .5) { float gy = dot(coat, vec3(.3, .59, .11)), cloth2 = step(.90, skinT.a) * (1. - smoothstep(1.44, 1.50, vP.y)); coat = mix(coat, mix(dye.rgb * (gy * 1.9 + .06), vec3(gy), smoothstep(.62, .85, gy) * .7), cloth2 * smoothstep(.05, .16, gy)); } /* the same champion twice in one fight: the second wears other colours. Skin, metal, hair and face stay. */ c = mix(c, coat, own); float made = 1.; // 21: painted cloth in the country's two colours, kept in the picture as pure red and pure blue
  vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
  float l = dot(n, sun) * .5 + .5, e = fwidth(l) * .8 + .004, a = smoothstep(.15, .95, vA); l = l * mix(.55, 1., a) + (a - 1.) * .12;
  bool pen = s == 6 && vA < .02;
  bool flesh = s == 0, hair = s == 1, metal = s == 7 || s == 8; float drawn = 0.;
  if (s == 0 && vUv2.x > .002 && vP.z > .028) { vec4 f = texture2D(face, (vUv2 + faceAt) * .5); drawn = f.a; c = mix(c, f.rgb, f.a); l = max(l, .30 + f.a * .3); }
  bool full = rich > .5, cloth = s == 2 || s == 3 || s == 4 || s == 9 || s == 10, hide = s == 5 || s == 6 || s == 11; float px = fwidth(vP.y) + fwidth(vP.x) + fwidth(vP.z), near = 0., wash = .5;
  if (full) { near = smoothstep(.012, .003, px); wash = n3(vP * 7.) * .6 + n3(vP * 19.) * .4;
  if (drawn < .5) c *= .93 + .14 * wash;
  coat = c; if (cloth && own < .5) { c = mix(c * vec3(.72, .70, .86), c * 1.06, smoothstep(-.05, .75, vP.y * .55 + wash * .25)); float q = n3(vec3(vP.x * 15., vP.y * 6. + vP.x * 7., vP.z * 15.)), f = 1. - abs(q * 2. - 1.); float w = fwidth(f) + .02; l -= smoothstep(.88 - w, .90 + w, f) * .05; l += smoothstep(.55, .72, q) * .03; vec3 t = vP * 210.; c *= 1. - near * near * .035 * step(.5, fract((t.x + t.z) * .5 + step(.5, fract(t.y * .5)) * .5)) * step(.25, fract(t.y)); }
  if (hide) { float q = n3(vP * 46.); c = mix(c * .80, c * 1.35 + .025, smoothstep(.35, .8, q * .5 + wash * .5)); }
  if (hair) { float st = n3(vec3(vP.x * 70., vP.y * 9., vP.z * 70.)), s2 = n3(vec3(vP.x * 26., vP.y * 5., vP.z * 26.)); c = mix(c * vec3(.86, .87, .93), c * 1.20 + .02, smoothstep(.30, .62, st * .4 + s2 * .6)); c = mix(c, min(c * 1.5 + .05, 1.), smoothstep(1.62, 1.95, vP.y) * .45); }
  c = mix(c, coat, own); }
  if (!pen && !(hair && fire > .5)) { coat = c; made = metal ? .68 : flesh || paint > .5 && s == 5 ? .84 : 1.; if (drawn < .5) { float gy = dot(c, vec3(.3, .59, .11)); c = mix(vec3(gy), c, flesh ? 1. : .80); c *= mix(flesh ? vec3(.90, .83, .81) : vec3(.46, .42, .50), vec3(1.), a); if (metal) c = mix(c * c * .55 + c * .32, c * vec3(.98, .90, .80), gilt); else if (!flesh && !hair) c *= .90; } c = mix(c, coat, own); made = mix(made, skinT.a, own); // a painted model: its own colours and surface, with one soft drawn shadow over them and nothing else
    vec3 m = n;
    vec3 dx = dFdx(vW), dy = dFdy(vW), t = texture2D(bump, vUv2).xyz * 2. - 1.; vec2 ux = dFdx(vUv2), uy = dFdy(vUv2); vec3 p1 = cross(dy, n), p0 = cross(n, dx), T = p1 * ux.x + p0 * uy.x, B = p1 * ux.y + p0 * uy.y; float d = max(max(dot(T, T), dot(B, B)), 1e-20); m = normalize(n + own * ((T * t.x - B * t.y) / sqrt(d) + n * (max(t.z, .1) - 1.)));
    float q = dot(m, sun) * .5 + .5, lit = smoothstep(.36, .50, q), iron = 1. - smoothstep(.70, .82, made), sk = smoothstep(.76, .84, made) * (1. - smoothstep(.88, .97, made)), rm = 1. - max(dot(m, v), 0.);
    vec3 o = c * mix(mix(mix(vec3(.66, .65, .80), vec3(.92, .92, 1.08), own), mix(vec3(.95, .82, .78), vec3(1.12, .94, .88), own), sk), mix(vec3(1.13, 1.11, 1.06), vec3(1.42, 1.39, 1.32), own), max(lit, drawn * .8)) * (.90 + .16 * smoothstep(.5, .95, q)); o *= mix(mix(.70 + .42 * smoothstep(.12, .92, q), 1., drawn) * mix(1., .80 + .24 * smoothstep(-.6, .7, m.y), 1. - drawn), 1., own);
    o += airC * max(m.y, 0.) * .05 + floorC * max(-m.y, 0.) * .05; float sp = max(dot(m, normalize(sun + v)), 0.); o += vec3(1., .97, .9) * iron * (pow(sp, 40.) * .5 + pow(sp, 9.) * .14); o += (airC * .5 + c) * smoothstep(.55, .95, rm) * .22 * (.4 + .6 * lit) * (1. - drawn);
    if (metal) { vec3 r = reflect(-v, m); o = mix(o, mix(mix(floorC * .5, vec3(.62, .40, .16), gilt), mix(airC * 1.15, vec3(1.34, 1.20, .92), gilt), smoothstep(-.25, .35, r.y)) * (c * 1.3 + mix(.22, .10, gilt)), .45); if (gilt > .5) { float g = vP.y + vP.x * .5 + vP.z * .3, at = fract(fireT * .17) * 6. - .6; o += vec3(1., .93, .70) * smoothstep(.085, .0, abs(g - at)) * .55; } } if (hair) { float band = 1. - abs(n.y - .42 + .06 * sin(n.x * 22.)) * 4.; o += (c * .5 + .05) * smoothstep(.1, .9, band) * lit * .6; }
    o *= mix(shadeC, lightC, max(lit, drawn * .55)); o += edgeC * smoothstep(.60, .78, rm) * smoothstep(.05, .45, dot(m, sun)) * .75; // the arena's own light
    o = mix(o, glowC, glow * (.45 + .55 * rm)); o = mix(o, vec3(1.), flash); gl_FragColor = vec4(min(o, 1.), 1.); return; }
  vec3 sh = flesh ? c * vec3(.90, .76, .71) : c * vec3(.56, .54, .66) + vec3(.0, .002, .02), dk = flesh ? sh * vec3(.95, .91, .92) : sh * .84;
  vec3 o = mix(sh, c, smoothstep(.40 - e, .40 + e, l)); o = mix(dk, o, smoothstep(.215 - e, .215 + e, l));
  o = mix(o, min(c * 1.10 + vec3(.05, .035, .0), 1.), smoothstep(.80 - e, .80 + e, l) * (1. - drawn) * .8); // a third, sunlit tone
  o += c * (flesh ? vec3(.20, .03, .0) : vec3(.14, .05, .02)) * smoothstep(.07, .0, abs(l - .405)) * .8; // warm glow where light meets shadow
  o += airC * max(n.y, 0.) * .10 * (1. - step(.4, l) * .6) + floorC * max(-n.y, 0.) * .22;
  vec3 h = normalize(sun + v); float sp = dot(n, h);
  if (hair) { float band = 1. - abs(n.y - .42 + .06 * sin(n.x * 22.)) * 5.5; o = mix(o, min(c * 1.45 + .13, 1.), smoothstep(.45, .55, band) * step(.42, l) * .38); }
  if (metal) { float m = n.y * .5 + .5 + dot(n, v) * .25; o = mix(o, min(c * 1.35 + .10, 1.), smoothstep(.74, .77, m)); o = mix(o, vec3(1.), smoothstep(.965, .975, sp) * .8); vec3 q = reflect(-v, n); o = mix(o, mix(floorC, airC, smoothstep(-.1, .12, q.y)) * (c + .25), .38); o += vec3(1.) * smoothstep(.10, .0, abs(q.y - .18)) * .16; if (full) o *= 1. - step(.80, n3(vec3(vP.x * 240., vP.y * 8., vP.z * 24.))) * near * .14; }
  if (hide) o += vec3(.22) * smoothstep(.90, .95, sp);
  
  float rim = 1. - max(dot(n, v), 0.); o = mix(o, min(o * 1.10 + vec3(.05, .05, .03), 1.), smoothstep(.72, .76, rim) * smoothstep(.1, .4, dot(n, sun)) * (1. - drawn));
  float edge = smoothstep(.60, .72, rim) * smoothstep(-.35, .25, dot(n, normalize(vec3(-sun.x, .35, -sun.z)))); o = mix(o, airC * 1.15 + c * .25, edge * .16 * (1. - drawn)); // light from the sky catching the far side
  if (hair && fire > .5) { if (burnt(vP)) discard; float up = clamp((vP.y - 1.70) / .58, 0., 1.), q = n3(vec3(vP.x * 15., vP.y * 8. - fireT * 5.4, vP.z * 15.)) * .7 + n3(vec3(vP.x * 34., vP.y * 17. - fireT * 9.2, vP.z * 34.)) * .3, k = max(dot(n, v), 0.) * .62 + q * .62 - up * .46, w = fwidth(k) + .015; o = mix(fireC[2], fireC[1], smoothstep(.40 - w, .40 + w, k)); o = mix(o, mix(fireC[1], fireC[0], .55), smoothstep(.60 - w, .60 + w, k)); o = mix(o, fireC[0], smoothstep(.78 - w, .78 + w, k)); }
  o = mix(o, glowC, glow * (.45 + .55 * rim)); o = mix(o, vec3(1.), flash); if (pen) o = mix(vec3(.045, .035, .055), glowC, glow * .5); gl_FragColor = vec4(o, 1.);
}`;
const INK_V = skinned => `
#include <common>
#include <skinning_pars_vertex>

#ifndef THIN
#define THIN .55
#endif
attribute vec2 sa; attribute vec3 sn; uniform float thick, pen, fire, fireT; uniform vec3 pal[12], fireC[4]; varying vec3 vC, vP; varying float vF;
void main(){
  vP = position; vF = fire > .5 && int(sa.x + .5) == 1 ? 1. : 0.; int s = int(sa.x + .5); vC = pal[clamp(s, 0, 11)] * .05 + vec3(.040, .032, .050); // black, as in a drawn cartoon
  ${skinned ? '#include <skinbase_vertex>' : ''}
  vec3 objectNormal = normal;
  #ifdef SMOOTH
  objectNormal = sn;
  #endif
  vec3 transformed = position; ${skinned ? FIRE_MOVE + ' if (fire > .5 && s == 1) vC = mix(fireC[3], fireC[2], .8);' : ''}
  ${skinned ? '#include <skinnormal_vertex>\n#include <skinning_vertex>' : ''}
  vec4 p = modelViewMatrix * vec4(transformed, 1.); vec3 n = normalize(normalMatrix * objectNormal); p.xyz += n * clamp(-p.z * .00165, .0030, .026) * thick * pen * THIN * (.55 + .45 * (sa.y - floor(sa.y * .5 + .2) * 2.)) * (s == 0 && abs(position.x) < .024 && position.z > .08 && position.y > 1.580 && position.y < 1.650 ? smoothstep(.78, .96, abs(n.x)) : 1.); /* seen from the front the nose is drawn by hand; from the side it gets its line */ gl_Position = projectionMatrix * p;
}`;
const INK_F = `varying vec3 vC, vP; varying float vF; uniform float fireT;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
${BURNT}
void main(){ if (vF > .5 && burnt(vP)) discard; gl_FragColor = vec4(vC, 1.); }`;
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
const NOFIRE = { fire: { value: 0 }, fireT: FIRE, fireC: { value: [0, 0, 0, 0].map(() => new THREE.Vector3()) } };
export const toon = (pal, face, skinned = true) => new THREE.ShaderMaterial({ vertexShader: VERT(skinned), fragmentShader: FRAG, side: THREE.FrontSide,  uniforms: { pal: { value: pal }, sun: { value: SUN }, flash: { value: 0 }, glow: { value: 0 }, glowC: { value: C('#ffd84a') }, face: { value: face || blank }, skin: { value: blank }, bump: { value: blank }, paint: { value: 0 }, dye: { value: new THREE.Vector4(0, 0, 0, 0) }, faceAt: { value: new THREE.Vector2(0, 0) }, gilt: { value: 0 }, ...AIR, ...NOFIRE } });
export const inkMat = (skinned, pal) => new THREE.ShaderMaterial({ vertexShader: INK_V(skinned), fragmentShader: INK_F, side: THREE.BackSide, uniforms: { pal: { value: pal }, thick: { value: .7 }, pen: PEN, ...NOFIRE } });


/* ---------- colours: every hero wears the player's country ---------- */
const clamp1 = q => Math.min(1, Math.max(0, q));
const BLACK = { 2: '#22232f', 4: '#191a24', 5: '#111219', 10: '#15161f', 11: '#30313d' }; // the ninja's cloth. Its trim is the country's two colours
const WHITE = { 2: '#efeaf0', 4: '#e6e0ec', 9: '#ffffff', 10: '#bdb4d4' }; // the karate uniform's cloth
const WOOL = { 2: '#e2512f', 3: '#2f62b8', 4: '#3d4468', 5: '#7a5138', 9: '#fff6e6', 10: '#ffc93a' }; // Iceland's: a red wool jumper with a cream and gold pattern, a blue bobble hat, fur boots
const GUARD = { 2: '#e0242f', 3: '#24336e', 4: '#23253a', 5: '#171822', 9: '#ffffff', 10: '#a3142a', 11: '#20202b' }; // the royal guard's: a red coat, navy cuffs, white belt, black fur hat
const FLIGHT = { 2: '#ff7a24', 3: '#2c57b8', 4: '#e8621a', 5: '#2b3157', 9: '#f7f8ff', 10: '#ffcf3a', 11: '#2b3157' }; // the USA's: an orange launch suit, white helmet and pack, navy boots and straps, a gold visor
const GILT = { 4: '#232a56', 5: '#1b2146', 7: '#ffe596', 8: '#ffc224', 9: '#fffaf0', 10: '#232a5c', 11: '#1b2146' }; // the prize for every treasure: two golds over midnight blue. Its tails keep the country's own colour
/* The flight captain: a white suit with a red stripe. */
export const commander = pal => { for (const [k, v] of [[2, '#f4f6ff'], [3, '#d8343c'], [4, '#dfe4f6'], [5, '#24407e'], [9, '#d8343c'], [11, '#24407e']]) pal[k].copy(C(v)); };
/* The captain of the guard: a white coat with red trim. */
export const captain = pal => { for (const [k, c] of [[2, '#f6f1ea'], [3, '#d41f2f'], [4, '#7a1424'], [9, '#ffd23a'], [10, '#cfc4b8']]) pal[k].copy(C(c)); };
/* The champion's uniform: black, with a red belt. */
export const blackBelt = pal => { for (const [k, c] of [[2, '#2b2a38'], [4, '#23222e'], [9, '#4a4759'], [10, '#f2bf45'], [3, '#e23645']]) pal[k].copy(C(c)); };
export function palette(look, c1, c2, fit) {
  if (HERO[look].wear && !fit) return [HERO[look].skin, HERO[look].hair, ...HERO[look].wear].map(C);
  const H = HERO[look], light = q => { const v = C(q); return v.x * .3 + v.y * .6 + v.z * .1; }, rich = v => { const g = (v.x + v.y + v.z) / 3; return v.set(clamp1(g + (v.x - g) * 1.28), clamp1(g + (v.y - g) * 1.28), clamp1(g + (v.z - g) * 1.28)); }, top = light(c1) > .82 ? mixC(c1, '#dfe6f4', .35) : rich(C(c1)), trim = rich(C(c2));
  const pal = [C(H.skin), C(H.hair), top, trim, C('#343a4e'), C('#262733'), C('#14151c'), C('#c3cddb'), C('#f2bf45'), C('#ece4d4'), top.clone().multiplyScalar(.62), C('#6b4532')];
  if (fit === 'ninja') { const dull = v => v.x * .3 + v.y * .6 + v.z * .1 < .16; pal[9] = dull(trim) ? C('#ece4d4') : trim; pal[3] = dull(top) ? trim : top; for (const k in BLACK) pal[k] = C(BLACK[k]); }
  if (fit === 'gi') { const plain = v => { const l = v.x * .3 + v.y * .6 + v.z * .1; return l > .8 || l < .1; }; pal[3] = plain(trim) ? plain(top) ? C('#d8343f') : top : trim; for (const k in WHITE) pal[k] = C(WHITE[k]); } if (fit === 'guard') for (const k in GUARD) pal[k] = C(GUARD[k]); if (fit === 'wool') for (const k in WOOL) pal[k] = C(WOOL[k]); if (fit === 'flight') for (const k in FLIGHT) pal[k] = C(FLIGHT[k]); if (fit === 'gold') for (const k in GILT) pal[k] = C(GILT[k]); return pal; // the belt is the country's own colour
}

/* ---------- faces: four expressions on one sheet ---------- */
/* Drawn to grown-up proportions: narrow angled eyes, low brows, the nose half way from eyes to chin, a small firm mouth two thirds down. */
const faces = {}, STYLE = { bold: {}, gentle: { sy: 1.16, in: -9, out: 11, T: .74, smile: 7 }, sharp: { sy: .84, sx: 1.05, tilt: -.13, in: 3, out: -5, T: 1.12, thin: 1 }, warm: { sx: .97, sy: 1.08, tilt: .03, in: -5, out: 7, nose: 1.5, lips: 1.35, smile: 4 } }; // the four faces a player can choose
const kept = []; const keep = (key, drop) => { kept.push([key, drop]); if (kept.length > 5) kept.shift()[1](); }; // faces of made-up characters: only the last few stay in memory
export function faceSheet(look, c1, c2, big = 1) {
  const H = HERO[look], fkey = look + (H.extra === 'paint' ? c1 + c2 : '') + (big > 1 ? big : ''); if (faces[fkey]) return faces[fkey]; const art = () => faceArt(look, c1, c2, big > 1 ? big : LITE.on ? .5 : 1), t = new THREE.CanvasTexture(art()); t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (H.made) keep(fkey, () => { t.dispose(); delete faces[fkey]; }); return faces[fkey] = spare(t, art);
}
function faceArt(look, c1, c2, big) { // calm, shouting, hurt, focused
  const H = HERO[look], Y = STYLE[H.face] || {}, fuller = Y.lips || 1, wide = Y.nose || 1, N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N * 2 * big; const x = cv.getContext('2d'); x.scale(big, big); x.lineCap = x.lineJoin = 'round'; const INK = '#0c0a10', tone = C(H.skin), dark = tone.x * .3 + tone.y * .6 + tone.z * .1 < .46;
  for (let k = 0; k < 4; k++) { x.save(); x.translate((k % 2) * N, (k >> 1) * N); x.beginPath(); x.rect(0, 0, N, N); x.clip(); const ey = 166, fem = H.fem, m = N / 2;
    for (const s of [-1, 1]) { x.save(); x.translate(m + s * 104, ey); x.scale(s * 1.36 * (Y.sx || 1), (fem ? 1.56 : 1.46) * (Y.sy || 1)); x.rotate(Y.tilt || 0); const open = [1, 1.22, 1, .86][k];
      if (k === 2) { x.strokeStyle = INK; x.lineWidth = 9; x.beginPath(); x.moveTo(-40, -14); x.lineTo(28, 5); x.lineTo(-36, 20); x.stroke(); }
      else {
        const up = -23 * open, lid = () => { x.moveTo(-46, 13); x.quadraticCurveTo(-34, up + 5, -4, up); x.quadraticCurveTo(30, up - 2, 51, -9); }, eye = () => { x.beginPath(); lid(); x.quadraticCurveTo(40, 12, 14, 18); x.quadraticCurveTo(-18, 22, -46, 13); x.closePath(); };
        x.fillStyle = '#f6f8fc'; eye(); x.fill(); x.save(); eye(); x.clip();
        const g = x.createLinearGradient(0, -24, 0, 20); g.addColorStop(0, '#12121e'); g.addColorStop(.45, H.eye); g.addColorStop(1, '#ffffff'); x.fillStyle = INK; x.beginPath(); x.ellipse(1, -3, 24, 25.5, 0, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.ellipse(1, -3, 20.5, 22, 0, 0, 7); x.fill();
        x.fillStyle = INK; x.beginPath(); x.ellipse(1, -4, 7, 9, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(30,30,60,.34)'; x.fillRect(-60, up - 4, 120, 12); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(1 + s * 8, -11, 5.5, 6, 0, 0, 7); x.fill(); x.restore();
        x.fillStyle = INK; x.beginPath(); lid(); x.lineTo(fem ? 66 : 58, fem ? -22 : -14); x.quadraticCurveTo(30, up - (fem ? 15 : 11), -4, up - 8); x.quadraticCurveTo(-36, up - 3, -49, 16); x.closePath(); x.fill(); // the upper lid swells, then tapers
        if (fem) { x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.moveTo(48, -11); x.lineTo(68, -12); x.stroke(); }
        x.strokeStyle = INK; x.lineWidth = 3.6; x.beginPath(); x.moveTo(46, 3); x.quadraticCurveTo(34, 17, 6, 20); x.stroke(); x.lineWidth = 2.6; x.globalAlpha = .55; x.beginPath(); x.moveTo(-26, up - 9); x.quadraticCurveTo(8, up - 21, 46, up - 5); x.stroke(); x.globalAlpha = 1;
      }
      const [a, b, c] = [[-16, -37, -43], [-19, -49, -46], [-41, -40, -24], [-17, -40, -39]][k].map((q, i) => q + (k === 2 ? 0 : [Y.in || 0, ((Y.in || 0) + (Y.out || 0)) / 2, Y.out || 0][i])), T = (fem ? .72 : 1) * (Y.T || 1); x.fillStyle = H.brow; x.strokeStyle = INK; x.lineWidth = 2.4; x.beginPath(); x.moveTo(-54, a - 3); x.lineTo(-49, a - 17 * T); x.quadraticCurveTo(10, b - 13 * T, 66, c + 3); x.quadraticCurveTo(12, b + 1, -54, a - 3); x.closePath(); x.fill(); if (look !== 'juno') x.stroke(); x.restore(); }
    if (H.extra) extras(x, H, m, c1, c2, dark);
    const line = 'rgba(24,12,16,.92)', shade = dark ? 'rgba(40,16,16,.34)' : 'rgba(150,70,55,.36)';
    x.fillStyle = shade; x.beginPath(); x.moveTo(m - 13, 190); x.quadraticCurveTo(m - 17, 262, m - 27, 318); x.quadraticCurveTo(m - 12, 336, m + 4, 330); x.quadraticCurveTo(m - 9, 300, m - 13, 190); x.closePath(); x.fill(); // the shaded side of the nose
    x.strokeStyle = line; x.lineWidth = 4.2; x.beginPath(); x.moveTo(m - 25 * wide, 322); x.quadraticCurveTo(m - 13 * wide, 335, m - 2, 334); x.stroke(); if (wide > 1) { x.beginPath(); x.moveTo(m - 30 * wide, 304); x.quadraticCurveTo(m - 34 * wide, 316, m - 25 * wide, 324); x.moveTo(m + 30 * wide, 304); x.quadraticCurveTo(m + 34 * wide, 316, m + 25 * wide, 324); x.stroke(); } x.lineWidth = 3.6; x.beginPath(); x.moveTo(m + 11 * wide, 333); x.lineTo(m + 20 * wide, 327); x.stroke();
    if (!H.mask) { const my = 394; if (k === 1) { x.fillStyle = '#5c1520'; x.strokeStyle = INK; x.lineWidth = 5; const lips = () => { x.beginPath(); x.moveTo(m - 54, my - 22); x.quadraticCurveTo(m, my - 32, m + 54, my - 22); x.quadraticCurveTo(m + 38, my + 42, m, my + 42); x.quadraticCurveTo(m - 38, my + 42, m - 54, my - 22); x.closePath(); }; lips(); x.fill(); x.save(); x.clip(); x.fillStyle = '#fff'; x.fillRect(m - 60, my - 32, 120, 19); x.fillStyle = '#d8596a'; x.beginPath(); x.ellipse(m, my + 38, 30, 18, 0, 0, 7); x.fill(); x.restore(); lips(); x.stroke(); }
      else { const sm = k ? 0 : Y.smile || 0; if ((fem || fuller > 1) && k !== 2) { x.fillStyle = dark ? 'rgba(120,40,44,.55)' : 'rgba(190,74,78,.45)'; x.beginPath(); x.moveTo(m - 40, my); x.quadraticCurveTo(m - 14, my - 14 * fuller, m, my - 7 * fuller); x.quadraticCurveTo(m + 14, my - 14 * fuller, m + 40, my); x.quadraticCurveTo(m, my + 32 * fuller, m - 40, my); x.fill(); }
        x.strokeStyle = line; x.lineWidth = 5; x.beginPath(); if (k === 2) { x.moveTo(m - 40, my + 7); x.lineTo(m - 14, my - 7); x.lineTo(m + 12, my + 8); x.lineTo(m + 40, my - 6); } else { x.moveTo(m - 47, my + 3 - sm); x.quadraticCurveTo(m - 20, my - 4 + sm, m, my + 1 + sm); x.quadraticCurveTo(m + 20, my - 4 + sm, m + 47, my + (k ? 5 : 1) - sm * 1.4); } x.stroke();
        if (k !== 2) { x.lineWidth = 3; x.globalAlpha = .6; x.beginPath(); x.moveTo(m - 17, my + 24); x.quadraticCurveTo(m, my + 29, m + 17, my + 24); x.stroke(); x.globalAlpha = 1; } } }
    x.restore(); }
  return cv;
}
/* Marks on the face: drawn under the nose and mouth, over the skin. */
function extras(x, H, m, c1, c2, dark) {
  if (H.extra === 'freckles') { x.fillStyle = dark ? 'rgba(48,20,14,.50)' : 'rgba(168,88,52,.55)'; for (const [a, b, r] of [[60, 268, 5], [84, 284, 6], [108, 266, 5], [132, 282, 6], [152, 262, 5], [98, 304, 5], [124, 306, 4], [40, 284, 4], [14, 262, 4]]) for (const s of [-1, 1]) { x.beginPath(); x.arc(m + s * a + (s > 0 ? 5 : 0), b + (s > 0 ? 5 : 0), r, 0, 7); x.fill(); } }
  if (H.extra === 'paint') for (const s of [-1, 1]) [[252, c1], [286, c2]].forEach(([y, c], i) => { x.fillStyle = c; x.strokeStyle = '#0c0a10'; x.lineWidth = 3; x.beginPath(); x.moveTo(m + s * 58, y + 6); x.lineTo(m + s * (176 - i * 14), y - 14); x.lineTo(m + s * (170 - i * 14), y + 9); x.lineTo(m + s * 62, y + 25); x.closePath(); x.fill(); x.stroke(); });
  if (H.extra === 'scar') { x.lineCap = 'round'; for (const [w, c] of [[17, dark ? '#3a1a16' : '#8e4438'], [8, dark ? '#c98d76' : '#f8d0c0']]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(m + 128, 74); x.quadraticCurveTo(m + 112, 180, m + 142, 300); x.moveTo(m + 112, 248); x.lineTo(m + 150, 236); x.stroke(); } }
  if (H.extra === 'goatee') { x.fillStyle = H.hair; x.strokeStyle = '#0c0a10'; x.lineWidth = 3; x.beginPath(); x.moveTo(m, 352); x.quadraticCurveTo(m - 46, 350, m - 72, 396); x.quadraticCurveTo(m - 70, 450, m - 44, 512); x.lineTo(m + 44, 512); x.quadraticCurveTo(m + 70, 450, m + 72, 396); x.quadraticCurveTo(m + 46, 350, m, 352); x.closePath(); x.moveTo(m, 370); x.quadraticCurveTo(m + 36, 368, m + 54, 396); x.quadraticCurveTo(m + 30, 432, m, 434); x.quadraticCurveTo(m - 30, 432, m - 54, 396); x.quadraticCurveTo(m - 36, 368, m, 370); x.closePath(); x.fill('evenodd'); x.stroke(); }
}

const SHADE = new THREE.MeshBasicMaterial();
/* ---------- loading ---------- */
const store = {}; const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
/* Each hero, head, hairstyle and outfit is its own file in site/parts/, fetched when somebody on screen needs it. An outfit comes in two builds, and only the one that fits is fetched. */
const raws = {}, keep1 = f => again => fetchPart('parts/' + f + '.js', again).then(d => { Object.assign(raws, d); });
export const FIT_NAMES = ['starter', 'marshal', 'silk', 'iron', 'ring', 'ninja', 'gi', 'guard', 'wool', 'flight', 'gold', 'titan', 'suit', 'army'];
for (const k of [...LOOKS, ...BOSSES]) pack(k, BOSSES.includes(k) ? 420 : 215, again => fetchPart('parts/hero-' + k + '.js', again).then(d => { raws[k] = d[k]; store[k] = build(d[k]); }), true);
export const GEAR = ['gun', 'katana', 'hammer', 'sword']; for (const k of GEAR) pack('gear-' + k, 50, again => fetchPart('parts/gear-' + k + '.js', again).then(arm)); // weapons anyone can hold
for (const b of 'mf') { pack('head-' + b, 37, keep1('head-' + b)); for (const f of FIT_NAMES) pack(f + '_' + b, 150, keep1('fit-' + f + '-' + b)); }
for (const [h] of HAIRS) if (h !== 'none') pack('hair-' + h, 36, keep1('hair-' + h));
/* Everything needed to draw this character in this outfit. */
export function packsFor(look, fit = '') {
  const c = read(look), body = f => f + '_' + (c ? c.build : HERO[look].fem ? 'f' : 'm'); if (!c) return [look, fit && body(fit)].filter(Boolean);
  return ['head-' + c.build, c.hair !== 'none' && 'hair-' + c.hair, body(fit || 'starter')].filter(Boolean);
}
export const hasFit = (fit, look) => !!fit && !!raws[fit + (HERO[look].fem ? '_f' : '_m')];
const T3 = { p: Int16Array, n: Int8Array, sa: Uint8Array, uv: Uint8Array, bi: Uint8Array, bw: Uint8Array, f: Uint16Array, sn: Int8Array, uv16: Uint16Array }, WIDE = { p: 3, n: 3, sa: 2, uv: 2, bi: 4, bw: 4, sn: 3, uv16: 2 };
const open = d => { const o = { head: d.head }; for (const k in T3) if (d[k]) o[k] = typeof d[k] === 'string' ? new T3[k](raw(d[k])) : d[k]; return o; };
/* the head stretches of the hero, then the outfit's body, with the bones numbered again */
const HATS = new Set(['guard', 'wool', 'flight', 'army']);
function put(head, body, map, hat) {
  const H = open(head), B = open(body), o = {}, nv = H.head.reduce((a, r) => a + r[1] - r[0], 0), nf = H.head.reduce((a, r) => a + r[3] - r[2], 0);
  if (H.uv16) { B.sn = B.n; B.uv16 = Uint16Array.from(B.uv, (q, i) => (i % 2 && (q || B.uv[i - 1]) ? 1 - q / 255 : q / 255) * 65535); } // a painted head on a sculpted outfit
  if (H.head.length > 1 && H.uv16 && hat) H.head = H.head.slice(0, 1); // the fringe goes under the hat
  if (head.out) { B.p = B.p.slice(); for (let i = 0; i < B.p.length; i += 3) { const y = B.p[i + 1] / 12000, z = B.p[i + 2] / 12000; if (y > 1.52 && z > 0) B.p[i + 2] += head.out * 12000 * Math.min(1, z / .06) * Math.min(1, (y - 1.52) / .03); } } // masks and straps sit on the face as it is
  for (const k in WIDE) if (H[k]) { const w = WIDE[k], a = o[k] = new T3[k](nv * w + B[k].length); let at = 0; for (const r of H.head) { const q = H[k].subarray(r[0] * w, r[1] * w); a.set(k === 'bi' ? q.map(b => map[b] ?? 0) : q, at); at += q.length; } a.set(B[k], at); }
  const f = o.f = new Uint16Array(nf * 3 + B.f.length); let at = 0, v = 0; for (const r of H.head) { for (let i = r[2] * 3; i < r[3] * 3; i++) f[at++] = H.f[i] - r[0] + v; v += r[1] - r[0]; } for (let i = 0; i < B.f.length; i++) f[at++] = B.f[i] + v; return o;
}
/* A made-up character's head: the bare head, the hair and the beard as one. The pieces share the same bones; hair adds its own at the end. */
const several = (ds, at) => { const P = ds.map(d => open(at ? d[at] : d)), o = {}; for (const k in WIDE) if (P[0][k]) { const a = o[k] = new T3[k](P.reduce((n, q) => n + q[k].length, 0)); let i = 0; for (const q of P) { a.set(q[k], i); i += q[k].length; } }
  const f = o.f = new Uint16Array(P.reduce((n, q) => n + q.f.length, 0)); let i = 0, v = 0; for (const q of P) { for (const j of q.f) f[i++] = j + v; v += q.p.length / 3; } o.head = [[0, v, 0, i / 3]]; return o; };
function rawOf(look) {
  if (!HERO[look].made) return raws[look]; const [b, hair, beard] = HERO[look].shape.split('/'), ds = [raws['head-' + b], raws['hair-' + hair], beard && raws['beard-' + b]].filter(Boolean), long = ds.find(d => d.chains.length) || ds[0];
  return { bones: long.bones, chains: long.chains, ...several(ds), mid: several(ds, 'mid'), low: several(ds, 'low') };
}
const recent = []; const remember = key => { const i = recent.indexOf(key); if (i >= 0) recent.splice(i, 1); recent.push(key); if (recent.length > 8) { const k = recent.shift(), s = store[k]; delete store[k]; for (const g of [s.g, s.mid, s.tiny, s.lg]) g.dispose(); } }; // safe while still on screen: three.js sends the shape again
function dressed(look, fit) {
  const mine_ = HERO[look].made, key = shapeOf(look) + '+' + fit; if (mine_ && store[key]) remember(key); if (store[key]) return store[key]; const H = rawOf(look), B = raws[fit + (HERO[look].fem ? '_f' : '_m')]; if (!B) return store[look]; if (B.skin) return store[fit + (HERO[look].fem ? '_f' : '_m')] ||= Object.assign(build(B), { whole: true }); /* a painted suit with a helmet: nothing of the wearer shows */ if (mine_) remember(key);
  const mine = H.chains.filter(c => H.bones.find(b => b[0] === c[0])[1] === 'head'), own = new Set(mine.flat()), bones = [...B.bones, ...H.bones.filter(b => own.has(b[0]))], at = Object.fromEntries(bones.map((b, i) => [b[0], i])), map = H.bones.map(b => at[b[0]]);
  const kit = store[key] = build({ bones, chains: [...B.chains, ...mine], ...put(H, B, map, HATS.has(fit)), mid: put(H.mid || H, B.mid, map, HATS.has(fit)), low: put(H.low, B.low, map) }); if (H.skin) kit.skin = store[look].skin; return kit;
}
const FLAT = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); FLAT.needsUpdate = true; // no fine surface: without it the light on a weapon bends any way it likes
const BLADES = {}; // weapons that came with a fighter's model
/* Every point carries a colour number and its shade. The colour number must stay inside the list of 12: painted surfaces once used 20 and 21, and although the drawing code checked first, iPhones looked past the end of the list and lost the 3D picture (Dec 30, 2026). A painted surface is now number 2 with 2 (its own picture) or 4 (cloth in the country's colours) added to the shade. */
const label = (n, shade) => n < 12 ? [n, shade] : [2, shade + (n === 21 ? 4 : 2)], labels = sa => { const o = new Float32Array(sa.length); for (let i = 0; i < sa.length; i += 2) [o[i], o[i + 1]] = label(sa[i], sa[i + 1] / 255); return o; };
function arm(d) { const b = open(d), w = new THREE.BufferGeometry(), t = new THREE.TextureLoader().load(d.skin), at = (k, n, s, by) => w.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(n, q => q / by), s)); t.flipY = false; t.anisotropy = 8; at('position', b.p, 3, 12000); at('normal', b.n, 3, 127); at('uv', b.uv16, 2, 65535); at('sa', new Float32Array(b.p.length / 3 * 2).map((_, i) => label(d.team ? 21 : 20, 1)[i % 2]), 2, 1); w.setIndex(new THREE.BufferAttribute(b.f, 1)); BLADES[d.kind] = { w, t }; }
/* The same points joined by far fewer triangles, worked out here for the outfits, whose files have no far shape: points that share a small cube, a colour and a bone become one of them. Cubes of 4.5 cm are about a pixel or two at the distance this is for. */
function rough(g, size) {
  const P = g.attributes.position.array, A = g.attributes.sa?.array, B = g.attributes.skinIndex?.array, ix = g.index.array, n = P.length / 3, cells = new Map(), of = new Int32Array(n), sum = [], best = [], q = v => Math.round(v / size);
  for (let i = 0; i < n; i++) { const k = q(P[i * 3]) + ',' + q(P[i * 3 + 1]) + ',' + q(P[i * 3 + 2]) + ',' + (A ? A[i * 2] : 0) + ',' + (B ? B[i * 4] : 0); let c = cells.get(k); if (c === undefined) { cells.set(k, c = sum.length); sum.push([0, 0, 0, 0]); } const s = sum[c]; s[0] += P[i * 3]; s[1] += P[i * 3 + 1]; s[2] += P[i * 3 + 2]; s[3]++; of[i] = c; }
  for (let i = 0; i < n; i++) { const c = of[i], s = sum[c], d = hypot(P[i * 3] - s[0] / s[3], P[i * 3 + 1] - s[1] / s[3], P[i * 3 + 2] - s[2] / s[3]); if (!best[c] || d < best[c][1]) best[c] = [i, d]; }
  const f = [], seen = new Set(); for (let i = 0; i < ix.length; i += 3) { const a = of[ix[i]], b = of[ix[i + 1]], c = of[ix[i + 2]]; if (a === b || b === c || a === c) continue; const m = min(a, b, c), k = m === a ? a + '/' + b + '/' + c : m === b ? b + '/' + c + '/' + a : c + '/' + a + '/' + b; if (seen.has(k)) continue; seen.add(k); f.push(best[a][0], best[b][0], best[c][0]); }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(new Uint16Array(f), 1)); o.boundingSphere = g.boundingSphere; return o;
}
function build(d) {
  const make = d => { d = open(d); const g = new THREE.BufferGeometry(), at = (k, n, w, norm) => g.setAttribute(k, new THREE.BufferAttribute(n, w, norm)); at('position', Float32Array.from(d.p, q => q / 12000), 3); if (d.sn) at('sn', Float32Array.from(d.sn, q => q / 127), 3); if (d.uv16) at('uv', Float32Array.from(d.uv16, q => q / 65535), 2); if (d.n) { at('normal', Float32Array.from(d.n, q => q / 127), 3); at('sa', labels(d.sa), 2); if (d.uv) at('uv', Float32Array.from(d.uv, (q, i) => i % 2 && (q || d.uv[i - 1]) ? 1 - q / 255 : q / 255), 2); }
    at('skinIndex', d.bi, 4); at('skinWeight', d.bw, 4, true); g.setIndex(new THREE.BufferAttribute(d.f, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5); return g; };
  const g = make(d); let skin = null; if (d.skin) { skin = new THREE.TextureLoader().load(d.skin); skin.flipY = false; skin.anisotropy = 8; if (d.bump) { skin.bump = new THREE.TextureLoader().load(d.bump); skin.bump.flipY = false; skin.bump.anisotropy = 4; } } // a model made outside carries its own painted picture
  if (d.blade) arm(d.blade);
  const fewer = t => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint16Array(raw(t)), 1)); q.boundingSphere = g.boundingSphere; return q; }; // the same points, joined by fewer triangles
  const mid = d.mid ? make(d.mid) : typeof d.mf === 'string' ? fewer(d.mf) : g, own = typeof d.lf === 'string', tiny = own ? fewer(d.lf) : rough(mid, .045); return { g, mid, tiny, near: own ? tiny : mid, lg: own ? fewer(d.lf) : rough(make(d.low), .025), d, skin };
}
/* Where the flag patch sits: on the outside of the upper arm, just clear of whatever is worn there. */
const DOWN = new THREE.Vector3(.70, -.714, 0), OUTW = new THREE.Vector3(.714, .70, 0), PATCH = { len: .062, turn: .62 };
function patchOf(s, side, down) {
  const key = side + down; if (s.patch?.[key]) return s.patch[key]; const b = s.d.bones.find(q => q[0] === 'ua' + side), o = new THREE.Vector3(b[2], b[3], b[4]), P = s.g.attributes.position, m = side === 'L' ? 1 : -1, v = new THREE.Vector3(), nx = 6, ny = 3, near = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(o); v.x *= m; const a = v.dot(DOWN), c = v.dot(OUTW); if (abs(a - down) < .07 && c > -.03) near.push([a, atan2(v.z, c), hypot(v.z, c)]); }
  const fine = !!s.g.attributes.uv16 || !!s.skin; if (fine) { near.length = 0; const I = s.g.index, A = new THREE.Vector3(), B = new THREE.Vector3(), C3 = new THREE.Vector3(), put3 = (q, i) => { q.fromBufferAttribute(P, i).sub(o); q.x *= m; }; // few, large triangles: measure along them, not only at their corners
    for (let i = 0; i < I.count; i += 3) { put3(A, I.getX(i)); const a0 = A.dot(DOWN); if (abs(a0 - down) > .16 || A.dot(OUTW) < -.08) continue; put3(B, I.getX(i + 1)); put3(C3, I.getX(i + 2)); for (let j = 0; j <= 10; j++) for (let k = 0; k <= 10 - j; k++) { v.copy(A).multiplyScalar((10 - j - k) / 10).addScaledVector(B, j / 10).addScaledVector(C3, k / 10); const a = v.dot(DOWN), c = v.dot(OUTW); if (abs(a - down) < .05 && c > 0) near.push([a, atan2(v.z, c), hypot(v.z, c)]); } } }
  const da = fine ? .010 : .022, dt = fine ? .16 : .30;
  const p = [], uv = [], ix = []; for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const a = down + (y / ny - .5) * PATCH.len, t = (x / nx - .5) * 2 * PATCH.turn; let r = fine ? .035 : .05; for (const q of near) if (abs(q[0] - a) < da && abs(q[1] - t) < dt) r = max(r, q[2] * Math.cos(q[1] - t)); r += .006;
    v.copy(DOWN).multiplyScalar(a).addScaledVector(OUTW, Math.cos(t) * r); p.push(v.x * m, v.y, Math.sin(t) * r); uv.push(m > 0 ? 1 - x / nx : x / nx, 1 - y / ny); if (x < nx && y < ny) { const i = y * (nx + 1) + x; ix.push(i, i + 1, i + nx + 1, i + 1, i + nx + 2, i + nx + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return (s.patch ||= {})[key] = g;
}
const flagTex = new WeakMap(); // one small picture of each flag, shared by everyone who wears it
export function flagCloth(cv) { let t = flagTex.get(cv); if (t) return t; const c = document.createElement('canvas'); c.width = 384; c.height = 288; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 384, 288); x.strokeStyle = '#0d0f1c'; x.lineWidth = 12; x.strokeRect(0, 0, 384, 288); t = new THREE.CanvasTexture(c); t.anisotropy = 4; flagTex.set(cv, t); return t; }
/* The Captain's cape, for bringing a friend: deep crimson, a gold hem and a star. It can't be bought. */
let CREW = null; export const crewArt = () => { const c = document.createElement('canvas'); c.width = 384; c.height = 288; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 288); g.addColorStop(0, '#8e1238'); g.addColorStop(1, '#d3264f'); x.fillStyle = g; x.fillRect(0, 0, 384, 288); x.strokeStyle = '#ffc928'; x.lineWidth = 34; x.strokeRect(12, -20, 360, 296); x.strokeStyle = '#0d0f1c'; x.lineWidth = 12; x.strokeRect(0, 0, 384, 288); const star = (r, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, k = i % 2 ? r * .46 : r; x.lineTo(192 + sin(a) * k * 1.15, 126 - cos(a) * k); } x.closePath(); x.fill(); }; star(84, '#5c0a24'); star(70, '#ffc928'); star(30, '#fff3c0'); x.fillStyle = '#ffc928'; for (const s of [-1, 1]) for (const k of [0, 1]) { x.beginPath(); x.moveTo(192 + s * (30 + k * 34), 236); x.lineTo(192 + s * (50 + k * 34), 236); x.lineTo(192 + s * (62 + k * 34), 218); x.lineTo(192 + s * (42 + k * 34), 218); x.fill(); } return c; };
export const crewCloth = () => { if (CREW) return CREW; CREW = new THREE.CanvasTexture(crewArt()); CREW.anisotropy = 4; return CREW; };
export const clothMat = (t, u, placed) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: t }, sun: u.sun, flash: u.flash }, vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u = uv; ' + (placed ? 'n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }' : 'n = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'), fragmentShader: 'uniform sampler2D t; uniform vec3 sun; uniform float flash; varying vec2 u; varying vec3 n; void main(){ vec3 q = normalize(n); if (!gl_FrontFacing) q = -q; float l = dot(q, sun) * .5 + .5; vec3 c = texture2D(t, u).rgb; vec3 s = c * vec3(.60, .60, .78); gl_FragColor = vec4(mix(mix(s, c, smoothstep(.42, .45, l)), vec3(1.), flash), 1.); }' });
/* The eight cut stones on the golden armour, one for each country in the order of the tour, round a clear one. */
const STONES = { m: .1233, f: .1241, of: ['#1fb457', '#18b9b4', '#f0532d', '#2c5be8', '#ff7ab8', '#9a4fe0', '#a8ecff', '#e0203c'] }; let STONE_M = null;
function stonesShape() {
  const P = [], K = [], tri = (a, b, c, k) => { P.push(...a, ...c, ...b); for (let i = 0; i < 3; i++) K.push(k.x, k.y, k.z); }, cut = (x, y, r, col, n) => { const z = q => .0225 - (x * x + y * y) * .9 + q, C0 = C(col), W = C('#ffffff'), at = (i, k, h) => { const a = (i + .5) / n * 2 * PI; return [x + sin(a) * r * k, y + cos(a) * r * k, z(h)]; };
    for (let i = 0; i < n; i++) { const a = (i + 1) / n * 2 * PI, l = (cos(a) + sin(a) * -.6) * .5 + .5, side = C0.clone().multiplyScalar(.52 + .5 * l).lerp(W, max(0, l - .7) * 1.3); tri(at(i, 1, 0), at(i + 1, .58, r * .5), at(i, .58, r * .5), side); tri(at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, .58, r * .5), side); tri(at(i, .58, r * .5), at(i + 1, .58, r * .5), [x, y, z(r * .5)], C0.clone().lerp(W, i < n / 2 ? .14 : .42)); } };
  cut(0, 0, .024, '#fff4cf', 8); STONES.of.forEach((c, i) => { const a = i / 8 * 2 * PI; cut(sin(a) * .049, cos(a) * .049, .0165, c, 6); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
/* An outfit from the shop has two colours of its own, whoever wears it and whatever their country: the clothes always match the picture on the card. */
export const WEAR = { ninja: ['#7a3fe0', '#d9c8ff'], marshal: ['#2f8fe8', '#f6f8ff'], silk: ['#96205f', '#f5b32e'], iron: ['#c3262f', '#343847'], ring: ['#12a05a', '#fbf7ea'], titan: ['#2a4a86', '#38e0d8'] };
export function makeHero(look, c1, c2, fit = '', flag = null) {
  if (!fit && HERO[look].made) fit = hasFit('starter', look) ? 'starter' : FIT_NAMES.find(f => hasFit(f, look)) || 'starter'; /* whatever has been fetched: never nothing */ const kit = fit ? dressed(look, fit) : store[look], { g, mid, tiny, near, d, lg } = kit, by = {}, bones = [], rest = {};
  for (const [n, par, x, y, z] of d.bones) { const b = new THREE.Bone(); b.name = n; rest[n] = new THREE.Vector3(x, y, z); b.position.copy(rest[n]); if (par) { b.position.sub(rest[par]); by[par].add(b); } by[n] = b; bones.push(b); }
  const pal = palette(look, c1, c2, fit), mat = toon(pal, faceSheet(look, c1, c2)), inkM = inkMat(true, pal), mesh = new THREE.SkinnedMesh(g, mat), root = new THREE.Group(), body = new THREE.Group(); root.add(body); if (HERO[look].fire) for (const m of [mat, inkM]) { m.uniforms.fire = { value: 1 }; m.uniforms.fireC = { value: HERO[look].fire.map(C) }; } if (kit.skin) { mat.uniforms.paint.value = fit && !kit.whole ? 0 : 1; for (const k in PAINT[look] || {}) if (!fit || k === '0' && !kit.whole) pal[k] = C(PAINT[look][k]); mat.uniforms.skin.value = kit.skin; mat.uniforms.bump.value = kit.skin.bump; inkM.defines = { SMOOTH: 1 }; } body.add(by.hips, mesh); root.updateMatrixWorld(true);
  const sk = new Bones(bones); hang(mesh, sk); mesh.frustumCulled = false; const shade = new THREE.SkinnedMesh(lg, SHADE); hang(shade, sk); shade.castShadow = true; shade.frustumCulled = false; body.add(shade); shade.onBeforeShadow = () => lg.setDrawRange(0, Infinity); shade.onBeforeRender = () => lg.setDrawRange(0, 0); // seen by the sun, never by the camera
  const ink = new THREE.SkinnedMesh(g, inkM); hang(ink, sk); ink.frustumCulled = false; body.add(ink);
  let patch = null; if (flag && !kit.whole && !(kit.skin && HERO[look].wear) && !['orbit', 'vento', 'trueno', 'nefra'].includes(look)) { const low = look === 'juno' && !fit; patch = new THREE.Mesh(patchOf(kit, low ? 'R' : 'L', low || fit === 'starter' ? (kit.skin && !fit ? .085 : .10) : look === 'sable' && !fit && kit.skin ? .085 : fit === 'marshal' || fit === 'iron' ? .185 : .15), clothMat(flagCloth(flag), mat.uniforms, true)); patch.frustumCulled = false; by[low ? 'uaR' : 'uaL'].add(patch); }
  let back = null; if (fit === 'ninja' && mat) { back = new THREE.Group(); const p = palette(look, c1, c2, fit), geo = shapeCache.back ||= join(SHAPES.back()); back.add(new THREE.Mesh(geo, toon(p, null, false)), new THREE.Mesh(inkCache.back ||= weld(geo), inkMat(false, p))); back.position.set(.02, .10, -.178); back.rotation.set(0, 0, -.66); by.chest.add(back); }
  let stones = null; if (fit === 'gold') { mat.uniforms.gilt.value = 1; stones = new THREE.Mesh(shapeCache.stones ||= stonesShape(), STONE_M ||= new THREE.MeshBasicMaterial({ vertexColors: true })); stones.position.set(0, .08, HERO[look].fem ? STONES.f : STONES.m); by.chest.add(stones); }
  const far = (n, off, plain) => { const q = n > 2 || off && near !== tiny ? tiny : n > 1 ? near : n ? mid : g; if (patch) patch.visible = !n; if (stones) stones.visible = !n; shade.visible = n < 2 && !plain; ink.visible = n < 3; if (mesh.geometry !== q) mesh.geometry = ink.geometry = q; }; // 0 close by, 1 a few steps away, 2 in the crowd: no real shadow, 3 far off: no outline either
  return { root, body, mesh, ink, far, inkM, mat, bones: by, rest, chains: d.chains, look, patch, back, fit };
}

/* ---------- weapons ---------- */
const part = (g, slot, x = 0, y = 0, z = 0, r = [0, 0, 0], s = [1, 1, 1]) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))); return [g, slot]; };
export function join(parts) { const p = [], n = [], s = [], u = []; for (const [g, slot, ao] of parts) { p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { s.push(slot, ao ?? 1); u.push(0, 0); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, q] of [['position', p, 3], ['normal', n, 3], ['sa', s, 2], ['uv', u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, q)); return g; }
const prism = (pts, d, bevel, bs = bevel) => { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: !!bevel, bevelSize: bs, bevelThickness: bevel, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -d / 2); return g; };
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), Q = Math.PI / 2;
// Every weapon points along +z with its grip at the origin; the flat of a blade faces ±x.
const SHAPES = {
  sword: () => { // a broad slab blade with a stepped spine and a slanted, hooked tip
    const flat = g => { g.rotateY(-Q); return g; };
    const blade = prism([[.30, -.105], [1.36, -.135], [1.60, .015], [1.50, .075], [1.40, .115], [.92, .115], [.88, .095], [.30, .095]], .014, .010, .034), core = prism([[.34, -.030], [1.24, -.045], [1.32, .012], [1.18, .040], [.34, .035]], .040, .004), slot = prism([[.42, -.010], [.80, -.014], [.84, .004], [.80, .018], [.42, .016]], .052, 0);
    return [part(flat(blade), 7), part(flat(core), 10), part(flat(slot), 8), part(flat(prism([[.20, -.17], [.27, -.19], [.33, -.12], [.33, .11], [.27, .18], [.20, .16]], .060, .010)), 8), part(cyl(.021, .023, .40, 10), 11, 0, 0, .02, [Q, 0, 0]), part(cyl(.030, .030, .03, 10), 8, 0, 0, .17, [Q, 0, 0]), part(cyl(.034, .026, .06, 8), 8, 0, 0, -.20, [Q, 0, 0])]; },
  hammer: () => { const o = [part(cyl(.026, .030, 1.36, 10), 11, 0, 0, .46, [Q, 0, 0]), part(cyl(.040, .030, .08, 8), 8, 0, 0, -.24, [Q, 0, 0]), part(cyl(.050, .050, .10, 10), 8, 0, 0, .92, [Q, 0, 0])];
    o.push(part(box(.27, .34, .30), 10, 0, 0, 1.13), part(box(.30, .10, .33), 8, 0, 0, 1.13)); for (const s of [-1, 1]) o.push(part(new THREE.CylinderGeometry(.215, .165, .15, 8, 1), 7, 0, s * .245, 1.13, [s < 0 ? Math.PI : 0, Math.PI / 8, 0]), part(new THREE.CylinderGeometry(.17, .215, .05, 8, 1), 7, 0, s * .345, 1.13, [s < 0 ? Math.PI : 0, Math.PI / 8, 0])); o.push(part(new THREE.ConeGeometry(.07, .16, 6), 8, 0, 0, 1.35, [Q, 0, 0])); return o; },
  katana: () => { const flat = g => { g.rotateY(-Q); return g; }; // the ninja's own sword: the same reach as the broad one
    return [part(flat(prism([[.26, -.030], [1.00, -.022], [1.44, .020], [1.60, .062], [1.40, .052], [.98, .022], [.26, .014]], .010, .008, .012)), 7), part(flat(prism([[.26, .010], [.98, .018], [1.40, .048], [1.42, .058], [.97, .034], [.26, .026]], .022, .003)), 10), part(cyl(.075, .075, .022, 12), 3, 0, 0, .235, [Q, 0, 0]), part(cyl(.024, .026, .44, 10), 10, 0, 0, .0, [Q, 0, 0]), part(cyl(.030, .030, .03, 10), 3, 0, 0, -.22, [Q, 0, 0]), ...[-.13, -.04, .05, .14].map(z => part(cyl(.029, .029, .022, 10), 9, 0, 0, z, [Q, 0, 0]))]; },
  odachi: () => { const flat = g => { g.rotateY(-Q); return g; }; // Oyama's sword: broad and curved, with a wave along the edge. Kept as long as a found one or a little more, whatever Oyama's size [owner: the first was too long]
    return [part(flat(prism([[.27, -.052], [.614, -.052], [.918, -.018], [1.11, .040], [1.19, .088], [1.07, .078], [.886, .036], [.614, .012], [.27, .016]], .016, .012, .018)), 7), part(flat(prism([[.28, .008], [.614, .006], [.886, .030], [1.054, .070], [1.038, .084], [.87, .050], [.614, .028], [.28, .034]], .026, .004)), 4), part(cyl(.105, .105, .030, 8), 3, 0, 0, .24, [Q, 0, 0]), part(cyl(.062, .062, .05, 8), 8, 0, 0, .27, [Q, 0, 0]), part(cyl(.033, .037, .60, 10), 9, 0, 0, -.06, [Q, 0, 0]), part(cyl(.046, .040, .06, 8), 3, 0, 0, -.38, [Q, 0, 0]), ...[-.28, -.18, -.08, .02, .12, .19].map(z => part(cyl(.042, .042, .026, 10), 10, 0, 0, z, [Q, 0, 0]))]; },
  star: () => { const flat = g => { g.rotateY(-Q); return g; }; // Severin's blade: slim and straight, a line of light down the middle, a silver ring and two small moons for a guard
    return [part(flat(prism([[.24, -.026], [1.03, -.021], [1.22, .024], [1.01, .023], [.24, .026]], .012, .009, .012)), 7), part(flat(prism([[.30, -.006], [.92, -.005], [.98, .001], [.92, .006], [.30, .006]], .030, .002)), 9), part(new THREE.TorusGeometry(.105, .015, 6, 18), 3, 0, 0, .20, [0, .42, 0]), part(new THREE.SphereGeometry(.030, 8, 6), 8, 0, .105, .20), part(new THREE.SphereGeometry(.030, 8, 6), 8, 0, -.105, .20), part(cyl(.040, .030, .07, 8), 3, 0, 0, .21, [Q, 0, 0]), part(cyl(.022, .024, .42, 10), 10, 0, 0, -.02, [Q, 0, 0]), part(cyl(.030, .024, .05, 8), 3, 0, 0, -.24, [Q, 0, 0]), ...[-.16, -.06, .04, .13].map(z => part(cyl(.027, .027, .018, 10), 4, 0, 0, z, [Q, 0, 0]))]; },
  spear: () => { const flat = g => { g.rotateY(-Q); return g; }; // Nefra's spear: a dark shaft ringed with gold, a leaf-shaped blade between two horns, a counterweight at the foot
    return [part(cyl(.021, .021, 1.46, 10), 10, 0, 0, .19, [Q, 0, 0]), part(flat(prism([[.90, -.030], [1.00, -.075], [1.12, -.060], [1.32, .0], [1.12, .060], [1.00, .075], [.90, .030]], .014, .010, .012)), 7), part(flat(prism([[.94, -.010], [1.22, .0], [.94, .010]], .034, .003)), 3), part(flat(prism([[.84, -.030], [.88, -.115], [1.00, -.160], [.95, -.100], [.93, -.040], [.93, .040], [.95, .100], [1.00, .160], [.88, .115], [.84, .030]], .026, .007)), 8), part(cyl(.036, .028, .10, 10), 8, 0, 0, .84, [Q, 0, 0]), part(new THREE.SphereGeometry(.030, 8, 6), 3, .022, 0, .88), part(new THREE.SphereGeometry(.030, 8, 6), 3, -.022, 0, .88), part(new THREE.ConeGeometry(.034, .11, 8), 8, 0, 0, -.58, [-Q, 0, 0]), ...[-.50, -.14, .14, .30, .56, .74].map((z, i) => part(cyl(.028, .028, .030, 10), i % 2 ? 3 : 8, 0, 0, z, [Q, 0, 0]))]; },
  pike: () => { const flat = g => { g.rotateY(-Q); return g; }; // the found spear: a red shaft bound in gold, a long diamond blade with a line of green light, and a tassel behind it
    return [part(cyl(.022, .024, 1.50, 10), 10, 0, 0, .17, [Q, 0, 0]), part(flat(prism([[.90, -.030], [1.00, -.092], [1.38, .0], [1.00, .092], [.90, .030]], .016, .012, .014)), 7), part(flat(prism([[.95, -.030], [1.02, -.036], [1.25, .0], [1.02, .036], [.95, .030]], .040, .003)), 9), part(cyl(.046, .032, .07, 10), 8, 0, 0, .89, [Q, 0, 0]), part(new THREE.ConeGeometry(.085, .20, 9), 3, 0, 0, .76, [Q, 0, 0]), part(new THREE.TorusGeometry(.036, .014, 6, 12), 8, 0, 0, .85), part(new THREE.SphereGeometry(.040, 9, 7), 8, 0, 0, -.60), ...[-.50, -.06, .30, .52].map(z => part(cyl(.030, .030, .040, 10), 8, 0, 0, z, [Q, 0, 0])), ...[.0, .10, .20].map(z => part(cyl(.027, .027, .045, 10), 11, 0, 0, z + .03, [Q, 0, 0]))]; },
  foil: () => { const flat = g => { g.rotateY(-Q); return g; }; // Lady Sterling's rapier: a needle of a blade behind a silver shell and a sweep of gold
    const bow = new THREE.TorusGeometry(.085, .0085, 6, 14, Math.PI); bow.rotateZ(Q); bow.rotateY(-Q); return [part(flat(prism([[.12, -.017], [.80, -.012], [1.16, .0], [.80, .012], [.12, .017]], .014, .008, .008)), 7), part(flat(prism([[.14, -.005], [.74, -.003], [.74, .003], [.14, .005]], .026, .002)), 3), part(new THREE.SphereGeometry(.090, 14, 6, 0, Math.PI * 2, 0, Q * .92), 7, 0, 0, .055, [Q, 0, 0]), part(new THREE.TorusGeometry(.088, .010, 6, 18), 8, 0, 0, .060), part(bow, 8, 0, 0, -.02), part(cyl(.010, .010, .30, 8), 8, 0, 0, .12, [0, 0, 0]), part(new THREE.SphereGeometry(.018, 8, 6), 8, 0, .15, .12), part(new THREE.SphereGeometry(.018, 8, 6), 8, 0, -.15, .12), part(cyl(.019, .021, .22, 10), 10, 0, 0, -.01, [Q, 0, 0]), part(new THREE.SphereGeometry(.030, 10, 8), 8, 0, 0, -.14)]; },
  back: () => [part(box(.060, .74, .034), 10, 0, -.14, 0), part(box(.070, .04, .044), 3, 0, -.50, 0), part(box(.070, .04, .044), 3, 0, .10, 0), part(cyl(.058, .058, .020, 12), 3, 0, .245, 0), part(cyl(.021, .022, .26, 10), 10, 0, .385, 0), ...[.31, .38, .45].map(y => part(cyl(.026, .026, .020, 10), 9, 0, y, 0)), part(cyl(.027, .027, .03, 10), 3, 0, .52, 0)], // sheathed across the back
  gun: () => [part(prism([[-.10, .03], [.10, .13], [.52, .13], [.60, .08], [.60, -.02], [.18, -.05], [-.06, -.03]], .085, .014).rotateY(-Q), 9), part(prism([[-.04, -.02], [.05, -.02], [.0, -.20], [-.08, -.18]], .05, .008).rotateY(-Q), 5), part(cyl(.062, .062, .10, 12), 7, 0, .055, .63, [Q, 0, 0]), part(cyl(.040, .040, .16, 12), 5, 0, .055, .72, [Q, 0, 0]), part(box(.125, .035, .30), 2, 0, .10, .32), part(box(.09, .03, .26), 7, 0, .155, .30)],
};
const shapeCache = {}, inkCache = {};
function weld(geo) { // hard-edged shapes need shared corners so the ink line has no gaps
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 400)).join(); for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || new THREE.Vector3(); v.add(new THREE.Vector3().fromBufferAttribute(n, i)); sum.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)).clone(); if (v.lengthSq() < 1e-6) v.fromBufferAttribute(geo.attributes.normal, i); if (v.lengthSq() < 1e-6) v.set(0, 1, 0); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }
export function weaponMesh(kind, c1 = '#3b6fd4', ninja = false) {
  const g = new THREE.Group(); if (!SHAPES[kind]) return g; const key = ninja && kind === 'sword' ? 'katana' : kind, geo = shapeCache[key] ||= join(SHAPES[key]()), p = palette('tarn', '#33415e', c1); p[7] = C(kind === 'hammer' ? '#8d9bb0' : '#d5dfeb'); if (kind === 'gun') p[2] = C('#f0782a'); if (kind === 'odachi') { p[3] = C('#f0b83f'); p[8] = C('#c98a2b'); p[4] = C('#8494ae'); p[7] = C('#eef4fb'); p[9] = C('#6d34bd'); p[10] = C('#1d1c2b'); }
  if (kind === 'star') { p[3] = C('#c3cddf'); p[8] = C('#58c8ff'); p[4] = C('#c3cddf'); p[7] = C('#eef4fc'); p[9] = C('#58c8ff'); p[10] = C('#14151e'); }
  if (kind === 'spear') { p[3] = C('#12b3b8'); p[7] = C('#f3f6fb'); p[8] = C('#f7bd35'); p[10] = C('#20313d'); }
  if (kind === 'pike') { p[3] = C('#f4ead2'); p[7] = C('#eef4fb'); p[8] = C('#f0b429'); p[9] = C('#2fe08c'); p[10] = C('#a32c26'); p[11] = C('#2b2430'); }
  if (kind === 'foil') { p[3] = C('#c8283f'); p[7] = C('#eef4fc'); p[8] = C('#e9ba4c'); p[10] = C('#1b1a22'); }
  if (BLADES[key]) { const { w, t } = BLADES[key], m = new THREE.Mesh(w, toon(p, null, false)); m.material.uniforms.paint.value = 1; m.material.uniforms.skin.value = t; m.material.uniforms.bump.value = FLAT; m.castShadow = true; const line = new THREE.Mesh(inkCache['own-' + key] ||= weld(w), inkMat(false, p)); g.add(m, line); g.mat = m.material; g.thin = on => { line.visible = !on; m.geometry = on ? shapeCache['thin-' + key] ||= rough(w, .05) : w; }; /* from far off: fewer triangles, no outline */ if (kind === 'gun') { const b = new THREE.Mesh(new THREE.SphereGeometry(.054, 12, 9), new THREE.MeshBasicMaterial({ color: '#5df2ff' })); b.position.set(0, .070, .784); g.add(b); } return g; }
  const m = new THREE.Mesh(geo, toon(p, null, false)); m.castShadow = true; g.add(m, new THREE.Mesh(inkCache[key] ||= weld(geo), inkMat(false, p))); g.mat = m.material;
  if (kind === 'gun') { const pl = new THREE.MeshBasicMaterial({ color: '#5df2ff' }); for (const z of [.20, .32, .44]) { const q = new THREE.Mesh(box(.13, .05, .05), pl); q.position.set(0, .06, z); g.add(q); } const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), pl); b.position.set(0, .055, .79); g.add(b); }
  return g;
}
export const TIP = { sword: [.32, 1.60], odachi: [.36, 1.18], star: [.34, 1.22], spear: [.66, 1.32], pike: [.62, 1.38], foil: [.40, 1.16], laser: [.20, 1.36], hammer: [.75, 1.30], gun: [.5, .8] }; // where the light streak starts and ends along the weapon
