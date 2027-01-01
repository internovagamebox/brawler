// How a match starts [owner, Dec 29, 2026]: everyone falls out of the sky and lands on their starting spot, and nobody can move until "Fight!".
// The rules stand still meanwhile: this only changes where the fighters are drawn, so it can never change a fight.
import * as THREE from 'three';
import { margin } from './sim.js';
const { abs, sin, cos, min, max, atan2, PI, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = k => (k = clamp(k, 0, 1)) * k * (3 - 2 * k);
export const DROP = { fall: 3.55, cut: 1.0, high: 105, slant: .42, low: 20, land: .55, ready: .55, late: .30, short: 2.5 }; // seconds and metres. The view from above lasts 2.5 s [owner, Dec 29, 2026]
const TOTAL = DROP.fall + DROP.land + DROP.ready;

/* The direction to come in from: behind you if that way is clear, otherwise the nearest direction without a platform in it.
   front: with Reduce Motion on, the picture stands still, so you come in from ahead, flat enough to be seen the whole way. */
export function clearWay(w, f, front) {
  const from = f.yaw + (front ? .35 : PI), slants = front ? [1.7, 2.1] : [DROP.slant, .75, 1.15], ways = front ? 5 : 12, blocked = (a, s) => { let n = 0; for (const I of w.isles) { const up = I.y === undefined ? 0 : I.y - f.y; if (I.state === 'gone' || up < 1.5) continue; for (const e of [0, 1.2]) { const d = (up + e) * s; if (margin(I, f.x + sin(a) * d, f.z + cos(a) * d) > -1.2) { n++; break; } } } return n; };
  let best = { a: from, s: slants[0] }, bn = 1e9; for (const s of slants) for (let i = 0; i < ways; i++) { const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 6, n = blocked(a, s); if (n < bn) { bn = n; best = { a, s }; } if (!n) return best; } return best; // under a wide floor the way in is flatter
}
export class SkyDrop {
  constructor({ scene, fx, snd, calm }) {
    Object.assign(this, { fx, snd, calm, on: false, t: 0 }); const g = new THREE.PlaneGeometry(.035, 5.5);
    this.lines = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }), 26); this.lines.frustumCulled = false; this.lines.visible = false; scene.add(this.lines); this.at = new THREE.Object3D();
    this.seeds = Array.from({ length: 26 }, (_, i) => ({ a: i * 2.4, r: 2.3 + (i * 7 % 10) * .42, k: i * .137 % 1, s: .8 + (i * 3 % 5) * .15 }));
  }
  /* who: which fighters come down. The others are already standing at their posts. */
  /* left: seconds there are for it. A phone that is a little behind starts further down. live: the fight goes on meanwhile. */
  start(world, who, done, left = 9, live = false) {
    this.world = world; this.done = done; this.home = null; this.live = live; this.t = max(0, TOTAL - left); this.on = true; this.hit = new Set(); this.windy = false; this.me = world.f[0]; this.from = new Map();
    const mine = clearWay(world, this.me, this.calm); let n = 0;
    for (const f of world.f) if (who(f)) { const mate = f.id && f.team === this.me.team, k = mate ? n++ : 0; this.from.set(f.id, mate ? { ...mine, late: .10 + .10 * k, side: k % 2 ? -1 : 1 } : { ...(f.id ? clearWay(world, f) : mine), late: f.id ? DROP.late * ((f.id * 5 % 7) / 6 - .35) : 0, side: 0 }); } // your squad comes down beside you, rivals a moment before or after
    this.face = Object.fromEntries([...this.from].map(([id]) => [id, Object.create(world.f[id])])); this.lines.visible = !this.calm;
  }
  stop() { this.on = false; this.lines.visible = false; }
  high(id) { const q = this.from.get(id), u = clamp((this.t - q.late) / DROP.fall, 0, 1); return (this.calm ? DROP.low : DROP.high) * (1 - u ** 1.12); }
  /* The fighter as they should be drawn right now. */
  of(f, v) {
    const q = this.from.get(f.id); if (!q) return f; const g = this.face[f.id], h = this.high(f.id), turn = this.calm && h > 1.5 && q.a !== undefined && (f === this.me || q.side) ? { yaw: q.a + PI } : { yaw: f.yaw }; const d = h * q.s, down = this.t - q.late - DROP.fall, w = q.side * 3.4 * smooth(h / 16), a = this.me.yaw;
    Object.defineProperties(g, Object.fromEntries(Object.entries({ ...turn, x: f.x + sin(q.a) * d + cos(a) * w + sin(a) * abs(w) * 1.1, y: f.y + h, z: f.z + cos(q.a) * d - sin(a) * w + cos(a) * abs(w) * 1.1, grounded: h <= 0, vx: 0, vz: 0, vy: h > 0 ? -24 : 0, glide: 0, jumps: 1, inv: 0, st: 'free', plunge: h > 0 ? (h < 17 ? 2 : 1) : down < DROP.land * .75 ? 3 : 0 }).map(([k, value]) => [k, { value, writable: true, configurable: true }])));
    Object.assign(v, { px: g.x, py: g.y, pz: g.z }); return g;
  }
  tick(dt) {
    if (!this.on) return; this.t += dt; const { fx, t } = this, me = this.me; if (!this.windy) { this.windy = true; this.snd('wind', 1.1); }
    for (const [id, q] of this.from) if (!this.hit.has(id) && t - q.late >= DROP.fall) { this.hit.add(id); const f = this.world.f[id], near = hypot(f.x - me.x, f.y - me.y, f.z - me.z); if (near > 34) continue; const mine = f === me, k = mine ? 1 : .6;
      fx.ring(f.x, f.y + .08, f.z, 3.6 * k, '#ffffff', .42); if (mine) { fx.ring(f.x, f.y + .1, f.z, 2.2, '#ffd84a', .32); fx.rocks(f.x, f.y, f.z, 7, ['#cfc8bd', '#8b8494'], 6); } fx.puff(f.x, f.y + .15, f.z, { n: mine ? 13 : 6, c: ['#f3efe6', '#d9d2c6'], s: .30 * k, sp: 7 * k, up: .9, life: .5, grow: .8 }); this.snd(mine ? 'huge' : 'land', mine ? 1 : clamp(1 - near / 34, .1, .6), f); if (mine) this.shake = .62; }
    if (this.lines.visible) { const h = this.high(0), [x, y, z] = this.pos(); this.lines.material.opacity = .42 * clamp(h / 12, 0, 1); this.seeds.forEach((s, i) => { const k = (s.k + t * 2.2 * s.s) % 1; this.at.position.set(x + sin(s.a) * s.r, y - 9 + k * 20, z + cos(s.a) * s.r); this.at.rotation.set(0, atan2(this.eyeX - this.at.position.x, this.eyeZ - this.at.position.z) || 0, 0); this.at.scale.x = hypot(this.eyeX - this.at.position.x, this.eyeZ - this.at.position.z) < 2.4 ? 0 : 1; /* never one right in front of the eye */ this.at.updateMatrix(); this.lines.setMatrixAt(i, this.at.matrix); }); this.lines.instanceMatrix.needsUpdate = true; if (h <= 0) this.lines.visible = false; }
    if (t >= TOTAL) { this.stop(); this.done(); }
  }
  pos() { const f = this.me, q = this.from.get(f.id), h = this.high(f.id), d = h * q.s; return [f.x + sin(q.a) * d, f.y + h, f.z + cos(q.a) * d]; }
  /* First look up at your fighter against the sky, then follow them down from behind to where the fight's own camera waits: at [eye], looking at [look]. */
  camera(cam, camP, lookP, home, tall, fov) {
    const f = this.me, [x, y, z] = this.pos(), s = sin(f.yaw), c = cos(f.yaw);
    if (this.calm) { camP.copy(home.eye); lookP.copy(home.look); cam.fov = fov; }
    else if (this.t < DROP.cut) { const k = this.t / DROP.cut, a = f.yaw + lerp(.75, .30, k), r = lerp(tall ? 6.4 : 4.6, tall ? 5.0 : 3.3, k); camP.set(x + sin(a) * r, y - lerp(.4, 1.5, k), z + cos(a) * r); lookP.set(x, y + 1.05, z); cam.fov = 50; }
    else { const k = clamp((this.t - DROP.cut) / (DROP.fall - DROP.cut), 0, 1), e = smooth(k), ox = home.eye.x - f.x, oy = home.eye.y - f.y, oz = home.eye.z - f.z; camP.set(x + lerp(-s * 4.4, ox, e), y + lerp(5.6, oy, e), z + lerp(-c * 4.4, oz, e)); V.set(home.look.x - f.x, home.look.y - f.y, home.look.z - f.z); lookP.set(x + lerp(s * 1.2, V.x, e), y + lerp(-3, V.y, e), z + lerp(c * 1.2, V.z, e)); cam.fov = lerp(66, fov, smooth((this.t - DROP.cut) / (DROP.fall - DROP.cut + DROP.land))); }
    this.shake = max(0, (this.shake || 0) - .018); const q = this.calm ? 0 : this.shake ** 2 * .9 + (this.t < DROP.fall ? .012 : 0); cam.clearViewOffset(); cam.position.set(camP.x + (Math.random() - .5) * q, camP.y + (Math.random() - .5) * q, camP.z + (Math.random() - .5) * q); cam.lookAt(lookP); cam.updateProjectionMatrix(); this.eyeX = camP.x; this.eyeZ = camP.z;
  }
}
const V = new THREE.Vector3();
