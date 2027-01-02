// The home screen: one big painted fighter at a time, each with a small movement of its own, taking turns [owner, Jan 2, 2027: "Use A but let it switch between several characters. If you can make a small animation for each"].
// It took the place of the fight that used to run behind the menu. Two flat pictures at most, so the phone rests here.
import * as THREE from 'three';
import { url } from './packs.js';
const SHAPE = 1110 / 1024, HOLD = 5.4, WIPE = .8, { min, max, sin, cos, random, PI } = Math, V2 = (x, y) => new THREE.Vector2(x, y), V4 = a => new THREE.Vector4(...(a || [0, 0, 1, 1])), C = h => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
/* wave: what sways. Middle x, y and reach x, y in the picture (0 to 1, from the top left), then how far, how fast, and 1 for fire. glow: x, y, size, colour. air: what drifts past. */
const BITS = { ember: 0, petal: 1, snow: 2, sand: 3, spark: 4 };
const CAST = [
  { k: 'tarn', bg: ['#6a42b4', '#2b1555'], wave: [[.42, .16, .36, .24, .011, 1.9, 0], [.86, .62, .2, .2, .005, 1.5, 0]], glow: [], air: ['ember', '#7df3ff', '#ffffff'] },
  { k: 'severin', bg: ['#74252d', '#1c080c'], wave: [[.47, .08, .3, .32, .017, 5.2, 1]], glow: [[.47, .14, .36, '#2f8dff']], air: ['ember', '#5cc0ff', '#dff3ff'] },
  { k: 'juno', bg: ['#ff6a9d', '#a81c56'], wave: [[.72, .2, .26, .3, .013, 2.2, 0]], glow: [[.53, .6, .13, '#fff3b0']], air: ['spark', '#ffe04a', '#ffffff'] },
  { k: 'trueno', bg: ['#b8418a', '#4c1038'], wave: [[.72, .2, .46, .42, .012, 2.3, 0]], glow: [], bolt: 1, air: ['spark', '#8fe4ff', '#ffffff'] },
  { k: 'blade', bg: ['#6b450d', '#150d03'], wave: [[.9, .29, .2, .16, .012, 2.6, 0]], glow: [[.24, .42, .07, '#ffd23c'], [.37, .385, .08, '#ffd23c']], air: ['ember', '#ffc93c', '#fff1b0'] },
  { k: 'freya', bg: ['#3f7fd6', '#123372'], wave: [[.86, .84, .32, .28, .014, 2, 0], [.68, .27, .14, .12, .010, 2.4, 0]], glow: [[.235, .205, .07, '#ff5a6a']], air: ['snow', '#ffffff', '#cfe9ff'] },
  { k: 'oyama', bg: ['#e0393a', '#7c0f14'], wave: [], glow: [[.37, .385, .07, '#ffa21f'], [.49, .365, .07, '#ffa21f']], air: ['petal', '#ffd0dd', '#ff9fbb'] },
  { k: 'nefra', bg: ['#5fc2cb', '#1b646f'], wave: [[.66, .36, .2, .22, .009, 1.7, 0], [.2, .36, .16, .2, .007, 1.5, 0]], glow: [[.445, .05, .09, '#ff6a4a']], air: ['sand', '#ffe3a0', '#fff6d8'] }];
