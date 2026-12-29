// The Laser Sword's looks: two prongs of light that flare out beside the fist and run to needle points, held by a bar between them [shape: owner's picture, Dec 28, 2026].
import * as THREE from 'three';
import { merge, toonMat } from './stage.js';
const { PI, sin, cos } = Math, cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n);
export const LIGHT = '#2f86ff';
/* One prong, back to tip: how far along, where its inner and outer edges are, and half its thickness. The back sweeps past the fist, the widest point sits beside the knuckles, then the two run to one long point with a narrow slit between them. */
const ROWS = [[-.18, .158, .164, .002], [-.12, .160, .200, .010], [-.05, .157, .240, .016], [.01, .148, .276, .018], [.07, .134, .306, .020], [.10, .124, .296, .020], [.15, .098, .264, .021], [.19, .066, .244, .022], [.22, .046, .232, .022], [.28, .043, .211, .022], [.36, .043, .194, .021], [.52, .038, .171, .019], [.72, .031, .138, .016], [.93, .023, .102, .012], [1.12, .016, .062, .007], [1.25, .010, .029, .003], [1.31, .006, .010, .001]];
/* A flat solid with rounded sides along those rows. e: how much fatter, for the glow. Each point knows where it is across the blade (-1 inner edge, 1 outer) and how wide the blade is there. */
function prong(s, e, n) {
  const P = [], N = [], u = [], ix = [], L = ROWS.length - 1; ROWS.forEach(([z, a, b, h], j) => { const m = (a + b) / 2, k0 = j ? j === L ? .3 : 1 : .4, w = (b - a) / 2 + e * k0, t = h + e * k0 * .8; for (let k = 0; k <= n; k++) { const q = k / n * 2 * PI, c = cos(q), d = sin(q); P.push(s * m + s * c * w, d * t, z + (j === L ? e * .8 : j ? 0 : -e * .5)); N.push(s * c / w, d / t, 0); u.push(c, w); if (j && k) { const o = (n + 1) * j + k, q3 = [o, o - 1, o - n - 1, o - 1, o - n - 2, o - n - 1]; ix.push(...(s > 0 ? q3 : q3.reverse())); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
const NOISE = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } ';
const VERT = 'varying vec3 q, N, E; varying vec2 u; void main(){ q = position; u = uv; vec4 m = modelViewMatrix * vec4(position, 1.); N = normalize(normalMatrix * normal); E = normalize(-m.xyz); gl_Position = projectionMatrix * m; }';
let dot; const soften = () => dot ||= (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.min(1, Math.hypot(i % n - 31.5, (i / n | 0) - 31.5) / 31.5), v = 255 * (1 - r) ** 2.4; d.set([v, v, v, v], i * 4); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export function laserSword() {
  const g = new THREE.Group(), T = { value: 0 }, c = { value: new THREE.Color(LIGHT) }, glow = { value: 0 }; g.mat = { uniforms: { glow, glowC: { value: new THREE.Color() } } }; const dark = '#262c40', steel = '#3f4a63', pale = '#aeb9d2';
  /* the grip: a ribbed bar across the palm, with a curved metal end where it meets each prong */
  const bits = [[cyl(.022, .022, .24, 10), dark, [0, 0, 0], [0, 0, PI / 2]]]; for (const x of [-.074, -.037, 0, .037, .074]) bits.push([cyl(.031, .023, .035, 12), x ? '#3a465c' : '#46536c', [x, 0, 0], [0, 0, PI / 2]]); // five tapered rings, as on the owner's Tripo model
  for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(s * .150, -.085); w.quadraticCurveTo(s * .172, -.02, s * .152, .062); w.quadraticCurveTo(s * .138, .110, s * .112, .125); w.quadraticCurveTo(s * .122, .06, s * .106, .02); w.quadraticCurveTo(s * .100, -.045, s * .150, -.085); const e = new THREE.ExtrudeGeometry(w, { depth: .046, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 6 }); e.translate(0, 0, -.023); e.rotateX(PI / 2); e.scale(1, 1, 1); bits.push([e, steel]); bits.push([cyl(.033, .033, .016, 10), pale, [s * .098, 0, 0], [0, 0, PI / 2]]); }
  const m = new THREE.Mesh(merge(bits), toonMat({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; g.add(m);
  const put = (geo, frag, order, more) => { const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { T, c, g: glow }, vertexShader: VERT, fragmentShader: 'varying vec3 q, N, E; varying vec2 u; uniform float T, g; uniform vec3 c; ' + NOISE + 'void main(){ ' + frag + ' }', ...more })); o.renderOrder = order; g.add(o); return o; };
  const END = ' \n#include <colorspace_fragment>\n', PRE = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  /* Light, not glass [owner, Dec 29, 2026]: no outline and no picture inside. Each prong is white-hot in the middle and turns blue only as it fades out; two soft shells of light round it do the rest. */
  for (const s of [-1, 1]) {
    const flow = `float s = n(vec2(q.x * 9. + ${s < 0 ? '7.' : '0.'}, q.z * 5. - T * 5.));`, breath = 'float b = 1. + .05 * sin(T * 5.) + g * .5;';
    /* the beam itself: solid where it is white, thin at its rim, so it has no edge to see */
    put(prong(s, .006, 14), `${breath} ${flow} float f = abs(dot(normalize(N), normalize(E))), d = (1. - abs(u.x)) * u.y, hot = mix(smoothstep(.0, .05, d), smoothstep(.0, .95, 1. - abs(u.x)), .65) * (.74 + s * .30), a = smoothstep(.0, .012, d + f * .010);
      vec3 k = mix(c * 1.1, vec3(.42, .82, 1.), smoothstep(.0, .5, hot)); k = mix(k, vec3(1.), smoothstep(.30, .84, hot)); gl_FragColor = vec4(k * b, 1.); #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a);`.replace('#include', '\n#include').replace('fragment>', 'fragment>\n'), 6, { ...PRE, side: THREE.FrontSide });
    /* light round it: a strong tight glow, then a wide faint one. Part of it covers and part of it adds, so it still shows against a bright sky. */
    for (const [e, p, k, cover, o] of [[.050, 1.5, 1.0, .80, 5], [.200, 2.2, .62, .50, 4]]) put(prong(s, e, 16), `${breath} ${flow} float f = abs(dot(normalize(N), normalize(E))), a = pow(f, ${p.toFixed(1)}) * ${k.toFixed(2)} * (.88 + s * .16) * b; vec3 k = mix(c * vec3(.7, .85, 1.1), vec3(.25, .72, 1.), a * a * .5); gl_FragColor = vec4(k, 1.); \n#include <colorspace_fragment>\n gl_FragColor = vec4(gl_FragColor.rgb * a, a * ${cover.toFixed(2)});`, o, { ...PRE, side: THREE.FrontSide }).onBeforeRender = () => { T.value = performance.now() / 1000 % 100; };
  }
  /* what it throws on the hand and arm that hold it */
  const spill = new THREE.Sprite(new THREE.SpriteMaterial({ map: soften(), color: LIGHT, transparent: true, opacity: .55, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); spill.scale.setScalar(1.05); spill.position.z = .12; spill.renderOrder = 7; g.add(spill);
  const all = new THREE.Group(); all.mat = g.mat; g.rotation.z = PI / 2; all.add(g); return all; // one blade above the fist, one below, so a slash cuts edge first
}
