// Every effect is drawn once before it is needed: on the menu, in the waiting room and on the way down. The first time a phone draws something it has to build a
// drawing program for it, and that used to freeze the picture in the middle of a fight, just as a blow landed [Jan 1, 2027].
// What is made here is kept for good and never let go: as long as one thing uses a program, three.js finds it again instead of building the same one anew.
import * as THREE from 'three';
import { FX } from './fx.js';
const WAIT = 8; // pictures between asking for a program and drawing with it, so a phone that can build them on the side has time to
/* One of everything fx.js can draw. more: the pieces other files draw with shape(). */
export function effects(group, more = []) {
  const f = new FX(group, true), c = '#ffffff', v = (x, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = () => new THREE.PlaneGeometry(2, 2);
  f.ring(0, 0, 0, 1, c); f.hook(0, 0, 0, 0, 90, -60, 2, 1, 2, .4, c); f.rush(0, 0, 0, 0, c); f.eruption(0, 0, 0, c, c); f.bolt(0, 0, 0, 0, 2); f.laser(0, 0, 0, 0, 3, c); f.crescent(0, 0, 0, 0, 2, 1, c); f.wheel(() => ({ x: 0, y: 0, z: 0, yaw: 0, on: true }), c, c, 1);
  f.whirl(0, 0, 0, .5, 1, 2, c); f.dome(0, 0, 0, 1, c); f.cracks(0, 0, 0, 1, c); f.beam(0, 0, 0, 0, 3, .5, c); f.sigil(0, 0, 0, 1, c); f.gloom(v(0), 1); f.pierce(0, 0, 0, 0, 0, 2, c); f.slit(0, 0, 0, 0, 1, c); f.fire(flat(), 1, 0); f.fireball(p => p.set(0, 0, 0), v(1), .1, .2, 1);
  f.arc(v(0), v(0, 2), c, .1, .2); f.blaze(0, 0, 0, 1); f.thunder(0, 0, 0, 1, c, c); f.storm(0, 0, 0, 1, c, c); f.quake(0, 0, 0, 1); for (const frag of more) f.shape(flat(), frag, c, 1);
  for (const l of f.live) l.o.visible = true; const seen = new Set(), list = []; for (const o of [f.pm, f.sm, f.bm, ...f.live.map(l => l.o)]) o.traverse(m => { if (!m.material) return; const k = m.material.type + m.material.side + m.material.transparent + m.material.vertexColors + (m.material.fragmentShader || ''); if (!seen.has(k)) { seen.add(k); list.push(m); } });
  for (const g of [f.pg, f.sg, f.bg]) g.instanceCount = 1; return list;
}
export class Warm {
  constructor(gl, scene, cam) { Object.assign(this, { gl, scene, cam, all: [], todo: [], asked: [], shown: [], n: 0 }); this.box = new THREE.Group(); this.box.scale.setScalar(1e-5); this.box.visible = false; scene.add(this.box); }
  add(...list) { for (const o of list) { o.parent?.remove(o); this.away(o); this.all.push(o); this.todo.push(o); } }
  /* Some effects work out their own size and place, so being tiny does not hide them. Whatever is drawn here goes beside the picture, where nothing is ever seen. */
  away(o) { const { gl } = this, c = gl.getContext(), v = new THREE.Vector4(); o.traverse(m => { m.visible = true; m.frustumCulled = false; if (!m.material) return; const a = m.onBeforeRender, b = m.onAfterRender; m.onBeforeRender = function (...x) { a.apply(this, x); c.viewport(-9, -9, 1, 1); }; m.onAfterRender = function (...x) { gl.getCurrentViewport(v); c.viewport(v.x, v.y, v.z, v.w); b.apply(this, x); }; }); }
  /* Another arena has other lights, and then the programs are others too. What the arena keeps out of sight for later (traps, rocks, warnings) gets a stand-in here. */
  again() {
    this.rest(); this.all = this.all.filter(o => !o.ghost); const seen = new Set(), walk = (o, off) => { if (o === this.box) return; off ||= !o.visible; if ((o.isMesh || o.isPoints || o.isLineSegments) && !o.isSkinnedMesh && o.geometry && !Array.isArray(o.material) && (off || o.count === 0)) {
      const m = o.material, k = [m.type, m.side, m.transparent, m.vertexColors, !!m.map, m.alphaTest, m.flatShading, m.fog, o.isInstancedMesh, !!o.instanceColor, o.castShadow, m.fragmentShader].join(); if (!seen.has(k)) { seen.add(k); const g = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, 1) : o.isPoints ? new THREE.Points(o.geometry, m) : o.isLineSegments ? new THREE.LineSegments(o.geometry, m) : new THREE.Mesh(o.geometry, m); if (o.instanceColor) g.setColorAt(0, new THREE.Color()); g.castShadow = o.castShadow; g.receiveShadow = o.receiveShadow; g.frustumCulled = false; this.away(g); g.ghost = true; this.all.push(g); }
    } for (const c of o.children) walk(c, off); }; walk(this.scene, false); this.todo = [...this.all]; this.asked.length = 0;
  }
  get done() { return !this.todo.length && !this.asked.length; }
  /* Just before a picture is drawn: things are asked for until one needs building, and those asked for a while ago are drawn, far too small to see. */
  tick() {
    this.n++; this.rest(); const P = this.gl.info.programs, was = P.length; for (let i = 0; i < 4 && this.todo.length && P.length === was; i++) { const o = this.todo.shift(); this.gl.compile(o, this.cam, this.scene); this.asked.push([o, this.n + WAIT]); }
    while (this.shown.length < 4 && this.asked[0]?.[1] <= this.n) { const o = this.asked.shift()[0]; this.shown.push(o); this.box.add(o); } if (this.shown.length) { this.box.visible = true; this.cam.getWorldDirection(this.box.position).multiplyScalar(3).add(this.cam.position); }
  }
  rest() { for (const o of this.shown) this.box.remove(o); this.shown.length = 0; this.box.visible = false; }
}
