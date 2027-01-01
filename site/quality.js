// Matches the picture to the phone. Rules, traps, warnings and arena are the same at every level; only the finish changes.
// iPhones do not tell a page how much memory they have, so the graphics chip is timed while the game loads. Memory is used where the phone gives it.
import * as THREE from 'three';
/* From best to lightest. ratio: how many screen pixels are drawn; rich: painted cloth, hair and metal; shadow: sharpness; near: how far off fighters keep full detail (m);
   light: a weak phone's picture: only the five fighters nearest you move in full, two cast a real shadow, effects throw fewer bits, and buttons and bars lose their soft shadows [Jan 1, 2027]. */
const STEPS = [
  { name: 'High', ratio: 2.5, rich: 1, shadow: 2048, near: 9 },
  { name: 'High', ratio: 2, rich: 1, shadow: 2048, near: 7.5 },
  { name: 'Medium', ratio: 2, rich: 1, shadow: 1024, near: 6.5 },
  { name: 'Medium', ratio: 1.6, rich: 1, shadow: 1024, near: 5.5 },
  { name: 'Low', ratio: 1.5, rich: 0, shadow: 512, light: 1, near: 4.5 },
  { name: 'Low', ratio: 1.25, rich: 0, shadow: 512, light: 1, near: 4 },
  { name: 'Low', ratio: 1, rich: 0, shadow: 512, light: 1, near: 3.5 },
];
const { min, max } = Math, START = { High: 0, Medium: 2, Low: 4 }, KEY = 'brawler-look', WEEK = 7 * 864e5;
export const LIMITS = { fast: 1.6, fair: 6, slowFps: 48, wait: 3, poor: 36, bad: 26, soon: 2 }; // [TEST] milliseconds for one timing pass; frames a second that count as slow; seconds of it before a step down; below poor straight to light, below bad straight to the lightest, after `soon` seconds
/* Average time for one heavy full-square pass, in milliseconds. Takes about a tenth of a second. */
export function timeChip(gl) {
  try {
    const N = 1024, rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false }), s = new THREE.Scene(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), px = new Uint8Array(4);
    const m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){vec3 p=vec3(gl_FragCoord.xy*.01,k);for(int i=0;i<48;i++)p=abs(fract(p.yzx*1.31+sin(p*2.1+float(i)))*2.-1.);gl_FragColor=vec4(p,1.);}' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
    const was = gl.getRenderTarget(), run = n => { const t = performance.now(); for (let i = 0; i < n; i++) { m.uniforms.k.value = i * .37; gl.render(s, c); } gl.readRenderTargetPixels(rt, 0, 0, 1, 1, px); return performance.now() - t; };
    gl.setRenderTarget(rt); const first = run(1); let n = first > 60 ? 1 : 2, t = run(n); /* the first pass also makes the drawing program, which says nothing about the chip */ while (t < 25 && n < 64) { n *= 2; t = run(n); } gl.setRenderTarget(was); rt.dispose(); m.dispose(); q.geometry.dispose(); return t / n;
  } catch { return 9; }
}
/* Which level to start on. memory is in GB, or undefined where the phone does not say. */
export function chooseLevel(ms, memory) { let n = ms <= LIMITS.fast ? 'High' : ms <= LIMITS.fair ? 'Medium' : 'Low'; if (memory <= 2) n = 'Low'; else if (memory <= 4 && n === 'High') n = 'Medium'; return n; }
export class Quality {
  constructor(gl, apply, force) {
    this.ms = force ? 0 : timeChip(gl); this.apply = apply; this.slow = 0; this.i = START[force] ?? START[chooseLevel(this.ms, navigator.deviceMemory ?? (globalThis.matchMedia?.('(pointer:coarse)').matches ? 4 : undefined))]; this.fixed = !!force;
    if (!force) try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Date.now() - s.at < WEEK && s.i > this.i && s.i < STEPS.length) this.i = s.i; } catch {} // what this phone settled on last time
    this.top = this.i;
  }
  get now() { return STEPS[this.i]; }
  get art() { return this.now.name === 'Low' ? 'small' : 'full'; }
  start() { this.apply(this.now); }
  /* Called once a second during play with the measured frames a second. */
  tick(fps) {
    if (this.saver && fps < LIMITS.bad && ++this.slow >= LIMITS.soon) { this.saver = this.fixed = false; return this.go(STEPS.length - 1, fps); } // it was not the battery saver after all
    if (this.fixed) return; if (fps >= LIMITS.slowFps) return void (this.slow = this.poor = 0); this.slow++; this.poor = fps < LIMITS.poor ? (this.poor || 0) + 1 : 0; const hurry = this.poor >= LIMITS.soon; if (this.slow < LIMITS.wait && !hurry) return;
    if (this.held && this.i >= this.top + 2 && fps > 28 && fps < 32 && this.held > 28 && this.held < 32) { this.i = this.top; this.fixed = this.saver = true; this.slow = 0; this.keep(null); return this.start(); } // a battery saver holds the phone at 30: less detail would not help
    const light = STEPS.findIndex(s => s.light); this.go(!hurry ? this.i + 1 : fps < LIMITS.bad ? STEPS.length - 1 : max(light, this.i + 1), fps);
  }
  go(i, fps) { this.slow = this.poor = 0; i = min(i, STEPS.length - 1); if (i <= this.i) return; this.held = fps; this.i = i; this.keep(i); this.start(); }
  keep(i) { try { i === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify({ i, at: Date.now() })); } catch {} }
  get label() { return `${this.now.name} detail (${this.ms.toFixed(1)} ms${navigator.deviceMemory ? ', ' + navigator.deviceMemory + ' GB' : ''})`; }
}
export { STEPS };
