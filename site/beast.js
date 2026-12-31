// The horned lion an orb can bring [owner, Dec 31, 2026]: a see-through beast that fights for you. What it does is decided in sim.js; this only draws it. The model is the owner's own (tools/lion.py packs it).
import * as THREE from 'three';
import { Bones, hang } from './bones.js';
const { sin, cos, min, max, PI, hypot, abs, exp } = Math, clamp = v => max(0, min(1, v)), ease = v => (v = clamp(v), v * v * (3 - 2 * v)), wrap = a => Math.atan2(sin(a), cos(a)), BIG = 2.8;
export const AZURE = ['#57b8ff', '#e4fbff', '#1c49d8']; // pale edge, deep blue body: it has to show against a bright sky and a dark one
let geo = null, parts = null, pic = null;
const read = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export async function unpack(d) {
  const at = (n, s, T, size, k, norm) => { const a = read(s, T); g.setAttribute(n, k ? new THREE.BufferAttribute(Float32Array.from(a, v => v * k), size) : new THREE.BufferAttribute(a, size, norm)); }, g = new THREE.BufferGeometry();
  at('position', d.p, Int16Array, 3, 1 / 48000); at('normal', d.n, Int8Array, 3, 0, true); at('uv', d.uv, Uint16Array, 2, 0, true); at('skinIndex', d.bi, Uint8Array, 4); at('skinWeight', d.bw, Uint8Array, 4, 0, true); at('flame', d.a, Uint8Array, 1, 0, true); g.setIndex(new THREE.BufferAttribute(read(d.f, Uint16Array), 1));
  const i = new Image(); i.src = d.tex; await i.decode(); pic = new THREE.Texture(i); pic.flipY = false; pic.generateMipmaps = true; pic.needsUpdate = true; geo = g; parts = d.bones;
}
export const ready = () => !!geo;
const VS = `#include <skinning_pars_vertex>
attribute float flame; uniform float t, calm; varying vec2 vU; varying vec3 vN, vV, vP; varying float vF;
void main() { vU = uv; vF = flame; vP = position; vec3 transformed = position, objectNormal = normal; float w = t * 7. + position.z * 19.;
  transformed += flame * calm * (vec3(sin(w + position.y * 9.) * .011, sin(w * 1.3 + position.x * 14.) * .014 + .006, -.010 - .012 * sin(w * .8)));
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 m = modelViewMatrix * vec4(transformed, 1.); vV = -m.xyz; vN = normalMatrix * objectNormal; gl_Position = projectionMatrix * m; }`;
const NOISE = 'float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }\n';
/* First its shape is drawn into the depth only, so one see-through skin shows and never its far side or its insides. */
const FS = NOISE + `uniform sampler2D map; uniform float t, cut, fade, hot; varying vec2 vU; varying vec3 vN, vV, vP; varying float vF;
void main() { float gone = n3(vP * 13.) * .7 + n3(vP * 31.) * .3 - cut * 1.25 + .12; if (gone < 0.) discard;
  #ifdef SHAPE
  gl_FragColor = vec4(0.);
  #else
  vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.) N = -N; float rim = 1. - clamp(dot(N, V), 0., 1.), lit = dot(N, normalize(vec3(.35, .85, .45))), pale = texture2D(map, vU).r, run = n3(vP * vec3(9., 9., 6.) + vec3(0., -t * 1.5, t * 1.1));
  vec3 body = mix(vec3(.04, .10, .52), vec3(.07, .25, .84), step(-.05, lit)); body = mix(body, vec3(.16, .46, .98), step(.60, lit));
  vec3 fur = mix(vec3(.16, .48, .97), vec3(.48, .82, 1.), step(.40, pale * .55 + run * .5)); fur = mix(fur, vec3(.93, 1., 1.), step(.66, pale * .5 + run * .55 + .1 * lit));
  vec3 c = mix(body, fur, smoothstep(.34, .5, pale)); float e = smoothstep(.46, .60, rim), ink = smoothstep(.80, .88, rim); c = mix(c, vec3(.78, .97, 1.), e); c = mix(c, vec3(.05, .16, .66), ink); // bright edge, and a deep line outside it, so it shows on a bright sky and on a dark one
  float a = mix(.74, .84, smoothstep(.34, .5, pale)); a = mix(a, .97, e); float burn = 1. - smoothstep(0., .10, gone); burn *= step(.02, cut); c = mix(c, vec3(1.), max(burn, hot)); a = max(a, burn);
  gl_FragColor = vec4(c, a * fade);
  #endif
}`;
const EYE = 'varying vec2 vU; uniform float fade; void main() { vec2 p = vU * 2. - 1.; float d = length(p * vec2(1., 1.9)); if (d > 1.) discard; gl_FragColor = vec4(mix(vec3(1.), vec3(.45, .95, 1.), smoothstep(.35, .9, d)), fade); }', FLAT = 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const POOL = 'varying vec2 vU; uniform float fade, t; void main() { float r = length(vU * 2. - 1.); if (r > 1.) discard; float ring = smoothstep(.05, 0., abs(r - .86)) * .6; gl_FragColor = vec4(mix(vec3(.05, .10, .38), vec3(.36, .78, 1.), ring), max(.42 * (1. - r * r), ring) * fade); }';
/* How it stands. Turning a limb by a positive amount swings it backwards; a head or a spine goes down. */
const REST = { y: 0, z: 0, pitch: 0, roll: 0, spine: 0, chest: 0, neck: 0, nod: 0, look: 0, tail: 0, sway: 0, faL: 0, fbL: 0, fcL: 0, faR: 0, fbR: 0, fcR: 0, baL: 0, bbL: 0, bcL: 0, baR: 0, bbR: 0, bcR: 0, out: 0 };
const both = (o, k, v) => { o[k + 'L'] = v; o[k + 'R'] = v; };
export class Lion {
  constructor(scene, calm) {
    this.scene = scene; this.calm = calm; this.t = 0; this.p = { ...REST }; this.x = this.y = this.z = this.yaw = 0; this.stride = 0; this.hot = 0; this.gone = 0; this.fade = 1; this.was = ''; this.fresh = true; this.lift = 0;
    this.u = { t: { value: 0 }, calm: { value: calm ? .25 : 1 }, cut: { value: 1 }, fade: { value: 1 }, hot: { value: 0 }, map: { value: pic } }; this.g = new THREE.Group(); this.body = new THREE.Group(); this.g.add(this.body); this.g.visible = false; scene.add(this.g);
    this.bones = {}; const pos = {}; for (const [n, up, x, y, z] of parts) { const b = new THREE.Bone(); pos[n] = [x, y, z]; const q = up ? pos[up] : [0, 0, 0]; b.position.set(x - q[0], y - q[1], z - q[2]); this.bones[n] = b; (up ? this.bones[up] : this.body).add(b); } this.hips = this.bones.hips.position.clone();
    this.body.updateMatrixWorld(true); this.sk = new Bones(parts.map(p => this.bones[p[0]])); const mk = (o, order) => { const m = new THREE.SkinnedMesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, ...o })); m.frustumCulled = false; m.renderOrder = order; hang(m, this.sk); this.g.add(m); return m; };
    this.shape = mk({ defines: { SHAPE: 1 }, colorWrite: false, depthWrite: true }, 3); this.skin = mk({ depthWrite: false, depthFunc: THREE.LessEqualDepth }, 4);
    const pg = new THREE.PlaneGeometry(2.5, 3.3); pg.rotateX(-PI / 2); this.pool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: FLAT, fragmentShader: POOL, transparent: true, depthWrite: false })); this.pool.renderOrder = 2; this.g.add(this.pool);
    const eg = new THREE.BufferGeometry(), P = [], U = [], I = []; for (const s of [1, -1]) { const n = P.length / 3, c = [s * .046, .425, .425]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c[0] + s * .017 * a, c[1] + .012 * b + .005 * a, c[2] - .013 * a + .012); U.push((a + 1) / 2, (b + 1) / 2); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); } eg.setAttribute('position', new THREE.Float32BufferAttribute(P.map((v, i) => v - pos.head[i % 3]), 3)); eg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); eg.setIndex(I);
    this.eyes = new THREE.Mesh(eg, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: FLAT, fragmentShader: EYE, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.eyes.renderOrder = 5; this.eyes.frustumCulled = false; this.bones.head.add(this.eyes);
  }
  call() { this.gone = 0; this.fresh = true; this.u.cut.value = 1; }
  end() { if (!this.gone) this.gone = .001; }
  hurt() { this.hot = .85; }
  /* f: its owner. prey: whom it is after, or nothing. cam: the camera, own: how high the player it follows stands. */
  tick(dt, f, prey, cam, me) {
    this.t += dt; const u = this.u, st = f.bst, T = f.bu, p = { ...REST }, breathe = sin(this.t * 2.4), C = this.calm; if (this.gone) { this.gone += dt; u.cut.value = clamp(this.gone / .5); this.y += dt * .9; if (this.gone > .5) { this.g.visible = false; return false; } }
    else {
      const far = hypot(f.bx - this.x, f.bz - this.z); if (this.fresh || far > 4) { this.x = f.bx; this.y = f.by; this.z = f.bz; this.yaw = f.byaw; this.fresh = false; this.p = { ...REST }; this.vx = 0; }
      const k = 1 - exp(-24 * dt), ox = this.x, oz = this.z; this.x += (f.bx - this.x) * k; this.y += (f.by - this.y) * k; this.z += (f.bz - this.z) * k; this.yaw += wrap(f.byaw - this.yaw) * (1 - exp(-16 * dt)); const v = dt > 0 ? hypot(this.x - ox, this.z - oz) / dt : 0; this.v = (this.v || 0) + (v - (this.v || 0)) * (1 - exp(-12 * dt)); this.stride += min(this.v, 14) * dt * 1.75;
      u.cut.value = st === 'in' ? 1 - ease(T / .34) : 0; if (f.beastT < 2 && !C) u.hot.value = max(0, sin(this.t * 13)) * .30; else u.hot.value = 0; this.hot = max(0, this.hot - dt * 5); u.hot.value = max(u.hot.value, this.hot);
    }
    /* at rest: it breathes, the tail swings, the head follows */
    p.y = breathe * .006; p.nod = .06 + breathe * .03; p.tail = .1; p.sway = sin(this.t * 1.7) * .35; let quick = 14; if (prey && st !== 'heel') p.look = max(-.7, min(.7, wrap(Math.atan2(prey.x - this.x, prey.z - this.z) - this.yaw)));
    const run = !this.gone && (st === 'heel' || st === 'run') ? clamp((this.v - .5) / 5) : 0;
    if (run) { const a = this.stride, g = run, wide = .55 + .5 * clamp(this.v / 13), s = o => sin(a + o); // a gallop: both hind legs, then both front ones
      for (const [q, o] of [['L', 0], ['R', .55]]) { p['fa' + q] = -s(o) * wide * g; p['fb' + q] = max(0, cos(a + o + .5)) * .95 * g; p['fc' + q] = -max(0, cos(a + o + .3)) * .6 * g; p['ba' + q] = s(o + .7) * wide * g; p['bb' + q] = -max(0, cos(a + o + 3.5)) * .55 * g; p['bc' + q] = max(0, cos(a + o + 3.3)) * .6 * g; }
      p.spine = s(1.1) * .20 * g; p.chest = s(1.1) * .14 * g; p.y += (abs(sin(a / 2 + .5)) * .10 - .03) * g; p.pitch = s(.2) * .12 * g; p.neck = -s(.9) * .16 * g; p.nod += .10 * g; p.tail = -.45 * g; p.sway *= 1 - g * .5; quick = 30; }
    if (st === 'in') { const k = ease(T / .4); p.y = (1 - k) * -.25 + sin(k * PI) * .22; p.pitch = -.5 * (1 - k); both(p, 'fa', -.9 * (1 - k)); quick = 40; }
    if (st === 'claw') { const n = f.bstep, at = n === 2 ? .19 : .13, a = clamp(T / at), hit = T >= at, L = n === 1 ? 'L' : 'R', O = n === 1 ? 'R' : 'L', sd = n === 1 ? 1 : -1; quick = 34;
      if (n < 2) { if (!hit) { p.pitch = -.34 * a; p.z = -.04; p['fa' + L] = -1.75 * a; p['fb' + L] = -.55 * a; p['fc' + L] = -.5; p.roll = sd * .16 * a; p.out = sd * .7 * a; p.chest = -.12; p.nod = -.1; } else { const k = clamp((T - at) / .10); p.pitch = .10 * (1 - k); p.z = .13 * (1 - k); p['fa' + L] = -.75 + k * .6; p['fb' + L] = .15; p.roll = -sd * .22 * (1 - k); p.out = -sd * .9 * (1 - k); p.nod = .2; } p['fa' + O] = .22; p.baL = .2; p.baR = .3; p.y += .02; }
      else if (!hit) { p.pitch = -.85 * a; p.y += .10 * a; both(p, 'fa', -1.7 * a); both(p, 'fb', -.7 * a); p.nod = .15; both(p, 'ba', .75 * a); both(p, 'bb', -.2); } else { const k = clamp((T - at) / .3); p.pitch = .22 * (1 - k); p.y -= .05 * (1 - k); p.z = .16 * (1 - k); both(p, 'fa', -.75 * (1 - k)); both(p, 'ba', .5 * (1 - k)); p.neck = .25 * (1 - k); p.nod = .15; } }
    if (st === 'crouch') { const k = ease(T / .2), sh = C ? 0 : sin(this.t * 46) * .012 * k; p.y = -.105 * k + sh * .5; p.z = -.07 * k; p.pitch = .20 * k; p.chest = .05; both(p, 'fa', -.95 * k); both(p, 'fb', 1.2 * k); both(p, 'fc', -.45 * k); both(p, 'ba', -.60 * k); both(p, 'bb', .95 * k); both(p, 'bc', -.55 * k); p.neck = -.32 * k; p.nod = .05; p.sway = sin(this.t * 11) * .5; p.tail = -.5; p.roll = sh; quick = 20; }
    let up = 0; if (st === 'pounce') { const k = clamp(T / max(.2, f.blen)); up = sin(k * PI) * .75; p.pitch = -.42 + k * .85; both(p, 'fa', -1.5 + k * .5); both(p, 'fb', -.2); both(p, 'ba', 1.05 - k * 1.3); both(p, 'bb', -.35 + k * .5); p.spine = .08; p.neck = -.1; p.nod = -.1; p.tail = -.5; quick = 26; }
    if (st === 'leap') { const k = clamp(T / .42), top = prey ? max(.6, min(3.6, prey.y - f.by - .2)) : 1.6; up = k < .5 ? top * ease(k * 2) : top * (1 - ((k - .5) * 2) ** 2); p.pitch = k < .5 ? -1.05 : .45; both(p, 'fa', k < .5 ? -1.7 : -.6); both(p, 'fb', -.4); both(p, 'ba', k < .5 ? 1. : -.2); both(p, 'bb', -.2); quick = 24; }
    if (st === 'rest') { const k = 1 - clamp(T / max(.1, f.blen)); p.y -= .05 * k; p.pitch = .1 * k; both(p, 'fa', -.4 * k); both(p, 'fb', .5 * k); both(p, 'fc', -.2 * k); }
    if (st === 'daze') { p.y = -.05; p.pitch = -.10; both(p, 'ba', -.45); both(p, 'bb', .7); both(p, 'bc', -.5); p.neck = .35; p.nod = .25 + sin(this.t * 7) * .1; p.look = sin(this.t * 7 + 1.2) * .5; p.roll = sin(this.t * 7) * .07; p.sway = 0; p.tail = .4; }
    if (this.gone) { p.pitch = -.2; p.nod = -.45; p.neck = -.2; }
    const k = 1 - exp(-quick * dt), q = this.p, B = this.bones; for (const n in q) q[n] += (p[n] - q[n]) * k; this.lift += (up - this.lift) * (1 - exp(-40 * dt)); if (!up && this.lift < .01) this.lift = 0;
    B.hips.position.set(this.hips.x, this.hips.y + q.y, this.hips.z + q.z); B.hips.rotation.set(q.pitch, 0, q.roll); B.spine.rotation.x = q.spine; B.chest.rotation.set(q.chest, 0, 0); B.neck.rotation.set(q.neck, q.look * .45, 0); B.head.rotation.set(q.nod, q.look * .5, 0);
    for (const s of ['L', 'R']) { for (const n of ['fa', 'fb', 'fc', 'ba', 'bb', 'bc']) B[n + s].rotation.x = q[n + s]; B['bd' + s].rotation.x = -(q['ba' + s] + q['bb' + s] + q['bc' + s]) * .6; } B[q.out > 0 ? 'faL' : 'faR'].rotation.z = q.out; B[q.out > 0 ? 'faR' : 'faL'].rotation.z = 0;
    ['t1', 't2', 't3', 't4'].forEach((n, i) => B[n].rotation.set((i ? .3 : 1) * q.tail, sin(this.t * 1.7 - i * .7) * (.16 + abs(q.sway) * .3), 0));
    /* rearing keeps its hind feet on the floor: the hips turn about them, not about themselves */
    const lean = q.pitch; this.body.position.set(0, (cos(lean) - 1) * -.05 + (lean < 0 && !this.lift ? sin(-lean) * .10 : lean > 0 && !this.lift ? sin(lean) * .06 : 0), 0); this.g.scale.setScalar(BIG); this.g.position.set(this.x, this.y + this.lift, this.z); this.g.rotation.y = this.yaw; this.pool.position.y = .02 - this.lift / BIG; this.g.visible = true;
    /* between the camera and the player it follows: thinner, so it never hides them */
    if (cam && me) { const dx = me.x - cam.x, dz = me.z - cam.z, l = hypot(dx, dz) || 1, a = ((this.x - cam.x) * dx + (this.z - cam.z) * dz) / l, off = abs((this.x - cam.x) * dz - (this.z - cam.z) * dx) / l, want = a > 0 && a < l - .2 && off < 1.5 ? .38 + .5 * clamp((off - .8) / .7) : 1; this.fade += (want - this.fade) * (1 - exp(-8 * dt)); } u.fade.value = this.fade; u.t.value = this.t % 600; return true;
  }
  free() { this.scene.remove(this.g); for (const m of [this.shape, this.skin, this.pool, this.eyes]) m.material.dispose(); this.pool.geometry.dispose(); this.eyes.geometry.dispose(); this.sk.dispose(); }
}
