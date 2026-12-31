// The spirits an orb can bring [plan agreed by the owner, Dec 31, 2026]. First: eight swords of light that circle you, and fly at whoever you hit. What they do is decided in sim.js; this only draws them.
import * as THREE from 'three';
const { sin, cos, min, max, PI, hypot } = Math, TAU = PI * 2, lerp = (a, b, k) => a + (b - a) * k, out = k => 1 - (1 - k) ** 3;
export const BLUSH = ['#d94dff', '#ffdcff', '#7a1fd0']; // purple and pink, always, whoever holds them [owner, Dec 31, 2026]
/* one sword along +z, its middle at the origin: a long blade with a ridge, a swept guard, a short grip. All light, no steel. */
const make = (grow = 0) => {
  const P = [], C = [], tri = (a, b, c, k) => { P.push(...a, ...b, ...c); const q = new THREE.Color(k); for (let i = 0; i < 3; i++) C.push(q.r, q.g, q.b); }, g = grow, W = .098 + g, H = .036 + g * .8, z0 = -.26 - g, z1 = .42, z2 = .72 + g * 2.6;
  for (const s of [1, -1]) for (const h of [1, -1]) { const edge = s > 0 ? '#ffffff' : '#ffd9ff', root = [s * W, 0, z0], top = [0, h * H, z0], sh = [s * W * .92, 0, z1], rd = [0, h * H * .9, z1], tip = [0, 0, z2]; tri(root, top, rd, edge); tri(root, rd, sh, edge); tri(sh, rd, tip, edge); tri(root, [0, 0, z0 - .02], top, edge); }
  const bar = (x0, x1, y, za, zb, zc, k) => { for (const h of [1, -1]) { tri([x0, h * y, za], [x1, h * y * .5, zb], [x0, h * y, zc], k); tri([x0, h * y, za], [-x1, h * y * .5, zb], [x0, h * y, zc], k); } };
  bar(0, .28 + g, .05 + g, -.36 - g, -.19 + g * .4, -.24 + g, '#ff8ff0'); const r = .03 + g, zz = -.56 - g; for (const h of [1, -1]) for (const s of [1, -1]) { tri([s * r, 0, -.30], [0, h * r, -.30], [0, h * r, zz], '#f0b8ff'); tri([s * r, 0, -.30], [0, h * r, zz], [s * r, 0, zz], '#f0b8ff'); tri([s * r, 0, zz], [0, h * r, zz], [0, 0, zz - .06], '#ffffff'); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return m;
};
/* the light it leaves: a long thin spindle from tail to tip, two sheets crossed so it shows from every side */
const tail = (() => { const g = new THREE.BufferGeometry(), P = [], C = []; for (const [x, y] of [[1, 0], [0, 1]]) for (const s of [1, -1]) { P.push(0, 0, 0, s * x, s * y, 0, 0, 0, -1); C.push(1, 1, 1, .85, .22, .95, .32, .04, .50); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; })();
let parts = null; const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Mx = new THREE.Matrix4(), SC = new THREE.Vector3();
export class Swords {
  constructor(scene, n, calm) {
    parts ||= { blade: make(), rim: make(.024), inkM: new THREE.MeshBasicMaterial({ color: '#b61fe8', side: THREE.DoubleSide, depthWrite: true }), mat: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), tailM: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) };
    this.scene = scene; this.calm = calm; this.n = n; this.t = 0; this.a = 0; this.on = 0; const mk = (g, m, o) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
    this.rim = mk(parts.rim, parts.inkM, 0); this.core = mk(parts.blade, parts.mat, 0); this.trail = mk(tail, parts.tailM, 5); this.b = Array.from({ length: n }, (_, i) => ({ i, st: 'out', t: 0, p: new THREE.Vector3(), d: new THREE.Vector3(0, 1, 0), v: 0 }));
  }
  /* they come up out of the floor, one after another */
  call() { this.on = 1; this.t = 0; this.a = 0; for (const b of this.b) { b.st = 'rise'; b.t = -b.i * .045; b.p.y = -99; } }
  /* k of them leave for `aim`, a function that says where the rival is now */
  send(k, aim, fly, gap) { const free = this.b.filter(b => b.st === 'ring').sort((p, q) => { const t = aim(B); return q.p.distanceToSquared(t) - p.p.distanceToSquared(t); }) /* the ones behind you go first, so you see them fly past */; for (let i = 0; i < k && free[i]; i++) Object.assign(free[i], { st: 'fly', t: -i * gap, len: fly, aim, from: free[i].p.clone(), side: (i % 2 ? 1 : -1) * (1.1 + i * .3) }); }
  end() { if (!this.on) return; this.on = 0; for (const b of this.b) if (b.st !== 'out') { b.st = 'gone'; b.t = 0; } }
  /* v: where the fighter is. lean: 0 at rest, 1 while striking. late: the last two seconds. */
  tick(dt, v, { yaw, lean = 0, size = 1, late = 0, clock = 0, back = .75 }) {
    this.t += dt; this.lean = lerp(this.lean || 0, lean, 1 - Math.exp(-10 * dt)); const calm = this.calm, spin = calm ? .5 : 1.35 + 5 * max(0, 1 - this.t / .8); this.a += spin * dt; const L = this.lean, R = lerp(1.38, 1.24, L) * size, dim = late && !calm ? .72 + .28 * sin(clock * TAU * 2.2) : 1; let any = 0;
    for (const b of this.b) {
      b.t += dt; const a = this.a + b.i / this.n * TAU, bob = calm ? 0 : sin(clock * 2.6 + b.i * 1.7) * .07; let s = 1, trail = 0; A.set(v.x + sin(a) * R, v.y + (1.28 + bob) * size, v.z + cos(a) * R);
      D.set(sin(a) * .30, 1, cos(a) * .30).normalize().lerp(B.set(sin(yaw), .30, cos(yaw)), L * .55).normalize(); // points up at rest, and forward with the blow
      if (b.st === 'rise') { const k = max(0, min(1, b.t / .42)), e = out(k); A.y += (1 - e) * -2.1 * size; s = b.t < 0 ? 0 : min(1, k * 3); D.lerp(B.set(0, 1, 0), 1 - e).normalize(); trail = (1 - k) * 1.6; b.p.copy(A); b.d.copy(D); if (k >= 1) b.st = 'ring'; }
      else if (b.st === 'ring') { b.p.lerp(A, 1 - Math.exp(-26 * dt)); b.d.lerp(D, 1 - Math.exp(-16 * dt)).normalize(); }
      else if (b.st === 'fly') { // turn towards them, then straight through
        const to = b.aim(B), k = b.t / b.len; if (k < 0) { b.p.lerp(A, .5); b.from.copy(b.p); b.d.lerp(D.copy(to).sub(b.p).normalize(), .4).normalize(); }
        else { const e = k * k * (2 - min(1, k)), w = sin(min(1, k) * PI) * .5 * b.side; D.copy(to).sub(b.from); const len = D.length() || 1; D.divideScalar(len); A.copy(b.from).addScaledVector(D, len * e); A.x += D.z * w; A.z -= D.x * w; b.d.copy(D); b.p.copy(A); trail = min(2.6, len * min(1, e)); if (k > 1) s = max(0, 1 - (k - 1) / .9); if (k >= 1.9) { b.st = 'away'; b.t = 0; } }
      }
      else if (b.st === 'away') { s = 0; if (b.t > back - .3) { b.st = 'back'; b.t = 0; } }
      else if (b.st === 'back') { const k = min(1, b.t / .26); s = out(k); b.p.copy(A); b.p.y -= (1 - out(k)) * .8; b.d.copy(D); if (k >= 1) b.st = 'ring'; }
      else if (b.st === 'gone') { const k = b.t / .34; s = max(0, 1 - k); b.p.y += dt * 5; b.d.set(0, 1, 0); trail = .9 * s; if (k >= 1) b.st = 'out'; }
      else s = 0;
      const q = s * size * 1.12; if (s > 0) any = 1; Q.setFromUnitVectors(Z, b.d); Mx.compose(b.p, Q, SC.setScalar(max(1e-4, q))); this.core.setMatrixAt(b.i, Mx); this.rim.setMatrixAt(b.i, Mx); Mx.compose(b.p, Q, SC.set(max(1e-4, .10 * q), max(1e-4, .10 * q), max(1e-4, trail))); this.trail.setMatrixAt(b.i, Mx);
    }
    for (const m of [this.core, this.rim, this.trail]) { m.visible = !!any; m.instanceMatrix.needsUpdate = true; } parts.mat.color.setScalar(dim); return any;
  }
  free() { this.scene.remove(this.core, this.rim, this.trail); for (const m of [this.core, this.rim, this.trail]) m.dispose(); }
}
/* the mark on the floor as they are called: two rings and a star with eight points, drawn and then fading */
export const MARK = 'float r = length(u * 2. - 1.), a = atan(u.y - .5, u.x - .5) + k * .7, g = smoothstep(0., .22, k), s = abs(fract(a * 8. / 6.28318) - .5) * 2., star = .44 + .34 * pow(s, 1.6); float w = .018, on = step(abs(r - .95 * g), w * 1.5) + step(abs(r - .80 * g), w * .8) + step(abs(r - star * g), w * 1.7) + step(abs(r - .36 * g), w); if (r > 1. || on < .5) discard; gl_FragColor = vec4(mix(c, vec3(1.), .35 * (1. - k)), 1. - smoothstep(.55, 1., k));';
