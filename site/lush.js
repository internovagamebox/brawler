// A richer finish for a World Tour arena [trial, Dec 30, 2026]: painted rock, grass and sand over the plain colours, leaves on the hill, tufts of grass, feathered palms and soft shade where things stand. Only the look: nothing here can be stood on or hit.
import * as THREE from 'three';
import { spare } from './spare.js';
import { image } from './packs.js';
import { AIR } from './heroes.js';
import { merge, toonMat } from './stage.js';
const { sin, cos, PI, abs, max, min, atan2 } = Math, rnd = (i, k = 1) => abs(sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
/* site/art/grain.webp holds three grey pictures side by side (rock, grass, sand); here they become the red, green and blue of one. */
const GRAIN = { value: new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) }; GRAIN.value.needsUpdate = true; let asked = null;
export const grain = () => asked ||= image('art/grain.webp').then(i => { const n = i.height, make = () => { const c = document.createElement('canvas'); c.width = n * 3; c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, n * 3, n).data; c.width = n; const o = x.createImageData(n, n); for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) for (let k = 0; k < 4; k++) o.data[(y * n + q) * 4 + k] = k === 3 ? 255 : d[(y * n * 3 + q + k * n) * 4]; x.putImageData(o, 0, 0); return c; }; const t = new THREE.CanvasTexture(make()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; GRAIN.value = spare(t, make); }).catch(() => { asked = null; });
/* What a surface is made of is read from its colour: greens grow grass, browns are rock, the rest is sand or plaster. floor: a painted floor, where green is only paint; 'lawn': a painted floor of grass. */
export function lush(m, floor = false) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'lush' + floor;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); s.uniforms.grain = GRAIN; s.uniforms.lushOn = AIR.rich;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lP, lN;').replace('#include <project_vertex>', '#include <project_vertex>\nlP = (modelMatrix * vec4(transformed, 1.)).xyz; lN = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lP, lN; uniform sampler2D grain; uniform float lushOn; float lH; vec3 lW;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      lH = 0.; lW = normalize(lN); if (!gl_FrontFacing) lW = -lW;
      if (lushOn > .5) { vec3 c = diffuseColor.rgb; float up = smoothstep(.55, .8, lW.y), hi = max(c.r, max(c.g, c.b)), sat = (hi - min(c.r, min(c.g, c.b))) / max(hi, .001);
        float kG = ${floor === 'lawn' ? 'smoothstep(.02, .09, c.g - max(c.r, c.b)) * .75' : floor ? '0.' : 'smoothstep(.02, .09, c.g - max(c.r, c.b)) * (1. - (1. - up) * smoothstep(.54, .60, c.g))'};
        float kR = ${floor ? '0.' : '(1. - kG) * smoothstep(0., .04, c.r - c.g) * smoothstep(0., .03, c.g - c.b) * (1. - smoothstep(.36, .46, c.g)) * (1. - smoothstep(.66, .74, c.r)) * step(c.r * .38, c.g) * smoothstep(.40, .55, sat)'};
        float kS = 1. - kG - kR; vec2 a = abs(lW.x) > abs(lW.z) ? lP.zy : lP.xy; vec3 t = mix(texture2D(grain, a * .33).rgb, texture2D(grain, lP.xz * .40).rgb, up); float wide = texture2D(grain, lP.xz * .043 + lP.y * .031).b;
        vec3 R = c * mix(vec3(.40, .34, .44), vec3(1.46, 1.38, 1.24), t.r); R = mix(R, vec3(.12, .27, .07) * (.5 + t.g), smoothstep(.62, .82, wide * .7 + lW.y * .45 + t.r * .25) * .8);
        vec3 G = c * mix(vec3(.36, .54, .40), vec3(1.38, 1.26, .92), t.g) * mix(.80, 1.16, wide);
        vec3 D = c * (1. + (t.b - .5) * ${floor ? '.42' : 'mix(.05, .46, up)'}) * mix(.90, 1.05, wide);
        diffuseColor.rgb = R * kR + G * kG + D * kS; lH = t.r * kR * .14 + t.g * kG * .035 + t.b * kS * up * .022; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (lushOn > .5) { vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), r1 = cross(Y, normal), r2 = cross(normal, X); float d = dot(X, r1); vec3 g = sign(d) * (dFdx(lH) * r1 + dFdy(lH) * r2); normal = normalize(abs(d) * normal - g * smoothstep(60., 15., length(vViewPosition))); }`)
      .replace('#include <opaque_fragment>', `if (lushOn > .5) { outgoingLight *= mix(vec3(.60, .62, .82), vec3(1.), smoothstep(-.95, .15, lW.y)); float g = dot(outgoingLight, vec3(.3, .59, .11)); outgoingLight = mix(vec3(g), outgoingLight, 1.03); outgoingLight *= mix(vec3(.90, .94, 1.10), vec3(1.04, 1.01, .96), smoothstep(.12, .60, g)); }
      #include <opaque_fragment>`);
  }; return m;
}
const art = (w, h, f) => { const make = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }, t = new THREE.CanvasTexture(make()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return spare(t, make); };
/* a spray of leaves, lighter towards the front */
const sprayArt = () => art(256, 256, (x, w) => { x.translate(w / 2, w / 2); for (let i = 0; i < 46; i++) { const k = i / 46, a = i * 2.399 + rnd(i) * .6, d = (1 - k) * 88 + 4, l = 40 - k * 8, v = 105 + k * 130 + rnd(i, 3) * 20 | 0; x.save(); x.rotate(a); x.translate(0, -d); x.rotate((rnd(i, 2) - .5) * .9); const g = x.createLinearGradient(0, l * .4, 0, -l * .7); g.addColorStop(0, `rgb(${v * .62 | 0},${v * .66 | 0},${v * .70 | 0})`); g.addColorStop(1, `rgb(${v},${v},${v * .9 | 0})`); x.fillStyle = g; x.beginPath(); x.moveTo(0, l * .42); x.bezierCurveTo(l * .46, l * .1, l * .30, -l * .4, 0, -l * .72); x.bezierCurveTo(-l * .30, -l * .4, -l * .46, l * .1, 0, l * .42); x.fill(); x.strokeStyle = `rgba(20,40,30,.35)`; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, l * .36); x.lineTo(0, -l * .55); x.stroke(); x.restore(); } });
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3(), C = new THREE.Color();
/* list: [x, y, z, outward x, y, z, size, colour] */
export function leaves(list, see) {
  const g = new THREE.PlaneGeometry(1, 1), mat = see(toonMat({ map: sprayArt(), alphaTest: .5, emissive: '#4f9a4a', emissiveIntensity: .42, side: THREE.DoubleSide })), o = new THREE.InstancedMesh(g, mat, list.length);
  list.forEach(([x, y, z, a, b, c, s, col], i) => { D.set(a + (rnd(i, 7) - .5) * .5, b + (rnd(i, 8) - .2) * .6, c + (rnd(i, 9) - .5) * .5).normalize(); Q.setFromUnitVectors(Z, D); o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, rnd(i, 3) * 6.3)), Sc.setScalar(s))); o.setColorAt(i, C.set(col).multiplyScalar(1.25 + rnd(i, 5) * .6)); }); o.receiveShadow = true; o.name = 'leaves'; return o;
}
/* spots: [x, y, z, height] */
export function tufts(spots, see, calm) {
  const p = [], n = [], c = [], B = 5; for (let i = 0; i < B; i++) { const a = i / B * 2 * PI + .4, h = .75 + rnd(i, 4) * .5, l = .34, w = .075, ox = sin(a) * .07, oz = cos(a) * .07, sx = cos(a) * w, sz = -sin(a) * w, mx = ox + sin(a) * l * .35, mz = oz + cos(a) * l * .35, tx = ox + sin(a) * l, tz = oz + cos(a) * l, v = [[ox - sx, 0, oz - sz], [ox + sx, 0, oz + sz], [mx - sx * .8, h * .6, mz - sz * .8], [mx + sx * .8, h * .6, mz + sz * .8], [tx, h, tz]], k = [.34, .34, .85, .85, 1.35]; for (const j of [0, 1, 2, 1, 3, 2, 2, 3, 4]) { p.push(...v[j]); n.push(0, 1, 0); c.push(k[j], k[j], k[j] * .95); } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); const T = { value: 0 }, mat = see(toonMat({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2c5a2a', emissiveIntensity: .25 })), was = mat.onBeforeCompile, key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => key + 'tuft';
  mat.onBeforeCompile = (s, r) => { was.call(mat, s, r); s.uniforms.gust = T; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float gust;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5; transformed.x += position.y * position.y * .16 * sin(gust * 1.7 + sw); transformed.z += position.y * position.y * .10 * sin(gust * 1.3 + sw * 1.4);').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal = normalMatrix * vec3(0., 1., 0.);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if (!gl_FrontFacing) normal = -normal;'); };
  const o = new THREE.InstancedMesh(g, mat, spots.length); spots.forEach(([x, y, z, h], i) => { o.setMatrixAt(i, M.compose(P.set(x, y - .02, z), Q.setFromAxisAngle(D.set(0, 1, 0), rnd(i, 2) * 6.3), Sc.set(h * (.9 + rnd(i, 6) * .5), h, h * (.9 + rnd(i, 6) * .5)))); o.setColorAt(i, C.set(['#6cc84a', '#58b83f', '#8ad85a', '#4aa83c'][i % 4])); }); o.receiveShadow = true; o.onBeforeRender = () => { T.value = calm ? 0 : performance.now() / 1000 % 1000; }; o.name = 'tufts'; return o;
}
/* tufts round an island's edge, thicker at the rim */
export const ring = (i, n, from, to, h = .34, sd = 1) => Array.from({ length: n }, (_, k) => { const a = k * 2.399 + sd, u = max(rnd(k, sd + 3), rnd(k, sd + 4)), r = from + (to - from) * u; return [i.x + sin(a) * r, i.y, i.z + cos(a) * r, h * (.6 + rnd(k, sd + 5) * .8)]; });
/* soft shade where a thing stands: [x, y, z, radius] */
export function shade(spots) {
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-PI / 2); const map = art(64, 64, x => { const q = x.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, '#2a1f45b0'); q.addColorStop(.45, '#2a1f4570'); q.addColorStop(1, '#2a1f4500'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }), o = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), spots.length); spots.forEach(([x, y, z, r], i) => o.setMatrixAt(i, M.compose(P.set(x, y + .035, z), Q.identity(), Sc.set(r, 1, r)))); o.renderOrder = 1; o.name = 'shade'; return o;
}
/* a palm with feathered leaves and a ringed trunk: the same size and place as the plain one */
export function palmTree(h = 4.6, lean = .5) {
  const o = [], at = u => lean * u * u; for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, r = .20 - u * .075; o.push([new THREE.CylinderGeometry(r + .035, r - .015, h / 9 + .02, 8, 1), i % 2 ? '#9c6f45' : '#ae7f50', [at(u), h * u, 0], [0, 0, -lean * u * .35]]); }
  for (let f = 0; f < 11; f++) { const p = [], A = f / 11 * 2 * PI + (f % 2) * .12, low = f % 2 ? .75 : 0, L = 2.45 + rnd(f, 3) * .35, sp = t => [L * t * (1 - .10 * t), .62 * sin(t * 2.35) - t * t * (.62 + low)], S = 9; for (let i = 0; i < S; i++) { const t = .06 + i / S * .94, [z, y] = sp(t), [z1, y1] = sp(min(1, t + .11)), w = .62 * sin(min(1, .22 + t * .86) * PI * .93) + .06, [ze, ye] = sp(min(1.04, t + .19)); for (const s of [-1, 1]) p.push(0, y, z, ...(s > 0 ? [s * w, ye - w * .50, ze, 0, y1, z1] : [0, y1, z1, s * w, ye - w * .50, ze])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.rotateY(A); o.push([g, ['#2c9547', '#41b255', '#237f3f'][f % 3], [lean, h, 0]]); }
  for (let i = 0; i < 4; i++) o.push([new THREE.IcosahedronGeometry(.16, 1), '#7a4d2b', [lean + sin(i * 1.6) * .19, h - .14, cos(i * 1.6) * .19]]); return o;
}
/* the far hills: treetops seen through haze */
export function woods(m) {
  m.onBeforeCompile = s => { s.uniforms.grain = GRAIN; s.uniforms.lushOn = AIR.rich; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lP;').replace('#include <project_vertex>', '#include <project_vertex>\nlP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lP; uniform sampler2D grain; uniform float lushOn;').replace('#include <color_fragment>', `#include <color_fragment>
      if (lushOn > .5) { vec2 q = vec2(atan(lP.x, lP.z) * 14., lP.y * .10); float a = texture2D(grain, q * .8).g, b = texture2D(grain, q * .17 + .3).b; diffuseColor.rgb *= mix(vec3(.62, .80, .80), vec3(1.16, 1.12, .92), a * .6 + b * .4); }`); }; m.customProgramCacheKey = () => 'woods'; return m;
}
