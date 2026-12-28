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
export function laserSword() {
  const g = new THREE.Group(), T = { value: 0 }, c = { value: new THREE.Color(LIGHT) }, glow = { value: 0 }; g.mat = { uniforms: { glow, glowC: { value: new THREE.Color() } } }; const dark = '#262c40', steel = '#5d6885', pale = '#aeb9d2';
  /* the grip: a ribbed bar across the palm, with a curved metal end where it meets each prong */
  const bits = [[cyl(.024, .024, .24, 10), dark, [0, 0, 0], [0, 0, PI / 2]]]; for (const x of [-.055, -.018, .018, .055]) bits.push([new THREE.TorusGeometry(.025, .005, 5, 12), steel, [x, 0, 0], [0, PI / 2, 0]]);
  for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(s * .150, -.085); w.quadraticCurveTo(s * .172, -.02, s * .152, .062); w.quadraticCurveTo(s * .138, .110, s * .112, .125); w.quadraticCurveTo(s * .122, .06, s * .106, .02); w.quadraticCurveTo(s * .100, -.045, s * .150, -.085); const e = new THREE.ExtrudeGeometry(w, { depth: .046, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 6 }); e.translate(0, 0, -.023); e.rotateX(PI / 2); e.scale(1, 1, 1); bits.push([e, steel]); bits.push([cyl(.033, .033, .016, 10), pale, [s * .098, 0, 0], [0, 0, PI / 2]]); }
  const m = new THREE.Mesh(merge(bits), toonMat({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; g.add(m);
  const put = (geo, frag, order, more) => { const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { T, c, g: glow }, vertexShader: VERT, fragmentShader: 'varying vec3 q, N, E; varying vec2 u; uniform float T, g; uniform vec3 c; ' + NOISE + 'void main(){ ' + frag + ' }', ...more })); o.renderOrder = order; g.add(o); return o; }, soft = { transparent: true, depthWrite: false };
  const END = ' \n#include <colorspace_fragment>\n';
  for (const s of [-1, 1]) {
    /* the blade: deep blue you can see through, lightning running inside it, a pale edge outside and a bright line along the slit */
    put(prong(s, 0, 12), `vec2 r = q.xz + vec2(${s < 0 ? '7.' : '0.'}, 0.), w = vec2(n(r * 14. + T * .5), n(r * 14. + 9. - T * .4)) * .10; float z = q.z, d = (1. - abs(u.x)) * u.y, rim = u.x > 0. ? .021 : .014;
      float a = abs(n((r + w) * vec2(17., 11.)) - .5), b = abs(n((r - w) * vec2(34., 23.) + 5.) - .5), vein = max(1. - smoothstep(.022, .062, a), .75 * (1. - smoothstep(.016, .06, b)));
      vein *= .55 + .45 * n(vec2(z * 6. - T * 2.2, ${s}.)); float edge = 1. - smoothstep(rim, rim + .010, d), halo = 1. - smoothstep(0., .075, d), tip = smoothstep(.55, 1.15, z);
      vec3 k = mix(c * vec3(.10, .30, .72), c * vec3(.6, 1.15, 1.), halo * .85 + tip * .5); k = mix(k, vec3(.62, .86, 1.), vein * .9); k = mix(k, u.x > 0. ? vec3(.80, .92, 1.) : vec3(1.), max(edge, tip * .55)); k += g * .25;
      gl_FragColor = vec4(k, mix(.84, 1., max(max(edge, vein), tip)));` + END, 5, { transparent: true, side: THREE.DoubleSide });
    /* a soft glow hugging it, the same from every side: it fades to nothing at its own outline */
    put(prong(s, .040, 14), 'float f = abs(dot(normalize(N), normalize(E))), a = n(vec2(q.x * 16., q.z * 7. - T * 3.)); gl_FragColor = vec4(mix(c, vec3(.3, .85, 1.), .45), f * f * (.20 + a * .14 + g * .3));' + END, 4, { ...soft, side: THREE.FrontSide }).onBeforeRender = () => { T.value = performance.now() / 1000 % 100; };
  }
  const all = new THREE.Group(); all.mat = g.mat; g.rotation.z = PI / 2; all.add(g); return all; // one blade above the fist, one below, so a slash cuts edge first
}
