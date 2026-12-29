// How the two secrets look: the cracked stone block, and the treasure room under the golden vault. The rules are SECRET in sim.js.
import * as THREE from 'three';
import * as S from './sim.js';
import { merge, toonMat, BROKEN } from './stage.js';
const { sin, cos, PI, min, max, random } = Math, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), up = PI / 2, C = S.SECRET, R = C.room, h = R.h;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = l => l[Math.floor(rnd() * l.length)];
/* a jagged line down the block's side, in short pieces, bent round it */
function crack(r, a, y0, y1, w, color, out = .02) { const o = [], n = Math.ceil((y0 - y1) / .2); let x = a, y = y0; for (let i = 0; i < n; i++) { const b = x + (i % 2 ? .17 : -.13) + (rnd() - .5) * .12, z = y - (y0 - y1) / n, dx = (b - x) * r, dy = z - y, l = Math.hypot(dx, dy) + .03, m = (x + b) / 2, k = w * (1 - i / n * .6); o.push([box(k, l, .03), color, [sin(m) * (r + out), (y + z) / 2, cos(m) * (r + out)], [0, m, Math.atan2(-dx, dy)]]); x = b; y = z; } return o; }
/* the treasure: a crown */
function crown() { const G = '#ffcf33', o = [[cyl(.46, .42, .24, 24), G, [0, .12, 0]], [new THREE.TorusGeometry(.45, .05, 8, 28), '#fff0a8', [0, .03, 0], [up, 0, 0]], [new THREE.TorusGeometry(.47, .04, 8, 28), '#fff0a8', [0, .25, 0], [up, 0, 0]], [new THREE.SphereGeometry(.37, 16, 8, 0, 2 * PI, 0, up), '#c2183c', [0, .22, 0], [0, 0, 0], [1, .75, 1]]]; for (let k = 0; k < 6; k++) { const a = k * PI / 3; o.push([new THREE.ConeGeometry(.13, .36, 4), G, [sin(a) * .45, .42, cos(a) * .45], [0, a, 0]], [new THREE.SphereGeometry(.065, 10, 8), '#fff6cf', [sin(a) * .45, .62, cos(a) * .45]], [new THREE.OctahedronGeometry(.075), k % 2 ? '#38a9ff' : '#ff3d6e', [sin(a) * .48, .13, cos(a) * .48]]); } return merge(o); }
/* the room: walls seen only from inside, so the camera can stand behind them */
function room() {
  const o = [], wall = ['#e3cfa2', '#efdcb2', '#d6bf8e', '#f4e6c3'], tile = ['#7a4fb0', '#8658bd', '#6f46a3'], quad = (w, d) => new THREE.PlaneGeometry(w, d), n = 8, s = 2 * h / n;
  o.push([quad(2 * h, 2 * h), '#4a2c78', [0, -.01, 0], [-up, 0, 0]]); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) o.push([quad(s * .95, s * .95), (i + j) % 2 ? pick(tile) : '#c9a6ea', [-h + s * (i + .5), 0, -h + s * (j + .5)], [-up, 0, 0]]);
  for (let k = 0; k < 4; k++) { const a = k * up, sx = -sin(a), sz = -cos(a), put = (g, c, u, y, q = 0) => o.push([g, c, [sx * -(h - q) + cos(a) * u, y, sz * -(h - q) - sin(a) * u], [0, a + PI, 0]]); put(quad(2 * h, 4.4), '#a88a58', 0, 2.2); for (let y = 0; y < 6; y++) for (let i = 0; i < 6; i++) put(quad(1.92, .66), pick(wall), -h + 1 + i * 2 + (y % 2 ? .25 : -.25) * (i > 0 && i < 5 ? 1 : 0), .37 + y * .72, .01); put(quad(2 * h, .22), '#ffcf33', 0, 4.3, .03); put(quad(2 * h, .18), '#ffcf33', 0, .1, .03); for (const u of [-3.4, 3.4]) { put(quad(.9, 1.5), '#5b1730', u, 2.6, .05); put(quad(.66, 1.2), '#c2183c', u, 2.66, .06); } }
  o.push([cyl(1.1, 1.25, .16, 28), '#ffcf33', [0, .08, 0]], [cyl(.95, .95, .18, 28), '#7d4f2d', [0, .1, 0]], [cyl(.36, .46, .75, 16), '#e9d6b0', [0, .5, 0]], [cyl(.52, .42, .12, 16), '#ffcf33', [0, .92, 0]]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = x * (h - 1), Z = z * (h - 1); o.push([new THREE.SphereGeometry(1, 14, 8, 0, 2 * PI, 0, up), '#f0ae1e', [X, 0, Z], [0, 0, 0], [1.5, .95, 1.5]]); for (let i = 0; i < 60; i++) { const a = rnd() * 2 * PI, r = Math.sqrt(rnd()) * 1.7; o.push([cyl(.15, .15, .05, 10), pick(['#ffd84a', '#ffcf33', '#ffe88a', '#f0ae1e']), [X + sin(a) * r, max(.04, .97 * Math.sqrt(max(0, 1 - r * r / 2.3))), Z + cos(a) * r], [(rnd() - .5) * 1.3, a, (rnd() - .5) * 1.3]]); } o.push([new THREE.OctahedronGeometry(.2), pick(['#ff3d6e', '#38a9ff', '#35e06a']), [X - x * .3, 1.05, Z - z * .3], [.4, .3, 0]]); }
  return merge(o);
}
export class Secrets {
  constructor(scene, fx, calm, glow) {
    Object.assign(this, { scene, fx, calm }); const p = S.layout().isles[C.isle].plats[C.stone], toon = toonMat({ vertexColors: true }), flat = new THREE.MeshBasicMaterial({ vertexColors: true }); this.p = p;
    // three stages: a hairline everyone can see, then two sets of wider cracks with light behind them
    const way = [.6, 2.7, 4.5], dark = (w, y1, l = way) => l.flatMap(a => crack(p.r, a, p.h - .12, y1, w, '#2b2130', .03)), lit = l => l.flatMap(a => crack(p.r, a, p.h - .2, .35, .055, '#ffc63a', .05)); this.lines = [dark(.075, .7), [...dark(.13, .25), ...lit(way)], [...dark(.17, .05), ...dark(.13, .3, [1.6, 3.6, 5.6]), ...lit([...way, 1.6, 3.6, 5.6])]].map(o => { const m = new THREE.Mesh(merge(o), flat); m.position.set(p.x, 0, p.z); scene.add(m); return m; });
    const stub = []; for (let k = 0; k < 17; k++) { const a = k * .74, r = p.r * (.55 + rnd() * .75), s = .14 + rnd() * .22; stub.push([new THREE.IcosahedronGeometry(s, 0), pick(['#e6dfd2', '#c9c2b8', '#7d7484']), [sin(a) * r, s * .4, cos(a) * r], [k, k * 2, 0]]); } this.stub = new THREE.Mesh(merge(stub), toon); this.stub.position.set(p.x, 0, p.z); this.stub.castShadow = true; scene.add(this.stub);
    // the room, in a dark shell so nothing else shows
    this.room = new THREE.Group(); this.room.position.set(R.x, 0, R.z); this.room.add(new THREE.Mesh(room(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb84a', emissiveIntensity: .12, fog: false }))); this.shell = new THREE.Mesh(box(90, 90, 90), new THREE.MeshBasicMaterial({ color: '#2a1748', side: THREE.BackSide, fog: false })); this.room.add(this.shell);
    this.crown = new THREE.Mesh(crown(), toon); this.crown.scale.setScalar(1.35); this.room.add(this.crown); this.beam = new THREE.Mesh(cyl(.8, 1.5, 7, 24).translate(0, 3.5, 0), glow('#ffd84a')); this.room.add(this.beam); this.lift = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), new THREE.MeshBasicMaterial({ color: '#ff8ad2', transparent: true, opacity: .9, depthWrite: false, fog: false })); this.lift.rotation.x = -up; this.lift.position.y = .06; this.room.add(this.lift); scene.add(this.room);
  }
  hide() { for (const m of [...this.lines, this.stub, this.room]) m.visible = false; BROKEN.value.z = 0; }
  tick(w, cam, t, dt) {
    const Q = w.secrets; if (!Q) return this.hide(); const q = Q.stone, p = this.p, inside = S.inRoom(cam.x), fx = this.fx, V = w.vault; this.lines.forEach((m, i) => m.visible = !q.gone && !inside && i === q.chips); this.stub.visible = !!q.gone && !inside; BROKEN.value.set(p.x, p.z, q.gone ? p.r + .4 : 0); this.room.visible = inside; if (!inside) return;
    const taken = V && V.got >= 0; this.crown.visible = this.beam.visible = !taken; this.crown.position.y = 1.3 + (this.calm ? 0 : sin(t * 2.2) * .1); this.crown.rotation.y = t * .9;
    if (!taken && !this.calm && random() < dt * 9) { const a = random() * 6.3; fx.spark(R.x + sin(a) * .8, .5 + random(), R.z + cos(a) * .8, { n: 1, c: ['#ffd84a', '#ffffff'], sp: .8, dir: a, up: 1.8, len: .1, w: .06, life: .8 }); }
    const k = V ? V.t - (V.end - C.warn) : -1; this.lift.visible = k > 0; if (k > 0) this.lift.scale.setScalar(1 + (this.calm ? 4 : (k / C.warn % .5) * 2 * (h - 1)));
  }
}