const VERT = 'varying vec2 px;uniform vec4 area;uniform vec2 screen;void main(){vec2 q=area.xy+uv*area.zw;px=q;gl_Position=vec4(q.x/screen.x*2.-1.,1.-q.y/screen.y*2.,0.,1.);}';
const FRAG = `precision highp float;varying vec2 px;uniform sampler2D map;uniform vec2 screen;uniform vec4 box,wave[2],move[2],glow[2];uniform vec3 hue[2],c0,c1;uniform float t,has,slide,cut,fade,bolt,still,turn;
float h1(float n){return fract(sin(n*91.7)*4375.5);}
float jag(float y,float k){float a=floor(y),f=fract(y);return mix(h1(a+k),h1(a+1.+k),f)-.5;}
void main(){
  float line=px.x+px.y*.27; if(line<cut)discard;
  vec2 p=(px-box.xy)/box.zw; vec2 q=px-(box.xy+box.zw*vec2(mix(.45,.55,turn),.42)); float a=atan(q.y,q.x),r=length(q)/box.z;
  float ray=smoothstep(-.12,.12,sin(a*9.+t*.10)); vec3 col=mix(c0,c1,smoothstep(.05,.95,r)); col+=c0*ray*.17*smoothstep(.08,.5,r); col+=c0*.20*exp(-r*r*7.);
  if(bolt>.5){float beat=floor(t/2.6),f=fract(t/2.6)*2.6,on=exp(-f*3.2)*step(f,1.3);float y=p.y*7.,x=.16+.10*h1(beat)+jag(y,beat*7.)*.16+jag(y*3.,beat)*.05;float d=abs(p.x-x+.03);float x2=.93+jag(y,beat*3.+5.)*.13;d=min(d,abs(p.x-x2));col+=on*(vec3(1.)*smoothstep(.010,.002,d)+vec3(.45,.8,1.)*.5*smoothstep(.09,.0,d));}
  float s=sin(t*1.7)*(1.-still); p.x-=slide+.006*sin(t*.55)*(1.-still); p.x=mix(p.x,1.-p.x,turn); p.y=1.-(1.-p.y)/(1.+.015*s); p.x=.5+(p.x-.5)/(1.+.008*s);
  vec2 u=p;
  for(int i=0;i<2;i++){vec2 e=(p-wave[i].xy)/wave[i].zw;float w=1.-smoothstep(.15,1.,length(e));w*=1.-still;float m=move[i].x*1.5,v=t*move[i].y;
    if(move[i].z>.5){float up=clamp(1.-p.y/.36,0.,1.);w*=up;u.x+=m*w*(sin(p.y*26.+v)+.7*sin(p.y*47.+v*1.7+p.x*12.));u.y+=m*w*1.3*sin(p.x*30.+p.y*14.+v*1.3);}
    else{u.x+=m*w*sin(v+p.y*7.);u.y+=m*.7*w*sin(v*.8+p.x*9.+1.);}}
  vec4 k=texture2D(map,clamp(u,0.,1.)); float side=step(0.,u.x)*step(u.x,1.)*step(u.y,1.)*has; k.a*=side;
  float g=fract(t/HOLD0)*2.6-.5,shine=smoothstep(.10,0.,abs(u.x+u.y*.45-g))*(1.-still); k.rgb+=shine*.13*(.25+k.rgb);
  col=mix(col,k.rgb,k.a);
  for(int i=0;i<2;i++){float d=length((u-glow[i].xy)*vec2(1.,SHAPE0))/glow[i].z;col+=hue[i]*has*glow[i].w*exp(-d*d*3.)*(.38+.26*sin(t*2.1+float(i)*.15));}
  if(cut>-9000.)col=mix(vec3(1.,.86,.25),col,smoothstep(0.,box.z*.022,line-cut));
  gl_FragColor=vec4(col,fade);
}`.replace('HOLD0', HOLD.toFixed(1)).replace('SHAPE0', SHAPE.toFixed(4));
/* what drifts past: everything about a speck follows from its number and the time, so nothing is worked out per picture */
const AIRV = `attribute float n;uniform vec2 screen;uniform vec4 area;uniform float t,kind,unit,cut;varying vec2 q;varying float a,m,gone;float h(float k){return fract(sin(n*k)*43758.5);}
void main(){float sp=.5+h(12.9)*.9,l=fract(h(7.3)+t*sp*(kind<.5?.17:kind<1.5?.10:kind<2.5?.09:kind<3.5?.16:.34)),z=.55+h(3.1);vec2 c;q=position.xy*2.;float rot=0.,w=sin(t*(1.+h(5.5))+h(9.1)*6.3);vec2 s=vec2(1.);
if(kind<.5){c=vec2(h(4.4)+.035*w,1.05-l*1.1);s=vec2(.95,1.5);}else if(kind<1.5){c=vec2(h(4.4)*1.3-l*.35+.03*w,l*1.15-.08);rot=t*(h(2.2)-.5)*3.+w;s=vec2(1.5,.8+.5*w);}else if(kind<2.5){c=vec2(h(4.4)*1.2-l*.18+.02*w,l*1.1-.05);}else if(kind<3.5){c=vec2(1.1-l*1.25,h(4.4)+.03*w);s=vec2(3.4,.32);rot=-.08;}else{c=vec2(h(4.4+floor(t*sp*.34+h(7.3))),h(6.6+floor(t*sp*.34+h(7.3))));s=vec2(1.7);rot=h(2.2)*.5;}
a=sin(l*3.1416);if(kind>3.5)a*=a*a;a*=smoothstep(.10,.34,length((c-vec2(.45,.46))*vec2(1.,.8)));m=h(8.8);vec2 o=position.xy*s*unit*z;o=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*o;vec2 P=area.xy+c*area.zw+o;gone=step(P.x+P.y*.27,cut);gl_Position=vec4(P.x/screen.x*2.-1.,1.-P.y/screen.y*2.,0.,1.);}`;
const AIRF = `precision highp float;varying vec2 q;varying float a,m,gone;uniform vec3 c0,c1;uniform float kind,fade;void main(){if(gone>.5)discard;float d=length(q),k;if(kind<.5)k=smoothstep(1.,.0,d);else if(kind<1.5)k=smoothstep(1.,.86,length(q*vec2(1.,1.+.5*q.x)));else if(kind<2.5)k=smoothstep(1.,.35,d);else if(kind<3.5)k=smoothstep(1.,.2,d)*.75;else{vec2 e=abs(q);k=clamp(.07/(e.x*e.y*6.+.02)-.25,0.,1.)*smoothstep(1.,.3,d);}gl_FragColor=vec4(mix(c0,c1,m),k*a*fade*.95);}`;
const blank = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
class Side {
  constructor(z) {
    const u = this.u = { map: { value: null }, screen: { value: V2(1, 1) }, area: { value: V4() }, box: { value: V4() }, wave: { value: [V4(), V4()] }, move: { value: [V4(), V4()] }, glow: { value: [V4(), V4()] }, hue: { value: [C('#000'), C('#000')] }, c0: { value: C('#000') }, c1: { value: C('#000') }, t: { value: 0 }, has: { value: 0 }, slide: { value: 0 }, cut: { value: -1e4 }, fade: { value: 1 }, bolt: { value: 0 }, still: { value: 0 }, turn: { value: 0 } };
    const mat = (v, f, uniforms) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), flat = new THREE.PlaneGeometry(1, 1); this.v = { ...u, kind: { value: 0 }, unit: { value: 9 }, c0: { value: C('#fff') }, c1: { value: C('#fff') } };
    const g = new THREE.InstancedBufferGeometry(); g.index = flat.index; g.setAttribute('position', flat.attributes.position); g.setAttribute('n', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 26 }, (_, i) => i + 1.37), 1)); g.instanceCount = 26;
    this.card = new THREE.Mesh(flat, mat(VERT, FRAG, u)); this.air = new THREE.Mesh(g, mat(AIRV, AIRF, this.v)); this.card.renderOrder = z; this.air.renderOrder = z + 1; this.card.frustumCulled = this.air.frustumCulled = false; this.none = blank(); u.map.value = this.none;
  }
  wear(c, tex, calm) { const u = this.u, v = this.v; this.c = c; this.tex = tex; u.map.value = tex || this.none; u.has.value = tex ? 1 : 0; u.c0.value = C(c.bg[0]); u.c1.value = C(c.bg[1]); u.bolt.value = c.bolt && !calm ? 1 : 0; u.still.value = calm ? 1 : 0; u.turn.value = CAST.indexOf(c) % 2; /* they are all painted facing left: every other one is turned round [owner, Jan 2, 2027] */ for (let i = 0; i < 2; i++) { const w = c.wave[i], g = c.glow[i]; u.wave.value[i].set(...(w ? w.slice(0, 4) : [0, 0, 1, 1])); u.move.value[i].set(...(w ? w.slice(4) : [0, 0, 0]), 0); u.glow.value[i].set(...(g ? g.slice(0, 3) : [0, 0, 1]), g ? 1 : 0); u.hue.value[i] = C(g ? g[3] : '#000'); } v.kind.value = BITS[c.air[0]]; v.c0.value = C(c.air[1]); v.c1.value = C(c.air[2]); this.air.visible = !calm; }
  drop() { this.tex?.dispose(); this.tex = null; this.u.map.value = this.none; this.u.has.value = 0; }
  show(on) { this.card.visible = on; if (!on) this.air.visible = false; }
}
export class Home {
  constructor(calm, thrifty) { Object.assign(this, { calm, thrifty, i: 0, t: 0, held: 0, k: -1, next: null }); this.scene = new THREE.Scene(); this.scene.background = C('#171f4c'); this.cam = new THREE.Camera(); this.a = new Side(0); this.b = new Side(2); this.scene.add(this.a.card, this.a.air, this.b.card, this.b.air); this.b.show(false); this.a.wear(CAST[0], null, calm); this.first = this.fetch(0).then(x => this.a.wear(CAST[0], x, calm), () => {}); }
  get cast() { return CAST; }
  get who() { return this.a.c.k; }
  fetch(i) { return new Promise((ok, no) => new THREE.TextureLoader().load(url(`art/home-${CAST[i].k}.webp`), t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.flipY = false; t.premultiplyAlpha = false; ok(t); }, undefined, no)); }
  size(W, H) {
    if (this.W === W && this.H === H) return; this.W = W; this.H = H; const wide = W > H, tall = max(H * .36, H - 318), w = wide ? max(W * .61, H * .98) : max(W, tall / SHAPE / .97), h = w * SHAPE, x = wide ? W - w * .985 : (W - w) / 2;
    for (const s of [this.a, this.b]) { const u = s.u; u.screen.value.set(W, H); u.area.value.set(...(wide ? [W * .42, 0, W * .58, H] : [0, 0, W, tall])); u.box.value.set(x, -h * .022, w, h); s.v.unit.value = max(9, w * .022); }
  }
  /* One picture. gl draws it, W and H are the screen. */
  draw(gl, dt, W, H) {
    this.size(W, H); this.t += dt; const { a, b, calm } = this; a.u.t.value = b.u.t.value = this.t % 4000;
    if (this.k < 0) { this.held += dt; if (a.tex && !this.thrifty) { if (!this.next && this.held > 1) { const i = (this.i + 1) % CAST.length; this.next = { i }; this.fetch(i).then(x => { gl.initTexture(x); if (this.next) this.next.tex = x; }, () => { this.i = i; this.next = null; this.held = 0; }); /* one that does not load is passed over */ } if (this.held > HOLD && this.next?.tex) { this.k = 0; b.show(true); b.wear(CAST[this.next.i], this.next.tex, calm); } } }
    if (this.k >= 0) { // also in the picture the change starts in, or the next fighter would flash up whole
      this.k = min(1, this.k + dt / WIPE); const k = this.k, e = 1 - (1 - k) ** 3, far = W + H * .27, near = a.u.area.value.x - 40; if (calm) b.u.fade.value = k; else { b.u.cut.value = far + (near - far) * k * k * (3 - 2 * k); b.u.slide.value = .16 * (1 - e); a.u.slide.value = -.10 * k * k; }
      if (k === 1) { a.drop(); a.wear(b.c, b.tex, calm); a.u.slide.value = 0; b.tex = null; b.show(false); b.u.cut.value = -1e4; b.u.fade.value = 1; b.u.slide.value = 0; this.i = this.next.i; this.next = null; this.k = -1; this.held = 0; }
    }
    gl.render(this.scene, this.cam);
  }
}
