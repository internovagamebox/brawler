// The Spire at sunset: a ruined stone tower with autumn ivy. Sizes and rules come from sim.js (map 'tower'); this file only draws them. Each floor is its own group, so it can fall.
import * as THREE from 'three';
import * as S from './sim.js';
import * as MM from './minimap.js';
import { circle, crag, floorTexture, merge, PINK, rays, toonMat, turf, VIOLET } from './stage.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, ceil } = Math, H = S.SPIRE;
/* each floor has its own colour, on the ground, on the core and on the little side view */
const INK = ['#2f6fd0', '#1f9c70', '#c8503c', '#e2952c', '#7a4fc0', '#d0508c'], UP = '#f275b2', SKYC = '#a273f0', SIDE = '#37e6ff', ZIP = '#ffb020';
const STONE = [['#d9cdbb', '#cdc0ad', '#e3d9c9', '#c2b5a3'], ['#cfcabf', '#c3beb4', '#d9d4c9', '#b8b4ac'], ['#c9bdb4', '#bdb1a8', '#d5cac1', '#b2a69e']], JOINT = '#857a80', WALL = ['#c9ab93', '#bc9d87', '#d6baa2', '#ad8f7d'], INNER = ['#8f7a80', '#85717a', '#998489', '#7a6771'], LEAF = [['#d08a2e', '#7c3b34'], ['#c8682f', '#6d3038'], ['#b99a35', '#5f4a30']];
const YEL = new THREE.Color('#ffd21f'), RED = new THREE.Color('#ff2a1a'), WHITE = new THREE.Color('#ffffff'), HURT = new THREE.Color('#ff9c8c');
const CSS = `#tw{--end:13px;--arrow:polygon(var(--end) 0,calc(100% - var(--end)) 0,100% 50%,calc(100% - var(--end)) 100%,var(--end) 100%,0 50%);--gold:linear-gradient(90deg,#ffc400,#ffdf2b 45%,#ffee7a);position:absolute;inset:0;z-index:6;overflow:auto;display:grid;align-content:center;justify-items:start;gap:12px;padding:calc(16px + var(--t)) calc(20px + var(--r)) calc(16px + var(--b)) calc(20px + var(--l));color:#27313d;pointer-events:none;touch-action:pan-y}#tw[hidden]{display:none}
#tw>*{pointer-events:auto}#tw h1{font-size:clamp(34px,6vw,58px);color:#fff;-webkit-text-stroke:5px #1d2b45;paint-order:stroke fill}#tw ul{list-style:none;padding:0;margin:0;display:grid;gap:6px;width:min(100%,400px);filter:drop-shadow(0 3px 5px #17304a40)}
#tw li{display:grid;grid-template-columns:16px 1fr;gap:12px;align-items:center;background:linear-gradient(#fff,#f1f5f9);padding:9px 20px 9px 16px;font:500 14px/1.3 Rubik,system-ui,sans-serif;clip-path:polygon(0 0,calc(100% - 11px) 0,100% 50%,calc(100% - 11px) 100%,0 100%)}#tw li b{font-weight:700}#tw li i{width:16px;height:16px;border-radius:50%;box-shadow:inset 0 0 0 1px #0002}
[data-view=tower] #clock #time,[data-view=tower] #clock .chip:first-child{display:none!important}.spire #map{width:118px!important;height:139px!important}
@media(orientation:portrait){#tw{align-content:end}#tw h1{position:absolute;top:calc(20px + var(--t));left:0;right:0;text-align:center}}@media(max-height:460px){#tw{gap:7px}#tw h1{font-size:30px}#tw li{padding:5px 18px 5px 14px;font-size:13px}}`;
const ROCK = ['#7d6670', '#9b8080', '#c09f8f', '#523f55'], S_R = S.spire().isles.map(I => I.r);
/* Brick for the core, inside and out, on one picture: the top half is the sunny outside, the bottom half the shady inside. */
function bricks() {
  const c = document.createElement('canvas'), W = 1024, R = 12; c.width = c.height = W; const x = c.getContext('2d'), r = (i, j, k) => abs(sin(i * 12.9 + j * 78.2 + k * 37.7) * 43758.5) % 1;
  for (const [y0, cols, joint] of [[0, WALL, '#7d6468'], [W / 2, INNER, '#4d3f4e']]) { x.fillStyle = joint; x.fillRect(0, y0, W, W / 2); const h = W / 2 / R; for (let j = 0; j < R; j++) { const n = 14; for (let i = -1; i < n; i++) { const w = W / n, px = (i + (j % 2) * .5) * w, k = r(i, j, y0); x.fillStyle = cols[k * 4 | 0]; for (const q of [px, px + W]) { x.beginPath(); x.roundRect(q + 2, y0 + j * h + 2, w - 4, h - 4, 6); x.fill(); x.save(); x.clip(); x.fillStyle = '#ffffff30'; x.fillRect(q, y0 + j * h, w, 7); x.fillStyle = '#3a205024'; x.fillRect(q, y0 + (j + 1) * h - 10, w, 10); x.restore(); x.fillStyle = cols[k * 4 | 0]; } } }
    x.strokeStyle = joint; x.lineWidth = 3; x.lineCap = 'round'; for (let i = 0; i < 16; i++) { let px = r(i, 1, 5) * W, py = y0 + 20 + r(i, 2, 5) * (W / 2 - 80), a = 1.2; x.beginPath(); x.moveTo(px, py); for (let q = 0; q < 4; q++) { a += r(i, q, 8) * 1.8 - .9; px += cos(a) * 14; py += abs(sin(a)) * 14; x.lineTo(px, py); } x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}
/* Curved wall pieces with brick on them: [radius, bottom, top, from angle, angle, facing in?] */
function walls(list, seg = 24) {
  const p = [], n = [], u = []; for (const [r, y0, y1, a0, a, inn] of list) { const k = max(3, Math.ceil(seg * a / 3)), v = y => (inn ? 0 : .5) + max(.004, min(.496, y / 7 * .5)), at = (i, y) => { const b = a0 + a * i / k; p.push(sin(b) * r, y, cos(b) * r); n.push(sin(b) * (inn ? -1 : 1), 0, cos(b) * (inn ? -1 : 1)); u.push(b / (2 * PI) * 3, v(y - (y0 < 0 ? y0 : 0))); };
    for (let i = 0; i < k; i++) for (const [d, y] of inn ? [[0, y0], [0, y1], [1, y0], [1, y0], [0, y1], [1, y1]] : [[0, y0], [1, y0], [0, y1], [0, y1], [1, y0], [1, y1]]) at(i + d, y); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
const fuse = list => { const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = list.map(g => (g.index ? g.toNonIndexed() : g).attributes[k].array), o = new Float32Array(a.reduce((s, q) => s + q.length, 0)); let i = 0; for (const q of a) { o.set(q, i); i += q.length; } out.setAttribute(k, new THREE.BufferAttribute(o, 3)); } return out; };
export class Tower {
  constructor({ scene, calm }) {
    Object.assign(this, { calm, up: false, t: 0 }); const { isles, pads } = S.spire(), cut = this.cut = { eye: { value: new THREE.Vector3() }, me: { value: new THREE.Vector3(0, -99, 0) } }; this.pads = pads;
    const see = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { cutE: cut.eye, cutM: cut.me }); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 cutP; void main() { cutP = (modelMatrix * vec4(position, 1.)).xyz;'); // whatever stands between the camera and you opens up, so a wall or floor never hides your fighter
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 cutE, cutM; varying vec3 cutP; void main() { vec3 q = cutM - cutE; float k = dot(cutP - cutE, q) / dot(q, q); if (k < .93 && cutP.y > cutM.y - .75) { float d = length(cutP - cutE - q * clamp(k, 0., 1.)); if (d < 1.5 || d < 2.1 && mod(gl_FragCoord.x + gl_FragCoord.y, 4.) < 2.) discard; }'); }; m.customProgramCacheKey = () => 'cut'; return m; };
    const g = this.g = new THREE.Group(), add = (to, geo, mat, cast, get) => { const o = new THREE.Mesh(geo, mat); o.castShadow = !!cast; o.receiveShadow = !!get; to.add(o); return o; }, brickT = bricks(), brick = see(toonMat({ map: brickT, emissiveMap: brickT, emissive: '#ffffff', emissiveIntensity: .3 })), solid = see(toonMat({ vertexColors: true, side: THREE.DoubleSide, emissive: '#7a5a66', emissiveIntensity: .34 })), lit = see(new THREE.MeshBasicMaterial({ vertexColors: true })); scene.add(g);
    this.floors = isles.map((I, n) => {
      const f = new THREE.Group(), big = I.r > 5, body = [], hang = [], glow = [], T = H.thick, ink = INK[n]; f.position.set(I.x, I.y, I.z); g.add(f);
      const top = new THREE.CircleGeometry(I.r, 72); top.rotateX(-PI / 2); const m = add(f, top, see(toonMat({ map: floorTexture({ ...I, x: big ? 0 : 1 }, { base: STONE[n % 3], joint: JOINT, ink, ink2: ink }, big ? 1024 : 512) })), false, true);
      const w = [[I.r, -T, 0, 0, 2 * PI, false]], edge = new THREE.TorusGeometry(I.r - .1, .09, 5, 72); edge.rotateX(PI / 2);
      body.push([new THREE.CylinderGeometry(I.r + .06, I.r + .06, .26, 72, 1, true), ink, [0, -.45, 0]]); // the floor's colour, all the way round
      hang.push(turf(circle(I.r), 0, n * 5 + 2, big ? 1.05 : .8, big ? 100 : 60, ...LEAF[n % 3]).toNonIndexed());
      if (big) { // the ceiling the floor below sees: planks, beams and a ring
        body.push([new THREE.CylinderGeometry(I.r - .02, I.r - .3, .1, 60), '#94767a', [0, -T, 0]]); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + .13; body.push([new THREE.BoxGeometry(.34, .22, I.r - 3.4), '#6f4f52', [sin(a) * (I.r + 3) / 2, -T - .1, cos(a) * (I.r + 3) / 2], [0, a, 0]]); }
        const ring = new THREE.TorusGeometry((I.r + 3.4) / 2, .12, 4, 48); ring.rotateX(PI / 2); body.push([ring, '#5d4148', [0, -T - .16, 0]]);
        for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 2 * PI, s = i % 2 ? 1 : .72; body.push([new THREE.BoxGeometry(1.05, 1.5 * s, .05), i % 2 ? ink : '#f3e3cb', [sin(a) * (I.r + .13), -.6 - .75 * s, cos(a) * (I.r + .13)], [0, a, 0]], [new THREE.BoxGeometry(1.15, .1, .1), '#5d4148', [sin(a) * (I.r + .13), -.6, cos(a) * (I.r + .13)], [0, a, 0]]); }
      }
      if (I.r < 5) hang.push(crag(circle(I.r * .97), 5.2, n * 7 + 3, 30, 9, ROCK).translate(0, -T + .1, 0)); if (n === 2) hang.push(crag(circle(I.r * .97), 13, 5, 40, 12, ROCK).translate(0, -T + .05, 0));
      if (I.core) { const tall = 8 - T, R0 = H.wall - H.half, R1 = H.wall + H.half, seg = PI - 2 * H.door; for (const d of I.doors) { const a0 = d + H.door, b0 = d - H.door; w.push([R1, 0, tall, a0, seg, false], [R0, 0, tall, a0, seg, true], [R1, 3.4, tall, b0, 2 * H.door, false], [R0, 3.4, tall, b0, 2 * H.door, true]);
        for (const [y, h, o, c] of [[4.15, .42, .05, ink], [.2, .4, .1, '#a58878'], [tall - .2, .4, .12, '#a58878']]) body.push([new THREE.CylinderGeometry(R1 + o, R1 + o, h, 22, 1, true, a0, seg), c, [0, y, 0]]);
        for (const s of [-1, 1]) { const b = d + s * H.door; body.push([new THREE.BoxGeometry(.3, 3.4, H.half * 2 + .2), ink, [sin(b) * H.wall, 1.7, cos(b) * H.wall], [0, b, 0]], [new THREE.BoxGeometry(.2, .3, .3), '#5d4148', [sin(b + s * .12) * (R1 + .15), 2.62, cos(b + s * .12) * (R1 + .15)], [0, b, 0]]); glow.push([new THREE.IcosahedronGeometry(.17, 1), '#ffe08a', [sin(b + s * .12) * (R1 + .24), 2.9, cos(b + s * .12) * (R1 + .24)]]); }
        body.push([new THREE.BoxGeometry(2 * H.wall * sin(H.door) + .3, .32, H.half * 2 + .22), ink, [sin(d) * H.wall * .955, 3.4, cos(d) * H.wall * .955], [0, d, 0]]);
        const side = d + PI / 2; for (const q of [-.42, .42]) body.push([new THREE.BoxGeometry(.5, 1.5, .08), '#4a3350', [sin(side + q) * (R1 + .02), 5.55, cos(side + q) * (R1 + .02)], [0, side + q, 0]]), glow.push([new THREE.BoxGeometry(.32, 1.25, .1), '#ffd98c', [sin(side + q) * (R1 + .03), 5.55, cos(side + q) * (R1 + .03)], [0, side + q, 0]]); } } // lit windows
      add(f, walls(w, 30), brick, false, true); add(f, fuse([merge(body), ...hang]), solid, big, true); if (glow.length) add(f, merge(glow), lit);
      const rim = add(f, merge([[edge, '#ffffff', [0, .02, 0]]]), see(new THREE.MeshBasicMaterial({ color: YEL }))); let stub = null;
      if (big && n < 2) { stub = add(f, crag(circle(4.6), n ? 6 : 8, n + 11, 30, 9, ROCK), solid); stub.position.y = -T; stub.visible = false; } // the broken rock left underneath once the floor below has gone
      return { f, top: m, rim, stub, fall: -1 };
    });
    const signOf = p => { const signs = [];
      const c = { up: UP, side: SIDE, zip: ZIP, sky: SKYC }[p.kind], to = isles[p.to], a = p.kind === 'zip' ? atan2(p.bx - p.x, p.bz - p.z) : atan2(to.x - p.x, to.z - p.z), ring = new THREE.TorusGeometry(S.PAD.r, .09, 5, 32); ring.rotateX(PI / 2); signs.push([new THREE.CylinderGeometry(S.PAD.r + .1, S.PAD.r + .22, .08, 32), '#22315f', [p.x, p.y + .045, p.z]], [ring, c, [p.x, p.y + .1, p.z]]);
      if (p.kind === 'sky') { signs.push([new THREE.CylinderGeometry(.62, .62, .04, 28), '#ffffff', [p.x, p.y + .1, p.z]], [new THREE.CylinderGeometry(.42, .42, .04, 28), c, [p.x, p.y + .12, p.z]]); return signs; }
      if (p.kind === 'up') { signs.push([new THREE.CylinderGeometry(.5, .5, .04, 24), c, [p.x, p.y + .1, p.z]]); const hatch = new THREE.TorusGeometry(1.15, .08, 5, 36); hatch.rotateX(PI / 2); signs.push([hatch, c, [p.x, to.y + .03, p.z]]); } else for (let k = 0; k < 2; k++) for (const s of [-1, 1]) { const u = -.32 + k * .5, v = s * .2; signs.push([new THREE.BoxGeometry(.62, .05, .17), c, [p.x + sin(a) * u + cos(a) * v, p.y + .1, p.z + cos(a) * u - sin(a) * v], [0, a + s * .75, 0]]); }
      if (p.kind === 'zip') { const h = H.hang + .12, A = new THREE.Vector3(p.x - sin(a) * .9, p.y + h + .9 * (p.y - p.by) / hypot(p.bx - p.x, p.bz - p.z), p.z - cos(a) * .9), B = new THREE.Vector3(p.bx, p.by + h, p.bz), L = A.distanceTo(B), q = new THREE.CylinderGeometry(.045, .045, L, 6); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); signs.push([q, '#fff3d0', A.clone().lerp(B, .5).toArray()]);
        for (const [P, y] of [[A, p.y], [B, p.by]]) { const nx = cos(a) * .95, nz = -sin(a) * .95; for (const s of [-1, 1]) signs.push([new THREE.CylinderGeometry(.09, .12, P.y - y + .2, 8), c, [P.x + nx * s, y + (P.y - y + .2) / 2, P.z + nz * s]]); signs.push([new THREE.BoxGeometry(2.1, .16, .16), c, [P.x, P.y + .12, P.z], [0, a, 0]]); } }
      return signs; };
    this.ways = pads.map(p => { const I = isles[p.from], f = this.floors[p.from].f, q = { ...p }, o = add(f, merge(signOf(q)), lit), h = p.kind === 'up' ? 8.6 : p.kind === 'sky' ? 40 : 3.2, m = rays({ up: PINK, side: SIDE, zip: ZIP, sky: VIOLET }[p.kind], p.kind === 'sky' ? 20 : 4); o.position.set(-I.x, -I.y, -I.z); const b = add(f, new THREE.CylinderGeometry(p.kind === 'sky' ? 1.4 : .92, .92, h, 28, 1, true), m); b.position.set(p.x - I.x, h / 2 + .1, p.z - I.z); b.renderOrder = 2; return { p, o, b }; });
    this.grips = Array.from({ length: 4 }, () => { const o = add(g, merge([[new THREE.BoxGeometry(.7, .07, .07), '#22315f', [0, -.12, 0]], [new THREE.TorusGeometry(.11, .035, 5, 14), '#ffb020', [0, 0, 0], [0, PI / 2, 0]]]), new THREE.MeshBasicMaterial({ vertexColors: true })); o.visible = false; return o; });
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  }
  show(on) { this.g.visible = on; document.documentElement.classList.toggle('spire', on); }
  /* the preview page's opening screen */
  panelOn(go) { const p = this.panel = document.createElement('div'); p.id = 'tw'; p.hidden = true; p.innerHTML = `<h1>The Spire</h1><ul>
<li><i style="background:${UP}"></i><span><b>Pink lifts</b>, in the core, take you up one floor</span></li><li><i style="background:${SKYC}"></i><span><b>The purple booster</b>, on the Low Perch, shoots you 50 m up. Glide down</span></li><li><i style="background:${SIDE}"></i><span><b>Blue pads</b> throw you across a gap</span></li><li><i style="background:${ZIP}"></i><span><b>The zip line</b> is fast, but a hit knocks you off</span></li><li><i style="background:#8b93a8"></i><span><b>Core rooms</b> hide you for ${H.hide} seconds. Then you glow</span></li></ul><button class="go" id="twGo">Play</button>`;
    document.body.append(p); p.querySelector('#twGo').onclick = () => { this.open(false); go(); };
  }
  open(on) { this.up = on; this.panel.hidden = !on; }
  orbit(cam, camP) { const a = this.calm ? .6 : .6 + this.t * .12, wide = cam.aspect > 1, d = wide ? 47 : 66; cam.fov = 46; cam.position.set(sin(a) * d, 17, cos(a) * d); const s = wide ? 11 : 0; cam.lookAt(-cos(a) * s, wide ? 9 : 2, sin(a) * s); cam.updateProjectionMatrix(); camP.copy(cam.position); }
  /* keep the camera under the ceiling you are under */
  under(camP, v) { for (const y of [8, 16]) if (v.y < y - 2 && v.y > y - 8.5 && hypot(camP.x, camP.z) < (y > 8 ? 9 : 8.2) + .4) camP.y = min(camP.y, y - H.thick - .35); }
  tick(dt, clock, w, M, eye, cam) {
    if (!w.tall) return;
    this.t += dt; const v = M[eye]; this.cut.eye.value.copy(cam.position); if (this.up || w.f[eye].st === 'dead') this.cut.me.value.set(0, -999, 0); else this.cut.me.value.set(v.x, v.y + 1.1, v.z);
    const p = this.calm ? .75 : .5 + .5 * sin(clock * 2 * PI * 1.5); w.isles.forEach((I, i) => { const q = this.floors[i], warn = I.state === 'warn', gone = I.state === 'gone'; q.rim.material.color.copy(YEL); q.top.material.color.copy(WHITE); if (warn || gone) { q.rim.material.color.lerp(RED, warn ? .35 + .65 * p : 1); q.top.material.color.lerp(HURT, warn ? .25 + .45 * p : .7); }
      q.fall = gone ? max(0, q.fall) + dt : -1; const f = max(0, q.fall), k = warn && I.t < S.TIME.shake && !this.calm ? .05 : 0; q.f.visible = f < 3.6; q.f.position.set(I.x + sin(clock * 61) * k, I.y - 9 * f * f, I.z + cos(clock * 53) * k); q.f.rotation.set(sin(i + 1) * .05 * f * f, 0, cos(i + 1) * .06 * f * f); const s = I.r / S_R[i]; if (q.f.scale.x !== s) q.f.scale.set(s, 1, s); if (q.stub) q.stub.visible = w.isles[i + 1].state === 'gone'; });
    for (const { p, o, b } of this.ways) { o.visible = b.visible = S.padOn(w, p); b.material.uniforms.t.value = this.calm ? .4 : clock * 1.3 % 1; }
    let k = 0; for (const f of w.f) if (f.st === 'zip' && k < 4) { const o = this.grips[k++], q = M[f.id]; o.visible = true; o.position.set(q.x, q.y + H.hang + .06, q.z); o.rotation.y = q.yaw; } for (; k < 4; k++) this.grips[k].visible = false;
  }
  chips(f) { return f.hid && f.hideT > .5 ? [[H.hide - f.hideT, 'Hidden', '#8fa3ff']] : f.glow ? [[1, 'Glowing', '#ffd21f']] : []; }
  /* The tower from the side, turned the way you are looking: floors as bars, you in yellow, your squad blue, rivals you could see red. */
  map(cv, w, eye, yaw, face) { // from the side, turning with the camera
    const x = MM.sheet(cv, 118, 139), c = -cos(yaw), s = sin(yaw), k = 2.27, X = q => 59 + (q.x * c + q.z * s) * k, Y = y => 118 - y * 4.4, me = w.f[eye], on = me.st === 'dead' ? null : S.isleAt(w, me.x, me.z, me.y);
    x.fillStyle = '#ffffff1f'; for (const I of w.isles) if (I.core && I.state !== 'gone') x.fillRect(59 - H.wall * k, Y(I.y + 8), H.wall * 2 * k, 8 * 4.4);
    for (const p of this.pads) if (S.padOn(w, p)) { if (p.kind === 'zip') { x.strokeStyle = ZIP; x.lineWidth = 1.7; x.beginPath(); x.moveTo(X(p), Y(p.y + 2)); x.lineTo(X({ x: p.bx, z: p.bz }), Y(p.by + 2)); x.stroke(); } else if (w.isles[p.from] === on) { const B = w.isles[p.to]; MM.route(x, X(p), Y(p.y) - 3, B.core ? X(p) : X(B), Y(B.y) + (B.y > p.y ? 7 : -2), true); } }
    for (const I of w.isles) { if (I.state === 'gone') continue; const hot = I.state === 'warn', cx = X(I), r = I.r * (I.r < 5 ? k : 2.67); x.beginPath(); x.roundRect(cx - r, Y(I.y), 2 * r, 5.4, 2); MM.floor(x, I === on, hot, this.t, this.calm); if (hot) MM.bang(x, cx, Y(I.y) + 3, 12); }
    for (const i of w.items) if (i.type === 'orb') MM.orb(x, X(i), Y(i.y) - 5);
    for (const f of w.f) if (f.team !== me.team && f.st !== 'dead' && f.y > -5 && S.seen(w, me, f)) MM.foe(x, X(f), Y(f.y) - 4);
    for (const f of w.f) if (f.team === me.team && f !== me && f.st !== 'dead' && f.y > -5) MM.mate(x, X(f), Y(f.y) - 7, f, face, 6);
    if (me.st !== 'dead' && me.y > -5) MM.you(x, X(me), Y(me.y) - 7, PI, 0, .85); // a pin pointing down at where you stand
  }
}
