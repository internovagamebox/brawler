// The island and everything around it. Heights and sizes that matter to the fight come from sim.js.
import * as THREE from 'three';
import * as S from './sim.js';
import { url, first } from './packs.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, floor } = Math, lerp = (a, b, k) => a + (b - a) * k;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const ramp = new THREE.DataTexture(new Uint8Array([112, 112, 128, 255, 176, 176, 186, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const toonMat = o => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
const VC = toonMat({ vertexColors: true }), VF = VC;
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
function noise(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, s = t => t * t * (3 - 2 * t), a = s(f), b = s(g), c = s(h), H = (p, q, r) => hash(i + p, j + q, k + r); return lerp(lerp(lerp(H(0, 0, 0), H(1, 0, 0), a), lerp(H(0, 1, 0), H(1, 1, 0), a), b), lerp(lerp(H(0, 0, 1), H(1, 0, 1), a), lerp(H(0, 1, 1), H(1, 1, 1), a), b), c); }
export function merge(parts) { const pos = [], nor = [], col = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const [g0, hex, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; g.applyMatrix4(m.compose(new THREE.Vector3(...p), q.setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.set(hex); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; }
const add = (p, g, m, x = 0, y = 0, z = 0, cast = false, get = false) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = get; p.add(o); return o; };

/* Outlines: a function of the angle giving the edge, and the line the rock underneath narrows to. */
export const circle = (R, core = 0) => a => [sin(a) * R, cos(a) * R, sin(a) * core, cos(a) * core];
const slab = (hx, hz) => a => { const s = sin(a), c = cos(a), k = 1 / max(abs(s) / hx, abs(c) / hz), x = s * k, z = c * k; return [x, z, max(-hx * .72, min(hx * .72, x)), 0]; };
const outlines = I => I.hx ? [slab(I.hx, I.hz)] : I.hole ? [circle(I.r, 7), circle(I.hole, 7)] : [circle(I.r)];

/* craggy rock hanging under an island, with ledges and darker hollows */
export function crag(line, depth, sd, seg = 72, rows = 22, cols = ['#6f6a7c', '#8b8494', '#aaa3ac', '#474559']) {
  const pos = [], col = [], idx = [], A = new THREE.Color(cols[0]), B = new THREE.Color(cols[1]), Cc = new THREE.Color(cols[2]), D = new THREE.Color(cols[3]), c = new THREE.Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const t = j / rows, a = (i % seg) / seg * 2 * PI, [ex, ez, cx, cz] = line(a), px = ex * .24, pz = ez * .24, ledge = floor(t * 6 + noise(px + sd, pz, 1) * 1.5), n1 = noise(px + sd, t * 5, pz), n2 = noise(px * 2.7 + sd, t * 14, pz * 2.7), prof = (1 - t ** 1.25) * .93 + .05 - .05 * (ledge % 2), k0 = prof * (1 + (n1 - .5) * .36 * min(1, t * 6) + (n2 - .5) * .12 * min(1, t * 8)), y = -t * depth * (1 + (n1 - .5) * .15 * t);
    pos.push(cx + (ex - cx) * k0, y, cz + (ez - cz) * k0); const k = n1 * .6 + n2 * .4; c.copy(A).lerp(B, min(1, k * 1.4)); if (n2 > .62) c.lerp(Cc, .7); if (n1 < .36) c.lerp(D, .65); c.lerp(D, t * .5); if (t < .14 && n1 > .45) c.lerp(new THREE.Color('#2f8038'), .75); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
/* turf that folds over the rim and hangs down in tongues, outside the yellow line */
export function turf(line, R, sd, drop = 1, seg = 150, c1 = '#58ab3c', c2 = '#1f6b35') {
  const pos = [], col = [], idx = [], A = new THREE.Color(c1), B = new THREE.Color(c2), c = new THREE.Color(), prof = [[-.02, .0], [.13, -.06], [.16, -.28], [.09, -.62], [-.02, -1]];
  for (let j = 0; j < prof.length; j++) for (let i = 0; i <= seg; i++) { const a = (i % seg) / seg * 2 * PI, [ex, ez, cx, cz] = line(a), l = hypot(ex - cx, ez - cz), n = noise(ex * .9 + sd, 3, ez * .9), m = noise(ex * 2.6 + sd, 7, ez * 2.6), len = (.22 + n * 1.0 + m * .55) * drop, y = prof[j][1] * (j < 2 ? 1 : len), q = prof[j][0] * (j > 0 ? .7 + n * .6 : 1); pos.push(ex + (ex - cx) / l * q, y, ez + (ez - cz) / l * q); c.copy(A).lerp(B, j < 1 ? 0 : (j - .5) / 4 * .85 + m * .2); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- the floors: pale, low-colour stone, so any country's kit stands out on it. One row per island, in sim.js order ---------- */
export const FLOOR = [
  { base: ['#cfcabf', '#c3beb4', '#d9d4c9', '#b8b4ac'], joint: '#8c8890', ink: '#2f6fd0', ink2: '#e2a92c' },
  { base: ['#bcc3cf', '#b0b8c6', '#c8ced8', '#a6aebd'], joint: '#7c8496', ink: '#d0563a', ink2: '#d0563a' },
  { base: ['#d8cbb2', '#cdbfa6', '#e1d6c0', '#c2b59d'], joint: '#96897a', ink: '#7a4fc0', ink2: '#7a4fc0' },
  { base: ['#c4b8b2', '#b8aca7', '#cfc5bf', '#ada19d'], joint: '#7d7277', ink: '#c23a4a', ink2: '#c23a4a' },
  { base: ['#bccbc6', '#b0c0bb', '#c8d5d1', '#a4b5b1'], joint: '#778a88', ink: '#e0559a', ink2: '#1f9c96' },
];
export function floorTexture(I, F, size = 1024) {
  const hw = I.hx || I.r, hh = I.hz || I.r, k = size / (2 * hw), cv = document.createElement('canvas'); cv.width = size; cv.height = Math.round(2 * hh * k); const x = cv.getContext('2d'); x.scale(k, k); x.translate(hw, hh); x.fillStyle = F.joint; x.fillRect(-hw, -hh, 2 * hw, 2 * hh); x.lineJoin = x.lineCap = 'round';
  const cell = (path, i, j) => { x.fillStyle = F.base[floor(hash(i, j, I.x + 3) * 4)]; path(); x.fill(); x.strokeStyle = '#ffffff'; x.globalAlpha = .28; x.lineWidth = .05; x.stroke(); x.globalAlpha = 1; };
  if (I.hx) for (let i = 0; i < 27; i++) for (let j = 0; j < 4; j++) { const w = 2 * hw / 26, y0 = -hh + j * 2 + (i % 2 ? 1 : 0) - 1; cell(() => { x.beginPath(); x.roundRect(-hw + i * w + .03, y0 + .03, w - .06, 1.94, .08); }, i, j); if (j === 3) cell(() => { x.beginPath(); x.roundRect(-hw + i * w + .03, y0 + 2.03, w - .06, 1.94, .08); }, i, 9); }
  else { const w = 1.35; for (let j = floor(I.hole / w); j * w < I.r; j++) { const a0 = max(j * w, .01) + .03, a1 = (j + 1) * w - .03, n = max(1, Math.round((j + .5) * 4.4)); for (let i = 0; i < n; i++) { const g = .035 / (j + .5), b0 = (i + j * .37) / n * 2 * PI + g, b1 = (i + 1 + j * .37) / n * 2 * PI - g; cell(() => { x.beginPath(); x.arc(0, 0, a1, b0, b1); x.arc(0, 0, a0, b1, b0, true); x.closePath(); }, i, j); } } }
  // worn patches, cracks and soft paint strokes, all close to the stone's own colour
  for (let i = 0; i < 90; i++) { const px = (rnd() * 2 - 1) * hw, py = (rnd() * 2 - 1) * hh, r = .5 + rnd() * 1.6; x.globalAlpha = .10; x.fillStyle = i % 2 ? '#ffffff' : '#5e5a72'; x.beginPath(); x.ellipse(px, py, r, r * .6, rnd() * 3, 0, 7); x.fill(); }
  x.globalAlpha = .5; x.strokeStyle = F.joint; for (let i = 0; i < 34; i++) { let px = (rnd() * 2 - 1) * hw, py = (rnd() * 2 - 1) * hh, a = rnd() * 7; x.lineWidth = .035; x.beginPath(); x.moveTo(px, py); for (let q = 0; q < 4; q++) { a += (rnd() - .5) * 1.6; px += cos(a) * .4; py += sin(a) * .4; x.lineTo(px, py); } x.stroke(); }
  x.globalAlpha = .62; x.strokeStyle = F.ink; // painted markings, so each island is known at a glance
  if (I.hx) { x.lineWidth = .2; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(-hw, s * (hh - .75)); x.lineTo(hw, s * (hh - .75)); x.stroke(); } for (let i = -2; i <= 2; i++) { x.beginPath(); x.arc(i * 4.6, 0, .9, 0, 7); x.stroke(); } }
  else if (I.hole) { x.lineWidth = .24; for (const r of [5.0, 9.0]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.lineWidth = .12; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; x.beginPath(); x.moveTo(cos(a) * 8.7, sin(a) * 8.7); x.lineTo(cos(a + .13) * 8.0, sin(a + .13) * 8.0); x.lineTo(cos(a + .26) * 8.7, sin(a + .26) * 8.7); x.stroke(); } }
  else { x.lineWidth = .24; x.beginPath(); x.arc(0, 0, I.r - 1.1, 0, 7); x.stroke(); x.strokeStyle = F.ink2; x.lineWidth = .14; x.beginPath(); x.arc(0, 0, 2.7, 0, 7); x.stroke(); if (!I.x && !I.z && !I.core) { x.fillStyle = F.ink; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI - PI / 2, r = i % 2 ? 1.0 : 2.35; x.lineTo(cos(a) * r, sin(a) * r); } x.fill(); x.fillStyle = F.ink2; x.beginPath(); x.arc(0, 0, .62, 0, 7); x.fill(); } }
  x.globalAlpha = 1; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* Star Fleet, the battleship at night: hexagonal steel panels, with the markings on a second sheet that glows. */
const STEEL = { base: ['#b3b2cc', '#a5a4c0', '#c0bfd8', '#9796b4'], joint: '#3b3568', neon: ['#2fe6ff', '#ff48d4', '#9d6bff', '#2fe6ff', '#ff48d4'] };
function neonFloor(I, n) {
  const hw = I.hx || I.r, hh = I.hz || I.r, k = 1024 / (2 * hw), make = (w, q) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = Math.round(hh / hw * w); const x = cv.getContext('2d'); x.scale(q, q); x.translate(hw, hh); return [cv, x]; }, [cv, x] = make(1024, k), [gv, g] = make(512, k / 2), c1 = STEEL.neon[n], c2 = c1 === '#2fe6ff' ? '#ff48d4' : '#2fe6ff', hex = (c, px, py, r) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(px + cos(i * PI / 3) * r, py + sin(i * PI / 3) * r); c.closePath(); };
  x.fillStyle = STEEL.joint; x.fillRect(-hw, -hh, 2 * hw, 2 * hh); g.fillStyle = '#000'; g.fillRect(-hw, -hh, 2 * hw, 2 * hh); const R = 1.15, dx = R * 1.5, dy = R * Math.sqrt(3);
  for (let i = -10; i <= 10; i++) for (let j = -8; j <= 8; j++) { const px = i * dx, py = (j + (i % 2 ? .5 : 0)) * dy; if (abs(px) > hw + 2 || abs(py) > hh + 2) continue; x.fillStyle = STEEL.base[floor(hash(i, j, n + 5) * 4)]; hex(x, px, py, R - .045); x.fill(); x.strokeStyle = '#ffffff'; x.globalAlpha = .4; x.lineWidth = .045; x.stroke(); x.globalAlpha = .3; x.strokeStyle = STEEL.joint; hex(x, px, py, R * .68); x.stroke(); x.globalAlpha = 1; if (hash(i, j, n + 20) < .16) { x.fillStyle = '#6a659a'; hex(x, px, py, R * .5); x.fill(); g.fillStyle = hash(i, j, 3) < .5 ? c1 : c2; hex(g, px, py, R * .26); g.fill(); x.fillStyle = g.fillStyle; hex(x, px, py, R * .26); x.fill(); } }
  for (const [c, a] of [[x, 1], [g, 1]]) { c.lineCap = 'round'; const stroke = (col, w, path) => { c.beginPath(); path(); c.strokeStyle = col; c.globalAlpha = .28; c.lineWidth = w * 3; c.stroke(); c.globalAlpha = 1; c.lineWidth = w; c.stroke(); }, ring = (r, col, w = .13, a0 = 0, a1 = 2 * PI) => stroke(col, w, () => c.arc(0, 0, r, a0, a1));
    if (I.hx) { for (const q of [-1, 1]) stroke(c1, .12, () => { c.moveTo(-hw + .6, q * (hh - .75)); c.lineTo(hw - .6, q * (hh - .75)); }); for (let i = -2; i <= 2; i++) stroke(c2, .1, () => { c.moveTo(i * 4.6 - .5, -.9); c.lineTo(i * 4.6 + .5, 0); c.lineTo(i * 4.6 - .5, .9); }); }
    else if (I.hole) { ring(5, c1); ring(9, c1); for (let i = 0; i < 12; i++) stroke(c2, .1, () => { const b = i / 12 * 2 * PI; c.moveTo(cos(b) * 6.2, sin(b) * 6.2); c.lineTo(cos(b) * 7.8, sin(b) * 7.8); }); }
    else { ring(I.r - 1.1, c1); for (let i = 0; i < 4; i++) ring(I.r - 1.9, c2, .1, i * PI / 2 + .3, i * PI / 2 + 1.27); ring(2.6, c2, .1); if (!I.x && !I.z) { ring(1.7, c1, .1); stroke('#ffffff', .12, () => { for (let i = 0; i <= 6; i++) c.lineTo(cos(i * PI / 3) * 1.0, sin(i * PI / 3) * 1.0); }); } } }
  const tex = q => { const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; return toonMat({ map: tex(cv), emissiveMap: tex(gv), emissive: '#ffffff', emissiveIntensity: .75 });
}
/* A stepped metal hull instead of rock. */
const HULL = [[1.015, 0], [1.015, -.55], [.95, -.68], [.95, -1.5], [.80, -1.9], [.80, -2.6], [.50, -3.7], [.44, -5.0], [.20, -5.7], [.05, -7.4]];
function hull(line, seg = 48, size = 1) { const pos = [], col = [], A = new THREE.Color('#5a5894'), B = new THREE.Color('#1f1c40'), c = new THREE.Color(), at = (i, j) => { const [ex, ez, cx, cz] = line((i % seg) / seg * 2 * PI), k = HULL[j][0]; return [cx + (ex - cx) * k, HULL[j][1] * size, cz + (ez - cz) * k]; }; for (let j = 0; j < HULL.length - 1; j++) for (let i = 0; i < seg; i++) { const a = at(i, j), b = at(i, j + 1), d = at(i + 1, j), e = at(i + 1, j + 1); pos.push(...a, ...b, ...d, ...d, ...b, ...e); c.copy(A).lerp(B, min(1, j / 6 + (floor(i / 3) % 2) * .16)); for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
function band(line, k, y, h, hex, seg = 48) { const pos = [], c = new THREE.Color(hex), col = []; for (let i = 0; i < seg; i++) { const p = [i, i + 1].map(q => { const [ex, ez, cx, cz] = line((q % seg) / seg * 2 * PI); return [cx + (ex - cx) * k, cz + (ez - cz) * k]; }); const [a, b] = p; pos.push(a[0], y, a[1], a[0], y - h, a[1], b[0], y, b[1], b[0], y, b[1], a[0], y - h, a[1], b[0], y - h, b[1]); for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }
const fuse = body => { const big = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const arr = body.map(b => b.attributes[k].array), out = new Float32Array(arr.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of arr) { out.set(b, o); o += b.length; } big.setAttribute(k, new THREE.BufferAttribute(out, 3)); } return big; };
const NEON = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

const UP = new THREE.Vector3(0, 1, 0);
/* ---------- the five islands ---------- */
/* the open vault: x, z and half width; floors and rock leave a square hole there */
export const PIT = { value: new THREE.Vector3(0, 0, 0) };
const holed = m => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, g) => { was?.call(m, s, g); s.uniforms.pit = PIT; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 pitAt; void main() { pitAt = (modelMatrix * vec4(position, 1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 pit; varying vec2 pitAt; void main() { if (max(abs(pitAt.x - pit.x), abs(pitAt.y - pit.y)) < pit.z) discard;'); }; m.customProgramCacheKey = () => 'holed' + (was ? was.toString().length : ''); return m; };
let isles = []; const YEL = new THREE.Color('#ffd21f'), REDC = new THREE.Color('#ff2a1a'), WHITE = new THREE.Color('#ffffff'), HURT = new THREE.Color('#ff9c8c'); let sun, padBase, padGlow, beams, lift; const PADS = S.layout().pads, SPRINGS = S.layout().isles.flatMap((I, isle) => I.springs.map(q => ({ ...q, isle })));
function buildIsles(scene, night) {
  const isles = [];
  S.layout().isles.forEach((I, n) => {
    const g = new THREE.Group(), F = FLOOR[n], hw = I.hx || I.r, hh = I.hz || I.r, shape = new THREE.Shape(); g.position.set(I.x, 0, I.z); scene.add(g);
    if (I.hx) shape.moveTo(-hw, -hh).lineTo(hw, -hh).lineTo(hw, hh).lineTo(-hw, hh); else { shape.absarc(0, 0, I.r, 0, 2 * PI); if (I.hole) shape.holes.push(new THREE.Path().absarc(0, 0, I.hole, 0, 2 * PI, true)); }
    const tg = new THREE.ShapeGeometry(shape, 64), p = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / hw * .5 + .5, p.getY(i) / hh * .5 + .5); tg.rotateX(-PI / 2);
    const top = add(g, tg, holed(night ? neonFloor(I, n) : toonMat({ map: floorTexture(I, F) })), 0, 0, 0, false, true), rock = [], glow = [], stones0 = [], rim = [], outs = outlines(I);
    if (night) outs.forEach((o, q) => { rock.push(hull(o, I.hx ? 72 : 48)); if (!q) for (const [dx, dz] of I.hx ? [[-8, 0], [0, 0], [8, 0]] : I.hole ? [0, 1, 2, 3].map(k => [sin(k * PI / 2 + .8) * 7, cos(k * PI / 2 + .8) * 7]) : [[0, 0]]) { const w = I.hx || I.hole ? 1.1 : 2.4; stones0.push([new THREE.CylinderGeometry(w, w * 1.5, 14, 10), '#2b284f', [dx, -9.5, dz]], [new THREE.CylinderGeometry(w * 1.7, w * 1.9, 1, 10), '#45417a', [dx, -14.4, dz]]); } glow.push(band(o, 1.02, -.2, .13, STEEL.neon[n]), band(o, .955, -1.0, .1, '#ffb83d'), band(o, .805, -2.2, .16, '#ff48d4')); });
    else outs.forEach((o, q) => { rock.push(crag(o, I.hole ? 6 : I.hx ? 7 : 9.5, n * 7 + q * 3 + 4, I.hx ? 72 : 48, 14)); if (n !== 3) rock.push(turf(o, 0, n * 5 + q, 1, 90).toNonIndexed()); });
    const bar = (w, d, x, z) => { const b = new THREE.BoxGeometry(w, .16, d); b.translate(x, .02, z); rim.push([b, '#ffffff']); }, loop = (r, y = .02, x = 0, z = 0, w = .09) => { const t = new THREE.TorusGeometry(r, w, 5, 72); t.rotateX(PI / 2); t.translate(x, y, z); rim.push([t, '#ffffff']); };
    if (I.hx) { for (const s of [-1, 1]) { bar(2 * hw, .18, 0, s * (hh - .09)); bar(.18, 2 * hh, s * (hw - .09), 0); } } else { loop(I.r - .1); if (I.hole) loop(I.hole + .1); }
    const st = night ? ['#7d78b8', '#6b66a6', '#8d88c6', '#5d5896'] : ['#e6dfd2', '#d6cfc3', '#f0eadf', '#c9c2b8'], stones = stones0; I.plats.forEach((p, i) => { // stone steps with a bright painted top
      const px = p.x - I.x, pz = p.z - I.z, c = Math.round(p.r * 8), rows = Math.round(p.h / .4); for (let j = 0; j < rows; j++) for (let k = 0; k < c; k++) { const a = (k + j * .5) / c * 2 * PI, h = p.h / rows, w = 2 * PI * p.r / c, o = hash(k, j, i) * .05; stones.push([new THREE.BoxGeometry(w * .95, h * .93, .5), st[floor(hash(k, j, i + 9) * 4)], [px + sin(a) * (p.r - .29 + o), h * (j + .5) - .02, pz + cos(a) * (p.r - .29 + o)], [0, a, 0]]); }
      stones.push([new THREE.CylinderGeometry(p.r - .16, p.r - .16, p.h, 28), '#7d7484', [px, p.h / 2 - .05, pz]], [new THREE.CylinderGeometry(p.r + .03, p.r - .02, .13, 40), '#efe8da', [px, p.h - .066, pz]], [new THREE.CylinderGeometry(p.r * .74, p.r * .74, .02, 40), night ? '#ff48d4' : '#d0563a', [px, p.h - .002, pz]], [new THREE.CylinderGeometry(p.r * .62, p.r * .62, .02, 40), night ? '#b3b2cc' : '#d9d8dc', [px, p.h + .001, pz]]); loop(p.r - .03, p.h + .005, px, pz, .05); });
    I.springs.forEach(q => stones.push([new THREE.CylinderGeometry(1.12, 1.25, .1, 36), '#7a2f5c', [q.x - I.x, .03, q.z - I.z]], [new THREE.CylinderGeometry(1.0, 1.0, .1, 36), '#ff62ac', [q.x - I.x, .06, q.z - I.z]], [new THREE.CylinderGeometry(.66, .66, .1, 36), '#ffffff', [q.x - I.x, .075, q.z - I.z]], [new THREE.CylinderGeometry(.42, .42, .1, 36), '#ff62ac', [q.x - I.x, .09, q.z - I.z]]));
    if (!night) { const ico = () => new THREE.IcosahedronGeometry(1, 1); for (let i = 0; i < 30; i++) { const a = i * .2094 + hash(i, 1, 7 + n) * .12, q = .4 + hash(i, 2, 7 + n) * .6, [x, z] = outs[0](a), l = hypot(x, z); if (hash(i, 5, 7 + n) < .35) continue; const d = 1 + (.15 + q * .4) / l; if (n !== 3 && hash(i, 3, 7 + n) < .55) for (let k = 0; k < 3; k++) stones.push([ico(), ['#1f7a37', '#35983c', '#63bb44'][k], [x * d + (k - 1) * q * .5, -.62 + k % 2 * .10, z * d + (k % 2) * .12], [0, k, 0], [q * .55, q * .45, q * .55]]); else stones.push([ico(), ['#8b8494', '#6f6a7c', '#aaa3ac'][i % 3], [x * d, -.6, z * d], [i, i * 2, i], [q * .8, q * .5, q * .65]]); } }
    const big = fuse(stones.length ? [...rock, merge(stones)] : rock); if (night) add(g, fuse(glow), NEON);
    const rockM = toonMat({ vertexColors: true, side: I.hole ? THREE.DoubleSide : THREE.FrontSide }), under = add(g, big, holed(rockM), 0, -.012, 0, I.plats.length > 0, true), edge = add(g, merge(rim), new THREE.MeshBasicMaterial({ color: YEL }), 0, 0, 0);
    isles.push({ g, top, under, edge, r: I.r, fall: -1 });
  });
  return isles;
}
const TALL = 42; // how far up the light over a sky booster reaches
function buildPads(scene) {
  const disc = new THREE.CylinderGeometry(S.PAD.r + .12, S.PAD.r + .25, .09, 36), ring = [[new THREE.TorusGeometry(S.PAD.r, .09, 4, 28), '#ffffff', [0, .08, 0], [PI / 2, 0, 0]]]; for (let k = 0; k < 2; k++) for (const s of [-1, 1]) ring.push([new THREE.BoxGeometry(.62, .05, .17), '#ffffff', [s * .2, .08, -.32 + k * .5], [0, s * .75, 0]]);
  padBase = new THREE.InstancedMesh(disc, toonMat({ color: '#22315f' }), PADS.length); padGlow = new THREE.InstancedMesh(merge(ring), new THREE.MeshBasicMaterial({ color: '#ffffff' }), PADS.length); beams = new THREE.InstancedMesh(new THREE.CylinderGeometry(.75, .95, 5, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec2 u;varying float d;void main(){float a=1.-u.y;gl_FragColor=vec4(.25,.92,1.,a*a*.34*smoothstep(4.,11.,d));}' }), PADS.length);
  lift = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5, 1.0, TALL, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}', // a tall column of light with rings racing up it: this one goes to the sky
    fragmentShader: 'varying vec2 u;varying float d;uniform float t;void main(){float y=u.y,f=fract(y*18.-t),r=smoothstep(.62,.72,f)*smoothstep(1.,.93,f)*(1.-y),e=pow(1.-y,2.6),s=smoothstep(.86,.95,fract(u.x*14.+.3))*.35;vec3 c=mix(vec3(1.,.28,.66),vec3(1.,.90,.97),r*.75);gl_FragColor=vec4(c,(e*.34+r*(1.-y*.75)*.62+s*e*.6)*smoothstep(1.,.86,y)*smoothstep(1.5,5.,d));}' }), SPRINGS.length);
  for (const o of [padBase, padGlow, beams, lift]) { o.frustumCulled = false; scene.add(o); }
}
const MAT = new THREE.Matrix4(), QT = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), ON = new THREE.Color('#37e6ff'), OFF = new THREE.Color('#5b6172');
function drawPads(w) { PADS.forEach((p, i) => { const I = isles[p.from], on = S.padOn(w, p), up = w.isles[p.from].state !== 'gone' ? 1 : 0, to = w.isles[p.to]; QT.setFromAxisAngle(UP, atan2(to.x - p.x, to.z - p.z)); MAT.compose(P3.set(p.x, .045 + I.g.position.y, p.z), QT, S3.setScalar(up || .001)); padBase.setMatrixAt(i, MAT); padGlow.setMatrixAt(i, MAT); padGlow.setColorAt(i, on ? ON : OFF); MAT.compose(P3.set(p.x, 2.5, p.z), QT, S3.setScalar(on ? 1 : .001)); beams.setMatrixAt(i, MAT); }); padBase.instanceMatrix.needsUpdate = padGlow.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = padGlow.instanceColor.needsUpdate = true; }

/* ---------- two settings for the same arena. Sizes and rules are identical; only the look changes ---------- */
export const PLACES = { day: 'Sky Ruins', night: 'Star Fleet', tower: 'The Spire', brazil: 'Brazil', nigeria: 'Nigeria', mexico: 'Mexico', egypt: 'Egypt' };
/* The Spire stands in the same sky at sunset: the same pictures, warmed, so a third arena costs almost no extra memory. */
const SKYS = { day: ['#a8e0f5', '#3394f0', '#1254d1', '#bddbf7', '#fffffc', '#b3e0f2'], dusk: ['#ffc98c', '#e0788f', '#54408f', '#d98a9c', '#ffe6c2', '#f7bd94'], lagos: ['#ffe3a6', '#f6a27c', '#4a6fce', '#e6a59c', '#fff6dc', '#ffdca8'], fiesta: ['#ff9d62', '#b34c92', '#2a1a62', '#743c8e', '#e58aa6', '#c4658f'], desert: ['#fbe6cc', '#7fc3f0', '#1a68cc', '#cdb2c4', '#fffaf4', '#e6dcdc'] }, PAINT = { day: '#ffffff', dusk: '#ffcfae', lagos: '#ffdcbc', fiesta: '#c994d8', desert: '#eed2d6' }, SEA = { day: ['#e4f1fb', '#7fb8e6'], dusk: ['#f6cdb8', '#c98aa0'], lagos: ['#f8d6ba', '#c895ac'], fiesta: ['#c08fd0', '#7a4698'], desert: ['#dcc0bb', '#a88a9c'] };
const skyU = Object.fromEntries(['lo', 'mid', 'hi', 'shade', 'lit', 'haze'].map(k => [k, { value: new THREE.Color() }]));
function dress(w, t) { Object.values(skyU).forEach((u, i) => { u.value.set(SKYS[t][i]).convertLinearToSRGB(); }); for (const o of w.children) if (o.renderOrder === -5 || o.renderOrder === -4) o.material.color.set(PAINT[t]); else if (o.userData.sea) { o.material.color.set(SEA[t][0]); o.material.emissive.set(SEA[t][1]); } }
const LIGHT = { day: { fog: '#a5d8f0', near: 48, up: '#eef4ff', down: '#7f86ad', fill: 1.05, sun: '#fff4dc', key: 2.65 }, night: { fog: '#24124a', near: 55, up: '#cfc6ff', down: '#3d3280', fill: 1.0, sun: '#efe8ff', key: 2.2 }, tower: { fog: '#eab394', near: 58, up: '#fff0e2', down: '#8f7bab', fill: 1.05, sun: '#ffdcae', key: 2.6 }, brazil: { fog: '#bfe6f5', near: 70, up: '#f4fbff', down: '#8d9ab0', fill: 1.12, sun: '#fff2d6', key: 2.65 }, nigeria: { fog: '#f6caa2', near: 70, up: '#fff2e4', down: '#8f78a8', fill: 1.12, sun: '#ffe2b4', key: 2.6 }, mexico: { fog: '#a8609c', near: 70, up: '#fff0f4', down: '#8a68b0', fill: 1.16, sun: '#ffdcae', key: 2.5 }, egypt: { fog: '#d6cbda', near: 70, up: '#fff8e8', down: '#a88a78', fill: 1.1, sun: '#fff0c8', key: 2.65 } }, built = {}; let hemi, make, place = '';
export function buildStage(scene, ids, flagTex) {
  scene.fog = new THREE.Fog('#a5d8f0', 48, 250); hemi = new THREE.HemisphereLight(); scene.add(hemi); buildPads(scene);
  sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  make = name => { const w = new THREE.Group(), flags = []; scene.add(w); (name === 'night' ? nightScenery : dayScenery)(w, ids, flagTex, flags); return { w, flags, isles: buildIsles(w, name === 'night') }; };
}
/* Built the first time it is needed, then kept. */
/* A stage may bring its own far-off pictures (dunes.js): near = three islands side by side, far = half a horizon. Every other place gets the usual ones back. */
const OWN = {}; export function ownArt(name, near, far) { OWN[name] = { near, far }; if (place === name) hang(built.day.w, name); }
const hang = (w, name) => { for (const o of w.children) if (o.renderOrder === -5 || o.renderOrder === -4) { const m = o.material, a = OWN[name]?.[o.renderOrder === -4 ? 'near' : 'far'], had = m.userData.over; m.userData.over = a; if (a || had) { m.map = a || m.userData.own || m.map; m.needsUpdate = true; if (a) { m.visible = true; m.color.set('#ffffff'); } } } };
let bareStage = false; // The Spire has its own floors (tower.js), so the five islands and their pads are put away there
export function setPlace(scene, name) {
  if (place === name) return; place = name; const look = LIGHT[name] && name !== 'night' ? 'day' : name, n = built[look] ||= make(look), L = LIGHT[name]; for (const k in built) built[k].w.visible = k === look; bareStage = ['tower', 'brazil', 'nigeria', 'mexico', 'egypt'].includes(name); for (const o of [padBase, padGlow, beams, lift]) o.visible = !bareStage; for (const i of n.isles) i.g.visible = !bareStage; if (look === 'day') dress(n.w, { tower: 'dusk', nigeria: 'lagos', mexico: 'fiesta', egypt: 'desert' }[name] || 'day'); if (built.day) hang(built.day.w, name); isles = n.isles; flagsUp = n.flags;
  scene.fog.color.set(L.fog); scene.fog.near = L.near; hemi.color.set(L.up); hemi.groundColor.set(L.down); hemi.intensity = L.fill; sun.color.set(L.sun); sun.intensity = L.key;
}
/* ---------- painted backgrounds ----------
   Everything far away is a picture (site/art, made by tools/backdrop/), so it can hold far more detail than a phone could draw in 3D.
   LOW and HIGH are the degrees below and above the horizon it covers. A picture that has not arrived yet is simply not shown. */
const LOW = -14 * PI / 180, HIGH = 20 * PI / 180; let artSize = 'full'; export const setArt = s => { artSize = s; };
export const artWait = []; // pictures still on their way
const picture = (file, mat) => { artWait.push(first(new Promise(ok => new THREE.TextureLoader().load(url('art/' + file), t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.userData.own = t; mat.map = mat.userData.over || t; mat.visible = true; mat.needsUpdate = true; ok(); }, undefined, ok)))); return mat; };
function painted(w, name) {
  const parts = artSize === 'small' ? [['', -PI, PI]] : [['-a', -PI, 0], ['-b', 0, PI]], R = 188; // two halves, so no picture is wider than a phone allows
  for (const [tail, a0, a1] of parts) { const nx = tail ? 48 : 96, ny = 6, p = [], u = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = a0 + (a1 - a0) * i / nx, e = LOW + (HIGH - LOW) * j / ny; p.push(-sin(a) * cos(e) * R, sin(e) * R + 3, cos(a) * cos(e) * R); u.push(i / nx, j / ny); if (i < nx && j < ny) { const k = j * (nx + 1) + i; ix.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    const m = add(w, g, picture(name + (tail || '-small') + '.webp', new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, visible: false }))); m.renderOrder = -5; }
}
/* The nations: a painted island or warship each, standing up like a card and facing the arena, with a real waving flag. */
function nations(w, name, ids, flagTex, flagsUp) {
  const day = name === 'day', size = day ? 24 : 56, mid = day ? .3 : 12, at = day ? [.8, -3.6, -.4] : [-4.9, 6.7, -5.4], p = [], u = [], ix = [], poles = [];
  ids.forEach((id, i) => { const a = i / ids.length * 2 * PI + .3, d = (day ? 78 : 112) + i % 3 * 12, x = sin(a) * d, z = cos(a) * d, y = (day ? -4 : -13) + i * 37 % 9, k = i % 3, rx = -cos(a), rz = sin(a), n = i * 4; // rx, rz: to the right as seen from the arena
    for (const [s, v] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { p.push(x + rx * s * size, y + mid + (v - .5) * size, z + rz * s * size); u.push((k + s + .5) / 3, v); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
    const h = day ? 12.4 : 13, foot = day ? 0 : [22, 17, 17][k], X = x + rx * at[k] - sin(a) * .4, Z = z + rz * at[k] - cos(a) * .4; poles.push([new THREE.CylinderGeometry(.13, .19, h, 6), day ? '#f4efe4' : '#b9b2ee', [X, y + foot + h / 2, Z]], [new THREE.SphereGeometry(.24, 8, 6), '#f2bf45', [X, y + foot + h, Z]]);
    const f = add(w, new THREE.PlaneGeometry(9, 6, 10, 1), new THREE.MeshBasicMaterial({ map: flagTex[id], side: THREE.DoubleSide }), X + rx * 4.6, y + foot + h - 3.3, Z + rz * 4.6); f.rotation.y = a + PI; flagsUp.push(f); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = add(w, g, picture(name + '-near.webp', new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, visible: false }))); m.renderOrder = -4; add(w, merge(poles), VF);
}
/* A World Tour stage flies its own country's flag on every pole; the other arenas fly the eight nations' [owner, Dec 28, 2026]. */
export const flyFlags = tex => { for (const f of built.day?.flags || []) { f.userData.own ||= f.material.map; f.material.map = tex || f.userData.own; } };
/* A new sharpness for the shadows, while the game runs. */
export const setShadow = n => { if (!sun || sun.shadow.mapSize.x === n) return; sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; };
function dayScenery(w, ids, flagTex, flagsUp) {
  w.add(new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p; uniform vec3 lo,mid,hi,shade,lit,haze;
    float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);} float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 q){return n(q)*.5+n(q*2.1)*.27+n(q*4.3)*.15+n(q*8.7)*.08;}
    void main(){ float y=p.y; vec3 c=mix(lo,mid,smoothstep(-.02,.34,y)); c=mix(c,hi,smoothstep(.30,1.,y));
      float s=dot(p,normalize(vec3(13.,21.,10.))); c+=vec3(1.,.9,.6)*(smoothstep(.994,.9955,s)*.8+smoothstep(.96,1.,s)*.25);
      if(y>-.02){ vec2 q=p.xz/(y+.22)*1.5; float a=fb(q+3.),b=fb(q+3.+vec2(.10,.08)); float k=smoothstep(.50,.66,a)*smoothstep(0.,.12,y); vec3 w=mix(shade,lit,smoothstep(-.03,.06,a-b)); c=mix(c,w,k*.92); }
      c=mix(c,haze,smoothstep(.02,-.12,y)); gl_FragColor=vec4(c,1.); }` })));

  painted(w, 'day'); nations(w, 'day', ids, flagTex, flagsUp);
  const N = 64, cl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 7), toonMat({ color: '#e4f1fb', emissive: '#7fb8e6', emissiveIntensity: .22 }), N), o = new THREE.Object3D(); for (let i = 0; i < N; i++) { const a = i * 2.4, d = 14 + i / N * 160, s = 7 + rnd() * 11; o.position.set(sin(a) * d, -31 - rnd() * 5, cos(a) * d); o.scale.set(s * 1.4, s * .62, s * 1.1); o.rotation.y = rnd() * 3; o.updateMatrix(); cl.setMatrixAt(i, o.matrix); } cl.userData.sea = 1; w.add(cl);
}
const SHIP = toonMat({ vertexColors: true, side: THREE.DoubleSide });
/* A battleship pointing along -z before it is turned: tapered hull, gun turrets, stepped command tower, lit windows and engines. `o` takes solid parts, `l` lit ones. */
function battleship(o, l, L, W, at, turn, neon, mine = false, far = false) {
  const place = new THREE.Matrix4().compose(new THREE.Vector3(at.x, at.y, at.z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(1, 1, 1)), put = (list, g, hex, x = 0, y = 0, z = 0, r = [0, 0, 0]) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1))); g.applyMatrix4(place); list.push([g, hex]); }, box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const D = mine ? 26 : W * .75, ST = [[-.5, .02, .1], [-.42, .22, .45], [-.28, .62, .8], [-.1, .92, 1], [.18, 1, 1], [.38, .9, .95], [.5, .66, .7]].map(([z, w, d]) => [z * L, w * W / 2, d * D]), cross = ([z, w, d]) => [[-w, 0, z], [-w * 1.04, -d * .22, z], [-w * .72, -d * .6, z], [-w * .16, -d, z], [w * .16, -d, z], [w * .72, -d * .6, z], [w * 1.04, -d * .22, z], [w, 0, z]], sides = [[], [], []];
  for (let i = 0; i < ST.length - 1; i++) { const a = cross(ST[i]), b = cross(ST[i + 1]); for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; sides[k === 7 ? 0 : k === 0 || k === 6 ? 1 : 2].push(...a[k], ...b[k], ...a[n], ...a[n], ...b[k], ...b[n]); } if (i === ST.length - 2) for (let k = 1; k < 7; k++) sides[2].push(...b[0], ...b[k], ...b[k + 1]); }
  sides.forEach((q, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); put(o, g, ['#3b3866', '#4d4a80', '#26234a'][i]); });
  const u = mine ? 6 : W * .11, wide = z => { const t = z / L; for (let i = 0; i < ST.length - 1; i++) if (z <= ST[i + 1][0]) return ST[i][1] + (ST[i + 1][1] - ST[i][1]) * (z - ST[i][0]) / (ST[i + 1][0] - ST[i][0]); return ST.at(-1)[1]; };
  for (let i = 0; i < ST.length - 1; i++) for (const q of [-1, 1]) { const [z0, w0] = ST[i], [z1, w1] = ST[i + 1], n = hypot(z1 - z0, w1 - w0); put(l, box(u * .06, u * .1, n), neon, q * (w0 + w1) / 2, .05, (z0 + z1) / 2, [0, q * atan2(w1 - w0, z1 - z0), 0]); } // light along the deck's edge
  if (!mine) for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const z = (-.3 + i * .049) * L; if (hash(i, r, L) < .25) continue; for (const q of [-1, 1]) put(l, box(L * .003, L * .006, L * (.012 + hash(i, r, 6) * .02)), r ? '#ffd27a' : '#bfe6ff', q * wide(z) * (r ? .93 : 1.045), -D * (r ? .34 : .17), z); } // portholes
  const gun = (x, z, k, yaw) => { const c = cos(yaw), n = sin(yaw), y = u * .1; put(o, new THREE.CylinderGeometry(u * k, u * k * 1.15, u * .3, 12), '#5c588f', x, y, z); put(o, box(u * k * 1.5, u * .62, u * k * 1.7), '#6d69a6', x, y + u * .4, z, [0, yaw, 0]); for (const b of far ? [0] : [-1, 0, 1]) { const off = b * u * k * .45, len = u * k * 2.6; put(o, new THREE.CylinderGeometry(u * .09, u * .12, len, 6), '#8681bd', x + c * off - n * len * .75, y + u * .62, z - n * off - c * len * .75, [-PI / 2 + .12, yaw, 0, 'YXZ']); } };
  if (mine) { for (const [x, z, a] of [[-30, -30, .8], [30, -30, -.8], [-32, 30, 2.3], [32, 30, -2.3], [0, -72, 0], [0, -56, 0]]) gun(x, z, z < -50 ? .8 : 1.05, a);
    for (let i = 0; i < 14; i++) for (const q of [-1, 1]) put(l, box(.35, .1, 2.2), i % 2 ? '#ffb83d' : '#ffffff', q * 5.5, .1, -92 + i * 13); for (let i = 0; i < 40; i++) { const x = (hash(i, 1, 9) - .5) * 88, z = (hash(i, 2, 9) - .5) * 130; put(o, box(3 + hash(i, 3, 9) * 6, .5 + hash(i, 4, 9) * 1.4, 3 + hash(i, 5, 9) * 7), ['#34315c', '#45417a', '#2c2950'][i % 3], abs(x) > wide(z) - 6 ? x * .5 : x, .3, z); } }
  else { gun(0, -L * .27, .9, 0); gun(0, -L * .15, 1.05, 0); if (!far) { gun(0, L * .38, .9, PI); } }
  // command tower, set well back
  const tz = mine ? 84 : L * .12, k = mine ? 8.5 : W * .16, base = 0; [[2.6, 1.2, 3.4], [2.0, 1.4, 2.5], [1.4, 1.5, 1.7], [2.0, .55, 1.0], [.8, 1.3, .9]].reduce((y, [a, h, c], i) => { put(o, box(a * k, h * k, c * k), ['#45417a', '#54508c', '#625e9e', '#6d69a6', '#54508c'][i], 0, y + h * k / 2, tz); if (i < 4) { const rows = far ? 1 : 2; for (let r = 0; r < rows; r++) put(l, box(a * k * .82, k * .09, c * k * 1.015), i % 2 ? '#ffd27a' : neon, 0, y + h * k * (.4 + r * .3), tz), put(l, box(a * k * 1.015, k * .09, c * k * .8), i % 2 ? '#ffd27a' : neon, 0, y + h * k * (.4 + r * .3), tz); } return y + h * k; }, base);
  put(o, new THREE.CylinderGeometry(k * .06, k * .12, k * 3.2, 6), '#8681bd', 0, k * 7.2, tz); put(l, new THREE.IcosahedronGeometry(k * .14, 0), '#ff4a5e', 0, k * 8.85, tz); if (!far) put(o, box(k * 1.8, k * .1, k * .1), '#8681bd', 0, k * 7.6, tz);
  for (const q of [-1, 0, 1]) { put(o, new THREE.CylinderGeometry(D * .2, D * .24, L * .05, 10), '#1c1938', q * W * .19, -D * .36, L * .515, [PI / 2, 0, 0]); put(l, new THREE.CylinderGeometry(D * .15, D * .15, L * .01, 10), '#7fd8ff', q * W * .19, -D * .36, L * .543, [PI / 2, 0, 0]); } // engines
}
function nightScenery(w, ids, flagTex, flagsUp) {
  w.add(new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;
    float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);} float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 q){return n(q)*.5+n(q*2.1)*.27+n(q*4.3)*.15+n(q*8.7)*.08;}
    void main(){ float y=p.y; vec3 c=mix(vec3(.36,.14,.50),vec3(.17,.07,.36),smoothstep(-.03,.20,y)); c=mix(c,vec3(.06,.03,.19),smoothstep(.14,.5,y)); c=mix(c,vec3(.02,.01,.09),smoothstep(.45,1.,y));
      vec2 q=vec2(atan(p.x,p.z)*2.4,y*4.5); float a=fb(q*1.1+7.),b=fb(q*1.1+vec2(9.,2.)); c=mix(c,vec3(.40,.13,.66),smoothstep(.50,.64,a)*.42*smoothstep(.02,.2,y)); c=mix(c,vec3(.10,.24,.62),smoothstep(.56,.70,b)*.34*smoothstep(.05,.25,y));
      vec2 g=vec2(atan(p.x,p.z)*34.,asin(clamp(y,-1.,1.))*34.),ig=floor(g); float r=h(ig); vec2 o=fract(g)-.5-(vec2(h(ig+3.),h(ig+7.))-.5)*.6; float d=length(o); c+=vec3(1.,.95,1.)*step(.66,r)*smoothstep(.02+.12*h(ig+1.),0.,d)*smoothstep(.02,.18,y)*(1.-smoothstep(.75,.95,y));
      gl_FragColor=vec4(c,1.); }` })));
  { const o = [], l = []; battleship(o, l, 236, 118, { x: 0, y: -15, z: 6 }, 0, '#2fe6ff', true); add(w, merge(o), SHIP, 0, 0, 0); add(w, merge(l), NEON); } // the ship you fight on: its decks are the five islands
  { const at = new THREE.Vector3(.62, .36, .70).normalize(), m = add(w, new THREE.PlaneGeometry(128, 76), picture('night-planet.webp', new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, visible: false }))); m.position.copy(at).multiplyScalar(200); m.lookAt(0, 0, 0); m.renderOrder = -6; } // the ringed planet: a painting too, behind the fleet [owner, Dec 27, 2026]
  painted(w, 'night'); nations(w, 'night', ids, flagTex, flagsUp);
  const N = 64, cl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 7), toonMat({ color: '#4a3a92', emissive: '#1f1152', emissiveIntensity: .6 }), N), o = new THREE.Object3D(); for (let i = 0; i < N; i++) { const a = i * 2.4, d = 14 + i / N * 160, q = 7 + rnd() * 11; o.position.set(sin(a) * d, -31 - rnd() * 5, cos(a) * d); o.scale.set(q * 1.4, q * .62, q * 1.1); o.rotation.y = rnd() * 3; o.updateMatrix(); cl.setMatrixAt(i, o.matrix); } w.add(cl);
}
let flagsUp = [];
/* The islands follow the match: warning pulse, shaking, falling, and the shrinking Centre Pitch. */
export function stageTick(t, calm, w, dt, px, pz, py = 0) {
  const step = 22 / sun.shadow.mapSize.x * 8; px = Math.round(px / step) * step; pz = Math.round(pz / step) * step; sun.position.set(px + 15, py + 17, pz + 11); sun.target.position.set(px, py, pz); // the shadow follows the camera's fighter
  if (bareStage) return waveFlags(t, calm);
  w.isles.forEach((I, i) => { const v = isles[i]; if (!v) return; const warn = I.state === 'warn', gone = I.state === 'gone', p = calm ? .75 : .5 + .5 * sin(t * 2 * PI * 1.5);
    v.edge.material.color.copy(YEL); v.top.material.color.copy(WHITE); if (warn || gone) { v.edge.material.color.lerp(REDC, warn ? .35 + .65 * p : 1); v.top.material.color.lerp(HURT, warn ? .25 + .45 * p : .7); }
    if (gone) { if (v.fall < 0) v.fall = 0; v.fall += dt; } else v.fall = -1; const f = max(0, v.fall), k = warn && I.t < S.TIME.shake && !calm ? .05 : 0; v.g.visible = f < 3.6; v.g.position.set(I.x + sin(t * 61) * k, -9 * f * f, I.z + cos(t * 53) * k); v.g.rotation.set(sin(i) * .05 * f * f, 0, cos(i) * .06 * f * f);
    const s = I.r ? I.r / v.r : 1; if (v.g.scale.x !== s) v.g.scale.set(s, 1, s); });
  drawPads(w); lift.material.uniforms.t.value = calm ? .4 : t * 3 % 1; SPRINGS.forEach((q, i) => { const on = w.isles[q.isle].state !== 'gone'; MAT.compose(P3.set(q.x, TALL / 2 + .1, q.z), QT.identity(), S3.setScalar(on ? 1 : .001)); lift.setMatrixAt(i, MAT); }); lift.instanceMatrix.needsUpdate = true;
  waveFlags(t, calm);
}
function waveFlags(t, calm) {
  if (calm) return; flagsUp.forEach((f, i) => { if ((i + floor(t * 30)) % 2) return; const p = f.geometry.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j) + 4.5; p.setZ(j, sin(x * .9 - t * 4 + i) * .09 * x); } p.needsUpdate = true; });
}
