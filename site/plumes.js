// The big wings of the flight prize, and of Severin's second stage [owner, Dec 31, 2026]. Two panels a side, white feathers shaded on one half, one mesh each. They hang on the chest, so they lean with the body.
import * as THREE from 'three';
const { sin, cos, min, max, PI } = Math, lerp = (a, b, k) => a + (b - a) * k;
const LOOK = { rows: [['#ffffff', '#cdd9ea'], ['#ffffff', '#d9e3f1'], ['#ffffff', '#e6edf7']], bone: '#ffffff' }; // white, no outline [owner, Dec 31, 2026]
/* one feather: a blade L long from (x, y) at angle a, light on one half and shaded on the other */
function feather(out, x, y, a, L, w, z, [hi, lo]) {
  const N = 7, pts = s => { const q = [[0, 0]]; for (let i = 1; i <= N; i++) { const u = i / N, r = w * (u < .62 ? .62 + .38 * u / .62 : Math.sqrt(max(0, 1 - ((u - .62) / .38) ** 2))); q.push([u * L, r * s]); } return q; }, at = ([u, v], g = 0) => { const p = u + (u > L * .9 ? g : u < .01 ? -g : 0); return [x + cos(a) * p - sin(a) * v, y + sin(a) * p + cos(a) * v]; };
  const fan = (q, c, zz, g = 0, s = 0) => { const k = new THREE.Color(c); for (let i = 1; i < q.length - 1; i++) for (const p of [q[0], q[i], q[i + 1]]) { const [X, Y] = at([p[0], p[1] + g * s], g); out.pos.push(X, Y, zz); out.col.push(k.r, k.g, k.b); } };
  for (const s of [1, -1]) for (const f of [1, -1]) fan(pts(s), s > 0 ? hi : lo, z + f * .007);
}
const cache = {};
function panel(outer) {
  return cache[outer] ||= (() => { const out = { pos: [], col: [] }, { rows, bone } = LOOK, S = outer ? .62 : .60, H = outer ? .10 : .26, row = (n, from, to, l0, l1, w, z, c, a = 0, b = 1) => { for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0, q = lerp(a, b, k); feather(out, S * q, H * q, lerp(from, to, k), lerp(l0, l1, k), w, z + i * .0025, c); } };
    if (outer) { row(7, -1.62, .10, .74, 1.02, .085, -.018, rows[0], 0, .92); row(6, -1.55, .02, .44, .56, .072, .012, rows[1], 0, .9); row(5, -1.45, .0, .22, .24, .060, .034, rows[2], .02, .9); }
    else { row(6, -1.95, -1.62, .46, .74, .092, -.018, rows[0], .06, 1); row(6, -1.9, -1.55, .30, .44, .078, .012, rows[1], .04, 1); row(6, -1.8, -1.45, .16, .22, .062, .034, rows[2], .02, 1); }
    { const L = Math.hypot(S, H), q = new THREE.CapsuleGeometry(.044, L, 3, 8).toNonIndexed(), k = new THREE.Color(bone); q.translate(0, L / 2, 0); q.rotateZ(Math.atan2(H, S) - PI / 2); q.scale(1, 1, .8); for (const n of q.attributes.position.array) out.pos.push(n); for (let i = q.attributes.position.count; i--;) out.col.push(k.r, k.g, k.b); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3)); m.computeBoundingSphere(); m.userData.end = [S, H]; return m; })();
}
export class Plumes {
  constructor() {
    this.g = new THREE.Group(); this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.k = 0; this.t = 0; this.sides = [1, -1].map(s => { const a = new THREE.Group(), i = new THREE.Mesh(panel(false), this.mat), o = new THREE.Mesh(panel(true), this.mat), [x, y] = i.geometry.userData.end; o.position.set(x, y, 0); a.add(i); i.add(o); a.position.set(s * .07, .10, -.20); a.scale.x = s; this.g.add(a); return [a, o]; });
  }
  /* open: 0 folded and gone, 1 spread. rate: wing beats a second. sweep: 0 hovering, 1 swept back in a dive. dim: the last seconds. flash: hurt. Returns 1 as the wings beat down. */
  tick(dt, { open, rate = 2, sweep = 0, dim = 0, flash = 0, calm = false, clock = 0, size = 1 }) {
    this.k += (open - this.k) * (1 - Math.exp(-(open > this.k ? 11 : 15) * dt)); const k = this.k, was = this.t; this.t = (this.t + dt * rate) % 1; this.sw = lerp(this.sw || 0, sweep, 1 - Math.exp(-12 * dt)); this.g.visible = k > .03; if (!this.g.visible) return 0;
    const turn = (this.t < .38 ? this.t / .38 * .5 : .5 + (this.t - .38) / .62 * .5) * 2 * PI, beat = calm ? .15 : cos(turn), late = calm ? 0 : cos(turn - 1.0) /* down fast, up slowly, the tips a little behind */, a = lerp(1, .25, this.sw), up = lerp(-.55, .20 + beat * .86 * a, min(1, k)) - this.sw * .10, bend = lerp(-1.5, late * .62 * a - .06, min(1, k)) - this.sw * .35, back = lerp(1.15, .30 + this.sw * .75, min(1, k));
    this.sides.forEach(([s, o], i) => { const q = i ? -1 : 1; s.rotation.set(0, q * back, q * up); o.rotation.z = bend; o.rotation.y = .12 + (calm ? 0 : late * .10); s.scale.set(q * (.35 + .65 * k), .35 + .65 * k, 1); }); this.g.scale.setScalar(size);
    const w = dim ? calm ? .75 : .72 + .28 * sin(clock * 2 * PI * 2.4) : 1; if (flash > 0) this.mat.color.setRGB(1, .35, .62); else this.mat.color.setRGB(w, dim ? w * .86 : 1, dim ? w * .80 : 1); return was > .5 && this.t < .5 ? 1 : 0;
  }
}
