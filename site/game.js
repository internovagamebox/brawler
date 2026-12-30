// Drawing, camera, controls and sound. All fight rules live in sim.js.
import * as THREE from 'three';
import * as S from './sim.js';
import { url, part as fetchPart, pack, image, have, need, soon, hush } from './packs.js';
import { HERO, LOOKS, BOSSES, sizeOf, kin, enlist, rgb, packsFor, hasFit, blackBelt, commander, captain, FIT_NAMES, weaponMesh, GEAR, AIR, setAir } from './heroes.js';
import { drawnFace } from './portraits.js'; import { ROSTER, isBoss } from './roster.js'; import { NameCard } from './card.js';
import { Rig, moveFor, limitMove, tenMove, bladed } from './anim.js';
import { FX, auraMat, bubbleMat } from './fx.js'; import { Slot, pictures } from './slot.js';
import { SIZE, LIST, NEAR, ZONES } from './flags-data.js';
import * as sfx from './sound.js';
import { HUNT, LANDS, SETS } from './treasures.js'; let wearPrize = null, Trophies = null, tip = null, room3 = null; /* the prizes, the trophy room and the Hint button: fetched only when needed */ import { Career } from './career.js'; import { Creator } from './creator.js'; import { HAIRS, read, write, surprise, made } from './maker.js';
import * as music from './music.js';
import { count } from './count.js'; import { SAFE, step, drew, trial as phoneCheck } from './recorder.js'; import { Lobby, ROOM, readCode, fillTeams, POOL, TEAM_COLOURS, teamNames, HOSTS } from './rooms.js'; import { Net, Queue, LINE } from './net.js'; import { Account } from './account.js'; import { CHOICES, USUAL, SEATS, clean, isRoom, isMatch, sides, canStart, worldRules } from './custom.js';
import { LIGHT, laserSword } from './blade.js'; import { SkyDrop } from './skydrop.js'; import { arrive, homeOf, STOPS } from './tour.js'; import { Wallet } from './wallet.js';
import { buildStage, setPlace, PLACES, stageTick, toonMat, merge, setArt, setShadow, artWait, flyFlags } from './stage.js';
import { NAME as NICK, why, cleanName } from './names.js'; import { Quality } from './quality.js'; import { picture, guard, wasIn, letGo, note } from './picture.js'; import { LITE } from './spare.js';
import { Learn } from './learn.js';
import { Traps } from './traps.js';

const NAME = 'Brawler World Cup'; // working name: change it here and in index.html
const $ = id => document.getElementById(id), { ceil, floor, sin, cos, atan2, hypot, min, max, abs, PI, random, round } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k, dt) => 1 - Math.exp(-k * dt);
$('title').textContent = NAME;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;

/* ---------- settings ---------- */
const VIEW = { dist: 4.1, height: 2.25, side: 1, turn: 2.7, pull: 2, fov: 58, drag: 1, stop: 1, shake: 1 };
const SLIDERS = [
  ['Movement', [['run', 'Run speed', 5, 12, .1], ['jump', 'Jump height', 1, 3.5, .1], ['gravity', 'Gravity (higher falls faster)', 18, 56, 1], ['dodge', 'Dodge speed', 10, 24, .5]]],
  ['Combat', [['atk', 'Attack speed', .6, 1.6, .05], ['dmg', 'Damage', .5, 2, .05], ['kb', 'Knockback strength', .5, 1.8, .05], ['growth', 'Extra knockback from damage', 0, 2, .05], ['steer', 'Steering while launched', 0, 20, .1], ['stop', 'Hit pause', 0, 2.5, .1], ['shake', 'Screen shake', 0, 2, .1]]],
  ['Camera', [['dist', 'Distance', 3.5, 12, .1], ['height', 'Height', 1.5, 8, .1], ['side', 'Shoulder offset', -2, 2, .1], ['turn', 'Turning when you steer', 0, 5, .1], ['pull', 'Turning toward your target', 0, 5, .1], ['fov', 'Field of view', 45, 85, 1], ['drag', 'Drag sensitivity', .3, 2.5, .1]]],
];
const DEF = { ...S.DEFAULT_TUNE, ...VIEW }, T = { ...DEF }, KEY = 'brawler-v5';
const pick = { name: '', flag: 'us', chosen: false, look: '', mine: '', made: false, mode: 'ffa', level: 'normal', fps: false, sound: true, music: true, learned: false, pro: false, offered: false };
try { const s = JSON.parse(localStorage.getItem(KEY)); for (const k in DEF) if (Number.isFinite(s?.t?.[k])) T[k] = s.t[k]; for (const k in pick) if (typeof s?.p?.[k] === typeof pick[k]) pick[k] = s.p[k]; } catch {}
if (!read(pick.mine)) pick.mine = write(surprise()); if (!LOOKS.includes(pick.look) && !isBoss(pick.look)) pick.look = pick.mine; if (!pick.made && made(pick.look)) pick.look = Math.random() < .5 ? 'tarn' : 'sable'; // nobody has to make a character first [owner]: you start as a hero
let account = null; const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ t: T, p: pick })); } catch {} account?.changed(); };

/* ---------- flags ---------- */
const FLAGS = {
  us: ['USA', '#2a4b9b', '#d8343c'], ng: ['Nigeria', '#0a8a4f', '#ffffff'], gh: ['Ghana', '#d8292f', '#f8cf2c'], jm: ['Jamaica', '#168a45', '#f7cc1b'],
  br: ['Brazil', '#f6d31a', '#1b9a4a'], jp: ['Japan', '#f4f4f4', '#c8102e'], fr: ['France', '#2a4aa0', '#e5383f'], de: ['Germany', '#33363d', '#f6c81f'],
};
FLAGS.bot = ['Bots', '#4f5785', '#eef1fa']; // only for practice dummies: in a Fight, computer fighters fight for a country [owner, Dec 29, 2026]
FLAGS.en = ['England', '#ce1124', '#ffffff']; // its own flag, a red cross on white; players from there still pick the UK's
LIST.forEach(([id, name, c1, c2], i) => { FLAGS[id] ||= [name, c1, c2]; FLAGS[id].at = i; });
const guess = suggested(); if (!pick.chosen || !FLAGS[pick.flag]) { pick.chosen = false; pick.flag = guess || 'us'; }
/* Flags come in groups: the ones the game itself uses, then one picture for each row of the list, fetched when somebody plays for one of those countries. */
const groupOf = id => { const n = NEAR.indexOf(id), at = FLAGS[id].at; return n >= 0 || id === 'bot' || id === 'en' ? { k: 'near', i: max(0, n), cols: 7, rows: ceil(NEAR.length / 7) } : { k: at / SIZE[2] | 0, i: at % SIZE[2], cols: SIZE[2], rows: 1 }; }, flagPics = {}, flagPack = id => 'flags-' + groupOf(id).k;
for (const k of ['near', ...Array(ceil(LIST.length / SIZE[2])).keys()]) pack('flags-' + k, 25, () => image(`art/flags-${k}.webp`).then(i => { flagPics[k] = i; }));
/* ---------- the opening: only what the first screen shows ---------- */
enlist(pick.mine); const LAZY = location.hash !== '#test', VIEW_PAGE = !!document.documentElement.dataset.view;
{ const w = new Wallet(); if (!made(pick.look) && !w.owns(pick.look)) pick.look = pick.made ? pick.mine : 'tarn'; const own = made(pick.look), fit = w.dress(own ? 'me' : pick.look).fit || '';
  await need([flagPack(pick.flag), 'flags-near', packsFor(pick.look, fit), pick.made ? packsFor(pick.mine, own ? fit : '') : [], own ? [] : 'face-' + pick.look], k => { window.loaded?.(.4 + k * .6); }); }
const flagImg = new Proxy({}, { get(t, id) { if (!t[id]) { const c = document.createElement('canvas'), [w, h] = SIZE, G = groupOf(id), i = G.i, n = G.cols, sheet = flagPics[G.k]; c.width = 192; c.height = 128; const x = c.getContext('2d'); if (id === 'bot') { x.fillStyle = '#4f5785'; x.fillRect(0, 0, 192, 128); x.fillStyle = '#dfe4ec'; x.fillRect(0, 46, 192, 36); } else if (id === 'en') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 192, 128); x.fillStyle = '#ce1124'; x.fillRect(0, 51, 192, 26); x.fillRect(83, 0, 26, 128); } else x.drawImage(sheet, i % n * w, (i / n | 0) * h, w, h, 0, 0, 192, 128); t[id] = c; } return t[id]; } }), flagTex = {};
const flagOf = id => { if (!flagTex[id]) { const t = flagTex[id] = new THREE.CanvasTexture(flagImg[id]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; } return flagTex[id]; }; HOSTS.forEach(flagOf);
/* The game suggests the country the phone's clock is set to; the player can change it to any country. Nothing is sent anywhere. */
function suggested() { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; for (const c in ZONES) if (FLAGS[c] && ZONES[c].split(' ').includes(z)) return c; } catch {} return ''; }

/* ---------- scene ---------- */
const gl = await picture($('gl'));
let ratio = 1, nearBy = 6.5, resizeNext = false; const gfx = new Quality(gl, q => { ratio = min(devicePixelRatio || 1, q.ratio); nearBy = q.near; AIR.rich.value = q.rich; setShadow(q.shadow); resizeNext = true; }, window.LOOK || (SAFE ? 'Low' : '')); step('chip ' + gfx.ms.toFixed(1) + ' level ' + gfx.i); if (SAFE) { gfx.i = 6; gfx.fixed = true; } setArt(gfx.art); LITE.on = gfx.i > 1; note(gfx.label);
gl.shadowMap.enabled = SAFE < 3; gl.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .1, 420);
buildStage(scene, HOSTS, flagTex); const fx = new FX(scene, calm), trap = new Traps(scene, fx, calm); let placeNow = 'day', tower = null, spire = null, perils = null; const SHOWS = { brazil: { home: 'br', load: () => Promise.all([import('./carnival.js'), import('./brazil.js')]) }, nigeria: { home: 'ng', load: () => Promise.all([import('./party.js'), import('./nigeria.js')]) }, mexico: { home: 'mx', load: () => Promise.all([import('./fiesta.js'), import('./mexico.js')]) }, egypt: { home: 'eg', load: () => Promise.all([import('./dunes.js'), import('./egypt.js')]) }, japan: { home: 'jp', wear: 'gi', load: () => Promise.all([import('./neon.js').then(async D => (await D.ready, D)), import('./japan.js')]) }, england: { home: 'en', wear: 'guard', load: () => Promise.all([import('./bigben.js'), import('./england.js')]) }, iceland: { home: 'is', wear: 'wool', load: () => Promise.all([import('./aurora.js'), import('./iceland.js')]) }, usa: { home: 'us', wear: 'flight', load: () => Promise.all([import('./launch.js'), import('./usa.js')]) } }, shows = {}, MOD = {}; // each arena's drawing and rules
for (const k in SHOWS) pack(k, 40, () => SHOWS[k].load().then(([D, R]) => { SHOWS[k].Draw = D.Carnival || D.Party || D.Fiesta || D.Dunes || D.Neon || D.BigBen || D.Aurora || D.Launch; SHOWS[k].R = R; arrive(k, R); })); pack('tower', 20, () => Promise.all([import('./tower.js'), import('./perils.js')]).then(([a, b]) => Object.assign(MOD, a, b)));
pack('prizes', 14, () => import('./treasure-art.js').then(m => { wearPrize = m.wearPrize; })); pack('trophies', 8, () => import('./trophies.js').then(m => { Trophies = m.Trophies; })); pack('finds', 4, () => import('./finds.js').then(m => { tip ||= new m.Finds({ world: () => world }); tip.on(HUNT.on && !!SHOWS[placeNow]); /* fetched ahead, so it may arrive in the middle of a fight */ }));
const placePack = n => SHOWS[n] ? [n, HUNT.on ? 'finds' : [], flagPack(SHOWS[n].home), ...(SHOWS[n].wear ? [...'mf'].map(k => SHOWS[n].wear + '_' + k) : [])] : n === 'tower' ? n : [], bossPack = n => STOPS[n].boss ? [STOPS[n].boss, 'face-' + STOPS[n].boss] : [], RIVALS = [...LOOKS.flatMap(k => [k, 'face-' + k]), ...GEAR.map(k => 'gear-' + k)], ALL = () => [...Object.keys(SHOWS), 'tower', 'powers', 'finds', 'prizes', 'trophies', RIVALS, STOPS.map((s, n) => bossPack(n)), ...'mf'].flat(2).flatMap(k => k.length > 1 ? k : ['head-' + k, ...FIT_NAMES.map(f => f + '_' + k)]).concat(HAIRS.slice(1).map(h => 'hair-' + h[0]), Object.values(SHOWS).map(s => flagPack(s.home)));
 const goTo = n => { step('place ' + n); placeNow = n; tip?.on(HUNT.on && !!SHOWS[n]); setPlace(scene, n); flyFlags(SHOWS[n] && flagOf(SHOWS[n].home)); setAir(n === 'night'); trap.place(n === 'night' ? n : 'day'); if (SHOWS[n]) shows[n] ||= new SHOWS[n].Draw({ scene, fx, calm }); for (const k in shows) if (k !== n) shows[k].show(false); shows[n]?.show(true); if (n === 'tower') { spire ||= new MOD.Tower({ scene, calm }); perils ||= new MOD.Perils({ scene, fx, calm }); } spire?.show(n === 'tower'); if (n !== 'tower') perils?.hide(); tower = n === 'tower' ? spire : shows[n] || null; letGo(scene); }; goTo('day'); // tower: The Spire or a World Tour stage, only while you are in it
const mesh = (g, m, x = 0, y = 0, z = 0, p = scene, sh = false) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sh; p.add(o); return o; };
const beamMat = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: rgb(c) } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;void main(){float a=1.-u.y;gl_FragColor=vec4(mix(c,vec3(1.),a*a*.4),a*a*a*.42);}' });

/* ---------- fighters: skeleton and poses live in anim.js ---------- */
const M = [], SPH = new THREE.SphereGeometry(1, 28, 20), CARD = new THREE.PlaneGeometry(2, 2), RING = new THREE.RingGeometry(.62, .74, 40), HEAVY_ANIM = Object.fromEntries(Object.keys(S.HEAVY).map(k => [k, S.HEAVY[k].anim]));
const rigRules = { of: S.kitFor, atk: 1, every: S.LIMIT.every, dodgeTime: S.RULES.dodgeTime, down: S.RULES.down, rise: S.RULES.rise, heavy: HEAVY_ANIM, full: S.RULES.charge.full, max: Object.fromEntries(Object.keys(S.UNLEASH).map(k => [k, S.UNLEASH[k].anim])) };
const ENERGY = { me: '#c8f03c', tarn: '#2ff0b8', sable: '#b684ff', rook: '#ffa12b', juno: '#ff5fae', zuma: '#ffd21f', freya: '#6fdcff', oyama: '#ff4a3a', orbit: '#6fa8ff', vento: '#38e07a', trueno: '#4fa0ff', nefra: '#ffc93c', sterling: '#54e0b0' }, ENERGY_C = Object.fromEntries(Object.entries(ENERGY).map(([k, c]) => [k, new THREE.Vector3(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255))])); // each hero's colour when they charge
const LASER = '#ff2f4f';
/* When a country has several teams, each wears its own colour, the one in its name. */
const colours = f => { const [, a, b] = FLAGS[f.flag], t = TEAM_COLOURS[f.tag]; if (!t) return f.team && world?.tour && homeOf(f.flag, world.f[0].flag) ? [b, a] : [a, b]; return [t, teamNames(f.flag)[1] === f.tag ? a : b]; };
const isPrize = k => LANDS.some(l => SETS[l]?.prize.key === k), prizesOf = l => l.some(q => isPrize(q.prize)) ? 'prizes' : [];
function makeFighter(f, isMe) {
  const [c1, c2] = colours(f), rig = new Rig(f.look, c1, c2, flagImg[f.flag], f.boss || isBoss(f.look) ? { cape: false } : f.fit !== undefined || f.cape ? { cape: !!f.cape, fit: f.fit || '' } : isMe || f.id === 0 && made(f.look) ? career.dress(f.look) : { cape: f.champion, fit: f.team && tower ? SHOWS[placeNow]?.wear : '' }); if (f.champ && !isMe) ({ gi: blackBelt, guard: captain, flight: commander })[rig.fit]?.(rig.mat.uniforms.pal.value); rig.blades = { laser: laserSword }; rig.plain = isBoss(f.look) && !f.boss; const back = isBoss(f.look) ? '' : isMe ? career.wallet.back : isPrize(f.prize) ? f.prize : ''; if (back && wearPrize) wearPrize(rig, back); else if (back && !isMe) need(['prizes']).then(() => { if (!rig.brolly && M.some(v => v.rig === rig)) wearPrize(rig, back); }, () => {}); /* a friend's prize goes on as soon as it is here */ scene.add(rig.root, rig.capeMesh);
  const ring = mesh(RING, new THREE.MeshBasicMaterial({ color: isMe ? '#ffffff' : '#ff3b30', transparent: true, opacity: isMe ? .95 : .6, depthWrite: false })); ring.rotation.x = -PI / 2; ring.renderOrder = 2;
  const bubble = mesh(SPH, bubbleMat('#35a4ff')), wall = mesh(SPH, bubbleMat(isMe ? '#4fd0ff' : '#ff6a5a')), aura = mesh(CARD, auraMat()), heat = mesh(CARD, auraMat()); aura.frustumCulled = heat.frustumCulled = false; wall.material.uniforms.front.value = 1; heat.material.uniforms.c.value.set(1, .22, .12); for (const o of [bubble, wall, aura, heat]) { o.renderOrder = 3; o.visible = false; }
  return { rig, root: rig.root, ring, bubble, wall, aura, heat, yaw: f.yaw, px: f.x, py: f.y, pz: f.z, x: f.x, y: f.y, z: f.z, hold: 0, catch: 0, flash: 0, smoke: 0, wallK: 0 };
}
const unmake = v => { v.rig.brolly?.mat.dispose(); scene.remove(v.root, v.rig.capeMesh, v.ring, v.bubble, v.wall, v.aura, v.heat); v.rig.dispose(); for (const o of [v.ring, v.bubble, v.wall, v.aura, v.heat]) o.material.dispose(); };
/* Fighters far away, or beyond the nearest few, are one shared simple figure in their country's colour. */
const FAR = 24, crowdFig = (() => {
  const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), tube = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n), top = [[tube(.27, .20, .62, 8), '#ffffff', [0, 1.22, 0], [0, 0, 0], [1, 1, .7]]], rest = [[ball(.20), '#c08a66', [0, 1.72, .02]], [ball(.27), '#2c2540', [0, 1.84, -.05], [0, 0, 0], [1, .9, 1]], [tube(.21, .2, .16, 8), '#262733', [0, .90, 0], [0, 0, 0], [1, 1, .75]]];
  for (const q of [-1, 1]) { top.push([tube(.085, .075, .55), '#ffffff', [q * .33, 1.18, .04], [-.25, 0, q * .28]]); rest.push([tube(.12, .09, .82), '#343a4e', [q * .15, .42, 0], [0, 0, q * .06]], [ball(.085, 0), '#c08a66', [q * .41, .92, .11]], [new THREE.BoxGeometry(.17, .12, .32), '#14151c', [q * .17, .07, .05]]); }
  const a = merge(top), b = merge(rest), ink = merge([...top, ...rest].map(([g]) => [g, '#17131f'])), P = ink.attributes.position, Q = ink.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + Q.getX(i) * .035, P.getY(i) + Q.getY(i) * .035, P.getZ(i) + Q.getZ(i) * .035);
  const blob = new THREE.CircleGeometry(.52, 24); blob.rotateX(-PI / 2); const make = (g, m) => { const o = new THREE.InstancedMesh(g, m, FAR); o.frustumCulled = false; o.count = 0; scene.add(o); return o; };
  return { top: make(a, toonMat({ vertexColors: true })), rest: make(b, toonMat({ vertexColors: true })), ink: make(ink, new THREE.MeshBasicMaterial({ color: '#17131f', side: THREE.BackSide })), blob: make(blob, new THREE.MeshBasicMaterial({ color: '#1c1838', transparent: true, opacity: .34, depthWrite: false })) };
})(), FM = new THREE.Matrix4(), FQ = new THREE.Quaternion(), FE = new THREE.Euler(0, 0, 0, 'YXZ'), FP = new THREE.Vector3(), FS = new THREE.Vector3(1, 1, 1), FC = new THREE.Color(); let farN = 0, blobN = 0;
/* Standing with your toes over the edge: arms windmill, one leg kicks out, then you catch your balance. Looks only: any move cuts it short. */
const TEETER = { near: .95, away: 1.5, time: 1.75, again: 5 };
function teeter(v, f, dt) {
  const still = f.st === 'free' && f.grounded && !f.move && !f.wind && !world.over && !idle() && hypot(f.vx, f.vz) < 1.2; let q = v.tee; if (!still) { v.tee = null; if (!q || q.t > .5) return null; v.teeAt = 0; return null; }
  if (q) { q.t += dt; if (q.t < TEETER.time) { if (!q.dust && q.t > .22) { q.dust = 1; fx.puff(v.x + sin(q.dir) * .5, v.y + .02, v.z + cos(q.dir) * .5, { n: 5, c: DUST, s: .09, sp: 1.6, up: -2.2, life: .55, dir: q.dir }); } return q; } v.tee = null; v.teeAt = clock + TEETER.again; return null; }
  const I = S.isleAt(world, f.x, f.z, f.y), m = S.margin(I, f.x, f.z); if (m > TEETER.away) v.teeAt = 0; if (m > TEETER.near || m < 0 || abs(f.y - I.y) > .3 || clock < (v.teeAt || 0)) return null;
  const [nx, nz] = S.inland(I, f.x, f.z); q = v.tee = { t: 0, m: clamp(m - .15, 0, .6) / 1.2, dir: Math.atan2(-nx, -nz) }; return q;
}
function blob(x, y, z) { const g = S.groundAt(world, x, z, y + .2); if (g === null || blobN >= FAR) return; const h = max(0, y - g); FM.compose(FP.set(x, g + .035, z), FQ.identity(), FS.setScalar(max(.4, 1 - h * .12))); crowdFig.blob.setMatrixAt(blobN++, FM); }
function drawFar(v, f) {
  const run = f.grounded && hypot(f.vx, f.vz) > 2, air = !f.grounded, spin = f.st === 'stun' && air ? clock * 9 : 0; FE.set((run ? .3 : air ? .2 : 0) + spin, v.yaw, run ? sin(clock * 14 + f.id) * .10 : 0); FM.compose(FP.set(v.x, v.y + (run ? abs(sin(clock * 14 + f.id)) * .10 : 0), v.z), FQ.setFromEuler(FE), FS.setScalar(1));
  for (const o of [crowdFig.top, crowdFig.rest, crowdFig.ink]) o.setMatrixAt(farN, FM); crowdFig.top.setColorAt(farN, FC.set(colours(f)[0])); farN++;
}
/* The nearest eight get the full model. */
/* Where you would land from up high: a ring under you, gold over an island, red over the drop. */
const landing = new THREE.Mesh(merge([[new THREE.TorusGeometry(1, .11, 4, 40), '#ffffff', [0, 0, 0], [PI / 2, 0, 0]], [new THREE.CylinderGeometry(.16, .16, .03, 20), '#ffffff']]), new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthTest: false, fog: false })); landing.visible = false; landing.renderOrder = 9; landing.frustumCulled = false; scene.add(landing);
function drawLanding() { const f = world.f[eye], h = f.sky && !f.grounded && f.st !== 'dead' && mode === 'play' ? S.skyH(world, f) : 0; landing.visible = h > 5 && f.vy < 12; if (!landing.visible) return; const v = M[eye], g = S.groundAt(world, v.x, v.z, v.y); landing.position.set(v.x, (g ?? 0) + .08, v.z); landing.scale.setScalar(clamp(.9 + h * .03, 1, 3.6)); landing.material.color.set(g === null ? '#ff3b4a' : '#ffd21f'); }
function sortFighters() { const o = []; world.f.forEach((f, i) => { const v = M[i]; if (f.st !== 'dead') o.push([(falling.on ? hypot(v.px - camP.x, v.py - camP.y, v.pz - camP.z) : hypot(f.x - camP.x, f.z - camP.z)) - (v.near ? 1.5 : 0) - (i === eye ? 99 : 0), v]); v.near = false; }); o.sort((a, b) => a[0] - b[0]); o.forEach(([d, v], i) => { v.near = i < 8 && d < 22; v.rank = i; }); farN = blobN = 0; }
function crowdDone() { drawLanding(); for (const k of ['top', 'rest', 'ink']) { crowdFig[k].count = farN; crowdFig[k].instanceMatrix.needsUpdate = true; } if (crowdFig.top.instanceColor) crowdFig.top.instanceColor.needsUpdate = true; crowdFig.blob.count = blobN; crowdFig.blob.instanceMatrix.needsUpdate = true; }
const SMOKE = ['#ffffff', '#eaf4ff', '#d5e8ff'], FIRE = ['#ffffff', '#ffd76a', '#ff9a3d', '#8a7f96'];
function pose(v, f, dt, alpha) {
  const aside = meeting && meeting !== f, gone = f.st === 'dead' || !v.near || mode === 'maker' || aside, shown = !gone; v.root.visible = v.ring.visible = shown; v.rig.capeMesh.visible = shown && !!v.rig.caped; if (cheerT || meeting || f.plunge === 1 || f.plunge === 2) v.ring.visible = false; if (gone) { v.bubble.visible = v.wall.visible = v.aura.visible = v.heat.visible = false; v.hold = 0; if (f.st === 'dead' || mode === 'maker' || aside) return; v.x = lerp(v.px, f.x, alpha); v.y = lerp(v.py, f.y, alpha); v.z = lerp(v.pz, f.z, alpha); v.yaw = f.yaw; v.sleep = 1; drawFar(v, f); blob(v.x, v.y, v.z); return; }
  if (v.sleep) { v.sleep = 0; v.rig.capeFresh = 1; v.rig.sim.forEach(c => c.fresh = 1); }
  let x = lerp(v.px, f.x, alpha), y = lerp(v.py, f.y, alpha), z = lerp(v.pz, f.z, alpha), jx = 0, jz = 0, adt = dt;
  v.rig.held = v.hold > 0; if (v.hold > 0) { v.hold -= dt; v.catch = .07; adt = 0; if (!calm && f.st === 'stun') { jx = (random() - .5) * .07; jz = (random() - .5) * .07; } }
  else { if (f.iceT > 0) adt = 0; if (v.catch > 0) { const k = min(1, dt / v.catch); v.catch -= dt; x = lerp(v.x, x, k); y = lerp(v.y, y, k); z = lerp(v.z, z, k); } v.x = x; v.y = y; v.z = z; }
  v.yaw += S.wrap(f.yaw - v.yaw) * ease(28, dt); if (f.grounded && f.st === 'free' && !idle() && mode === 'play') { v.stride = (v.stride || 0) + hypot(f.vx, f.vz) * dt; if (v.stride > 2.3) { v.stride = 0; snd('step', f.id === 0 ? .8 : .4, v); } } rigRules.atk = T.atk; const rig = v.rig, away = hypot(v.x - camP.x, v.y - camP.y, v.z - camP.z); if (away > nearBy) v.far = 1; else if (away < nearBy - .7) v.far = 0; rig.far(!!v.far || v.rank > 1); if (f.id !== eye && away < (falling.on ? 4.2 : 2.5) && !cheerT) v.root.visible = v.rig.capeMesh.visible = false;  const tee = teeter(v, f, adt); rig.update(f, adt, { edge: tee && { t: tee.t / TEETER.time, s: tee.t, m: tee.m, a: S.wrap(tee.dir - v.yaw) }, rules: rigRules, clock, win: cheerT || view || meeting ? f.cheer || 0 : world.over && world.winner === f.team && f.grounded ? 1 : 0, x: v.x + jx, y: v.y, z: v.z + jz, yaw: v.yaw, calm }); rig.brolly?.tick(!!f.glide, adt, clock, calm);
  const u = rig.mat.uniforms, safe = !meeting && f.inv > .1 && !['dodge', 'climb', 'stun', 'down'].includes(f.st) && f.inv <= S.RULES.spawnInv && f.hurtT <= 0; v.flash = max(0, v.flash - dt); u.flash.value = v.flash > 0 ? .55 : safe ? (calm ? .3 : .28 + .16 * sin(clock * 2 * PI * 1.5)) : 0;
  const full = f.gauge >= 100 || f.st === 'limit', pulse = calm ? .7 : .65 + .35 * sin(clock * 2 * PI * 1.4); u.glow.value = max((rig.glow || 0) * (world?.ten && f.kind === 'limit' ? .42 : 1), full ? .16 * pulse : 0); if (rig.weapon?.mat) rig.weapon.mat.uniforms.glow.value = max((rig.glow || 0) * 1.4, f.surgeT > 0 ? .55 : 0); if (rig.weapon?.mat) { const worn = f.weapon !== 'none' && f.uses <= S.RULES.worn && f.surgeT <= 0, u = rig.weapon.mat.uniforms; if (worn) u.glow.value = max(u.glow.value, calm ? .4 : .32 + .32 * sin(clock * 2 * PI * 1.4)); u.glowC.value.copy(f.surgeT > 0 ? RED : worn ? WORN : GOLD); } // about to break
  if (f.glow && !full) { u.glow.value = .3 + .35 * pulse; u.glowC.value.copy(GOLD); } v.aura.visible = full && !(world.ten && f.st === 'limit'); if (full) { v.aura.position.set(v.x, v.y + .75, v.z); v.aura.material.uniforms.t.value = calm ? 1 : clock; v.aura.material.uniforms.p.value = pulse; }
  const chg = f.st === 'charge' ? min(1, f.ct / S.RULES.charge.full) : 0, ec = ENERGY[kin(f.look)]; u.glowC.value.copy(chg || f.kind === 'max' && f.st === 'attack' ? ENERGY_C[kin(f.look)] : GOLD); if (chg && rig.weapon?.mat) rig.weapon.mat.uniforms.glowC.value.copy(ENERGY_C[kin(f.look)]);
  const stored = f.store / 100; if (stored > 0 && !chg) { if (stored >= 1) { u.glow.value = max(u.glow.value, .22 + .24 * pulse); u.glowC.value.copy(STORE_C); if (adt && (v.st = (v.st || 0) - dt) <= 0) { v.st = .5; fx.ring(v.x, v.y + .08, v.z, 1.5, STORE, .4); } } else if (f.st === 'guard' && adt && (v.st = (v.st || 0) - dt) <= 0) { v.st = .16 - .1 * stored; fx.gather(v.x, v.y + 1.15, v.z, stored, STORE); } }
  if (chg && adt) { v.gath = (v.gath || 0) + dt * (18 + 44 * chg); while (v.gath > 1) { v.gath--; fx.gather(v.x, v.y + 1.15, v.z, chg, ec); } if ((v.swirl = (v.swirl || 0) - dt) <= 0) { v.swirl = .5; fx.ring(v.x, v.y + .08, v.z, .9 + chg * .9, ec, .28); if (f.full) fx.whirl(v.x, v.y, v.z, .75, 1.15, 2.1, ec, .5); if (random() < chg) fx.puff(v.x, v.y + .1, v.z, { n: 3, c: DUST, s: .16, sp: 3.4, up: 1.4, life: .35 }); } }
  v.heat.visible = (f.surgeT > 0 || chg > .25) && !full; v.heat.material.uniforms.c.value.copy(chg ? ENERGY_C[kin(f.look)] : RED); if (v.heat.visible) { v.heat.position.set(v.x, v.y + .75, v.z); v.heat.material.uniforms.t.value = calm ? 1 : clock; v.heat.material.uniforms.p.value = chg ? .25 + .6 * chg : .4; }
  if (world.orbs) elemental(f, v, adt || f.iceT > 0 && dt); wear(v, f); if (f.quickT > 0 && adt && f.grounded && hypot(f.vx, f.vz) > 3 && (v.qk = (v.qk || 0) - dt) <= 0) { v.qk = .045; fx.puff(v.x, v.y + .12, v.z, { n: 1, c: ['#35e06a', '#b8ffcb'], s: .17, sp: 1, up: .7, life: .45, dir: f.yaw + PI }); fx.spark(v.x + (random() - .5) * .5, v.y + .3 + random() * 1.3, v.z + (random() - .5) * .5, { n: 1, c: '#7dffa6', sp: 1.5, len: .5, w: .05, dir: f.yaw + PI, spread: .1, life: .22 }); }
  v.bubble.visible = f.shieldT > 0; if (v.bubble.visible) { v.bubble.position.set(v.x, v.y + 1.1, v.z); v.bubble.scale.setScalar(1.42); v.bubble.material.uniforms.a.value = .55 + .45 * f.shield / S.RULES.shield; v.bubble.material.uniforms.t.value = clock; }
  v.wallK = lerp(v.wallK, f.st === 'guard' ? 1 : 0, ease(30, dt)); v.wall.visible = v.wallK > .05; if (v.wall.visible) { v.wall.position.set(v.x, v.y + 1.1, v.z); v.wall.rotation.y = v.yaw; v.wall.scale.setScalar((.8 + .55 * f.guard / S.RULES.guardMax) * v.wallK); v.wall.material.uniforms.t.value = clock; v.wall.material.uniforms.a.value = v.wallK; }
  const sp = hypot(f.vx, f.vy, f.vz); if (f.bowlT > world.t && f.bowlBy === 0 && sp > 5 && adt) fx.spark(v.x, v.y + 1, v.z, { n: 2, c: ['#ffd21f', '#fff3b8'], sp: 2.5, len: .4, w: .09, dir: atan2(f.vx, f.vz) + PI, spread: .4, life: .28 }); if (f.st === 'stun' && !f.grounded && sp > 6 && v.hold <= 0) { v.smoke -= dt; while (v.smoke <= 0) { v.smoke += 1 / (f.spin ? 26 : 48); const hot = (sp > 17 || f.spin) && random() < .5; if (f.spin && random() < .5) fx.spark(v.x, v.y + 1, v.z, { n: 1, c: v.trailC || '#ffd84a', sp: 3, len: .12, w: .09, life: .4 }); fx.puff(v.x - f.vx * random() * .02, v.y + 1 - f.vy * random() * .02, v.z - f.vz * random() * .02, { c: hot ? FIRE : SMOKE, s: f.spin ? .17 : .2 + min(.26, sp * .013), sp: .8, up: .6, life: .5, grow: .7 }); } } else v.smoke = 0;
  if (adt && f.sky && !f.grounded && abs(f.vy) > 24 && (v.jet = (v.jet || 0) - dt) <= 0) { v.jet = .028; const c = tower ? '#9b5cff' : '#ff62ac'; fx.puff(v.x, v.y + (f.vy > 0 ? .1 : 1.8), v.z, { n: 2, c: ['#ffffff', c], s: .3, sp: 1.2, up: 0, life: .6, grow: 1 }); if (v.near && !calm) fx.spark(v.x + (random() - .5) * 5, v.y + (f.vy > 0 ? 5 : -5), v.z + (random() - .5) * 5, { n: 1, c: '#ffffff', sp: f.vy > 0 ? 22 : 14, len: .1, w: .022, up: f.vy > 0 ? -9 : 9, spread: .1, life: .3 }); }
  if (adt && f.glide && (v.gl = (v.gl || 0) - dt) <= 0) { v.gl = .07; const c = cos(f.yaw) * .74, s = sin(f.yaw) * .74; for (const q of [-1, 1]) fx.puff(v.x + c * q, v.y + 1.75, v.z - s * q, { n: 1, c: ['#ffffff', '#dff3ff'], s: f.sky ? .08 : .15, sp: .3, up: .5, life: .42, grow: .7 }); }
  if (adt && rig.foots) fx.puff(v.x, v.y + .08, v.z, { n: 2, c: DUST, s: .11, sp: 1.2, up: .8, life: .28, dir: f.yaw + PI });
  if (world.ten) tenTick(f, v, dt, adt); if (rig.cue === 1 && f.st === 'limit') { rig.cue = 2; tenSwing(f, v); }
  rollTrail(f, v); if (rig.cue === 1) { rig.cue = 2; if (f.st === 'attack' && f.move && f.blade) laserSwing(f, v); else if (f.st === 'attack' && f.move && f.weapon === 'none' && bladed(moveFor(f))) edgeFx(f, v, moveFor(f)); else if (f.st === 'attack' && f.move) handsFx(f, v, moveFor(f), f.surgeT > 0 ? '#ff5a36' : ENERGY[kin(f.look)]); }
  if (rig.active && f.weapon !== 'none' && f.surgeT > 0) { const p = rig.toWorld(V3.copy(rig.hand.R), V3); fx.spark(p.x, p.y, p.z, { n: 1, c: '#ff5a36', sp: 3 }); }
  blob(v.x, v.y, v.z); const g = S.groundAt(world, v.x, v.z, v.y + .2), over = g === null, air = !f.grounded; v.ring.position.set(v.x, (over ? S.isleAt(world, v.x, v.z, v.y).y : g) + .05, v.z); v.ring.scale.setScalar(air ? 1.35 : 1); if (v.me) v.ring.material.color.set(over ? '#ff3b30' : air ? '#ffd21f' : '#ffffff'); else v.ring.material.opacity = air ? .9 : .5; if (!v.root.visible || f.pit || f.st === 'zip') v.ring.visible = false;
}
const RED = rgb('#ff4326'), STORE_C = rgb('#7fdcff'), GOLD = rgb('#ffd84a'), WORN = rgb('#ff7a5c'), DUST = ['#fff6e2', '#ecdcb8'], V3 = new THREE.Vector3();

/* ---------- portraits: the drawn ones, or if a picture can't load, a photograph of the real model ---------- */
const faceShots = {};
const stamp = (x, look, flag, to, close, sx, sy, s) => { const c = portrait(look, flag); if (c.width === 192) x.drawImage(c, sx, sy, s, s, ...to); else { const q = close ? c.width * .8 : c.width; x.drawImage(c, (c.width - q) / 2, (c.width - q) * .72, q, q, ...to); } }; // `close` crops tighter, for the smallest badges
function portrait(look, flag, bust, fit) { // `bust`: larger, from the waist up, always the real model
  const drawn = !bust && drawnFace(look, FLAGS[flag][1], FLAGS[flag][2]); if (drawn) return drawn;
  const key = look + flag; if (!bust && faceShots[key]) return faceShots[key]; const N = bust ? 512 : 192, rt = new THREE.WebGLRenderTarget(N, N, { samples: SAFE > 1 ? 0 : 4 }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, 1, .1, 20), [, c1, c2] = FLAGS[flag], r = new Rig(look, c1, c2, flagImg[flag], { fit: fit !== undefined ? fit : made(look) && !hasFit('starter', look) ? career.dress(look).fit : '' }), px = new Uint8Array(N * N * 4), cv = document.createElement('canvas'), x = cv.getContext('2d'), old = gl.getClearAlpha();
  s.add(r.root); for (let i = bust ? 60 : 1; i--;) r.update({ st: 'free', weapon: 'none', vx: 0, vy: 0, vz: 0, grounded: true, id: 0, t: 0, stun: 0, inv: 0 }, 1 / 60, { rules: rigRules, clock: 1, x: 0, y: 0, z: 0, yaw: .55, calm: true }); r.mat.uniforms.faceAt.value.set(1, 1); const z = sizeOf(look); if (z !== 1) { c.position.set(0, 1.98 * z, 3.4); c.lookAt(0, 1.86 * z, 0); } else c.position.set(0, 2.0, made(look) ? 2.5 : look === 'tarn' ? 3.1 : 2.75); if (z === 1) c.lookAt(look === 'tarn' ? .02 : 0, made(look) ? 1.74 : look === 'tarn' ? 1.96 : 1.88, 0); if (bust) { c.position.set(0, 1.62, 3.1); c.lookAt(0, 1.52, 0); } gl.setRenderTarget(rt); gl.setClearAlpha(0); gl.clear(); gl.render(s, c); gl.readRenderTargetPixels(rt, 0, 0, N, N, px); gl.setRenderTarget(null); gl.setClearAlpha(old);
  cv.width = cv.height = N; const im = x.createImageData(N, N); for (let i = 0; i < N; i++) im.data.set(px.subarray((N - 1 - i) * N * 4, (N - i) * N * 4), i * N * 4); x.putImageData(im, 0, 0); rt.dispose(); r.dispose(); return bust ? cv : faceShots[key] = cv;
}

/* ---------- weapons and power-ups lying on the island ---------- */
const cut = (d, ...polys) => new THREE.ExtrudeGeometry(polys.map(q => new THREE.Shape(q.map(([x, y]) => new THREE.Vector2(x, y)))), { depth: d, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 1 }).translate(0, 0, -d / 2), flipX = q => q.map(([x, y]) => [-x, y]).reverse();
const FEATHERS = [[0, -.12], [.12, -.30], [.22, -.36], [.25, -.20], [.38, -.30], [.46, -.30], [.44, -.12], [.60, -.16], [.67, -.12], [.61, .06], [.77, .08], [.81, .14], [.72, .26], [.86, .36], [.87, .46], [.72, .54], [.50, .50], [.26, .32], [0, .12]];
const WING = [FEATHERS, flipX(FEATHERS)].map(q => cut(.03, q)), wingMat = toonMat({ color: '#ffffff', emissive: '#c4a4ff', emissiveIntensity: .28, side: THREE.DoubleSide });
/* Small wings on the back show everyone that this fighter has one fall forgiven. */
function wear(v, f) {
  if (!f.wings) { if (v.wings) v.wings.visible = false; return; }
  if (!v.wings) { v.wings = new THREE.Group(); for (const s of [0, 1]) { const m = mesh(WING[s], wingMat, s ? -.09 : .09, 0, 0, v.wings, true); m.scale.setScalar(.62); } v.rig.root.add(v.wings); }
  const c = V3.copy(v.rig.p.chest), up = calm ? 0 : sin(clock * 3 + f.id) * .16; v.wings.visible = true; v.wings.position.set(c.x, c.y + .16, c.z - .34); v.wings.children.forEach((m, s) => m.rotation.y = (s ? -1 : 1) * (.42 + up));
}
/* Coming back on your wings: feathers, a pillar of light and a big sweep. */
function wingsUp(e, v) {
  const c = POWER.wings; for (let k = 0; k < 4; k++) fx.puff(e.x, e.y + k * .8, e.z, { n: 6, c: ['#ffffff', '#e9dcff'], s: .3, sp: 5, up: 4, life: .7, grow: .9 }); fx.spark(e.x, e.y + 1, e.z, { n: 26, c: ['#ffffff', c], sp: 11, dir: 0, up: 2.6, len: .3, w: .1, life: .7 }); fx.ring(e.x, e.y + 1, e.z, 3.4, c, .45); fx.star(e.x, e.y + 1.4, e.z, 1.7, c, .16, 13);
}
/* The power-up pictures: one sheet, four across and three down. The arena shows them on cards; the slot, the Attack button and the timers use the same sheet. */
const PICS = ['ask', 'fire', 'ice', 'bolt', 'shield', 'limit', 'surge', 'quick', 'repair', 'wings', 'rally', 'orb'], picTex = new THREE.Texture(), picMat = new THREE.MeshBasicMaterial({ map: picTex, transparent: true, alphaTest: .3, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, visible: false }); picTex.colorSpace = THREE.SRGBColorSpace; picTex.anisotropy = 4;
pack('powers', 120, () => image('art/powers.webp').then(i => { picTex.image = i; picTex.needsUpdate = picMat.visible = true; pictures(i.src); }));
const CARDS = {}, card3 = k => CARDS[k] ||= (() => { const g = new THREE.PlaneGeometry(1, 1), i = PICS.indexOf(k), U = g.attributes.uv, x = i % 4, y = 2 - (i / 4 | 0); for (let q = 0; q < 4; q++) U.setXY(q, (x + U.getX(q)) / 4, (y + U.getY(q)) / 3); return g; })();
/* A mystery orb: clear violet glass with a solid gold question mark standing inside it. */
const ASK = (g, d, b) => { // the mark is a thick line with square ends, cut out of a slab; g makes it that much fatter all round, for the ink line
  const C = [], L = [], R = [], w = .074 + g; for (let a = 188; a >= -48; a -= 14.75) C.push([.205 * cos(a * PI / 180), .195 + .195 * sin(a * PI / 180)]); C[0][1] -= g; C.push([.075, 0], [.022, -.055], [0, -.115], [0, -.185 - g]);
  C.forEach(([x, y], i) => { const a = C[max(0, i - 1)], b = C[min(C.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy); L.push([x - dy / l * w, y + dx / l * w]); R.push([x + dy / l * w, y - dx / l * w]); });
  const m = .085 + g, one = q => { const h = new THREE.ExtrudeGeometry(new THREE.Shape(q.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2 }); return h.translate(0, .03, -d / 2); };
  return [one([...L, ...R.reverse()]), one([[-m, -.42 - g], [m, -.42 - g], [m, -.265 + g], [-m, -.265 + g]])];
}, ASKG = ASK(0, .15, .016), ASKI = ASK(.045, .235, 0), ORBC = '#a65cff', GILT = [new THREE.MeshBasicMaterial({ color: '#d3b266', fog: false, transparent: true }), new THREE.MeshBasicMaterial({ color: '#94733a', fog: false, transparent: true })], INKED = new THREE.MeshBasicMaterial({ color: '#4b3524', side: THREE.BackSide, fog: false, transparent: true });
/* The glass runs through every colour of the rainbow, like a full Limit Break bar [owner, Dec 29, 2026]. The colours slide, about one turn in two seconds, and stay equally bright, so nothing flashes. The colours are muted on purpose [owner: "somewhat dull"]. */
const RAIN = { value: .72 }, rainbow = (k = 0) => new THREE.Color().setHSL((RAIN.value + k) % 1, .38, .64), GLASS = 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const glass = (side, frag) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { t: RAIN }, vertexShader: GLASS, fragmentShader: 'varying vec3 n; uniform float t; vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); } void main(){ vec3 q = normalize(n); float r = length(q.xy); vec3 c = hue(t + q.y * .30 + q.x * .16); c = mix(vec3(dot(c, vec3(.3, .59, .11)) * .5 + .28), c, .46) * .90; ' + frag + ' }' });
const BACKG = glass(THREE.BackSide, 'c = mix(c, vec3(.20, .06, .46), .42); c = mix(c, vec3(1., .93, .70), .62 * (1. - smoothstep(.10, .60, r))); gl_FragColor = vec4(c, mix(.40, .66, smoothstep(.3, .95, r)));');
/* flat highlights, like the picture: a big one up on the left, a dot under it, a soft one low on the right */
const FRONTG = glass(THREE.FrontSide, `float rim = smoothstep(.70, .97, r); vec4 o = vec4(mix(mix(c, vec3(1.), .30), c * .72, smoothstep(.86, .97, r)), .04 + .86 * rim); vec2 a = q.xy - vec2(-.50, .56); a = vec2(a.x * .72 + a.y * .70, a.y * .72 - a.x * .70); if (length(a * vec2(1., 2.1)) < .24) o = vec4(1., 1., 1., .95); if (length(q.xy - vec2(-.72, .24)) < .062) o = vec4(1., 1., 1., .9);
  vec2 b = q.xy - vec2(.52, -.58); b = vec2(b.x * .75 + b.y * .66, b.y * .75 - b.x * .66); if (length(b * vec2(1., 2.8)) < .25) o = vec4(1., 1., 1., .55); gl_FragColor = o;`);
function orbMesh(p) {
  const at = (g, m, k, o, sh) => { const q = mesh(g, m, 0, .1, 0, p, sh); q.scale.setScalar(k); q.renderOrder = o; return q; }; at(SPH, BACKG, .82, 1); for (const g of ASKI) at(g, INKED, .94, 2); for (const g of ASKG) at(g, GILT, .94, 2.5, true); at(SPH, FRONTG, .82, 3);
}
const DIAL = new THREE.RingGeometry(.92, 1.12, 40), dial = new THREE.Mesh(DIAL, new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .95, depthWrite: false, side: THREE.DoubleSide })); dial.rotation.x = -PI / 2; dial.visible = false; scene.add(dial); // fills while you stand on a weapon to swap
const itemMesh = new Map(), POWER = { limit: '#ff5f8f', shield: '#38a9ff', surge: '#ff4326', quick: '#35e06a', repair: '#ff9fd6', wings: '#c4a4ff', rally: '#ffa52e' }, COLUMN = new THREE.CylinderGeometry(.34, .5, 5, 20, 1, true), SPOT = new THREE.RingGeometry(.65, .85, 32);
function items(dt) {
  if (!calm) RAIN.value = (clock * .5) % 1; const live = new Set(); for (const i of world.items) {
    live.add(i.id); let g = itemMesh.get(i.id); if (mode === 'maker') { if (g) g.visible = false; continue; } if (g) g.visible = true;
    if (!g) { g = new THREE.Group(); g.position.set(i.x, i.y, i.z); const c = i.type === 'orb' ? ORBC : i.type === 'power' ? POWER[i.kind] : '#fff1b8'; g.beam = mesh(COLUMN, beamMat(c), 0, 2.5, 0, g); const r = mesh(SPOT, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, depthWrite: false }), 0, .06, 0, g); r.rotation.x = -PI / 2;
      const p = new THREE.Group(); p.position.y = .85; g.add(p); if (i.type === 'weapon') { const w = weaponMesh(i.kind, '#e0383c'); w.rotation.x = -1.05; w.scale.setScalar(1.15); w.position.set(0, -.55, -.3); p.add(w); } else if (i.type === 'orb') orbMesh(p); else { const q = mesh(card3(i.kind), picMat, 0, .1, 0, p, true); q.scale.setScalar(1.14); q.renderOrder = 2; const b = mesh(SPH, bubbleMat(c), 0, .1, 0, p); b.renderOrder = 3; b.scale.setScalar(.80); b.material.uniforms.a.value = .4; }
      g.p = p; g.r = r; scene.add(g); itemMesh.set(i.id, g); }
    g.p.visible = g.r.visible = hypot(i.x - camP.x, i.z - camP.z) < 24; const w = max(0, i.wait); if (i.type === 'orb') { const c = rainbow(.1); g.r.material.color.copy(c); g.beam.material.uniforms?.c?.value.set(c.r, c.g, c.b); } if (i.type !== 'weapon') g.p.rotation.y = atan2(cam.position.x - i.x, cam.position.z - i.z) + (calm ? 0 : sin(clock * 1.8 + i.id) * (i.type === 'orb' ? .45 : .30)); else g.p.rotation.y += dt * 2;
    g.p.position.y = .85 + (i.rise ? -w * .9 : w * 6) + (w ? 0 : sin(clock * 3 + i.id) * .1); g.r.scale.setScalar(1 + w * .35);
    if (i.life) { // knocked loose or left behind: it arcs through the air, then pulses gently before it goes
      const k = i.fly ? w / i.fly : 0, [x, y, z] = i.from, end = min(1, i.life / .35), last = i.life < 3 && !calm ? .86 + .14 * cos(i.life * 2 * PI * 1.5) : 1; g.p.scale.setScalar(max(.01, end * last)); g.r.visible = g.beam.visible = !w && g.r.visible;
      g.p.position.set((x - i.x) * k, w ? .85 + (y - i.y - .85) * k + 4 * k * (1 - k) * (i.back === undefined ? .7 : 1.9) : g.p.position.y, (z - i.z) * k); g.p.rotation.x = w && !calm ? k * PI * 4 : 0;
      if (w && i.back !== undefined && dt) fx.spark(g.position.x + g.p.position.x, g.position.y + g.p.position.y, g.position.z + g.p.position.z, { n: 1, c: '#ffe27a', sp: 2, len: .1, w: .07, life: .3 });
      if (!w && !g.down) { g.down = 1; fx.puff(i.x, i.y + .1, i.z, { n: 6, c: DUST, s: .18, sp: 3.5, up: 1, life: .35 }); fx.ring(i.x, i.y + .08, i.z, 1.3, '#ffe27a', .3); }
    }
  }
  const me = world.f[0], on = me.swapT > .06 && world.items.find(i => i.id === me.swapId); dial.visible = !!on; if (on) { dial.position.set(on.x, on.y + .08, on.z); DIAL.setDrawRange(0, 6 * ceil(40 * min(1, me.swapT / S.RULES.swap))); }
  for (const [id, g] of itemMesh) if (!live.has(id)) { scene.remove(g); itemMesh.delete(id); }
}

/* ---------- mystery orbs: the slot, the shots, and burning, frozen and shocked fighters ---------- */
const EL = { fire: ['#ff7a1a', '#ffd76a'], ice: ['#7fdcff', '#ffffff'], bolt: ['#a98bff', '#ffe23a'] }, SHARD = new THREE.OctahedronGeometry(1, 0), slot = new Slot($('hud'), calm);
const ICE = (() => { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .10 * sin(x * 9.1 + z * 5.3 + y * 3.7); P.setXYZ(i, x * .66 * k, y * 1.18 + 1.02, z * .60 * k); } g.computeVertexNormals(); return g; })(), ICEL = new THREE.EdgesGeometry(ICE, 14);
const orbIcon = f => f.shots > 0 ? f.el : '';
function throwFx(e, f, v, live) {
  const own = live && e.id === 0 ? 1 : .5, s = e.shot, [c, c2] = EL[e.kind], x = s.x, y = s.y, z = s.z; v.recast = .12; fx.ring(x, y, z, .95, c, .22, false, f.yaw, .16); fx.spark(x, y, z, { n: 9, c: [c, c2], sp: 9, dir: f.yaw, spread: .9, up: .3, life: .28 });
  if (e.kind === 'fire') { snd('burst', .55 * own, v, 1.7); snd('wind', .7 * own, v, 1.2); fx.fire(new THREE.SphereGeometry(1, 16, 10), 1.4, 0, { order: 6, tick: (m, k, t) => { m.visible = !s.dead; m.position.set(s.x, s.y, s.z); m.scale.setScalar(.40 * min(1, .4 + t * 8)); m.rotation.set(t * 5, t * 8, 0); } }); fx.shape(new THREE.SphereGeometry(1, 14, 8), 'float f = n(vec2(u.x * 12., u.y * 7. - k * 9.)); if (f < .42) discard; gl_FragColor = vec4(c, .55);', '#ff8a1a', 1.4, { order: 5, tick: m => { m.visible = !s.dead; m.position.set(s.x, s.y, s.z); m.scale.setScalar(.54); } }); }
  else if (e.kind === 'ice') { snd('break', .45 * own, v, 1.7); snd('wind', .6 * own, v, 1.5); const g = new THREE.Group(), m = toonMat({ color: '#bff0ff', emissive: '#57c8ff', emissiveIntensity: .55 }); for (const [a, b, q, w] of [[0, 0, .62, .17], [.17, -.10, .36, .10], [-.16, .09, .40, .11]]) { const o = new THREE.Mesh(SHARD.clone(), m); o.scale.set(w, w, q); o.position.set(a, b, -.1); g.add(o); } fx.add(g, 1.4, l => { g.visible = !s.dead; g.position.set(s.x, s.y, s.z); g.rotation.set(0, s.yaw, l.t * 9, 'YXZ'); }); }
  else { snd('zap', .8 * own, v, 1.35); s.arc = [x, y, z]; }
}
/* Trails behind whatever is in the air. */
function shotsFx(dt) {
  if (!world.orbs || !dt) return; for (const s of world.shots) { const [c, c2] = EL[s.kind]; if (s.kind === 'bolt') { const [x, y, z] = s.arc || [s.x, s.y, s.z]; if (hypot(x - s.x, z - s.z) > 1.1) { fx.arc(v3(x, y, z), v3(s.x, s.y, s.z), c, .19, .20, { fork: 1, rough: .30 }); s.arc = [s.x, s.y, s.z]; } continue; }
    if ((s.puff = (s.puff || 0) - dt) > 0) continue; s.puff = .025; if (s.kind === 'fire') fx.puff(s.x, s.y, s.z, { n: 2, c: [c2, c], s: .21, sp: 1, up: .6, life: .34 }); else { fx.puff(s.x, s.y, s.z, { n: 1, c: ['#ffffff', '#c9f1ff'], s: .13, sp: .7, up: .1, life: .32 }); fx.spark(s.x, s.y, s.z, { n: 1, c: [c, '#ffffff'], sp: 2, len: .08, w: .06, life: .3 }); } }
  const me = world.f[0], t = slot.tick(dt, view || mode === 'play' ? me.slot : '', me.slotT, S.ORB.spin); if (t === 1) snd('tick', .5, null, 1.1 + slot.at * .05); if (t === 2) snd('power', 1, null, 1.15);
}
function strikeFx(e, v, own) {
  const f = world.f[e.id], [c, c2] = EL[e.kind], x = e.x, y = e.y + .1, z = e.z, k = own ? 1 : .4; v.flash = .07; v.rig.squash = .2; v.pop = .6;
  if (e.kind === 'fire') { snd('burst', .8 * k, v, 1.35); fx.star(x, y, z, 1.25, '#ffb52e', .2, 13); fx.puff(x, y, z, { n: 14, c: ['#fff0a0', '#ffc02e', '#ff7a1a'], s: .26, sp: 5, up: 2.4, life: .5 }); fx.spark(x, y, z, { n: 16, c: ['#ffd84a', '#ff8a1f'], sp: 13, life: .35, w: .08 }); }
  else if (e.kind === 'ice') { snd('soak', k, v, 1.5); snd('break', (e.took ? .8 : .4) * k, v, 1.5); fx.star(x, y, z, 1.0, '#7fdcff', .18, 11); fx.spark(x, y, z, { n: 16, c: ['#ffffff', '#8fe3ff'], sp: 11, life: .38, w: .10, len: .05 }); fx.puff(x, y - .6, z, { n: 9, c: ['#ffffff', '#d5f4ff'], s: .26, sp: 3, up: .5, life: .6 }); if (e.took) fx.ring(x, e.y - .9, z, 1.7, '#bdeeff', .4); }
  else { snd('zap', k, v, 1); const a = e.from !== undefined ? M[e.from] : M[e.by], h = 1.25; fx.arc(v3(a.x, a.y + h, a.z), v3(x, y, z), c, .20, .30, { fork: 2, rough: .22 }); fx.star(x, y, z, 1.1, c2, .2, 11); fx.spark(x, y, z, { n: 14, c: [c, c2, '#ffffff'], sp: 13, life: .3 }); if (e.took) fx.sparkFloor(x, e.y - 1, z, 1.5, c, 3); }
  floats.push({ x, y: e.y + .8, z, dx: 34 + (floats.length % 3) * 20, t: 0, s: round(e.dmg) + '', c: e.id === 0 && !idle() ? '#ff5a4f' : c2, b: false }); if (e.id === 0 && panels[0]) panels[0].hit = .55; if (own) { v.hold = .05 * T.stop; if (!calm) shake = max(shake, .16 * T.shake); if (e.id === 0) navigator.vibrate?.(20); }
}
function orbEvent(e, f, v, live, mine) {
  if (e.type === 'orb') { const { x, y, z } = e.item, h = y + .95; snd('break', live && e.id === 0 ? .9 : .35, v, 1.25); snd('grab', live && e.id === 0 ? .8 : .3, v, 1.1); fx.ring(x, h, z, 1.7, ORBC, .32, false, camYaw, .14); fx.ring(x, y + .1, z, 1.9, '#ffe27a', .4); fx.spark(x, h, z, { n: 30, c: ['#ff5a5a', '#ffb02e', '#ffe84a', '#4be07a', '#4ab8ff', '#b06bff', '#ffffff'], sp: 11, up: .7, w: .09, life: .5 }); fx.puff(x, h, z, { n: 8, c: ['#ffffff', '#e3ccff'], s: .24, sp: 3.4, up: .8, life: .45 }); }
  else if (e.type === 'prize') { const c = EL[e.kind]?.[0] || (e.kind === 'shield' ? POWER.shield : '#ff5c9a'), c2 = EL[e.kind]?.[1] || '#ffffff'; fx.ring(v.x, v.y + .1, v.z, 2, c, .4); fx.spark(v.x, v.y + .8, v.z, { n: 18, c: [c, c2], sp: 6, dir: 0, up: 2.2, w: .09, life: .55 }); if (e.id) snd('power', .3, v, 1.15); }
  else if (e.type === 'cast') throwFx(e, f, v, live); else if (e.type === 'elem') strikeFx(e, v, mine);
  else if (e.type === 'fizzle') { const [c, c2] = EL[e.kind]; fx.puff(e.x, e.y, e.z, { n: 6, c: [c, c2], s: .18, sp: 2.4, up: .8, life: .35 }); fx.spark(e.x, e.y, e.z, { n: 7, c: [c, c2], sp: 6, life: .25 }); }
  else if (e.type === 'crack') { fx.spark(v.x, v.y + 1.2, v.z, { n: 6, c: ['#ffffff', '#8fe3ff'], sp: 6, w: .1, len: .04, life: .3 }); if (e.id === 0) snd('break', .5, v, 1.9); }
}
/* Tongues of fire climbing round whoever is burning: two skins, licking upwards, cut out in three flat colours. */
const FLAME = (o, w) => `vec2 p = vec2(u.x * ${w}., u.y * 2.6 - k * 13. + r * 7.); float f = n(p) * .68 + n(p * vec2(2., 1.7) + 4.) * .32, e = ${o} + u.y * .56 + .5 * (1. - smoothstep(0., .13, u.y)), q = f - e; if (q < 0.) discard; gl_FragColor = vec4(q > .17 ? vec3(1., .95, .62) : q > .075 ? vec3(1., .72, .12) : vec3(1., .33, .05), .93);`;
function flames(f, v) {
  const put = (r0, r1, h, o, w, order) => { const g = new THREE.CylinderGeometry(r1, r0, h, 22, 1, true); g.translate(0, h / 2, 0); fx.shape(g, FLAME(o, w), '#ffffff', S.ORB.fire.burn, { order, tick: m => { m.visible = f.burnT > 0 && f.st !== 'dead'; m.position.set(v.x, v.y + .02, v.z); m.scale.setScalar(sizeOf(f.look) * min(1, .4 + f.burnT * 1.2)); } }); };
  put(.44, .30, 2.15, .30, 11, 5); put(.34, .16, 2.4, .36, 8, 6);
}
/* What an element does to a fighter, and the glow in the hand of whoever carries one. */
function elemental(f, v, dt) {
  const iced = f.iceT > 0; if (iced && !v.ice) { v.ice = new THREE.Group(); const m = new THREE.Mesh(ICE, new THREE.MeshPhongMaterial({ color: '#7fd4ff', emissive: '#2a86c8', emissiveIntensity: .35, specular: '#ffffff', shininess: 60, transparent: true, opacity: .52, flatShading: true, depthWrite: false })), l = new THREE.LineSegments(ICEL, new THREE.LineBasicMaterial({ color: '#f2fcff', transparent: true, opacity: .8 })); m.renderOrder = 4; l.renderOrder = 5; v.ice.add(m, l); v.root.add(v.ice); v.ice.visible = false; }
  if (v.ice && iced !== v.ice.visible) { v.ice.visible = iced; if (!iced && f.st !== 'dead') { snd('break', f.id ? .5 : .9, v, 1.2); fx.rocks(v.x, v.y + .6, v.z, 12, ['#ffffff', '#a8e8ff', '#5fc4f5'], 6); fx.spark(v.x, v.y + 1, v.z, { n: 14, c: ['#ffffff', '#8fe3ff'], sp: 10, w: .1, life: .4 }); } } if (iced) { v.ice.position.set(v.x - v.root.position.x, v.y - v.root.position.y, v.z - v.root.position.z); v.ice.rotation.y = f.id; v.ice.scale.setScalar(sizeOf(f.look)); }
  if (f.burnT > 0 && (v.litOn !== f || v.lit < clock)) { v.litOn = f; v.lit = clock + S.ORB.fire.burn - .05; flames(f, v); }
  if (!dt) return; if (f.burnT > 0 && (v.bu = (v.bu || 0) - dt) <= 0) { v.bu = .09; const a = random() * 6.28, h = .9 + random() * .9, r = .30; fx.puff(v.x + sin(a) * r, v.y + h, v.z + cos(a) * r, { n: 1, c: ['#ffe27a', '#ffb02e', '#ff7a1a'], s: .10 + random() * .06, sp: .4, up: 2.8, life: .36, grow: -.6 }); fx.spark(v.x + sin(a) * r, v.y + h, v.z + cos(a) * r, { n: 1, c: '#ffd84a', sp: 2.4, dir: 0, up: 2, life: .5 }); }
  if (f.shockT > 0 && (v.sk = (v.sk || 0) - dt) <= 0) { v.sk = .16; const a = random() * 6.28; fx.arc(v3(v.x + sin(a) * .5, v.y + .2 + random() * .5, v.z + cos(a) * .5), v3(v.x - sin(a + .6) * .5, v.y + 1.3 + random() * .6, v.z - cos(a + .6) * .5), random() < .5 ? '#a98bff' : '#ffe23a', .07, .2, { fork: 1, rough: .4 }); }
  if (f.shots > 0 && (v.el = (v.el || 0) - dt) <= 0) { const p = handOf(v, new THREE.Vector3()), [c, c2] = EL[f.el]; if (f.el === 'bolt') { v.el = .13; const a = random() * 6.28; fx.arc(v3(p.x, p.y, p.z), v3(p.x + sin(a) * .4, p.y + random() * .5 - .1, p.z + cos(a) * .4), c, .055, .16, { fork: 0, rough: .5 }); } else { v.el = .05; fx.puff(p.x, p.y, p.z, { n: 1, c: f.el === 'fire' ? ['#fff0a0', c2, c] : ['#ffffff', c], s: f.el === 'fire' ? .15 : .11, sp: .5, up: f.el === 'fire' ? 1.7 : -.5, life: .32, grow: -.4 }); } }
}

/* ---------- swings: light streaks, shock rings, bolts ---------- */
const TRAIL = { none: '#ffe27a', sword: '#55c8ff', hammer: '#ffa62e', gun: '#ff5a78' }, TRAIL2 = { none: '#ff8a3d', sword: '#a98bff', hammer: '#ff4f2e', gun: '#ff9ad0' }; // the colour shifts along the swing
const SHIFT = { me: '#ffd23a', tarn: '#4fb4ff', sable: '#ff7ae0', rook: '#ff5a2e', juno: '#a06bff', zuma: '#39d06a', freya: '#ffffff', oyama: '#a35bff', orbit: '#e8f2ff', vento: '#ffd23a', trueno: '#ffd83a', nefra: '#3fe6dc', sterling: '#ff6a86' }, ENDS = new Set(['launch', 'over', 'pound', 'spinW']);
const light = () => LIGHT; // the Laser Sword's own blue-white, as in the owner's picture
/* The Laser Sword's own light: a spear of it for every stab, a cross for the heavy, lightning wherever the blade goes to ground. */
const STABS = { lStab: [0, 3.1], lStab2: [.30, 3.0], lDash: [0, 4.6], lAirStab: [-.3, 2.8] }, LSPIN = new Set(['lSpin', 'lLow', 'lTurn', 'lAirSpin']), LUP = new Set(['lSky', 'lCyclone']), VIOLET = '#8f7bff';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
function laserFx(f, v, n, big = 0) {
  const b = f.surgeT > 0 ? '#ff5a36' : LIGHT, sx = sin(f.yaw), cz = cos(f.yaw), y = v.y, own = v.me && !calm;
  if (STABS[n]) { const [p, L] = STABS[n]; fx.pierce(v.x + sx * .7, y + 1.5 + p * .9, v.z + cz * .7, f.yaw, p, L * (big ? 1.25 : 1), b, n === 'lDash' ? .30 : .22); if (n === 'lDash') { fx.rush(v.x, y + 1.35, v.z, f.yaw, b, 1.3, 2.6); for (const d of [1.4, 2.4]) fx.ring(v.x + sx * d, y + 1.4, v.z + cz * d, 1.5 - d * .3, d > 2 ? '#ffffff' : b, .26, false, f.yaw, .2); } }
  else if (LSPIN.has(n)) { const h = n === 'lLow' ? .28 : 1.25; fx.ring(v.x, y + h, v.z, 2.9, b, .28, true, 0, .22); if (n === 'lLow') { fx.sparkFloor(v.x, y, v.z, 2.2, b, 4); fx.puff(v.x, y + .1, v.z, { n: 9, c: DUST, s: .2, sp: 7, up: .8, life: .36 }); } }
  else if (LUP.has(n)) { fx.whirl(v.x, y, v.z, .7, 1.7, 4.2, b, .42); fx.ring(v.x, y + .1, v.z, 2, b, .28); for (let i = 0; i < 3; i++) { const a = f.yaw + i * 2.1, q = 1.1; fx.arc(v3(v.x + sin(a) * q, y + .2, v.z + cos(a) * q), v3(v.x + sin(a + 1.4) * .7, y + 4.0, v.z + cos(a + 1.4) * .7), i ? b : '#bfe0ff', .07, .30, { fork: 1, rough: .16 }); } }
  else if (n === 'lCross') { const x = v.x + sx * 1.9, z = v.z + cz * 1.9; fx.slit(x, y + 1.35, z, -.75, 3.0, b, .30, .075); fx.slit(x, y + 1.35, z, .75, 3.0, b, .36, .075); fx.star(x, y + 1.35, z, 1.1, b, .18, 9); }
  else if (n === 'lFall' || n === 'lAirDrop') { fx.crescent(v.x + sx * .8, y + 1.2, v.z + cz * .8, f.yaw, 1.7, 1.6, b, .26, 1.5); }
}
function laserSwing(f, v) { const m = f.move, n = m.anim; if (n === 'lLance') return; fx.streak(v.rig, n, 'sword', f.surgeT > 0 ? '#ff5a36' : LIGHT, .09, LSPIN.has(n) ? .75 : f.kind === 'light' ? 1.05 : 1.5, '#ffffff'); laserFx(f, v, n, f.kind !== 'light'); } // starts with the arm, a moment before the hit counts
/* The downward strike: lightning follows the blade into the floor. */
function plungeFx(f, v, m) {
  const x = v.x + sin(f.yaw) * .7, z = v.z + cos(f.yaw) * .7, y = v.y, b = f.surgeT > 0 ? '#ff5a36' : LIGHT; fx.arc(v3(x + 1.2, y + 11, z + .6), v3(x, y, z), b, .20, .34, { fork: 2, rough: .10 }); fx.arc(v3(x - 1.4, y + 9, z - .5), v3(x, y, z), VIOLET, .10, .28, { rough: .12 });
  fx.sparkFloor(x, y, z, m.reach + .6, b, 6); fx.cracks(x, y + .05, z, 2.3, b, .9); fx.dome(x, y, z, m.reach, b, .34); fx.ring(x, y + .1, z, m.reach + .7, b, .36); fx.ring(x, y + .16, z, m.reach * .7, '#ffffff', .24); fx.star(x, y + .5, z, 1.5, b, .18, 13); fx.rocks(x, y, z, 6, ['#8d8494', '#b9afa9', '#6d6577']);
  snd('zap', v.me ? .9 : .4, v, .8); if (v.me && !calm) shake = max(shake, .34 * T.shake);
}
function swingFx(f, v, kind) {
  const m = f.move; if (!m) return; const c = f.surgeT > 0 ? '#ff5a36' : f.blade ? light(f) : TRAIL[f.weapon], c2 = f.surgeT > 0 ? '#ffb02e' : f.blade ? '#ffffff' : TRAIL2[f.weapon], sx = sin(f.yaw), cz = cos(f.yaw), d = m.a / T.atk;
  if (kind === 'dive' && f.blade) return plungeFx(f, v, m); if (kind === 'dive') { fx.ring(v.x, v.y + .1, v.z, m.reach + .5, c, .34); fx.ring(v.x, v.y + .16, v.z, m.reach * .7, '#ffffff', .24); fx.puff(v.x, v.y + .15, v.z, { n: 16, c: DUST, s: .34, sp: 8, up: 2, life: .5 }); fx.spark(v.x, v.y + .2, v.z, { n: 12, c: ['#ffd84a', '#ff9a3d'], sp: 11, dir: 0, up: .6 }); if (v.me && !calm) shake = max(shake, .3 * T.shake); return; }
  if (m.roller) return rollFx(f, v, c, c2);
  if (m.max) return unleashFx(f, v, m); const own = f.weapon === 'none' && bladed(moveFor(f)); if (m.anim === 'zPound' || m.anim === 'oCleave' || m.anim === 'tPress') return poundFx(f, v, ENERGY[f.look]);
  if (m.bolt) { const big = m.bolt > 1, x = v.x + sx * 1.15, z = v.z + cz * 1.15, y = v.y + 1.52; fx.laser(x, y, z, f.yaw, m.reach - .7, LASER, { big, speed: S.BOLT_SPEED, owner: f.id }); fx.star(x, y, z, big ? .8 : .42, LASER, big ? .18 : .11, 9); if (big) { fx.ring(x, y, z, 1.1, '#ff8a9a', .22, false, f.yaw); fx.puff(x, y, z, { n: 5, c: ['#fff0f2', '#ffc2cc'], s: .2, sp: 3 }); } return; }
  if (own) return; // its light starts a moment earlier, in edgeFx
  if (!m.anim.startsWith('l') || m.anim === 'launch') if (!BARE.has(moveFor(f)) || f.set === 'air') fx.streak(v.rig, moveFor(f), f.weapon, c, d, ENDS.has(m.anim) || kind === 'heavy' ? 1.5 : 1, c2); // bare hands start theirs a moment earlier, in handsFx
  if (m.step && f.weapon !== 'none' && kind !== 'heavy') fx.puff(v.x - sx * .6, v.y + .08, v.z - cz * .6, { n: f.weapon === 'hammer' ? 6 : 4, c: DUST, s: .18, sp: 4.5, up: .8, life: .32, dir: f.yaw + PI, spread: .5 }); // the back foot kicks up dust on every step in
  if (m.anim === 'over' || m.anim === 'pound') { const big = m.anim === 'over', x = v.x + sx * 1.9, z = v.z + cz * 1.9; fx.ring(x, v.y + .1, z, big ? 2.4 : 1.6, c, .3); fx.puff(x, v.y + .15, z, { n: big ? 14 : 8, c: DUST, s: big ? .34 : .24, sp: big ? 7 : 5, up: 2.4, life: .5 }); fx.spark(x, v.y + .2, z, { n: big ? 14 : 6, c: ['#ffd84a', '#ff9a3d'], sp: 12, dir: 0, up: 1 }); if (big && v.me && !calm) shake = max(shake, .28 * T.shake); }
  else if (kind === 'heavy' || m.anim === 'launch') { fx.puff(v.x - sx * .4, v.y + .1, v.z - cz * .4, { n: 7, c: DUST, s: .22, sp: 5, up: 1, life: .4, dir: f.yaw + PI }); if (f.weapon === 'none') fx.ring(v.x + sx * 1.2, v.y + 1.5, v.z + cz * 1.2, .9, c, .2, false, f.yaw); }
}

/* The rolling landing: the floor cracks where you touch down, and a wheel of light tears across it. */
function rollFx(f, v, c, c2) {
  const own = v.me && !calm; if (own) { shake = max(shake, .34 * T.shake); kick = .22; } if (f.weapon === 'none') { c = ENERGY[kin(f.look)]; c2 = SHIFT[kin(f.look)]; }
  fx.cracks(v.x, v.y + .05, v.z, 1.7, '#ffcf5a', .6); fx.ring(v.x, v.y + .1, v.z, 3, c, .34); fx.ring(v.x, v.y + .16, v.z, 1.9, '#ffffff', .24); fx.puff(v.x, v.y + .15, v.z, { n: 10, c: DUST, s: .24, sp: 8, up: 1, life: .4 });
  fx.wheel(() => ({ x: v.x, y: v.y + .82, z: v.z, yaw: f.yaw, on: !!f.move?.roller }), c, c2, S.ROLLER.a + .06); snd('huge', v.me ? .8 : .3, v, 1.3); snd('heft', v.me ? 1 : .5, v, .75); snd('wind', v.me ? .8 : .2, v, 1.3);
}
function rollTrail(f, v) { if (f.st !== 'attack' || !f.move?.roller || f.t > S.ROLLER.a) return; const back = f.yaw + PI; fx.puff(v.x - sin(f.yaw) * .7, v.y + .1, v.z - cos(f.yaw) * .7, { n: 1, c: DUST, s: .20, sp: 5, up: .8, life: .32, dir: back, spread: .6 }); fx.spark(v.x, v.y + .1, v.z, { n: 2, c: ['#ffd84a', '#ffffff'], sp: 12, dir: back, up: 1.2, spread: .5 }); }

/* Bare hands and feet: a thick sweep of light in the hero's colour, rushing air and a ring of force, all readable from behind. */
const BARE = new Set(['jab', 'cross', 'kick', 'sweep', 'upper', 'flykick', 'trip', 'axe', 'skyrise']);
const LIKE = { zHook: 'jab', zCross: 'cross', zHead: 'flykick', zBack: 'kick', zUp: 'upper', zRam: 'flykick', fKnee: 'upper', fElbow: 'cross', fKick: 'kick', fSpin: 'kick', fFly: 'upper', fHeel: 'axe', fDash: 'flykick', oBelly: 'flykick', zPound: '', oStomp: '', mKick: 'kick', mJet: 'flykick', vMoon: 'kick', vBack: 'kick', vSweep: 'sweep', vWheel: 'kick', vSky: 'upper', vTwist: 'kick', vSlide: 'flykick', tChop: 'cross', tClaw: 'jab', tBoot: 'flykick', tLariat: 'kick', tDrop: 'flykick', tSpear: 'flykick', tPress: '', nVault: 'kick' }; // which sweep of light each boss's move leaves
for (const k in LIKE) BARE.add(k);
/* A boss's heavy comes down on the floor. */
function poundFx(f, v, c) { const c2 = SHIFT[f.look], y = v.y, own = v.me && !calm, zu = f.look === 'zuma', d = zu ? .9 : .2, x = v.x + sin(f.yaw) * d, z = v.z + cos(f.yaw) * d; if (own || hypot(v.x - M[0].x, v.z - M[0].z) < 8 && !calm) shake = max(shake, .34 * T.shake); fx.cracks(x, y + .04, z, zu ? 2.9 : 3.3, c, .9); fx.ring(x, y + .1, z, 3.3, c, .36); fx.ring(x, y + .16, z, 2.1, '#ffffff', .26); fx.dome(x, y, z, 2.2, c2, .3); fx.rocks(x, y, z, 9, ['#8d8494', '#b9afa9', '#6d6577']); fx.puff(x, y + .15, z, { n: 14, c: DUST, s: .34, sp: 8, up: 1.8, life: .5 }); snd('huge', v.me ? .9 : .5, v, .8); snd('stone', v.me ? .8 : .4, v, .8); }
/* A cut from a boss's own blade. */
function edgeFx(f, v, n) { const c = f.surgeT > 0 ? '#ff5a36' : ENERGY[f.look], big = f.kind !== 'light' || n === 'oSweep' || n === 'mSky'; fx.streak(v.rig, n, 'sword', c, big ? .10 : .08, big ? 1.7 : 1.2, SHIFT[f.look]); if (n === 'oSweep') { fx.ring(v.x, v.y + 1.1, v.z, 2.9, c, .3, true, 0, .24); fx.puff(v.x, v.y + .1, v.z, { n: 8, c: DUST, s: .24, sp: 6, up: 1, life: .4 }); } }
function handsFx(f, v, name, c) {
  const c2 = c === ENERGY[kin(f.look)] ? SHIFT[kin(f.look)] : '#ff8a3d'; fx.streak(v.rig, name, 'none', c, .06, name === 'upper' ? 1.5 : 1, c2); if (name in LIKE && !(name = LIKE[name])) return; if (V.set(v.x, v.y, v.z).distanceTo(camP) > 16) return; // far away the sweep of light is enough
  const sx = sin(f.yaw), cz = cos(f.yaw), y = v.y, heel = n => fx.puff(v.x - sx * .55, y + .08, v.z - cz * .55, { n, c: DUST, s: .17, sp: 4.5, up: .8, life: .3, dir: f.yaw + PI, spread: .5 });
  if (name === 'jab' || name === 'cross') { const s = name === 'jab' ? 1 : -1; fx.hook(v.x, y, v.z, f.yaw, 128 * s, -6 * s, 1.35, 1.95, 1.12, .55, c, .20, c2); fx.rush(v.x, y + 1.6, v.z, f.yaw, c); heel(4); }
  else if (name === 'kick') { fx.hook(v.x, y, v.z, f.yaw, -140, 12, .75, 2.15, 1.35, .80, c, .27, c2); fx.rush(v.x, y + 1.7, v.z, f.yaw, c, .9, 1.9); heel(5); }
  else if (name === 'sweep') { fx.ring(v.x, y + .16, v.z, 1.75, c, .24, true, 0, .30); fx.puff(v.x + sx * .5, y + .10, v.z + cz * .5, { n: 8, c: DUST, s: .20, sp: 6, up: .8, life: .36 }); }
  else if (name === 'flykick') { fx.rush(v.x, y + 1.35, v.z, f.yaw, c, 1.3, 2.4); fx.ring(v.x + sx * 1.1, y + 1.3, v.z + cz * 1.1, 1.2, c, .24, false, f.yaw, .24); heel(8); }
  else if (name === 'trip') { fx.ring(v.x, y + .12, v.z, 2.5, c, .30, true, 0, .34); fx.ring(v.x, y + .10, v.z, 1.7, '#ffffff', .22); fx.puff(v.x + sx * .7, y + .10, v.z + cz * .7, { n: 14, c: DUST, s: .24, sp: 7.5, up: .7, life: .42 }); }
  else if (name === 'axe') { fx.crescent(v.x + sx * .8, y + 1.2, v.z + cz * .8, f.yaw, 1.7, 1.5, c, .26, 1.5); fx.spark(v.x + sx * 1.2, y + 1.0, v.z + cz * 1.2, { n: 10, c: [c, '#ffffff'], sp: 15, len: .08, w: .06, life: .26, dir: f.yaw, up: -2, spread: .5 }); }
  else { fx.whirl(v.x + sx * .35, y + .1, v.z + cz * .35, .55, .95, 3.1, c, .34); fx.ring(v.x, y + .08, v.z, 1.5, c, .26); fx.puff(v.x, y + .1, v.z, { n: 9, c: DUST, s: .22, sp: 5, up: 1, life: .4 }); fx.spark(v.x + sx * .8, y + 1.4, v.z + cz * .8, { n: 9, c: [c, '#ffffff'], sp: 15, len: .08, w: .06, life: .26, dir: f.yaw, up: 3, spread: .5 }); }
}

/* The full charges. Each is drawn big enough to read from across the island, in the hero's own colour. */
function unleashFx(f, v, m) {
  const c = ENERGY[kin(f.look)], sx = sin(f.yaw), cz = cos(f.yaw), at = d => [v.x + sx * d, v.z + cz * d], y = v.y, own = v.me && !calm; if (own) shake = max(shake, .42 * T.shake); if (v.me) kick = .32;
  if (m.anim !== 'beam') fx.streak(v.rig, moveFor(f), f.weapon, c, m.a, 1.8, SHIFT[kin(f.look)]);
  if (m.anim === 'lLance') { // a lance of lightning runs out along the floor
    const b = light(f), h = y + 1.4, [x, z] = at(1.1), L = m.far[0]; fx.pierce(x, h, z, f.yaw, 0, L + 1.2, b, .44, 1.5); fx.beam(x, h, z, f.yaw, L - .4, .34, b); fx.star(x, h, z, 2, b, .22, 13); for (let i = 0; i < 3; i++) { const [q, r] = at(L), o = (i - 1) * .9; fx.arc(v3(x, h, z), v3(q + cz * o, y + .3 + i * .7, r - sx * o), i === 1 ? '#ffffff' : i ? VIOLET : b, .11, .40, { fork: 2, rough: .13 }); }
    { const [q, r] = at(L); fx.star(q, h, r, 1.7, b, .24, 11); fx.sparkFloor(q, y, r, 2, b, 4); } fx.ring(v.x, y + .1, v.z, 3.3, '#bfeaff', .34); fx.sparkFloor(v.x, y, v.z, 2.8, b, 5); fx.spark(x, h, z, { n: 26, c: [b, '#ffffff', VIOLET], sp: 24, len: .08, w: .08, life: .34, dir: f.yaw, up: .1, spread: .35 }); fx.puff(v.x - sx * .6, y + .1, v.z - cz * .6, { n: 12, c: DUST, s: .3, sp: 9, up: 1, life: .5, dir: f.yaw + PI, spread: .6 }); snd('zap', own ? .9 : .4, v, .7); return; }
  if (m.anim === 'crescent') { const [x, z] = at(.9); if (f.blade) { const b = light(f); for (let i = 0; i < 4; i++) { const [q, r] = at(1.2 + i * 1.9); fx.crescent(q, y + 1.2, r, f.yaw, 4.2 + i, 2.4 + i * .35, i % 2 ? '#ffffff' : b, .3 + i * .06); } fx.ring(x, y + 1.2, z, 2.6, b, .3, false, f.yaw, .3); } fx.crescent(x, y + 1.25, z, f.yaw, 4.2, 2.6, '#4fc8ff', .36); fx.crescent(x, y + 1.0, z, f.yaw, 3.2, 2.0, c, .30, .16); fx.ring(v.x, y + .1, v.z, 3.3, '#bfeaff', .34); fx.spark(x, y + 1.2, z, { n: 26, c: ['#6fd4ff', '#ffffff', c], sp: 22, len: .08, w: .08, life: .36, dir: f.yaw, up: .1, spread: .7 }); for (let i = 1; i < 5; i++) { const [a, b] = at(1 + i); fx.puff(a, y + .1, b, { n: 3, c: DUST, s: .26, sp: 4, up: 1.5, life: .5 }); } }
  else if (m.anim === 'golf') { const [x, z] = at(1.7); fx.cracks(x, y + .04, z, 3.6, '#ffb02e', 1); fx.whirl(v.x, y, v.z, 1.5, 3.1, 4.2, '#ffc04a', .5); fx.dome(x, y, z, 3.6, '#ffb02e', .4); fx.ring(x, y + .1, z, 4.4, '#ffe6a8', .42); fx.rocks(x, y, z, 16, ['#8d8494', '#b9afa9', '#6d6577']); fx.puff(x, y + .2, z, { n: 14, c: DUST, s: .42, sp: 9, up: 2.5, life: .6 }); fx.spark(x, y + .6, z, { n: 24, c: ['#ffd84a', '#ff9a3d', '#ffffff'], sp: 20, len: .08, w: .09, life: .45, dir: f.yaw, up: 1.6, spread: .8 }); }
  else if (m.anim === 'beam') { const [x, z] = at(1.25), h = y + 1.45; fx.beam(x, h, z, f.yaw, m.reach - 1, .78, LASER); fx.star(x, h, z, 1.9, LASER, .26, 13); fx.dome(x, y, z, 1.9, '#ff8a9a', .3); fx.spark(x, h, z, { n: 26, c: ['#ff5a70', '#ffffff', '#ffb3bd'], sp: 26, len: .08, w: .07, life: .32, dir: f.yaw, up: .05, spread: .35 }); fx.puff(v.x - sx * .6, y + .1, v.z - cz * .6, { n: 12, c: DUST, s: .32, sp: 9, up: 1, life: .5, dir: f.yaw + PI, spread: .6 }); }
  else if (f.look === 'zuma') { fx.cracks(v.x, y + .04, v.z, 5, c, 1.1); fx.quake(v.x, y, v.z, 4.6); for (let i = 0; i < 5; i++) { const a = f.yaw + i * 1.257, r = 3.4; fx.arc(v3(v.x + sin(a) * r, y + 9, v.z + cos(a) * r), v3(v.x + sin(a) * r, y, v.z + cos(a) * r), i % 2 ? '#ffffff' : c, .12, .34, { fork: 2 }); } fx.dome(v.x, y, v.z, 4.2, SHIFT.zuma, .42); snd('stone', own ? 1 : .5, v, .7); snd('zap', own ? .8 : .4, v, .6); }
  else if (f.look === 'orbit') { fx.cracks(v.x, y + .04, v.z, 4.2, c, 1); for (let i = 0; i < 4; i++) fx.ring(v.x, y + .3 + i * .55, v.z, 4.6 - i * .8, i % 2 ? '#ffffff' : c, .30 + i * .08, true, 0, .22); fx.dome(v.x, y, v.z, 4.4, c, .44); fx.star(v.x, y + .8, v.z, 2.4, '#ffffff', .24, 13); fx.spark(v.x, y + .6, v.z, { n: 34, c: [c, '#ffffff', '#ffb46a'], sp: 22, len: .09, w: .08, life: .45, dir: 0, up: 1 }); fx.puff(v.x, y + .15, v.z, { n: 16, c: DUST, s: .4, sp: 10, up: 1.2, life: .55 }); snd('huge', own ? 1 : .5, v, .8); snd('wind', own ? 1 : .4, v, .8); } // rings run out from where he lands, like a planet's
  else if (f.look === 'vento') { for (let i = 0; i < 4; i++) fx.whirl(v.x, y + .4 + i * .45, v.z, 1.2 + i * .45, 3.0 + i * .2, 1.6, ['#38e07a', '#ffd23a', '#3f8cff', '#ffffff'][i], .36 + i * .07); fx.ring(v.x, y + .1, v.z, 3.8, c, .4); fx.ring(v.x, y + 1.6, v.z, 3.2, '#ffd23a', .34, true, 0, .3); fx.spark(v.x, y + 1.3, v.z, { n: 34, c: [c, '#ffd23a', '#3f8cff'], sp: 18, len: .10, w: .10, life: .5, dir: 0, up: .8 }); fx.puff(v.x, y + .15, v.z, { n: 14, c: DUST, s: .32, sp: 9, up: 1.2, life: .5 }); snd('wind', own ? 1.2 : .5, v, 1.2); } // feathers in a gale
  else if (f.look === 'trueno') { fx.cracks(v.x, y + .04, v.z, 4.4, '#ffd83a', 1.1); for (let i = 0; i < 6; i++) { const a = f.yaw + i * 1.047, r = 3.1; fx.arc(v3(v.x, y + 1.2, v.z), v3(v.x + sin(a) * r, y + .1, v.z + cos(a) * r), i % 2 ? '#ffffff' : c, .11, .36, { fork: 2, rough: .16 }); } fx.arc(v3(v.x, y + 10, v.z), v3(v.x, y + .4, v.z), '#ffffff', .18, .34, { fork: 3 }); fx.sparkFloor(v.x, y, v.z, 3.2, c, 6); fx.dome(v.x, y, v.z, 3.9, c, .4); fx.ring(v.x, y + .1, v.z, 4.4, '#ffd83a', .42); fx.rocks(v.x, y, v.z, 10, ['#8d8494', '#b9afa9', '#6d6577']); snd('zap', own ? 1 : .4, v, .55); snd('huge', own ? .9 : .4, v, .8); } // he brings the storm down with him
  else if (f.look === 'nefra') { fx.star(v.x, y + 1.5, v.z, 3.0, c, .30, 17); for (let i = 0; i < 3; i++) fx.ring(v.x, y + .5 + i * .6, v.z, 4.3 - i * .6, i === 1 ? '#3fe6dc' : c, .32 + i * .07, true, 0, .24); fx.dome(v.x, y, v.z, 4.0, '#ffe7a0', .4); fx.cracks(v.x, y + .04, v.z, 3.4, c, .9); fx.spark(v.x, y + 1.2, v.z, { n: 34, c: [c, '#ffffff', '#ff9a3d'], sp: 22, len: .10, w: .08, life: .46, dir: 0, up: .9 }); fx.puff(v.x, y + .15, v.z, { n: 12, c: ['#f2d9a0', '#e0bd78'], s: .36, sp: 9, up: 1.4, life: .55 }); snd('wind', own ? 1 : .4, v, .9); snd('huge', own ? .8 : .4, v, 1); } // a small sun, with rings
  else if (f.look === 'sterling') { const h = y + 1.45, [x, z] = at(1.0); for (let i = 0; i < 7; i++) fx.pierce(x, h + [.0, .42, -.40, .24, -.22, .55, -.55][i], z, f.yaw + [0, .16, -.16, -.24, .24, -.06, .08][i], .1, 3.6 + (i % 3) * .6, i % 3 ? c : '#ffffff', .12, .7 + (i % 2) * .3); const [q, r] = at(4.6); fx.star(q, h, r, 1.7, '#ffffff', .24, 11); fx.star(x, h, z, 1.4, c, .20, 9); fx.spark(q, h, r, { n: 26, c: [c, '#ffffff', '#ff9fb2'], sp: 20, len: .09, w: .07, life: .4, dir: f.yaw, up: .3, spread: .8 }); fx.ring(v.x, y + .1, v.z, 2.6, c, .3); snd('wind', own ? 1 : .4, v, 1.8); } // a fan of thrusts too quick to count
  else if (f.look === 'freya') { for (let i = 0; i < 3; i++) fx.whirl(v.x, y + i * .5, v.z, 1.5 + i * .35, 2.9 + i * .2, 2.4, i % 2 ? '#ffffff' : c, .38 + i * .08); fx.ring(v.x, y + 1.3, v.z, 3.2, c, .34, true, 0, .3); fx.ring(v.x, y + .1, v.z, 3.8, '#dff6ff', .4); fx.spark(v.x, y + 1.2, v.z, { n: 30, c: [c, '#ffffff', '#c9f1ff'], sp: 20, len: .09, w: .08, life: .42, dir: 0, up: .8 }); fx.puff(v.x, y + .15, v.z, { n: 14, c: ['#ffffff', '#dff6ff'], s: .34, sp: 9, up: 1.2, life: .5 }); snd('wind', own ? 1.2 : .5, v, 1.4); }
  else if (f.look === 'oyama') { const [x, z] = at(1.4), h = y + 1.35; for (let i = 0; i < 4; i++) { const [a, b] = at(1.2 + i * 1.1); fx.ring(a, h, b, 2.3 - i * .22, i % 2 ? '#ffffff' : c, .28 + i * .07, false, f.yaw, .3); fx.cracks(a, y + .04, b, 1.6, c, .7); } fx.star(x, h, z, 1.9, c, .22, 13); fx.puff(v.x - sx, y + .15, v.z - cz, { n: 18, c: DUST, s: .44, sp: 9, up: 1.5, life: .6, dir: f.yaw + PI, spread: .9 }); fx.rush(v.x, h, v.z, f.yaw, c, 1.7, 3.4); snd('stone', own ? 1 : .5, v, .8); }
  else if (f.look === 'sable') { const [x, z] = at(1.3), h = y + 1.55; for (let i = 0; i < 3; i++) { const [a, b] = at(1.3 + i * .75); fx.ring(a, h, b, 1.9 - i * .25, i % 2 ? '#ffffff' : c, .26 + i * .07, false, f.yaw, .26); } fx.crescent(...[at(.6)[0], h, at(.6)[1]], f.yaw, 2.4, 1.7, c, .28); fx.star(x, h, z, 1.5, c, .2, 15); fx.puff(v.x - sx, y + .15, v.z - cz, { n: 12, c: ['#e9dcff', '#cbb0ff', '#ffffff'], s: .28, sp: 7, up: .7, life: .45, dir: f.yaw + PI, spread: .4 }); fx.spark(x, h, z, { n: 24, c: [c, '#ffffff'], sp: 24, len: .09, w: .07, life: .32, dir: f.yaw, up: .05, spread: .5 }); }
  else if (f.look === 'rook') { const [x, z] = at(1.5), h = y + 1.5; fx.cracks(...[at(.7)[0], y + .04, at(.7)[1]], 3.2, c, 1); fx.dome(x, y, z, 3.1, c, .38); fx.ring(x, h, z, 2.5, c, .32, false, f.yaw, .34); fx.ring(...[at(2.3)[0], h, at(2.3)[1]], 1.7, '#ffffff', .30, false, f.yaw, .3); fx.star(x, h, z, 1.9, c, .22, 13); fx.rocks(v.x, y, v.z, 14, ['#8d8494', '#b9afa9', '#6d6577']); fx.puff(v.x, y + .15, v.z, { n: 14, c: DUST, s: .40, sp: 9, up: 1.6, life: .55 }); }
  else if (f.look === 'juno') { const [x, z] = at(1.5); fx.cracks(x, y + .04, z, 2.8, c, .9); fx.dome(x, y, z, 2.7, c, .36); fx.whirl(x, y, z, .7, 1.5, 4.6, c, .5); fx.ring(x, y + .1, z, 3.6, '#ffd0e6', .38); fx.star(x, y + .4, z, 1.8, c, .22, 5); fx.rocks(x, y, z, 10, ['#8d8494', '#b9afa9', '#ffd0e6'], 6); fx.spark(x, y + .3, z, { n: 26, c: [c, '#ffffff'], sp: 19, len: .09, w: .08, life: .45, dir: 0, up: 2.4 }); }
  else { const [x, z] = at(1.0); fx.whirl(v.x, y, v.z, 1.0, 2.5, 4.4, c, .5); fx.whirl(x, y, z, .5, 1.6, 5.4, '#ffffff', .4); fx.crescent(...[at(.5)[0], y + 1.6, at(.5)[1]], f.yaw, 1.8, 1.9, c, .3, .5); fx.ring(v.x, y + .1, v.z, 3.3, c, .36); fx.puff(v.x, y + .15, v.z, { n: 12, c: ['#ffffff', '#c9fff0', '#e8dcc8'], s: .32, sp: 7, up: 3, life: .5 }); fx.spark(x, y + .8, z, { n: 26, c: [c, '#ffffff'], sp: 20, len: .09, w: .08, life: .42, dir: f.yaw, up: 1.8, spread: .9 }); }
}
/* The ten-hit Limit Break [on trial, owner: Dec 27, 2026]: light streams in, each hit leaves its own light, then the big one. Fire for hands and hammer, lightning for the sword and the stun gun. */
const TEN_C = { none: '#ffb02e', sword: '#6fc4ff', hammer: '#ff8a1a', gun: '#ff4a78' }, TEN_C2 = { none: '#ff5a1f', sword: '#9a7bff', hammer: '#ffd84a', gun: '#9a6bff' }, handOf = (v, p) => v.rig.toWorld(p.copy(v.rig.hand.R), p), tipOf = (v, f, p) => { handOf(v, p); if (f.weapon !== 'none') p.y += .8; return p; };
const near26 = v => hypot(v.x - camP.x, v.z - camP.z) < 26;
function tenTick(f, v, dt, adt) {
  if (f.st !== 'limit' || !adt || !near26(v)) { v.tg = 0; return; } const c = ENERGY[kin(f.look)], last = f.step >= 9; if (f.victim >= 0 && !last) return;
  const L = S.TEN, k = f.victim < 0 ? min(1, f.t / L.charge) : 1 - max(0, f.t2) / L.pause; if (f.victim < 0 && f.t > L.charge) return; v.tg = (v.tg || 0) + dt * (50 + 70 * k); tipOf(v, f, V3); const x = V3.x, y = V3.y, z = V3.z; while (v.tg > 1) { v.tg--; const hand = random() < .6; fx.gather(hand ? x : v.x, hand ? y : v.y + 1.1, hand ? z : v.z, .1 + .5 * k, random() < .5 ? c : TEN_C[f.weapon]); }
  if (!last && random() < dt * 26) { const a = random() * 6.3, r = .6 + random() * 1.5; fx.spark(v.x + sin(a) * r, v.y + .1, v.z + cos(a) * r, { n: 1, c: [c, '#ffffff', TEN_C[f.weapon]], sp: 6 + 5 * k, len: .07, w: .045, life: .4, dir: 0, up: 9, spread: .1 }); }
  if (random() < dt * 9 && k > .3 && (f.weapon === 'sword' || f.weapon === 'gun')) { const a = random() * 6.3; fx.arc(new THREE.Vector3(x, y, z), new THREE.Vector3(x + sin(a) * .9, y - .5 - random() * .9, z + cos(a) * .9), TEN_C[f.weapon], .05, .13, { jumps: 1, fork: 1, rough: .25 }); }
}
/* The start: a circle of light on the floor, a rising sound, and the rest of the arena dims a little. */
function tenStart(e, f, v, live) {
  const c = ENERGY[kin(f.look)], own = live && e.id === 0 ? 1 : .6; fx.sigil(v.x, v.y, v.z, 2.5, c, .95); fx.ring(v.x, v.y + .1, v.z, 2.8, '#ffffff', .3); fx.star(v.x, v.y + 1.2, v.z, 1.2, TEN_C[f.weapon], .16, 13); snd('limit', .7 * own, v); snd('charge', own, v, .9); snd('charge', .8 * own, v, 1.35, .28); snd('charged', .8 * own, v, .95, .60);
  if ((e.id === 0 || eye === e.id) && !calm) fx.gloom(v, 3.4); if (own === 1) navigator.vibrate?.([20, 120, 30, 120, 50]);
}
function tenSwing(f, v) {
  const n = tenMove(f, S.tenOf(f)), last = f.step >= 9, h = S.tenOf(f).hits[f.step], c = ENERGY[kin(f.look)], own = !idle() && f.id === 0 ? 1 : .55, sx = sin(f.yaw), cz = cos(f.yaw), w = f.weapon; if (!near26(v)) return;
  if (w === 'gun') { if (last) return; const e = M[f.victim]; handOf(v, V3); const x = V3.x + sx * .8, z = V3.z + cz * .8, y = V3.y + .14, big = !!h[4]; fx.laser(x, y, z, f.yaw, hypot(e.x - x, e.z - z), LASER, { big, speed: big ? 70 : 60, owner: f.id }); fx.star(x, y, z, big ? .9 : .5, LASER, big ? .18 : .11, 9); if (big) { fx.ring(x, y, z, 1.3, '#ff8a9a', .22, false, f.yaw); snd('shot', own, v, .8); } snd('laser', own, v, big ? .85 : 1.05 + f.step * .03); return; }
  if (w === 'none' && bladed(n)) { fx.streak(v.rig, n, 'sword', last ? '#ffffff' : c, last ? .10 : .07, last ? 2.2 : h[4] ? 1.8 : 1.3, SHIFT[f.look]); snd('blade', own, v, .86 + f.step * .03); if (last || h[4]) snd('heft', own, v, .75); if (n === 'oSweep') fx.ring(v.x, v.y + 1.1, v.z, 2.9, c, .3, true, 0, .26); return; }
  if (w === 'none') { if (last) return snd('heft', own, v, .8); snd('swish', own, v, .95 + f.step * .03); const as = { body: 'cross', backkick: 'kick', knee: 'upper' }[n] || n; handsFx(f, v, as, h[4] ? TEN_C.none : c); if (as !== n) fx.streak(v.rig, n, 'none', c, .06, 1.4, SHIFT[kin(f.look)]); if (h[4]) { snd('heft', .9 * own, v, 1.1); fx.rush(v.x, v.y + 1.3, v.z, f.yaw, '#ffe27a', 1.2, 2.4); } return; }
  fx.streak(v.rig, n, w, last ? '#ffffff' : f.blade ? light(f) : TEN_C[w], last ? .10 : .07, last ? 2.2 : h[4] ? 1.8 : 1.3, last ? TEN_C[w] : TEN_C2[w]); snd(w === 'hammer' ? 'heft' : 'blade', own, v, w === 'hammer' ? 1.05 : .95 + f.step * .035); if (last) { snd('heft', own, v, .7); return; }
  if (f.blade) laserFx(f, v, n, h[4]);
  if (n === 'spinW' || n === 'spin2') { fx.ring(v.x, v.y + 1.1, v.z, w === 'hammer' ? 2.9 : 2.6, TEN_C[w], .3, true, 0, .26); fx.whirl(v.x, v.y, v.z, 1.2, 2.2, 2.4, TEN_C2[w], .34); } if (w === 'sword') fx.puff(v.x, v.y + .1, v.z, { n: 3, c: DUST, s: .18, sp: 4, up: .6, life: .3 });
}
/* Each of the nine: a cut hanging in the air for the sword, a crack of force for the rest. */
function tenHit(e, w, v, mine) {
  const y = e.y + .35, c = TEN_C[w.weapon], [n, , , , heavy] = S.tenOf(w).hits[e.n - 1] || []; if (!e.n) return;
  if (w.weapon === 'sword') fx.slit(e.x, y, e.z, ({ slashR: .5, slashL: -.6, rise: 1.2, wide: .12, thrust: .02, spinW: -.1, spin2: .25, lStab: .1, lStab2: 1.0, lBack: -.1, lRise: .9, lSpin: -.15, lDash: 0, lTurn: .3, lLow: -.05, lCyclone: 1.35, oCut: .35, oBack: -.45, oRise: 1.2, oSweep: .05, mCut: .35, mBack: -.3, mRise: 1.25 }[n] || 0) + (random() - .5) * .3, heavy ? 2.6 : 1.9, c, heavy ? .42 : .30);
  if (w.weapon === 'none' && bladed(n)) fx.slit(e.x, y, e.z, ({ oCut: .35, oBack: -.45, oRise: 1.2, oSweep: .05, mCut: .35, mBack: -.3, mRise: 1.25 }[n] || 0) + (random() - .5) * .3, heavy ? 2.7 : 2, ENERGY[kin(w.look)], heavy ? .42 : .30);
  if (heavy) { fx.ring(e.x, y, e.z, 1.55, c, .24, false, e.dir, .22); fx.puff(e.x, y, e.z, { n: 9, c: FIRE, s: .24, sp: 8, up: 1.6, life: .38 }); if (w.weapon === 'hammer') { fx.ring(e.x, e.y - .9, e.z, 3, c, .34); fx.rocks(e.x, e.y - 1, e.z, 7, ['#8d8494', '#b9afa9', '#6d6577']); if (n === 'pound') fx.cracks(e.x, e.y - .95, e.z, 2.6, c, 1.1); } if (w.weapon === 'none') fx.spark(e.x, y, e.z, { n: 16, c: ['#ffd84a', '#ff9a3d', '#ffffff'], sp: 20, len: .08, w: .08, life: .32, dir: e.dir, up: n === 'knee' ? 3 : n === 'axe' ? -2 : .3, spread: .9 }); if (w.weapon === 'gun') fx.sparkFloor(e.x, e.y - 1, e.z, 1.7, c, 4); }
}
/* The held breath before the last blow. */
function tenLast(e, f, v, live) {
  const own = live && e.id === 0 ? 1 : .6, t = M[e.on], L = S.TEN, c = TEN_C[f.weapon]; fx.sigil(t.x, max(t.y, 0), t.z, 2.9, c, L.pause + .15); snd('unleash', .8 * own, v, .8); snd('charge', .7 * own, v, 1.6, .06);
  if (f.weapon === 'none' && !f.boss) fx.fireball(p => { handOf(v, p); p.y += .55; }, new THREE.Vector3(t.x, S.groundAt(world, t.x, t.z, t.y + .5) ?? t.y, t.z), L.pause - .10, .11, .78); if (f.weapon === 'gun') { const pal = { a: '#ffffff', b: '#ffd0de', e: '#ff4a78', g: '#8a3dff' }; fx.fireball(p => { handOf(v, p); p.x += sin(f.yaw) * 1.25; p.z += cos(f.yaw) * 1.25; p.y += .15; }, new THREE.Vector3(t.x, t.y + 1, t.z), L.pause - .12, .13, .62, pal); }
  if (f.weapon === 'sword') for (const s of [-1, 1]) fx.arc(new THREE.Vector3(v.x + s * 3, v.y + 17, v.z + 2), new THREE.Vector3(v.x, v.y + 4.6, v.z), c, .16, .34, { fork: 2 }); if (own === 1) navigator.vibrate?.(30);
}
function tenBlast(e, f, v, live) {
  const own = live && (e.id === 0 || e.on === 0) ? 1 : .6, x = e.x, y = e.y, z = e.z; if (!near26(v)) return snd('burst', .3, v);
  if (f.boss && e.weapon === 'none') { const c = ENERGY[f.look], c2 = SHIFT[f.look]; if (f.look === 'freya') fx.storm(x, y, z, 4.4, c, '#ffffff'); else { fx.quake(x, y, z, 4.8); if (f.look === 'zuma') fx.thunder(x, y, z, 4.4, c, c2); else if (f.look === 'trueno') fx.thunder(x, y, z, 4.6, c, c2); else if (f.look === 'vento' || f.look === 'sterling') fx.storm(x, y, z, 4.4, c, c2); else if (f.look === 'orbit') { fx.storm(x, y, z, 4.4, c, '#ffffff'); for (let i = 0; i < 3; i++) fx.ring(x, y + .8 + i * .7, z, 5 - i, i ? c : '#ffffff', .5 + i * .06, true, 0, .2); } else fx.blaze(x, y, z, 4.2); } fx.ring(x, y + .1, z, 5.2, c, .5); fx.dome(x, y, z, 3.6, c2, .44); snd('burst', 1.2 * own, v, .8); snd(f.look === 'oyama' ? 'stone' : 'zap', own, v, .7); }
  else if (e.weapon === 'none') { fx.blaze(x, y, z, 4.4); snd('burst', 1.2 * own, v, .95); } else if (e.weapon === 'hammer') { fx.quake(x, y, z, 4.5); snd('burst', 1.2 * own, v, .8); snd('stone', own, v, .7, .05); } else if (e.weapon === 'sword') { if (f.blade) { fx.star(x, y + 1.2, z, 3, light(f), .26, 15); fx.ring(x, y + .1, z, 5, light(f), .45); } fx.thunder(x, y, z, 4.3, TEN_C.sword, TEN_C2.sword); for (const r of [.5, -.6, 1.2, -.15]) fx.slit(x, y + 1.3, z, r, 3.6, '#bfe6ff', .5, .07); snd('zap', 1.2 * own, v, .6); snd('burst', own, v, 1.3); } else { fx.storm(x, y, z, 4.3, TEN_C.gun, TEN_C2.gun); snd('zap', 1.2 * own, v, .8); snd('plasma', own, v, .6); snd('burst', own, v, 1.1); }
  snd('huge', 1.1 * own, v, .7); if (own === 1) { kick = .5; if (!calm) shake = max(shake, .75 * T.shake); navigator.vibrate?.([70, 40, 90]); }
}
/* The moment it lands. */
function bigHit(e, w, v) {
  const c = w.weapon === 'gun' ? LASER : w.weapon === 'hammer' ? '#ffb02e' : w.weapon === 'sword' ? '#4fc8ff' : ENERGY[kin(w.look)], y = e.y + .35; const bx = e.x + sin(e.dir) * .5, bz = e.z + cos(e.dir) * .5; fx.star(bx, y, bz, 1.7, c, .13, 15); fx.ring(bx, y, bz, 3.4, c, .30, false, e.dir, .13); fx.puff(e.x, y, e.z, { n: 12, c: FIRE, s: .30, sp: 11, up: 2, life: .42, dir: e.dir, spread: 1.2 }); fx.spark(e.x, y, e.z, { n: 34, c: ['#ffffff', c, '#ffe9a8'], sp: 28, len: .09, w: .10, life: .42, dir: e.dir, up: .8, spread: 1.4 }); v.trailC = c;
}

/* ---------- sound ---------- */
const audioOn = () => { sfx.wake().then(() => music.start(sfx.context())); };
function snd(name, vol, src, rate, wait) { // src: the fighter making it, or nothing for a sound that is not in the arena
  let pan = 0, far = 1; if (src && world) { const dx = src.x - camP.x, dz = src.z - camP.z, d = hypot(dx, dz) || 1; pan = clamp((-dx * cos(camYaw) + dz * sin(camYaw)) / d, -1, 1) * .7; far = clamp(1.25 - d / 32, .12, 1); }
  sfx.play(name, { vol: vol * far, pan, rate, wait });
}

/* ---------- input ---------- */
const keys = {}, press = {}, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0, moved: 0, rest: 0 }; let atkDown = -1, atkHeavy = false, guardOn = false, lockId = -1, pitch = 0, jumpHeld = false, glideTips = 0;
const playing = () => mode === 'play', IDLE = ['menu', 'lobby', 'shop', 'tour', 'maker', 'trophies'], idle = () => IDLE.includes(mode), paused = () => mode === 'tune' && !net?.playing || mode === 'lost';
const atkPress = () => { if (atkDown < 0) { atkDown = 0; atkHeavy = false; } }, atkRelease = () => { if (atkDown >= 0 && !atkHeavy) press.light = 1; atkDown = -1; };
const KEYS = { a: 'A', s: 'guard', d: 'swap', f: 'limit', ' ': 'jump' }, keyOf = e => KEYS[e.key.toLowerCase()]; // by the letter printed on the key, so other keyboard layouts match the labels
addEventListener('keydown', e => { if (e.code === 'Escape' && mode === 'trophies') return room3.escape(); if (e.code === 'Escape' && mode === 'maker') return creator.back(); if (e.code === 'Escape' && (mode === 'shop' || mode === 'tour')) return career.escape(mode); if (e.code === 'Escape' && (playing() || mode === 'tune')) return mode === 'tune' ? closeTune() : openTune(); if (!playing()) return; keys[e.code] = 1; const k = keyOf(e); if (k || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat || !k) return; k === 'A' ? atkPress() : k === 'guard' ? guardOn = true : k === 'swap' ? swapTarget() : press[k] = 1; });
addEventListener('keyup', e => { keys[e.code] = 0; const k = keyOf(e); if (k === 'A') atkRelease(); if (k === 'guard') guardOn = false; });
addEventListener('wheel', e => { if (!playing()) return; e.preventDefault(); if (e.ctrlKey) return; const k = e.deltaMode ? 16 : 1, d = v => clamp(v * k, -60, 60); camYaw += d(e.deltaX) * .0045 * T.drag; pitch = clamp(pitch - d(e.deltaY) * .006 * T.drag, -2, 4); look.rest = .7; }, { passive: false }); // two fingers on a touchpad turn the camera
const clearInput = () => { jumpHeld = false; for (const k in keys) keys[k] = 0; for (const k in press) press[k] = 0; stick.id = look.id = null; stick.x = stick.y = 0; atkDown = -1; guardOn = false; document.querySelectorAll('#pad .dn').forEach(b => b.classList.remove('dn')); drawStick(); };
addEventListener('blur', clearInput);
const cv = $('gl');
function drawStick() { const s = $('stick'), on = stick.id !== null; s.style.left = on ? clamp(stick.ox, 68, innerWidth - 68) + 'px' : ''; s.style.top = on ? clamp(stick.oy, 68, innerHeight - 70) + 'px' : ''; /* always drawn whole, even when the thumb lands near an edge */ s.style.bottom = on ? 'auto' : ''; s.style.opacity = on ? 1 : ''; s.firstElementChild.style.transform = `translate(${stick.x * 44}px,${-stick.y * 44}px)`; }
cv.addEventListener('pointerdown', e => { audioOn(); if (!playing()) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && stick.id === null) Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }), drawStick();
  else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }); });
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) { let x = (e.clientX - stick.ox) / 48, y = -(e.clientY - stick.oy) / 48; const l = hypot(x, y); if (l > 1) { if (l > 1.35) { stick.ox += (x - x / l * 1.35) * 48; stick.oy -= (y - y / l * 1.35) * 48; } x /= l; y /= l; } stick.x = x; stick.y = y; drawStick(); }
  else if (e.pointerId === look.id) { const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += abs(dx) + abs(dy); if (look.moved > 8) { camYaw -= dx * .0065 * T.drag; pitch = clamp(pitch + dy * .012 * T.drag, -2, 4); look.rest = .7; } } });
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; drawStick(); } else if (e.pointerId === look.id) { look.id = null; if (look.moved < 8 && e.type === 'pointerup' && e.pointerType !== 'mouse' && playing()) swapTarget(); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault());
for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(ev, e => { if (playing() && !e.target.closest('#tuneB, #leaveNow, #coach, #toFight, #lmB, #obB, #fiB')) e.preventDefault(); }, { passive: false });
for (const [id, k] of [['bA', 'A'], ['bJ', 'jump'], ['bG', 'guard'], ['bL', 'limit']]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); audioOn(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('dn'); k === 'A' ? atkPress() : k === 'guard' ? guardOn = true : press[k] = 1; if (k === 'jump') jumpHeld = true; });
  if (k === 'guard') b.addEventListener('pointermove', e => { if (!guardOn || !world?.moves) return; const r = $('bA').getBoundingClientRect(); if (hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width * .55) { guardOn = false; b.classList.remove('dn'); press.light = 1; } }); // one thumb: slide from Block onto Attack
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { b.classList.remove('dn'); if (k === 'A') atkRelease(); if (k === 'guard') guardOn = false; if (k === 'jump') jumpHeld = false; }); }
function swapTarget() { const me = world.f[0], o = world.f.filter(e => S.isEnemy(me, e) && hypot(e.x - me.x, e.z - me.z) < 20).sort((a, b) => ang(a) - ang(b)); if (!o.length) return; const i = o.findIndex(e => e.id === lockId); lockId = o[(i + 1) % o.length].id; lockHold = 4; look.rest = 0; }
const ang = e => abs(S.wrap(atan2(e.x - camP.x, e.z - camP.z) - camYaw)); let lockHold = 0;
function readInput(dt) {
  let x = stick.x, y = stick.y; x += (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); y += (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
  const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0;
  if (atkDown >= 0 && (atkDown += dt) > S.RULES.hold) atkHeavy = true; // held past a tap: the fight rules now fill the bar until it is let go
  return { x, y };
}

/* ---------- match ---------- */
let view = null, learn = null, trial = null; let cheerT = 0, cheerAt = 0, cheerFrom = 0, cheerY = 0, kick = 0; let world, eye = 0, said = 9, mode = 'menu', acc = 0, clock = 0, camYaw = 0, shake = 0, toastT = 0, endT = 0, floats = []; const camP = new THREE.Vector3(0, 3, -12), lookP = new THREE.Vector3(0, 1, 0);
const LIMITS = document.documentElement.dataset.view === 'limits', SPIRE = document.documentElement.dataset.view === 'tower', TREASURE = document.documentElement.dataset.view === 'treasures'; let STAGE = TREASURE ? 'brazil' : SHOWS[document.documentElement.dataset.view] ? document.documentElement.dataset.view : ''; if (STAGE && !TREASURE) HUNT.on = 0; // the preview pages for the Limit Breaks, The Spire and the World Tour stages
let crowded = false;
const falling = new SkyDrop({ scene, fx, snd, calm }); let skyDrop = !/^#(test|lazy)$/.test(location.hash); // the tests start on the ground unless they ask
const setup = (demo, crew, how) => { falling.stop(); document.body.classList.remove('falling'); if (demo) { const k = starKey(); if (!star || star.k !== k) { newStar(); if (star) star.k = k; } }
  for (const v of M) unmake(v); M.length = 0; fx.clear(); slot.off(); for (const g of itemMesh.values()) scene.remove(g); itemMesh.clear();
  const rest = [...HOSTS].filter(i => i !== pick.flag).sort(() => random() - .5), lv = pick.level, m = demo ? 'ffa' : SPIRE ? 'tower' : view || learn || trial ? 'train' : pick.mode, F = [{ team: 0, flag: pick.flag, bot: demo ? 'normal' : null }];
  if (m === 'duel') F.push({ team: 1, flag: rest[0], bot: lv });
  if (m === 'train') F.push({ team: 1, flag: rest[0], bot: 'still' }); if (m === 'train' && (trial || learn?.pro)) for (let i = 1; i < (LIMITS ? 5 : 3); i++) F.push({ team: 1, flag: rest[i], bot: 'still' });
  if (m === 'ffa') for (let i = 1; i < 4; i++) F.push({ team: i, flag: rest[i], bot: demo ? 'normal' : lv });
  if (m === 'squad') for (let i = 1; i < 6; i++) F.push({ team: i % 2, flag: i % 2 ? rest[0] : pick.flag, bot: lv });
  if (m === 'tower') for (let i = 1; i < 9; i++) F.push({ team: i / 3 | 0, flag: i < 3 ? pick.flag : rest[i / 3 | 0], bot: 'normal' });
  if (crew) F.splice(0, 9, ...crew); cheerT = 0; confetti.visible = false;
  if (STAGE && tower && tower === shows[STAGE]) { const { R, home } = SHOWS[STAGE]; F.length = 0; F.push(...R.lineup(pick.flag, pick.flag === home || home === 'en' && pick.flag === 'gb' ? 'us' : home)); how = { stage: { ...R[STAGE.toUpperCase()], blade: tower.blade || '' }, drops: false, ...how }; }
  const alone = demo && !have(RIVALS); if (alone) F.length = 1; // the heroes in the background join once they have arrived
  world = S.createWorld({ fighters: F, tune: T, endless: demo || !how?.stage && (m === 'train' || m === 'tower'), map: tower ? 'tower' : 'arena', timeline: !!crew, orbs: m === 'train' || STAGE || LIMITS || how?.drops === false ? null : {}, ...how }); rigRules.ten = { ...S.TEN, of: S.tenOf }; eye = 0; said = 9; world.events.length = 0;
  world.f.forEach(f => { f.champion = !!F[f.id].champion; f.tag = F[f.id].tag || ''; f.cpu = F[f.id].cpu; f.name = F[f.id].cpu ? '' : F[f.id].name || ''; if (F[f.id].hero) { f.fit = F[f.id].fit; f.cape = F[f.id].cape; f.prize = F[f.id].prize; } f.look = F[f.id].hero || f.boss || lookAt(f.id, f.team); const v = makeFighter(f, f.id === 0 && !demo); v.me = f.id === 0 && !demo; if (!v.me && !demo && f.team === 0) v.ring.material.color.set('#3da5ff'); M.push(v); }); crowded = !alone; if (alone) for (const o of [M[0].root, M[0].ring, M[0].rig.capeMesh]) o.visible = false;
  lockId = -1; lockHold = 0; floats = []; acc = 0; pitch = 0; const p = world.f[0]; camYaw = p.yaw; camP.set(p.x - sin(camYaw) * 9, p.y + 5, p.z - cos(camYaw) * 9);
  if (!demo) buildPanels();
};
let kind = '', told = 0; /* for the daily totals */
function start(crew, how) {
  const P = fightPacks(); if (!have(P)) return hold(P, { t: 'Getting the arena ready' }, () => start(crew, how)); kind = trial || STAGE || learn ? '' : career.trip ? 'tour' : room?.rules ? 'custom' : net && !room?.queue ? 'friend' : 'fight'; if (kind) { count('start-' + kind); if (!told) { told = 1; count('flag-' + pick.flag); } } tip?.play(); audioOn(); endT = lostT = nextT = 0; clearInput(); setup(false, crew, how); if (net?.playing) net.begin(world); show('play'); music.play(''); music.play('battle'); if (world.stage && HUNT.on) music.treats(); music.ahead('victory', ...(world.stage ? [] : ['final'])); const go = () => { toast('Fight!', .9, 1, world.stage ? 'low' : ''); snd('fight', 1); }, boss = !world.stage && !trial && world.f.find(f => f.id && f.boss), begin = () => { if (boss) meet(boss, go); else go(); };
  if (!skyDrop || learn || trial || net?.playing && net.fall < 3) return begin(); const stage = world.stage; document.body.classList.add('falling'); // everyone comes down, but on a World Tour stage the rivals are already waiting at their posts
  falling.start(world, f => !stage || f.team === 0, () => { document.body.classList.remove('falling'); for (const k in press) press[k] = 0; atkDown = -1; const p = world.f[0]; camYaw = p.yaw; pitch = 0; begin(); }); }
/* Where the fight's own camera stands behind you while you wait. */
function homeView() { const f = world.f[0], s = sin(f.yaw), c = cos(f.yaw), sx = -c * T.side, sz = s * T.side, eye = new THREE.Vector3(f.x - s * T.dist + sx, f.y + T.height, f.z - c * T.dist + sz); tower?.under(eye, M[0]); return { eye, look: new THREE.Vector3(f.x + s * 2.4 + sx * .75, f.y + 1.35, f.z + c * 2.4 + sz * .75) }; }
/* The boss's name card, just before that fight: everything holds still, then the fight goes on from the same moment. In Japan the thief makes way for Oyama here. */
let meeting = null, card = null;
function meet(f, then) {
  if (!f) return; const p = world.f[0]; if (f.look !== f.boss) { f.look = f.boss; unmake(M[f.id]); M[f.id] = Object.assign(makeFighter(f, false), { me: false }); M[f.id].rig.capeFresh = 1; } Object.assign(M[f.id], { px: f.x, py: f.y, pz: f.z, near: true });
  card ||= new NameCard({ calm, sprite, size: sizeOf }); f.yaw = atan2(p.x - f.x, p.z - f.z); M[f.id].yaw = f.yaw; clearInput(); meeting = f; show('view'); camP.set(f.x, f.y + 1, f.z);
  card.open(f.boss, f, () => { meeting = null; camYaw = atan2(f.x - p.x, f.z - p.z); pitch = 0; camP.set(p.x - sin(camYaw) * 9, p.y + 5, p.z - cos(camYaw) * 9); cam.fov = T.fov; cam.updateProjectionMatrix(); lockId = f.id; lockHold = 4; show('play'); then?.(); });
}

/* World Tour and the shop [owner, Dec 28]. Outfits and the cape are looks only: nothing here changes how anyone fights. */
let lostT = 0;
const career = new Career({ pick, FLAGS, sprite: (...a) => sprite(...a), show, start, goTo, goHome, have, need, packsFor, wait: (...a) => hold(...a), place: placePack, boss: bossPack, flag: flagPack, fight: () => fightPacks(), snd: n => sfx.play(n), newStar: () => { newStar(); star.k = starKey(); }, heroPicked: () => heroPicked(), maker: () => openMaker(), makeOwn: () => makeOwn(), get online() { return ONLINE; }, host: () => hostRoom(), trophies: () => openTrophies(), face: (...a) => face(...a),
  leave: () => leave(),
  carryOn() { if (!S.carryOn(world)) return; clearInput(); endT = lostT = 0; eye = 0; show('play'); snd('power', 1); } });
/* The character changed: save it, and redraw every small picture of it. */
const heroPicked = () => { save(); for (const k in faceShots) if (made(k) && !k.startsWith(pick.mine)) delete faceShots[k]; markHero(); };
const creator = new Creator({ pick, show, have, packsFor, wait: (...a) => hold(...a), goHome, enlist, heroPicked: () => heroPicked(), newStar: () => { newStar(); star.k = starKey(); }, career: () => career });
const starKey = () => career.wears() + pick.flag + JSON.stringify(career.shown()) + prizeOn() + have(starPacks(), prizeOn() && 'prizes'), drop1 = s => { if (s) { s.brolly?.mat.dispose(); scene.remove(s.root, s.capeMesh); s.dispose(); } return null; };
/* A country's prize shows on whoever you see of yourself, except a boss, and while you make a character, so it hides nothing. */
const prizeOn = () => mode === 'maker' || isBoss(career.wears()) ? '' : career.wallet.back, starPacks = () => packsFor(career.wears(), career.shown().fit), fightPacks = () => [RIVALS, 'powers', packsFor(pick.look, career.dress().fit), flagPack(pick.flag), career.wallet.back ? 'prizes' : []];
/* Out of any fight, back to the quiet fight behind the menus. */
function leave() { learn?.close?.(); learn = null; lobby.leave(ME); room = null; endT = nextT = lostT = 0; clearInput(); const demo = idle() && !tower; goTo('day'); if (!demo) setup(true); music.play('menu'); }
/* ---------- treasures ---------- */
HUNT.has = k => career.wallet.found(k); HUNT.found = k => { tip?.quiet(); if (career.wallet.find(k)) career.trip?.found.push(k); };
const trophyRoom = () => ({ scene, calm, wallet: career.wallet, flag: flagOf, name: k => k === 'us' ? 'the USA' : FLAGS[k][0], snd: n => { audioOn(); sfx.play(n); }, rules: rigRules, champion: async () => { const l = career.doll, [, a, b] = FLAGS[pick.flag]; await need(packsFor(l, 'gold')); return new Rig(l, a, b, flagImg[pick.flag], { fit: 'gold' }); } });
/* The trophy room, from the World Tour map. */
const openTrophies = () => hold(['trophies', 'prizes', ...LANDS.map(k => flagPack(k))], { t: 'Opening the trophy room' }, () => { room3 ||= new Trophies({ ...trophyRoom(), back: () => { room3.open(false); view = null; cam.clearViewOffset(); career.openMap(); } }); career.trip = null; leave(); view = room3; room3.open(true); show('trophies'); });
/* The character screen opens at once. Your own pictures come first, then every hairstyle quietly. */
const makeOwn = () => hold([packsFor(pick.mine)], { t: 'Getting your character ready' }, () => { creator.make(); soon(HAIRS.slice(1).map(h => 'hair-' + h[0]), 'head-m', 'head-f', 'starter_m', 'starter_f'); }), openMaker = after => hold([packsFor(pick.look, career.dress().fit)], { t: 'Getting your fighter ready' }, () => { creator.open(after); });
/* ---------- waiting ----------
   hold() fetches what is missing, then goes on. The card only shows if it takes longer than a blink. A download that fails says so, with a way to try again and a way back. */
let holding = 0;
function hold(packs, say, then) {
  if (have(packs)) { holding++; $('hold').hidden = true; return then(); } const me = ++holding, card = $('hold'), bar = $('holdB').firstChild, before = document.activeElement; clearInput(); card.classList.add('blind'); card.hidden = false; card.className = 'sheet blind'; $('holdT').textContent = say.t; $('holdS').textContent = say.s || ''; $('holdF').hidden = !say.flag; if (say.flag) sprite($('holdF'), say.flag); $('holdE').hidden = true; $('holdB').hidden = false;
  const show = setTimeout(() => { if (me === holding) card.classList.remove('blind'); }, 220), set = k => { if (me === holding) { bar.style.transform = `scaleX(${k})`; $('holdB').setAttribute('aria-valuenow', round(k * 100)); } }; set(.04);
  const end = () => { clearTimeout(show); card.hidden = true; }, go = again => need([packs], k => set(max(.04, k))).then(() => { if (me !== holding) return; end(); before?.focus?.({ preventScroll: true }); then(); }, () => { if (me !== holding) return; clearTimeout(show); card.classList.remove('blind'); $('holdB').hidden = true; $('holdE').hidden = false; $('holdR').onclick = () => { if (again > 1) return location.reload(); $('holdE').hidden = true; $('holdB').hidden = false; set(.04); go(again + 1); }; $('holdX').onclick = () => { holding++; end(); if (mode !== 'menu' && mode !== 'maker' && mode !== 'shop') goHome(); }; $('holdR').focus({ preventScroll: true }); }); go(0);
}
/* What to fetch while they look around: the rivals, then the next World Tour arena, then the battle music. */
function lookAhead() {
  if (SAFE > 3) return;
  const t = career.wallet.tour, n = t ? min(7, t.at + (mode === 'play' ? 1 : 0)) : 0; soon(RIVALS, 'powers', placePack(STOPS[n].place), bossPack(n)); if (sfx.ready()) music.ahead('battle');
}
/* ---------- arenas ---------- */
/* This page has no match server yet, so the lobby runs here and simulated players fill it. Online, the server runs the same rooms.js. */
const ONLINE = document.documentElement.dataset.online !== undefined, ME = 'me', lobby = new Lobby({ rng: random }); let room = null, net = null, queue = null, stay = '', crowdT = 0, crowdN = 0, listT = 0, nextT = 0, link = readCode(location.search);
const crowd = new Map();
/* The test page's computer players: often from a country that is already waiting for more, else from anywhere. */
const crowdFlag = () => { const w = [...lobby.rooms.values()].filter(r => r.phase === 'gathering').flatMap(r => r.squads.filter(q => q.players.length && q.players.length < 3)).map(q => q.flag); return w.length && random() < .55 ? w[random() * w.length | 0] : POOL[random() * POOL.length | 0]; };
function lobbyTick(dt) {
  lobby.tick(dt);
  for (crowdT += dt; crowdT > .42; crowdT -= .42) { const id = 'c' + ++crowdN; lobby.enter(id, { room: crowdN % 14 === 0 ? lobby.create().id : 0, // now and then someone opens an arena for friends
     flag: random() < .1 ? pick.flag : crowdFlag() }); crowd.set(id, lobby.t + 70 + random() * 40); }
  for (const [id, t] of crowd) if (t < lobby.t) { lobby.leave(id, true); crowd.delete(id); }
}
for (let i = 0; i < 120; i++) lobbyTick(.5); // so the list already has arenas in it
{ const f = new URLSearchParams(location.search).get('flag'); if (link) { if (FLAGS[f]?.at >= 0) { pick.flag = f; pick.chosen = true; } $('invite').hidden = false; $('invite').textContent = 'You are invited to arena ' + link; } }
/* ---------- two real players [owner, Dec 29, 2026] ----------
   Only in the build made for the match server (tools/build.mjs … online). Each code is one arena on the server; both phones open it with the same link. */
const seatKey = (() => { const make = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); try { return sessionStorage.seat ||= make(); } catch { return make(); } })(), knownLook = l => made(l) ? !!read(l) : typeof l === 'string' && Object.hasOwn(HERO, l);
/* A room of your own [owner, Dec 29]: only All-access can open one, joining is free. The phone keeps your last choices.
   Until there are accounts the server can't check who bought All-access: coins live on the phone. */
let want = null, hosting = false; /* the way the friend fight was asked for; you made this room */ let make = null; const usual = () => { try { return clean({ ...USUAL, ...JSON.parse(localStorage.getItem('brawler-room')) }); } catch { return { ...USUAL }; } };
function openPals(on) { $('pals').hidden = !on; $('palW').textContent = ''; if (on) { $('palC').value = ''; $('hostS').textContent = career.wallet.owns('pass') ? 'Your rules, up to 24 players' : 'Your rules, up to 24 players. Needs All-access'; $('duelB').focus({ preventScroll: true }); } else if (mode === 'menu') $('roomsB').focus({ preventScroll: true }); }
function openSides(on) { $('sides').hidden = !on; if (on) { openPals(false); for (const d of $('sides').querySelectorAll('.duo')) d.firstChild.replaceChildren(likeness(pick.look, pick.flag, career.dress().fit || '', true)); $('sidesX').focus({ preventScroll: true }); } }
/* Back from a waiting room: to the step before it. A friend who came by a link goes to the menu. */
function leaveRoom() { const step = hosting && (room?.custom ? openPals : openSides); goHome(); if (step) step(true); }
function hostRoom() { openPals(false); if (!career.wallet.owns('pass')) { return career.openShop('menu', 'pass'); } career.tryOn = null; goOnline('A' + lobby.newCode().slice(1), usual()); }
const tidyFighter = c => { c.name = cleanName(c.name); if (c.hero && !knownLook(c.hero)) { c.hero = LOOKS[0]; delete c.fit; } if (c.flag !== 'bot' && !FLAGS[c.flag]) c.flag = 'us'; if (made(c.hero)) enlist(c.hero); };
/* Somebody new has joined the fight: a computer fighter becomes them, and its team may now fight for their country. Each changes once its pictures are here, one at a time, so the fight never stutters. */
function swapIn(l) {
  const w = world; l.forEach(([i, c], k) => { tidyFighter(c); need([c.hero && !c.cpu ? packsFor(c.hero, c.fit || '') : [], prizesOf([c]), flagPack(c.flag)]).then(() => setTimeout(() => {
    if (world !== w) return; const f = w.f[i], v = M[i]; Object.assign(f, { flag: c.flag, tag: c.tag || '', cpu: c.cpu, name: c.cpu ? '' : c.name }); if (i && !c.cpu) Object.assign(f, { bot: null, look: c.hero, fit: c.fit, cape: c.cape, prize: c.prize });
    unmake(v); M[i] = Object.assign(makeFighter(f, !i), { me: !i, px: v.px, py: v.py, pz: v.pz, x: v.x, y: v.y, z: v.z, yaw: v.yaw }); M[i].rig.capeFresh = 1; if (i && !f.team) M[i].ring.material.color.set('#3da5ff'); if (!f.team) buildPanels();
  }, k * 50)).catch(() => {}); });
}
function goOnline(code, own = null, pals = null) {
  make = own; want = pals; hosting = !!own || pals !== null; openPals(false); openSides(false);
  audioOn(); music.ahead('battle'); net?.close(); link = ''; $('invite').hidden = true; openRooms(false); $('lobNote').textContent = ''; const fight = isMatch(code), mine = new Net({ url: location.origin.replace(/^http/, 'ws') + '/arena/' + code, key: seatKey, hi: () => { const d = career.dress(); return { flag: pick.flag, look: pick.look, fit: d.fit || '', cape: d.cape ? 1 : 0, prize: career.wallet.back, name: pick.name, ...(make ? { make } : {}) }; }, on: { room: r => mine === net && netRoom(r), go: (crew, map, n, rules) => { if (mine !== net) return; const at = placeOf({ id: n, rules }); crew.forEach(tidyFighter); { const P = [fightPacks(), prizesOf(crew), ...crew.filter(c => c.hero && !c.cpu).map(c => packsFor(c.hero, c.fit || '')), ...crew.filter(c => !c.cpu && c.flag !== 'bot').map(c => flagPack(c.flag))]; if (!have(P)) return hold(P, { t: 'Getting the arena ready' }, () => mine === net && mine.on.go(crew, map, n, rules)); } if (placeNow !== at) { const P = [placePack(at)]; if (!have(P)) return hold(P, { t: PLACES[at] }, () => mine === net && mine.on.go(crew, map, n, rules)); goTo(at); } start(crew, { tune: { ...S.DEFAULT_TUNE }, ...(rules ? worldRules(rules, crew.length) : {}) }); }, swap: l => mine === net && swapIn(l), lost: () => drawLine(), back: () => drawLine(), end: why => { if (mine !== net) return; if (fight && why === 'done') { if (mode === 'cheer' || mode === 'end') net = null; else goNext(); return; } goHome(); $('invite').hidden = false; $('invite').textContent = why === 'full' ? isRoom(code) ? `That room already has ${SEATS} players.` : 'That arena already has two players.' : why === 'closed' ? 'That room has closed. Ask your friend for a new link.' : why === 'idle' ? 'Nobody started, so the room closed.' : why === 'moved' ? 'This arena is open in another window.' : 'The connection was lost. Tap ' + (fight ? 'Fight' : 'Play with friends') + ' to start again.'; } } }); net = mine;
  if (fight) return;
  room = { id: 0, code, net: 1, custom: isRoom(code), rules: own, pals: want, phase: 'gathering', squads: [{ flag: pick.flag, players: [ME] }, { flag: '', players: [] }] }; if (mode !== 'lobby') { clearInput(); endT = 0; } show('lobby'); drawLobby(); music.play('menu');
}
/* ---------- a Fight with real players [owner, Dec 29, 2026] ----------
   The doorman (server/match.js) keeps the waiting room; this only shows it. When it says where the fight is, the phone goes there with its pictures ready. */
function goFight({ code = '', note = '' } = {}) {
  audioOn(); music.ahead('battle'); net?.close(); net = null; queue?.stop(); link = ''; $('invite').hidden = true; openPals(false); endT = nextT = 0; soon(fightPacks()); if (code) stay = code;
  const here = r => { if (placeNow !== placeOf(r) || mode !== 'lobby') { clearInput(); goTo(placeOf(r)); setup(true); show('lobby'); music.play('menu'); } drawLobby(); };
  const mine = queue = new Queue({ url: location.origin.replace(/^http/, 'ws') + '/fight', key: seatKey, code, hi: () => { const d = career.dress(); return { flag: pick.flag, look: pick.look, fit: d.fit || '', cape: d.cape ? 1 : 0, prize: career.wallet.back, name: pick.name }; }, on: {
    spot(m) {
      if (mine !== queue) return; if (m.stay) stay = m.stay; room = { id: m.id, code: m.code, queue: 1, phase: 'gathering', startsAt: lobby.t + m.left, squads: m.teams.map(([flag, n], t) => ({ flag: flag && !FLAGS[flag] ? 'us' : flag, players: Array.from({ length: n }, (_, i) => t === m.team && !i ? ME : 'p' + t + i) })) };
      $('lobNote').textContent = m.note === 'full' ? 'That arena was full, so you are in the next one.' : ''; const r = room, P = [placePack(placeOf(r))]; if (have(P)) here(r); else hold(P, { t: PLACES[placeOf(r)] }, () => { if (mine === queue && room) here(room); }); need([...new Set(m.teams.map(t => t[0]).filter(f => FLAGS[f]))].map(flagPack)).catch(() => {});
    },
    meet(m) { if (mine !== queue) return; queue = null; if (m.stay) stay = m.stay; if (m.late || !room) room = { id: 0, code: stay, queue: 1, phase: 'fighting', startsAt: lobby.t, squads: [{ flag: pick.flag, players: [ME] }] }; /* a fight that is already on */ room.meet = 1; const r = room; goOnline(m.code); room = r; if (mode === 'lobby') drawLobby(); },
    end(why) { if (mine !== queue) return; queue = null; if (why === 'moved') { goHome(); $('invite').hidden = false; $('invite').textContent = 'This game is open in another window.'; return; } alone(); } } });
}
/* No way to the server: the fight goes on against computer fighters, and says so. */
function alone() { room = null; const { room: r } = lobby.enter(ME, { flag: pick.flag }); for (const q of r.squads) q.players = q.players.filter(p => p === ME || crowd.has(p)); enterRoom(r, 'alone'); }
function matchRoom(r) {
  const n = net, at = placeOf({ id: r.n }), all = r.players.filter(q => knownLook(q.look)); for (const q of all) if (made(q.look)) enlist(q.look); if (r.phase !== 'wait') return; if (room.asked === n) return; room.asked = n;
  need([placePack(at), fightPacks(), prizesOf(r.players), ...all.map(q => packsFor(q.look, q.fit || '')), ...r.players.filter(q => FLAGS[q.flag]).map(q => flagPack(q.flag))]).then(() => { if (net === n) n.say({ t: 'ready', n: r.n }); }, () => { if (net === n) $('lobNote').textContent = 'The arena did not load. Check your connection, then leave and come back.'; });
}
function netRoom(r) {
  if (r.match) return matchRoom(r);
  if (r.rules) return customRoom(r);
  const fresh = room.id !== r.n || room.net < 2; Object.assign(room, { duo: [r.players.find(q => q.id === r.you), r.players.find(q => q.id !== r.you)].filter(Boolean), id: r.n, net: 2, phase: r.phase === 'fight' ? 'fighting' : 'gathering', left: r.left, pals: want !== null && r.host === r.you ? want : r.pals, mayPick: r.host === r.you, squads: [0, 1].map(i => { const p = i ? r.players.find(q => q.id !== r.you) : r.players.find(q => q.id === r.you); return { flag: p ? FLAGS[p.flag] ? p.flag : 'us' : '', players: p ? [i ? 'friend' : ME] : [], here: p?.here }; }) }); if (r.phase === 'fight') return; if (want !== null && room.mayPick) { if (!!r.pals !== !!want) net.say({ t: 'pals', on: want }); else want = null; }
  const at = placeOf(room); if (fresh && have([placePack(at)])) { nextT = 0; goTo(at); setup(true); show('lobby'); }
  const friend = r.players.find(q => q.id !== r.you), P = [placePack(at), fightPacks(), prizesOf(r.players), friend && knownLook(friend.look) ? packsFor(friend.look, friend.fit || '') : [], friend && FLAGS[friend.flag] ? flagPack(friend.flag) : []], n = net; if (friend && made(friend.look) && knownLook(friend.look)) enlist(friend.look);
  need(P).then(() => { if (net !== n || room?.id !== r.n) return; if (placeNow !== at) { goTo(at); setup(true); if (mode === 'lobby') show('lobby'); } n.say({ t: 'ready', n: r.n }); }, () => { if (net === n) { $('lobNote').textContent = 'The arena did not load. Check your connection, then leave and come back.'; } });
}
/* The waiting room of a custom room: everyone sees the rules, the host changes them. */
function customRoom(r) {
  const was = room.rules?.map, first = room.net < 2; Object.assign(room, { id: r.n, net: 2, rules: r.rules, host: r.host, go: r.go, you: r.you, all: r.players, left: r.left, phase: r.phase === 'fight' ? 'fighting' : 'gathering' }); if (r.host === r.you) { make = r.rules; try { localStorage.setItem('brawler-room', JSON.stringify(r.rules)); } catch {} }
  if (mode === 'lobby') drawLobby(); if (r.phase === 'fight') return; const at = r.rules.map, n = net, friends = r.players.filter(q => q.id !== r.you && knownLook(q.look)); for (const q of friends) if (made(q.look)) enlist(q.look);
  const arrive = () => { if (placeNow !== at || mode !== 'lobby') { nextT = 0; goTo(at); setup(true); show('lobby'); } }; if (!first && was === at && placeNow === at && have([placePack(at)])) arrive();
  need([placePack(at), fightPacks(), prizesOf(r.players), ...friends.map(q => packsFor(q.look, q.fit || '')), ...r.players.filter(q => FLAGS[q.flag]).map(q => flagPack(q.flag))]).then(() => { if (net !== n || room?.id !== r.n || room.rules.map !== at || room.phase !== 'gathering') return; arrive(); if (!r.players.find(q => q.id === r.you)?.ok) n.say({ t: 'ready', n: r.n, at }); }, () => { if (net === n) $('lobNote').textContent = 'The arena did not load. Check your connection, then leave and come back.'; });
}
const SQUADC = ['#2360c4', '#d1335b', '#1d8a4e', '#c77a00', '#7a45c9', '#0e8c94', '#b0459a', '#5b6572'];
function drawCustom() {
  const r = room.rules || USUAL, all = room.all || [], mine = room.host === room.you, s = ceil(room.left || 0), late = all.filter(p => !p.ok).length, team = sides(r, all.length), on = room.phase === 'fighting', can = canStart(r, all.length);
  const say = !room.all ? 'Opening the room' : on ? 'A fight is on. You are in the next one.' : s ? `Starts in ${s}` : room.go ? 'Waiting for every phone to load' : mine ? can ? all.length < 2 ? 'Invite friends, or start alone.' : late ? 'Someone is still loading.' : 'Everyone is ready.' : 'Without computer rivals you need a friend here.' : 'The host starts the fight.';
  if (s && s !== beep && s < 4) snd('tick', 1, null, s === 1 ? 1.3 : 1); beep = s; const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }; put('lobT', mine || !room.all ? 'Your room' : 'Friend\u2019s room'); put('lobC', 'Room ' + room.code); put('lobN', String(all.length || 1)); put('lobOf', ' of ' + SEATS); put('lobS', say); $('lobWays').hidden = true; $('inviteB').hidden = all.length >= SEATS; $('wait').hidden = !s; $('wait').firstChild.style.transform = `scaleX(${s / 3})`; $('startB').hidden = !mine || on || !can; $('startB').disabled = !!room.go || !!s; { const lone = all.length < 2; $('inviteB').className = lone && mine ? 'go' : 'pick'; $('startB').className = lone ? 'pick' : 'go'; }
  const key = JSON.stringify([r, all.map(p => [p.id, p.flag, p.ok]), room.host, room.you, on]); if ($('roomy').dataset.k === key) return; $('roomy').dataset.k = key; $('roomy').className = mine ? '' : 'guest';
  $('crew8').className = all.length > 8 ? 'many' : ''; // a crowd: smaller tiles, flags only
  $('crew8').replaceChildren(...Array.from({ length: all.length > 8 ? ceil(all.length / 12) * 12 : 8 }, (_, i) => { const p = all[i], d = document.createElement('div'), t = document.createElement('span'); d.className = 'pal' + (p ? p.id === room.you ? ' me' : p.ok ? '' : ' load' : ' none'); if (!p) { t.textContent = 'Open'; d.append(t); return d; } const f = document.createElement('i'); sprite(f, FLAGS[p.flag] ? p.flag : 'us'); if (max(...team) < 8) d.style.setProperty('--c', SQUADC[team[i]]); /* more teams than colours: no colour, or strangers would look like a team */ t.textContent = p.id === room.you ? 'You' : p.name && all.length <= 8 && p.ok ? p.name : p.id === room.host ? 'Host' : p.ok ? 'Ready' : 'Loading'; d.append(f, t); return d; }));
  const top = $('ruleset').scrollTop, held = document.activeElement?.closest?.('#ruleset button'), at = held && [held.dataset.k, held.dataset.v];
  $('ruleset').replaceChildren(...Object.entries(CHOICES).map(([k, [name, opts]]) => { const d = document.createElement('div'), b = document.createElement('b'); d.className = 'rule'; b.textContent = name; d.append(b); if (!mine) { const p = document.createElement('p'); p.textContent = opts[r[k]]; d.append(p); return d; }
    const g = document.createElement('div'); g.className = 'tabs'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); for (const [v, t] of Object.entries(opts)) { const q = document.createElement('button'); q.textContent = t; q.dataset.k = k; q.dataset.v = v; q.className = r[k] === v ? 'on' : ''; q.setAttribute('aria-pressed', r[k] === v); g.append(q); } d.append(g); return d; }));
  if (at) $('ruleset').querySelector(`[data-k="${at[0]}"][data-v="${at[1]}"]`)?.focus({ preventScroll: true }); $('ruleset').scrollTop = top;
}
$('ruleset').onclick = e => { const b = e.target.closest('button'); if (!b || room?.host !== room?.you || room.go || room.left) return; sfx.play('tap'); const one = { [b.dataset.k]: b.dataset.v }; room.rules = clean({ ...room.rules, ...one }); net.say({ t: 'rules', rules: one }); drawCustom(); };
$('startB').onclick = () => net?.say({ t: 'start' });
/* A small counter of how long your moves take to reach the server and come back. */
function drawLine() { const o = $('line'), on = net?.playing && mode === 'play'; o.hidden = !on; if (!on) return; const t = net.lostAt ? 'Reconnecting…' : round(net.lag) + ' ms'; if (o.textContent !== t) o.textContent = t; o.className = net.lostAt || net.lag > LINE.slow ? 'slow' : ''; }
function goIn(how = {}) {
  if (ONLINE) return goFight(how);
  audioOn(); music.ahead('battle'); const { room: r, note } = lobby.enter(ME, { flag: pick.flag, ...how }); enterRoom(r, note);
}
function enterRoom(r, note) {
  const P = [placePack(placeOf(r))]; if (!have(P)) return hold(P, { t: PLACES[placeOf(r)] }, () => enterRoom(r, note)); soon(fightPacks());
  room = r; link = ''; goTo(placeOf(r)); $('invite').hidden = true; openRooms(false); $('lobNote').textContent = note === 'full' ? 'That arena was full, so you are in the next one.' : note === 'closed' ? 'That arena has closed, so you are in a new one.' : note === 'alone' ? 'No connection to other players. This arena is all computer fighters.' : ONLINE ? '' : 'Test page: everyone else is a computer player.';
  if (r.phase !== 'gathering') return drop(); if (mode !== 'lobby' || !!tower !== !!world.tall) { clearInput(); endT = 0; setup(true); } show('lobby'); drawLobby(); music.play('menu');
}
/* All 24 seats drop in, your squad first. Seats nobody took go to bots. */
function drop() {
  const mine = room.squads.find(q => q.players.includes(ME)), squads = [mine, ...room.squads.filter(q => q !== mine)];
  const crew = fillTeams(room.squads.map(q => ({ flag: q.flag, seats: (q === mine ? [ME, ...q.players.filter(p => p !== ME)] : q.players).map(p => ({ bot: p === ME ? null : pick.level })) })), { pool: POOL, level: pick.level, rng: random }); // colours in the order the teams were made
  start(squads.flatMap((q, team) => crew.filter(c => c.team === room.squads.indexOf(q)).map(c => ({ ...c, team }))));
}
const placeOf = r => r.rules ? r.rules.map : ['day', 'night', 'tower'][r.id % 3]; // arenas take turns, so staying on shows all three
let beep = 9;
/* Quick fight: against each other or together. Whoever makes the link picks before there is a link; the friend sees the choice. From the second match on it can be switched. */
/* A fighter as a picture: the drawing where there is one, else a photo of the character they made. right: looking to the right. */
function likeness(look, flag, fit, right) { if (!made(look)) { const p = new Image(); p.alt = ''; p.src = url('art/card-' + look + '.webp'); if (right) p.className = 'turn'; return p; } const c = have(packsFor(look, fit)) ? portrait(look, flag, true, fit) : document.createElement('canvas'); if (!right) c.className = 'turn'; return c; }
/* A quick fight with a friend: two people, so two characters [owner, Dec 30]. */
function drawPair() {
  const box = $('squads'), [a, b] = room.duo || [{ look: pick.look, flag: pick.flag, fit: career.dress().fit || '', name: pick.name }], key = JSON.stringify([a, b, room.pals, b && have(packsFor(b.look || 'tarn', b.fit || ''))]); if (box.dataset.k === key) return; box.dataset.k = key; box.className = 'pair';
  const one = (p, me) => { const f = document.createElement('div'), i = document.createElement('i'), t = document.createElement('span'); f.className = 'face2' + (p ? '' : ' none'); if (p) i.append(likeness(knownLook(p.look) ? p.look : 'tarn', FLAGS[p.flag] ? p.flag : 'us', p.fit || '', me || !!room.pals)); t.textContent = p?.name || (me ? 'You' : 'Your friend'); f.append(i, t); return f; }, mid = document.createElement('b'); mid.textContent = room.pals ? '+' : 'VS'; box.replaceChildren(one(a, true), mid, one(b));
}
const WAYS = ['Against each other', 'Together'];
function drawSides() {
  const on = room.pals ? 1 : 0, may = room.net < 2 || room.mayPick, B = $('swapB'); B.hidden = !(room.net === 2 && may && room.id > 0); B.textContent = 'Switch to: ' + WAYS[1 - on];
  $('sidesT').textContent = (may ? '' : 'Your friend chose this. ') + (on ? 'You two and a computer teammate against 7 teams.' : 'You and your friend lead rival teams. Computer fighters fill the rest.');
}
function drawLobby() {
  const own = !!room.custom; $('squads').hidden = own; $('quick').hidden = own; $('sidesQ').hidden = !room.net || !!room.queue || !!room.meet; $('roomy').hidden = !own; $('lobby').classList.toggle('host', own); if (own) return drawCustom(); $('startB').hidden = true; $('wait').hidden = false;
  if (room.net) { const s = ceil(room.left || 0), two = room.squads[1].players.length, say = s ? `Starts in ${s}` : two ? 'Getting the arena ready' : 'Waiting for your friend. Send them the link.'; if (s && s !== beep && s < 4) snd('tick', 1, null, s === 1 ? 1.3 : 1); beep = s; $('lobT').textContent = WAYS[room.pals ? 1 : 0]; $('lobWays').hidden = true; $('lobC').textContent = `${PLACES[placeOf(room)]} · Code ${room.code}`; $('lobN').textContent = 1 + two; $('lobOf').textContent = ' of 2'; $('wait').firstChild.style.transform = `scaleX(${s ? s / 3 : two ? 1 : 0})`; if ($('lobS').textContent !== say) $('lobS').textContent = say; $('inviteB').hidden = two > 0; $('inviteB').className = 'go'; drawSides(); return drawPair(); }
  $('lobOf').textContent = ' of 24'; $('inviteB').hidden = !!room.meet; $('inviteB').className = 'pick'; const n = lobby.count(room), s = max(0, room.startsAt - lobby.t); if (s < 3 && ceil(s) !== beep && s > 0) snd('tick', 1, null, ceil(s) === 1 ? 1.3 : 1); beep = ceil(s); $('lobT').textContent = PLACES[placeOf(room)]; $('lobWays').hidden = placeOf(room) !== 'tower'; $('lobC').textContent = 'Arena ' + room.code; $('lobN').textContent = n; $('wait').firstChild.style.transform = `scaleX(${s / ROOM.gather})`; const say = room.meet || room.queue && s <= 0 ? 'Getting the arena ready' : 'Starts in ' + ceil(s) + (ceil(s) === 1 ? ' second' : ' seconds') + ', or as soon as it fills. Computer fighters take empty places.'; if ($('lobS').textContent !== say) $('lobS').textContent = say;
  drawSquads();
}
function drawSquads() {
  if ($('squads').className === 'pair') { $('squads').className = ''; $('squads').replaceChildren(); $('squads').dataset.k = $('squads').dataset.r = ''; }
  const key = room.code + room.squads.map(q => q.flag + q.players.length).join(); if ($('squads').dataset.k === room.id + key) return; $('squads').dataset.k = room.id + key;
  const box = $('squads'), fresh = box.dataset.r !== String(room.id), mine = room.squads.find(q => q.players.includes(ME)), order = [mine, ...room.squads.filter(q => q !== mine)]; box.dataset.r = room.id; box.classList.toggle('two', room.squads.length === 2);
  if (fresh || box.children.length !== room.squads.length) box.replaceChildren(...room.squads.map(() => { const d = document.createElement('div'); d.innerHTML = '<i></i><p><b></b><b></b><b></b></p><span></span>'; return d; }));
  order.forEach((q, i) => { // your own team first. A flag and three dots, one for each fighter [owner]
    const d = box.children[i], n = q.players.length, flag = d.querySelector('i'), twin = room.squads.filter(o => o.flag === q.flag), tag = twin.length > 1 && q.flag ? teamNames(q.flag)[twin.indexOf(q)] : '', name = q.flag ? FLAGS[q.flag][0] + (twin.length > 1 ? ' ' + tag : '') : room.net ? 'Your friend' : 'Open'; if (q.flag && d.dataset.f !== q.flag) sprite(flag, q.flag); else if (!q.flag) flag.style.background = ''; d.dataset.f = q.flag; flag.style.outline = tag ? '4px solid ' + TEAM_COLOURS[tag] : ''; d.className = 'sq' + (q === mine ? ' mine' : q.flag ? '' : ' none');
    d.querySelectorAll('b').forEach((b, k) => { b.className = k < n ? 'on' : ''; }); d.lastChild.textContent = name; d.setAttribute('role', 'img'); d.setAttribute('aria-label', q.flag ? `${name}, ${room.net ? 'here' : n + ' of 3 fighters'}${q === mine ? ', your team' : ''}` : 'Open place for a team');
  });
}
/* Who a fighter looks like, from their place in the arena: the same here and in the fight. Teams don't all start with the same hero. */
const lookAt = (id, team) => { const cast = LOOKS.filter(l => l !== pick.look); return !id ? pick.look : team ? LOOKS[(team + id % 3) % 4] : cast[id - 1] || cast[0]; };
function openRooms(on) { const was = !$('rooms').hidden; $('rooms').hidden = !on; if (!on && was && mode === 'menu') $('roomsB').focus({ preventScroll: true }); if (on) { $('code').value = ''; $('codeGo').disabled = true; $('closeR').focus({ preventScroll: true }); $('codeWhy').hidden = true; $('code').removeAttribute('aria-invalid'); $('list').replaceChildren(); drawRooms(); } }
function drawRooms() {
  const rows = lobby.list(pick.flag).sort((a, b) => (a.phase === 'fighting') - (b.phase === 'fighting') || (a.phase === 'fighting' ? b.seconds - a.seconds : a.seconds - b.seconds)), box = $('list'), have = new Map([...box.children].map(b => [+b.dataset.id, b])); // rows stay in place while open, so a tap never lands on a different arena
  for (const [id, b] of have) if (!rows.some(r => r.id === id)) b.remove();
  for (const r of rows) { let b = have.get(r.id); if (!b) { b = document.createElement('button'); b.dataset.id = r.id; b.innerHTML = '<strong></strong><span></span><em></em><div class="fl"></div><u>Join</u>'; box.append(b); }
    const [n, t, e, f] = b.children, s = ceil(r.seconds), wait = r.phase === 'gathering'; b.className = 'room' + (wait ? ' start' : s <= 5 ? ' last' : s <= 15 ? ' soon' : ''); n.innerHTML = r.players + '<small>/24</small>'; t.textContent = PLACES[placeOf(r)]; e.textContent = wait ? `Starts in ${s} sec` : `${s} sec left to join`; b.setAttribute('aria-label', `Join ${PLACES[placeOf(r)]}. ${wait ? 'Starts in' : 'Already fighting. Closes to new fighters in'} ${s} seconds. ${r.players} of 24 fighters.`); const k = r.flags.join(); if (f.dataset.k !== k) { f.dataset.k = k; f.replaceChildren(...r.flags.map(x => { const i = document.createElement('i'); sprite(i, x); i.title = FLAGS[x][0]; return i; })); } }
  $('noRooms').hidden = rows.length > 0;
}
const join = c => isMatch(c) ? goFight({ code: c }) : goOnline(c);
async function invite() {
  if (room.queue) { queue?.share(); stay = room.code; }
  else if (!room.net) return $('lobNote').textContent = 'Friends can join by link once the game is online. This arena’s code would be ' + room.code + '.';
  const url = location.origin + location.pathname + '?room=' + room.code, text = room.custom ? 'Join my room.' : room.queue ? 'Join my team in the arena.' : 'Fight me in my arena.';
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(url); $('lobNote').textContent = 'Link copied.'; } } catch (e) { if (e.name !== 'AbortError') $('lobNote').textContent = url; }
}
function goNext(out) { if (ONLINE && !room?.net) return goFight({ code: stay }); if (net) { nextT = 0; net.say({ t: 'again' }); clearInput(); goTo(placeNow); setup(true); show('lobby'); return drawLobby(); } const { room: r, note } = lobby.next(ME, pick.flag, out); nextT = 0; enterRoom(r, note); }
/* How to play is a short lesson in the arena, not a page to read */
const LESSON = [...LOOKS.flatMap((k, i) => i === (7 + 3) % 4 ? [k, 'face-' + k] : []), ...GEAR.map(k => 'gear-' + k)]; // the one rival it uses
function startLesson(first) {
  const P = [packsFor(pick.look, career.dress().fit), LESSON]; if (!have(P)) return hold(P, { t: 'How to play' }, () => startLesson(first)); audioOn(); music.play(''); clearInput(); endT = 0; learn = {}; setup(false); show('play'); layout(); const quit = () => { learn?.close(); learn = null; };
  learn = new Learn({ first, world: () => world, M, hud: $('hud'), pad: () => usePad, boost: f => { f.vy = Math.sqrt(2 * T.gravity * 5); f.grounded = false; f.y += .01; S.boost(world, f); snd('land', .6); }, face: a => { const f = world.f[0]; camYaw = a; pitch = 0; camP.set(f.x - sin(a) * 6, 4, f.z - cos(a) * 6); }, sound: () => sfx.play('power'), finished: () => { clearInput(); pick.learned = true; save(); markLessons(); }, quit: () => { quit(); goHome(); }, play: () => { quit(); goIn({}); } });
}
/* The five moves have their own practice, so the first lesson stays short [owner: add all five, Dec 27, 2026] */
const lessonSet = o => ({ world: () => world, M, hud: $('hud'), pad: () => usePad, S, face: a => { const f = world.f[0]; camYaw = a; pitch = 0; run = null; camP.set(f.x - sin(a) * 6, 4, f.z - cos(a) * 6); }, sound: () => sfx.play('power'), finished: () => clearInput(), ...o });
async function startMoves() {
  if (!have(fightPacks())) return hold(fightPacks(), { t: 'More moves' }, startMoves);
  audioOn(); clearInput(); const { Practice } = await import('./moves.js'); if (mode !== 'menu') return; music.play(''); endT = 0; learn = { pro: true }; setup(false); show('play'); layout(); const quit = () => { learn?.close?.(); learn = null; };
  learn = new Practice(lessonSet({ start: 0, weapon: 'none', outro: 'Now use them in a match.', finished: () => { clearInput(); pick.pro = true; save(); markLessons(); }, quit: () => { quit(); goHome(); }, spar: () => { quit(); goIn({}); } }));
}
const markLessons = () => { $('howB').classList.toggle('new', !pick.learned); $('moreB').classList.toggle('new', pick.learned && !pick.pro); };
function goHome() { if (meeting) { meeting = null; card.shut(); } career.trip = null; career.tryOn = null; if (trial?.over) return trial.home(); if (STAGE) { clearInput(); setup(false); show('view'); music.play(''); return tower.home(); } if (SPIRE) { clearInput(); setup(false); show('view'); music.play(''); return tower.open(true); } if (trial) return trial.home(); learn?.close?.(); learn = null; net?.close(); net = null; queue?.stop(); queue = null; stay = ''; drawLine(); lobby.leave(ME); room = null; endT = nextT = 0; clearInput(); goTo('day'); setup(true); show('menu'); music.play('menu'); }
function show(m) { mode = m; step(m); hush(m === 'play' && LAZY); if (window.ready && LAZY) lookAhead(); for (const k in shows) shows[k].box.style.visibility = m === 'play' || m === 'tune' ? '' : 'hidden'; $('menu').hidden = m !== 'menu'; $('hud').hidden = IDLE.includes(m) || m === 'end' || m === 'cheer' || m === 'view'; $('cheer').hidden = m !== 'cheer'; $('end').hidden = m !== 'end' || !!career.trip; $('won').hidden = m !== 'end' || !career.trip; $('shop').hidden = m !== 'shop'; $('maker').hidden = m !== 'maker'; $('tour').hidden = m !== 'tour'; $('lost').hidden = m !== 'lost'; $('trySome').hidden = !!career.trip; $('lobby').hidden = m !== 'lobby'; $('tune').hidden = m !== 'tune'; $('pad').hidden = m !== 'play'; if (m === 'play') layout(); }
if (!document.documentElement.dataset.view) music.play('menu'); // the home menu's own theme: browsers allow sound from the first tap or key, and it plays on through the waiting room
addEventListener('keydown', () => audioOn(), { once: true });
let usePad = touch; addEventListener('pointerdown', e => { const t = e.pointerType !== 'mouse'; if (t !== usePad && (t || !touch)) { usePad = t; learn?.draw(); layout(); if (mode === 'play') show('play'); } }, true);
let toastP = 0;
/* Nothing that happens is written across the fight (owner, Dec 27, 2026): only "Fight!" and countdown numbers show. Everything else is told by light, sound and the counters, and goes to screen readers. */
function toast(t, s = 1.2, p = 1, cls = '') { if (cls !== 'count' && t !== 'Fight!') { $('say').textContent = t; return; } if (toastT > 0 && p < toastP) return; const o = $('toast'); o.textContent = t; o.className = 'big on ' + cls; toastT = s; toastP = p; } // one message at a time; the more important one stays
const nth = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'), sum = (a, k) => a.reduce((t, f) => t + f[k], 0);
/* ---------- the winners celebrate ---------- */
const CHEER = 5.4, BITS = 150, confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.11, .17), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), BITS), bits = []; confetti.frustumCulled = confetti.visible = false; scene.add(confetti);
const squadFlag = t => world.f.find(f => f.team === t && f.flag !== 'bot')?.flag || 'bot', squadName = t => { const l = world.f.filter(f => f.team === t), real = l.filter(f => !f.cpu), n = [...new Set((real.length ? real : l).map(f => f.flag).filter(f => f !== 'bot'))].map(f => FLAGS[f][0]).join(' & '), tag = l.find(f => f.tag)?.tag; return n ? n + (tag ? ' ' + tag : '') : 'Computer'; };
/* Who won, in words: you, the boss you beat, or the winning squad's best fighter. Never a country. */
const best = t => world.f.filter(f => f.team === t).sort((a, b) => b.kos * 40 + b.dealt - a.kos * 40 - a.dealt), wonSay = () => { const t = world.winner, boss = !t && career.trip && world.f.find(f => f.id && f.boss); return boss ? HERO[boss.boss].name + ' beaten!' : t ? HERO[best(t)[0].look].name + ' wins!' : 'You win!'; };
/* Brings the whole winning squad back, best scorer in front, for the pictures only: the result is already settled. */
function celebrate() {
  const flag = squadFlag(world.winner), team = best(world.winner), n = team.length; clearInput(); fx.clear(); floats = []; shake = 0; cheerT = .001; cheerAt = performance.now(); cheerY = world.isles[0].y || 0; cheerFrom = atan2(-.62, -.70); acc = 0; eye = 0;
  const s = sin(cheerFrom), c = cos(cheerFrom), spots = n < 2 ? [[0, 0]] : n === 2 ? [[-.95, 0], [.95, 0]] : [[0, .7], [-1.4, -.5], [1.4, -.5]];
  world.items.length = 0; world.f.forEach((f, i) => { const k = team.indexOf(f); if (k < 0 || k > 2) { f.st = 'dead'; f.lives = 0; return; } const [r, d] = spots[k], x = c * r + s * d, z = -s * r + c * d; Object.assign(f, { st: 'free', move: null, x, y: cheerY, z, vx: 0, vy: 0, vz: 0, yaw: cheerFrom, grounded: true, weapon: 'none', shieldT: 0, surgeT: 0, quickT: 0, wings: 0, inv: 0, wind: false, air: 0, glide: 0, set: '' }); Object.assign(M[i], { px: x, py: cheerY, pz: z, x, y: cheerY, z, yaw: cheerFrom, hold: 0, catch: 0, sleep: 1 }); });
  const [, a, b] = FLAGS[flag], col = [a, b, '#ffd21f', '#ffffff'].map(q => new THREE.Color(q)); bits.length = 0; for (let i = 0; i < BITS; i++) { bits.push({ x: (random() - .5) * 9, y: 3 + random() * 9, z: (random() - .5) * 5, v: 1.1 + random() * .9, r: random() * 6, w: 2 + random() * 4 }); confetti.setColorAt(i, col[i % 4]); } confetti.instanceColor.needsUpdate = true; confetti.visible = true;
  const fl = $('cheerF'); fl.hidden = flag === 'bot'; if (flag !== 'bot') sprite(fl, flag); $('cheerT').textContent = wonSay(); $('cheerN').textContent = n > 1 ? team.map(f => f.id ? HERO[f.look].name : 'You').join(', ') : ''; show('cheer'); music.play('victory'); snd('crowd', world.winner ? 1 : 1.6);
}
let rocket = 0;
function cheerTick(dt) {
  cheerT += dt; world.f.forEach((f, i) => { if (f.st !== 'dead') f.cheer = 1 + cheerT; }); const D = blankO; bits.forEach((q, i) => { q.y -= q.v * dt; if (q.y < 0) q.y = 7 + random() * 3; const t = clock * q.w + q.r; D.position.set(q.x + sin(t * .6) * .3, q.y + cheerY, q.z + cos(t * .5) * .3); D.rotation.set(calm ? q.r : t, q.r, calm ? 0 : t * .7); D.updateMatrix(); confetti.setMatrixAt(i, D.matrix); }); confetti.instanceMatrix.needsUpdate = true;
  if ((rocket -= dt) <= 0 && !calm) { rocket = .95; const r = (random() < .5 ? -1 : 1) * (2.6 + random() * 2.4), x = cos(cheerFrom) * r - sin(cheerFrom) * 5, z = -sin(cheerFrom) * r - cos(cheerFrom) * 5, y = cheerY + 4 + random() * 1.6, [, a, b] = FLAGS[squadFlag(world.winner)]; fx.spark(x, y, z, { n: 26, c: [a, b, '#ffd84a', '#ffffff'], sp: 9, life: .6, len: .07, w: .07 }); fx.star(x, y, z, .9, '#fff3c4', .18); if (mode === 'cheer') snd('smack', .5, { x, y, z }, .7); }
  const tall = W / H < 1, a = cheerFrom + (calm ? 0 : sin(cheerT * .35) * .22), d = (tall ? 11.4 : 8.4) - (calm ? 0 : min(1, cheerT / 4) * .9), h = 1.5; camP.set(sin(a) * d, h + cheerY, cos(a) * d); cam.fov = lerp(cam.fov, 46, cheerT < .05 ? 1 : ease(6, dt)); cam.position.copy(camP); if (mode === 'end' && career.trip && !tall) cam.setViewOffset(W, H, -W * .2, 0, W, H); else if (cam.view?.enabled) cam.clearViewOffset(); lookP.set(0, cheerY + (tall ? mode === 'end' ? -.5 : 1.2 : mode === 'end' ? 1.25 : .35), 0); cam.lookAt(lookP); cam.updateProjectionMatrix();
  if (mode === 'cheer' && (cheerT > CHEER || net && performance.now() - cheerAt > CHEER * 1000)) finish(); // online the server moves on by the real clock, so a slow phone cuts the celebration short, not the results
}
const blankO = new THREE.Object3D(); $('cheer').addEventListener('pointerup', () => { if (mode === 'cheer' && cheerT > .8) finish(); }); addEventListener('keydown', e => { if (mode === 'cheer' && cheerT > .8 && !e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); finish(); } });
function finish() {
  if (kind) count('end-' + kind); kind = '';
  if (trial?.over) return trial.over(); if (career.trip) { clearInput(); show('end'); return career.won(world.f[0].lives, world); } if (STAGE) { clearInput(); const w = world; cheerT = 0; setup(false); show('view'); music.play(''); return tower.result(w); }
  const me = world.f[0], win = world.winner === 0, place = world.places.indexOf(0) + 1; clearInput(); show('end'); if (room) { if (!net) lobby.finish(room); nextT = ROOM.next + .99; }
  const flagOf = squadFlag, name = squadName; $('endP').textContent = place ? nth(place) : ''; $('endP').className = place === 1 ? 'first' : ''; $('endT').textContent = wonSay();
  $('endY').textContent = `You: ${me.kos} ${me.kos === 1 ? 'KO' : 'KOs'}, ${round(me.dealt)} damage, ${me.falls} ${me.falls === 1 ? 'fall' : 'falls'}`;
  const lone = world.places.length > 1 && world.places.every(t => world.f.filter(f => f.team === t).length === 1), who = t => lone ? t ? HERO[world.f.find(f => f.team === t).look].name : 'You' : name(t); // everyone for themselves: a row is a person
  const t = $('endS'); t.innerHTML = '<tr><th></th><th>' + (lone ? 'Player' : 'Country') + '</th><th>KOs</th><th>Damage</th></tr>'; world.places.forEach((team, i) => { const r = t.insertRow(), q = world.f.filter(f => f.team === team); if (!team) r.className = 'you'; r.insertCell().textContent = i + 1; const c = r.insertCell(), fl = document.createElement('i'); if (flagOf(team) !== 'bot') sprite(fl, flagOf(team)); c.append(fl, who(team)); if (q.length && q.every(f => f.cpu)) { const s = document.createElement('small'); s.textContent = 'Computer'; c.append(s); } if (!team) r.setAttribute('aria-label', who(team) + ', your ' + (lone ? 'row' : 'team')); r.insertCell().textContent = sum(q, 'kos'); r.insertCell().textContent = round(sum(q, 'dealt')); });
}
const NAMES = { limit: 'Limit Break', sword: 'Sword', laser: 'Laser Sword', hammer: 'Hammer', gun: 'Plasma stun gun', shield: 'Plasma Shield', surge: 'Power Surge', quick: 'Quick Feet', repair: 'Repair', wings: 'Wings', rally: 'Rally' };
const listOf = a => a.length > 2 ? 'The outer islands' : a.map(i => world.isles[i].name).join(' and ');
const underStorm = isle => !idle() && S.isleAt(world, M[eye].x, M[eye].z) === world.isles[isle];
/* The preview of the two secrets: what they sound and feel like. */
let hidden = null, veil = null;
function hiddenFx(e, live) {
  const own = live && e.id === 0, stone = ['#e6dfd2', '#c9c2b8', '#ffffff'], at = { x: e.x, y: e.y, z: e.z }, jolt = a => { if (own && !calm) shake = max(shake, a * T.shake); };
  if (e.type === 'stoneTap') { snd('clang', .45, at, 1.5); fx.puff(e.x, e.y, e.z, { n: e.strong ? 9 : 4, c: stone, s: .16, sp: 3, up: 1, life: .4 }); if (e.strong) { snd('stone', .4, at, 1.4); fx.spark(e.x, e.y, e.z, { n: 8, c: ['#ffd84a', '#ffffff'], sp: 6, life: .35 }); } } // gloves alone: it shakes a little
  if (e.type === 'stoneChip') { snd('stone', .9, at, 1.15); snd('clang', .5, at, .8); fx.rocks(e.x, e.y - .3, e.z, 7, stone, 5); fx.star(e.x, e.y, e.z, .9, '#ffe27a', .16, 9); jolt(.16); hidden.hint?.('chip'); }
  if (e.type === 'stoneBreak') { snd('burst', 1, at, .8); snd('huge', 1, at, .8); snd('power', 1); fx.rocks(e.x, .5, e.z, 22, stone, 9); fx.puff(e.x, .6, e.z, { n: 18, c: stone, s: .6, sp: 6, up: 2.4, life: .7 }); fx.star(e.x, 1, e.z, 2.6, '#ffd84a', .28, 15); fx.ring(e.x, .1, e.z, 4, '#ffd84a', .5); fx.spark(e.x, 1, e.z, { n: 30, c: ['#ffd84a', '#ffffff', '#ff8ad2'], sp: 13, len: .09, w: .08, life: .55 }); jolt(.45); hidden.found?.('stone'); }
  if (e.type === 'treasure') { snd('power', 1.1); snd('full', .9); fx.star(e.x, e.y, e.z, 2.2, '#ffd84a', .3, 15); fx.ring(e.x, .1, e.z, 3.4, '#ffd84a', .5); fx.spark(e.x, e.y, e.z, { n: 34, c: ['#ffd84a', '#ffffff'], sp: 10, dir: 0, up: 2, len: .1, w: .08, life: .7 }); hidden.found?.('vault'); }
  if (e.type === 'vaultReady' && S.inRoom(M[eye].x)) snd('charge', .8);
  if (e.type === 'vaultLift') { if (own) snd('leap', 1); fx.puff(S.SECRET.room.x, .2, S.SECRET.room.z, { n: 8, c: ['#ff8ad2', '#ffffff'], s: .4, sp: 6, up: 2, life: .5 }); }
  if (e.type === 'vaultIn' || e.type === 'vaultOut') { const f = world.f[e.id], v = M[e.id]; for (const k of ['x', 'y', 'z']) { v[k] += e['d' + k]; v['p' + k] = f[k]; } if (own) { // the camera goes along, behind a quick flash of gold
    const d = V.set(e.dx, e.dy, e.dz); camP.add(d); lookP.add(d); if (e.type === 'vaultIn') { camYaw = 0; run = null; camP.set(f.x, f.y + 2.5, f.z - 8); lookP.set(f.x, f.y, f.z + 2); snd('wind', .8); } else snd('jump', 1); veil ||= document.body.appendChild(Object.assign(document.createElement('div'), { ariaHidden: 'true', style: 'position:absolute;inset:0;z-index:2;pointer-events:none;background:#ffdf8e;opacity:0' })); veil.getAnimations().forEach(a => a.cancel()); veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-in' }); } }
  return true;
}
function matchEvent(e) {
  if (tower?.event?.(e, { snd, music, live: mode === 'play', shake: n => { shake = max(shake, n * T.shake); }, me: M[eye] })) return true;
  const live = mode === 'play', nearTo = (x, z, d) => !idle() && hypot(x - M[eye].x, z - M[eye].z) < d;
  if (e.type === 'storm') { if (live) { const here = underStorm(e.isle); snd(placeNow === 'night' ? 'siren' : 'toll', here ? .95 : .22); if (here) { toast(placeNow === 'night' ? 'Asteroid alert!' : 'Look up! Falling ruins', 2.2, 3, 'warn'); navigator.vibrate?.([60, 90, 60]); } } return true; }
  if (e.type === 'stormBreak') { trap.burst(); if (live) { const here = underStorm(e.isle); snd('burst', here ? 1.1 : .35); if (here && !calm) shake = max(shake, .3 * T.shake); } return true; }
  if (e.type === 'stone') { if (nearTo(e.x, e.z, 26)) { trap.land(e); snd('stone', e.big ? 1 : .55, e, e.big ? .8 : 1.1); if (!calm && nearTo(e.x, e.z, e.big ? 9 : 4)) shake = max(shake, (e.big ? .3 : .12) * T.shake); } return true; }
  if (['wyrm', 'wyrmAim', 'wyrmFire', 'roll', 'rollDown', 'vent', 'ventBlow'].includes(e.type)) { // The Spire's own surprises: full volume on your floor, faint from another
    const I = world.isles[e.isle], here = underStorm(e.isle), k = here ? 1 : .22, at = { x: e.x ?? I.x, y: I.y, z: e.z ?? I.z }, rock = a => { if (live && here && !calm) shake = max(shake, a * T.shake); };
    if (e.type === 'wyrmFire') perils?.breathe(world); if (e.type === 'ventBlow') perils?.blow(world); if (e.type === 'rollDown') fx.puff(e.x, I.y + .3, e.z, { n: 9, c: '#e0cbb8', s: .5, sp: 5, up: 1.2, life: .6 }); if (!live) return true;
    if (e.type === 'wyrm') { snd('wind', .9 * k, null, .5); snd('ram', .8 * k, null, .55); if (here) toast('A dragon!', 2.2, 3, 'warn'); } if (e.type === 'wyrmAim') { snd('charge', .8 * k, at, .7); snd('creak', .6 * k, at, .5); } if (e.type === 'wyrmFire') { snd('burst', k, at, .8); snd('unleash', .8 * k, at, .7); rock(.24); }
    if (e.type === 'roll') { snd('creak', k, at, .7); snd('stone', .4 * k, at, .8); if (here) toast('Boulder!', 1.6, 3, 'warn'); } if (e.type === 'rollDown') { snd('stone', 1.1 * k, at, .65); rock(.3); }
    if (e.type === 'vent') { snd('charge', .8 * k, at, .5); if (here) toast('Get out of the core!', 2, 3, 'warn'); } if (e.type === 'ventBlow') { snd('burst', 1.1 * k, at, .7); snd('unleash', .8 * k, at, .9); rock(.32); } return true;
  }
  if (hidden && ['stoneTap', 'stoneChip', 'stoneBreak', 'vaultIn', 'vaultOut', 'vaultLift', 'vaultReady', 'treasure'].includes(e.type)) return hiddenFx(e, live);
  if (e.type === 'ship') { if (nearTo(e.x, e.z, 24)) { snd('wind', .7, null, .6); snd('creak', .7, null, .6); } return true; }
  if (['log', 'logTurn', 'vault', 'vaultOpen', 'vaultShut'].includes(e.type)) { // the spinning log and the vault, heard by whoever is near
    const at = { x: e.x, y: .5, z: e.z }, night = placeNow === 'night', near = nearTo(e.x, e.z, 14);
    if (near) { if (e.type === 'log') { snd('creak', .8, at, night ? 1.5 : .8); if (night) snd('charge', .7, at, .6); } if (e.type === 'logTurn') { snd('ram', .5, at, night ? 1.7 : 1.15); if (night) snd('laser', .3, at, .45); } if (e.type === 'vault') { if (world.secrets) snd('siren', .8, at, .9); snd('creak', 1, at, 1.35); snd('step', .8, at, .6); } if (e.type === 'vaultOpen') { snd('clang', .7, at, .55); snd('stone', .7, at, .7); if (!calm && nearTo(e.x, e.z, 5)) shake = max(shake, .22 * T.shake); } if (e.type === 'vaultShut') snd('clang', .5, at, .7); }
    return true; }
  if (e.type === 'ramCreak' || e.type === 'ramSwing') { if (nearTo(e.x, e.z, 16)) snd(e.type === 'ramCreak' ? 'creak' : 'ram', .8, { x: e.x, y: 1, z: e.z }); return true; }
  if (e.type === 'warn') { if (live) { toast(listOf(e.isles) + ' are falling'.replace('are', e.isles.length > 1 ? 'are' : 'is'), 2.6, 3, 'warn'); snd('limit', .9, null, .6); } }
  else if (e.type === 'fall') { const I = world.isles[e.isle], c = ['#cfc8bd', '#8b8494', '#ffffff']; for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * PI, r = I.r ? I.r - 1 : 4; fx.puff(I.x + sin(a) * (I.hx ? 11 : r), I.y + .2, I.z + cos(a) * r, { n: 2, c, s: .7, sp: 4, up: 3, life: .9, grow: 1.2 }); } if (live) { const n = hypot(I.x - camP.x, I.y && I.y - camP.y, I.z - camP.z); snd('huge', n < 20 ? 1.4 : .7, null, .55); if (n < 20 && !calm) shake = max(shake, .5 * T.shake); } }
  else if (e.type === 'showdown') { if (live) { toast('Final Showdown', 2.4, 4, 'gold'); snd('fight', 1.2); music.play('final'); } }
  else if (e.type === 'sudden') { if (live) { toast('Sudden finish', 2, 3, 'warn'); snd('fight', 1, null, 1.15); } }
  else if (e.type === 'squadOut') { if (live && e.left <= 4) toast(e.left + ' teams left', 1.4, 2); }
  else return false; return true;
}
/* The five moves [Dec 27, 2026]: each has its own start and its own hit, so it can be told apart from behind. */
function openerFx(e, f, v, live) {
  const c = ENERGY[kin(f.look)], own = live && e.id === 0 ? 1 : .6, sx = sin(f.yaw), cz = cos(f.yaw);
  if (e.kind === 'rush') { snd('heft', .9 * own, v, 1.25); snd('step', own, v, .8); fx.puff(v.x - sx * .5, v.y + .1, v.z - cz * .5, { n: 10, c: DUST, s: .26, sp: 8, up: 1, life: .42, dir: f.yaw + PI, spread: .5 }); if (f.weapon !== 'none') fx.rush(v.x, v.y + 1.4, v.z, f.yaw, f.blade ? LIGHT : TRAIL[f.weapon], 1.2, 2.4); }
  if (e.kind === 'trip') snd('wind', .8 * own, v, 1.35);
  if (e.kind === 'riposte') { snd('wind', .8 * own, v, 1.5); fx.rush(v.x, v.y + 1.4, v.z, f.yaw, '#ffe27a', 1.2, 2.2); fx.ring(v.x, v.y + .1, v.z, 1.5, '#ffe27a', .24); }
  if (e.kind === 'burst') { snd('unleash', own, v, 1.15); fx.ring(v.x, v.y + .1, v.z, 3.2, STORE, .34); fx.dome(v.x, v.y, v.z, 2.4, STORE, .30); fx.spark(v.x, v.y + .8, v.z, { n: 20, c: [STORE, '#ffffff'], sp: 16, len: .08, w: .07, life: .32 }); if (live && e.id === 0 && !calm) shake = max(shake, .3 * T.shake); }
  if (e.kind === 'spike') { snd('charged', .8 * own, v, 1.3); fx.star(v.x, v.y + 2.5, v.z, 1.1, '#ffe27a', .24, 9); fx.ring(v.x, v.y + 1.2, v.z, 1.5, c, .24, false, camYaw, .14); }
}
const STORE = '#7fdcff';
/* A timed block: a hard flash between the two, a beat of stillness, and the attacker thrown off balance. */
function counterFx(e, v, own) {
  const a = M[e.by], x = lerp(e.x, a.x, .35), z = lerp(e.z, a.z, .35), y = e.y + .4; snd('clang', own ? 1 : .4, v, 1.45); snd('guard', own ? 1 : .4, v, 1.3); fx.star(x, y, z, 1.7, '#ffe27a', .22, 13); fx.ring(x, y, z, 2.1, '#ffffff', .26, false, v.yaw, .14); fx.spark(x, y, z, { n: 22, c: ['#ffffff', '#ffe27a', STORE], sp: 17, len: .08, w: .07, life: .32, dir: v.yaw, up: .8, spread: 1.4 });
  if (own) { v.hold = a.hold = .13 * T.stop; navigator.vibrate?.(30); if (!calm) shake = max(shake, .22 * T.shake); }
}
function openerHit(e, w, v, own) {
  if (w.move?.burst === 2) { snd('huge', own ? .9 : .4, v, 1.15); fx.ring(e.x, e.y + .3, e.z, 1.8, STORE, .3, false, e.dir, .14); }
  if (w.move?.trip && v.rig) { snd('step', own ? 1 : .5, v, .6); fx.puff(e.x, e.y - .2, e.z, { n: 10, c: DUST, s: .26, sp: 5, up: 1.4, life: .45 }); fx.star(e.x, e.y + .1, e.z, .9, '#ffe27a', .16, 9); }
  if (!w.move?.spike) return; const y = e.y + .3; snd('huge', own ? 1 : .5, v, 1.1); fx.star(e.x, y, e.z, 2.0, '#ffb52e', .24, 15); for (let i = 0; i < 4; i++) fx.ring(e.x, y - .7 - i * 1.0, e.z, 1.7 - i * .28, i % 2 ? '#ffffff' : ENERGY[kin(w.look)], .24 + i * .07); fx.spark(e.x, y, e.z, { n: 26, c: ['#ffd84a', '#ff9a3d', '#ffffff'], sp: 20, len: .09, w: .08, life: .38, dir: e.dir, up: -3, spread: 1.4 }); if (own && !calm) shake = max(shake, .4 * T.shake);
}
function events() {
  for (const e of world.events) {
    (learn || LIMITS && view)?.event?.(e);
    if (e.type === 'champion' && !idle() && world.f[e.id]?.boss) meet(world.f[e.id]);
    if (matchEvent(e)) continue;
    const f = world.f[e.id], v = M[e.id], live = !idle(), mine = live && (e.id === 0 || e.by === 0), rig = v?.rig;
    if (v && e.id && e.by !== 0 && !['spawn', 'ko', 'end'].includes(e.type) && hypot(v.x - camP.x, v.z - camP.z) > 26) continue; // too far away to see
    if (e.type === 'swing') { swingFx(f, v, e.kind); const h = f.weapon === 'hammer', u = f.weapon === 'none' && !bladed(moveFor(f)); const own = live && e.id === 0 ? 1 : .55; if (f.move?.bolt) { snd('laser', e.kind === 'light' ? .8 * own : own, v, e.kind === 'light' ? 1.12 : .88); if (e.kind !== 'light') snd('shot', (e.kind === 'max' ? 1 : .6) * own, v, e.kind === 'max' ? .75 : 1); } else { snd(h ? 'heft' : u ? 'swish' : 'blade', own, v); if (e.kind === 'dive' || e.kind !== 'light' && !u) snd('heft', .8 * own, v, .85); } }
    if (world.orbs) orbEvent(e, f, v, live, mine);
    if (e.type === 'opener') openerFx(e, f, v, live);
    if (e.type === 'counter') counterFx(e, v, mine);
    if (e.type === 'primed') { snd('charged', live && e.id === 0 ? 1 : .4, v, .85); fx.ring(v.x, v.y + .1, v.z, 2.6, STORE, .4); if (live && e.id === 0) navigator.vibrate?.(25); }
    if (e.type === 'charge') { const me = live && e.id === 0, near = e.id && S.isEnemy(world.f[0], f) && hypot(v.x - M[0].x, v.z - M[0].z) < 8; snd('charge', me ? 1 : near ? .7 : .2, v); fx.ring(v.x, v.y + .1, v.z, 1.6, ENERGY[kin(f.look)], .3); }
    if (e.type === 'charged') { const c = ENERGY[kin(f.look)]; snd('charged', live && e.id === 0 ? 1 : .4, v); fx.ring(v.x, v.y + .1, v.z, 2.8, c, .4); fx.ring(v.x, v.y + 1.2, v.z, 1.9, '#ffffff', .24, false, camYaw, .10); fx.spark(v.x, v.y + 1.2, v.z, { n: 18, c: [c, '#ffffff'], sp: 14, len: .08, w: .07, life: .3 }); if (e.id === 0 && live) navigator.vibrate?.(25); }
    if (e.type === 'windup' && e.kind === 'max') snd('unleash', live && e.id === 0 ? 1.1 : .6, v); else if (e.type === 'windup') { const near = e.id && S.isEnemy(world.f[0], f) && hypot(v.x - M[0].x, v.z - M[0].z) < 6; snd('wind', near ? 1 : live && e.id === 0 ? .5 : .2, v); }
    if (e.type === 'bowl') { // a thrown fighter knocks somebody down: each one a note higher, like pins
      const own = live && e.by === 0, k = own || e.id === 0 ? 1 : .35, c = own ? '#ffd21f' : '#ff9a3d'; snd('smack', k * .9, v, .9 + min(e.n, 6) * .16); if (own) snd('clang', .35, v, 1 + min(e.n, 6) * .2); fx.star(e.x, e.y + .3, e.z, own ? 1.5 + e.n * .15 : .7, c, .2, 13); v.flash = .09; rig.squash = .3; v.pop = 1;
      if (own || e.id === 0) { fx.ring(e.x, e.y - .9, e.z, 2.4 + e.n * .5, c, .32); fx.spark(e.x, e.y, e.z, { n: 18, c: [c, '#ffffff'], sp: 17, len: .075, w: .08, life: .32, dir: e.dir, up: 1, spread: 1.6 }); fx.puff(e.x, e.y - .8, e.z, { n: 7, c: SMOKE, s: .24, sp: 4, up: 1.2, life: .4 }); v.hold = M[e.via].hold = .06 * T.stop; if (!calm) shake = max(shake, min(.5, .22 + e.n * .07) * T.shake); navigator.vibrate?.(30); floats.push({ x: e.x, y: e.y + .8, z: e.z, dx: 34, t: 0, s: round(e.dmg) + '', c: e.id === 0 ? '#ff5a4f' : c, b: true }); if (e.id === 0 && panels[0]) panels[0].hit = 1; }
    }
    if (e.type === 'hit') {
      if (world.melee && live && !mine) { const soft = e.v > 9; fx.star(e.x, e.y + .45, e.z, soft ? .55 : .3, '#ffffff', .1, 7); if (soft) fx.puff(e.x, e.y + .45, e.z, { n: 3, c: SMOKE, s: .16, sp: 3, up: 1, life: .3 }); snd(soft ? 'smack' : 'punch', .16, v); v.squashed = 0; rig.squash = .12; continue; } // somebody else's fight stays quiet, so yours stands out
      const top = e.kind === 'max', big = e.v > 9 || e.up || top, lim = e.kind === 'limit', by = M[e.by], w = world.f[e.by], hx = e.x - sin(e.dir) * .3, hz = e.z - cos(e.dir) * .3, hy = e.y + .45, plasma = w.weapon === 'gun', huge = e.v > 17 || top; if (plasma) { fx.stop(e.by); } openerHit(e, w, v, mine); if (top) bigHit(e, w, v); const ten = world.ten && e.kind === 'limit'; if (ten) tenHit(e, w, v, mine);
      const c = lim ? '#ffc21a' : plasma ? '#ff5a70' : w.blade ? '#4aa0ff' : w.weapon === 'sword' ? '#ff9b2e' : '#ff8a1f';
      if (lim && by.rig && !ten) { const n = limitMove(w); if (BARE.has(n)) handsFx(w, by, n, '#ffd84a'); else fx.streak(by.rig, n, w.weapon, '#ffd84a', .07, 1.2, '#ff7a2e'); } if (!top) rig.low = !lim && (w.move?.anim === 'sweep' || w.move?.trip) || lim && !ten && limitMove(w) === 'sweep';
      if (!top) fx.star(hx, hy, hz, big ? (huge ? 1.35 : 1.05) : .55, c, big ? .22 : .13, big ? 15 : 9); fx.spark(hx, hy, hz, { n: big ? 20 : 8, c: plasma ? ['#ff5a70', '#ffffff'] : ['#ffd84a', '#ff9a3d', '#fff3b8'], sp: big ? 19 : 11, len: big ? .075 : .055, w: big ? .085 : .055, life: big ? .32 : .2, dir: e.dir, up: e.up ? 1.6 : .35, spread: big ? 1.5 : 1.2 });
      if (big && !top) { fx.puff(hx, hy, hz, { n: huge ? 12 : 7, c: huge ? FIRE : SMOKE, s: huge ? .28 : .2, sp: 5, up: 1.5, life: .38, dir: e.dir + PI, spread: 1.6 }); if (huge) fx.ring(hx, hy, hz, 1.9, '#fff3c8', .24, false, e.dir, .10); if (lim) fx.ring(e.x, e.y - .9, e.z, 3.2, '#ffd84a', .4); }
      v.flash = big ? .09 : .06; rig.squash = big ? .3 : .16;
      { const k = mine ? 1 : .4; const cut = w.weapon === 'sword' || w.weapon === 'none' && bladed(ten ? S.tenOf(w).hits[e.n - 1]?.[0] : w.move?.anim); if (cut || w.weapon === 'hammer' || plasma) snd(cut ? 'cut' : plasma ? 'plasma' : 'clang', k * (big ? .8 : 1), v); else if (!big) snd('punch', k, v, .94 + (w.idx || 0) * .04); if (big) snd(huge ? 'huge' : 'smack', k, v); }
      floats.push({ x: e.x, y: e.y + .8, z: e.z, dx: 34 + (floats.length % 3) * 20, t: 0, s: round(e.dmg) + '', c: e.id === 0 && live ? '#ff5a4f' : lim ? '#ffe45c' : '#fff', b: big });
      if (e.id === 0 && panels[0]) panels[0].hit = big ? 1 : .55; v.pop = big ? 1 : .55;
      if (mine) { v.hold = by.hold = (e.blast ? .16 : ten ? e.crowd ? 0 : e.heavy ? .075 : .03 : top ? .17 : lim && big ? .12 : e.kind === 'light' || lim ? .045 : huge ? .13 : .09) * T.stop; if (!calm) shake = max(shake, clamp(e.v / 34, .07, .6) * T.shake); if (e.id === 0) navigator.vibrate?.(big ? 40 : 12); }
    }
    if (e.type === 'trap') { // caught by the hammer or a stone
      const own = live && e.id === 0; if (e.block || e.soak) { fx.star(e.x, e.y + .35, e.z, .8, '#7fd8ff', .14, 8); snd(e.soak ? 'soak' : 'block', own ? 1 : .4, v); }
      else { const ram = e.kind === 'ram'; if (e.kind === 'log') snd(placeNow === 'night' ? 'plasma' : 'clang', own ? .8 : .4, v, .9); fx.star(e.x, e.y + .3, e.z, ram ? 1.7 : 1, ram ? '#ffb52e' : '#ff7a3a', .15, 15); fx.spark(e.x, e.y + .3, e.z, { n: 18, c: ['#ffd84a', '#ff9a3d', '#ffffff'], sp: 18, len: .075, w: .08, life: .32, dir: e.dir, up: .6, spread: 1.4 }); if (ram) { fx.ring(e.x, e.y + .3, e.z, 2.3, '#fff3c8', .26, false, e.dir, .11); snd('clang', own ? 1 : .5, v, .7); } snd(ram ? 'huge' : 'smack', own ? 1.1 : .5, v); v.flash = .09; rig.squash = .3; v.hold = (ram ? .11 : .06) * T.stop; floats.push({ x: e.x, y: e.y + .8, z: e.z, dx: 34, t: 0, s: round(e.dmg) + '', c: own ? '#ff5a4f' : '#ffe45c', b: ram }); if (own) { if (panels[0]) panels[0].hit = 1; if (!calm) shake = max(shake, (ram ? .5 : .28) * T.shake); navigator.vibrate?.(40); } v.pop = 1; }
    }
    if (e.type === 'shrug') { if (world.melee && !mine) continue; const c = ENERGY[kin(f.look)]; fx.ring(v.x, e.y + .3, v.z, 1.3, c, .2, false, camYaw, .2); fx.spark(e.x, e.y + .35, e.z, { n: 9, c: [c, '#ffffff'], sp: 10 }); snd('soak', mine ? .8 : .3, v, .8); }
    if (e.type === 'block' || e.type === 'soak') { const s = e.type === 'soak', a = M[e.by], k = .55, x = lerp(e.x, a.x, k * .6), z = lerp(e.z, a.z, k * .6); fx.star(x, e.y + .35, z, .6, s ? '#35a4ff' : '#7fd8ff', .13, 8); fx.spark(x, e.y + .35, z, { n: 7, c: ['#ffffff', '#9be2ff'], sp: 9 }); snd(s ? 'soak' : 'block', mine ? 1 : .4, v); if (mine) { v.hold = .03 * T.stop; } }
    if (e.type === 'break' || e.type === 'shieldBreak') { fx.star(e.x, e.y + .2, e.z, 1.9, '#4fb4ff', .24, 13); fx.spark(e.x, e.y + .2, e.z, { n: 26, c: ['#bfe9ff', '#ffffff', '#4fb4ff'], sp: 15, w: .1, len: .06, life: .4 }); fx.ring(e.x, e.y + .2, e.z, 2.2, '#8fd8ff', .3, false, v.yaw); snd('break', mine ? 1.1 : .5, v); if (mine && !calm) shake = max(shake, .35 * T.shake); }
    if (e.type === 'zap') { fx.spark(v.x, v.y + 1.1, v.z, { n: 18, c: ['#ff5a70', '#ffffff'], sp: 7, len: .08, w: .05, life: .45 }); snd('zap', .8, v); }
    if (e.type === 'snap') { fx.spark(v.x, v.y + 1.2, v.z, { n: 14, c: ['#e8f1fb', '#c9d4df', '#8a5a34'], sp: 8, w: .09, len: .05, life: .4 }); fx.puff(v.x, v.y + 1.2, v.z, { n: 5, s: .2 }); snd('snap', live && e.id === 0 ? 1 : .4, v); if (mine) toast('Weapon broke', .9, 0, 'small'); }
    if (e.type === 'full') { if (live && e.id === 0) snd('full', 1); fx.ring(v.x, v.y + .1, v.z, 2.2, '#ffd84a', .45); if (live && e.id === 0) toast('Limit Break ready', 1.2, 1, 'small gold'); }
    if (e.type === 'limit' && world.ten) tenStart(e, f, v, live); if (e.type === 'limitGo') { snd('leap', live && e.id === 0 ? .9 : .5, v, 1.2); if (f.weapon !== 'gun') { fx.rush(v.x, v.y + 1.3, v.z, f.yaw, ENERGY[kin(f.look)], 1.4, 3); fx.puff(v.x, v.y + .1, v.z, { n: 9, c: DUST, s: .26, sp: 8, up: 1, life: .4, dir: f.yaw + PI, spread: .6 }); } } if (e.type === 'gatherLast') tenLast(e, f, v, live); if (e.type === 'blast') tenBlast(e, f, v, live);
    if (e.type === 'limit' && !world.ten) { snd('limit', 1.1, v); fx.star(v.x, v.y + 1.2, v.z, 1.9, '#ffc21a', .28, 17); fx.ring(v.x, v.y + .1, v.z, 3.2, '#ffd84a', .45); fx.spark(v.x, v.y + .6, v.z, { n: 22, c: ['#ffd84a', '#ffffff'], sp: 13, len: .09, w: .08, life: .45, dir: 0, up: 1.5 }); }
    if (e.type === 'miss' && live && e.id === 0) toast('Missed', .7, 0, 'small');
    if (e.type === 'loose') { fx.star(v.x, v.y + 1.3, v.z, .7, '#ffe27a', .14, 9); fx.spark(v.x, v.y + 1.3, v.z, { n: 10, c: ['#ffffff', '#ffe27a'], sp: 9, w: .08, life: .35 }); snd('clang', live && (e.id === 0 || e.by === 0) ? .9 : .35, v, 1.35); }
    if (e.type === 'fade') fx.puff(e.item.x, e.item.y + .7, e.item.z, { n: 6, c: ['#ffffff', '#fff1b8'], s: .16, sp: 2, up: 1, life: .4 });
    if (e.type === 'wings') { wingsUp(e, v); snd('leap', live && e.id === 0 ? 1.3 : .5, v, 1.2); snd('power', live && e.id === 0 ? .9 : .3, v, 1.25); if (live && e.id === 0) { toast('Your Wings saved you', 1.2, 1, 'small'); navigator.vibrate?.(40); } }
    if (e.type === 'pickup' && e.item.kind === 'repair') for (let k = 0; k < 3; k++) fx.spark(v.x, v.y + .4 + k * .6, v.z, { n: 7, c: ['#ffffff', POWER.repair], sp: 2.4, dir: 0, up: 2.6, w: .1, life: .7 });
    if (e.type === 'pickup' && e.item.kind === 'rally') { fx.ring(v.x, v.y + .12, v.z, S.RULES.rally.near, POWER.rally, .5, true, 0, .05); for (const id of e.who) { const q = M[id]; fx.ring(q.x, q.y + .1, q.z, 1.4, POWER.rally, .4); fx.spark(q.x, q.y + .8, q.z, { n: 12, c: ['#ffffff', POWER.rally], sp: 5, dir: 0, up: 2.4, w: .09, life: .6 }); if (id === 0 && e.id && live) { snd('power', .8, q, 1.1); toast('Team Rally', .9, 0, 'small'); } } }
    if (e.type === 'pickup') { const c = POWER[e.item.kind] || '#ffe27a'; fx.ring(v.x, v.y + .1, v.z, 1.5, c, .35); fx.spark(v.x, v.y + 1, v.z, { n: 14, c: [c, '#ffffff'], sp: 7, dir: 0, up: 1.4, life: .4 }); { const own = live && e.id === 0 ? 1 : .35; snd(POWER[e.item.kind] ? 'power' : 'grab', own, v); } if (live && e.id === 0) toast(NAMES[e.item.kind], .9, 0, 'small'); }
    if (e.type === 'jump') { rig.squash = -.18; snd('jump', live && e.id === 0 ? 1 : .45, v); if (f.jumps) fx.puff(v.x, v.y + .1, v.z, { n: 6, c: DUST, s: .18, sp: 3.5, up: .5, life: .32 }); else fx.ring(v.x, v.y + .15, v.z, .95, '#dff3ff', .24); }
    if (e.type === 'leap') { snd('leap', live && e.id === 0 ? 1.1 : .6, v); fx.ring(v.x, v.y + .2, v.z, 1.5, '#6fd4ff', .32); fx.puff(v.x, v.y + .3, v.z, { n: 9, c: ['#ffffff', '#bfe9ff'], s: .26, sp: 3, up: -3, life: .45 }); fx.spark(v.x, v.y + .8, v.z, { n: 12, c: ['#6fd4ff', '#ffffff'], sp: 9, dir: 0, up: 2 }); rig.squash = -.26; }
    if (e.type === 'save') { const me = live && e.id === 0; snd('leap', me ? 1.3 : .6, v, 1.15); snd('power', me ? .7 : .2, v, 1.3); fx.ring(v.x, v.y + .2, v.z, 2.2, '#ffd21f', .4); fx.puff(v.x, v.y + .2, v.z, { n: 12, c: ['#ffffff', '#ffe89a'], s: .32, sp: 4, up: -4, life: .5 }); fx.spark(v.x, v.y + .8, v.z, { n: 16, c: ['#ffd21f', '#ffffff'], sp: 11, dir: 0, up: 2.2 }); rig.squash = -.3; if (me) navigator.vibrate?.(30); }
    if (e.type === 'pad') { snd('leap', live && e.id === 0 ? 1.3 : .5, v, .8); const p = world.pads[e.pad]; fx.ring(p.x, (p.y || 0) + .15, p.z, 2.4, '#37e6ff', .4); fx.spark(p.x, (p.y || 0) + .4, p.z, { n: 14, c: ['#37e6ff', '#ffffff'], sp: 10, dir: 0, up: 2.4, life: .4 }); if (v.near) { rig.squash = -.3; } if (e.id === 0 && live) toast(world.isles[e.to].name, 1.1, 1, 'small'); }
    if (e.type === 'spring') { const c = tower === spire && tower ? '#9b5cff' : '#ff62ac', me = live && e.id === 0; snd('leap', me ? 1.3 : .5, v, .8); snd('huge', me ? .9 : .25, v, 1.5); snd('wind', me ? 1 : .2, v, .8); fx.ring(e.x, e.y + .15, e.z, 3.4, c, .45); fx.ring(e.x, e.y + .3, e.z, 2, '#ffffff', .3); fx.puff(e.x, e.y + .1, e.z, { n: 16, c: DUST, s: .3, sp: 7, up: .8, life: .5 }); fx.spark(e.x, e.y + .4, e.z, { n: 20, c: [c, '#ffffff'], sp: 14, dir: 0, up: 3, life: .45 }); rig.squash = -.34; if (me && !calm) shake = max(shake, .55 * T.shake); }
    if (e.type === 'down') { fx.puff(e.x, e.y + .08, e.z, { n: 14, c: DUST, s: .28, sp: 6, up: .8, life: .5 }); snd('land', live && e.id === 0 ? 1 : .8, v); }
    if (e.type === 'land' && e.hard) { fx.ring(e.x, e.y + .15, e.z, 3, '#ffffff', .35); fx.puff(e.x, e.y + .1, e.z, { n: 14, c: DUST, s: .3, sp: 7, up: 1, life: .5 }); snd('huge', live && e.id === 0 ? .8 : .3, v, 1.3); if (live && e.id === 0 && !calm) shake = max(shake, .45 * T.shake); }
    if (e.type === 'land') { rig.squash = .2; fx.puff(e.x, e.y + .08, e.z, { n: 8, c: DUST, s: .2, sp: 4.5, up: .6, life: .36 }); snd('land', live && e.id === 0 ? 1 : .45, v); }
    if (e.type === 'dodge') { snd('roll', live && e.id === 0 ? 1.2 : .5, v); fx.puff(v.x, v.y + .15, v.z, { n: 7, c: DUST, s: .24, sp: 5, up: .8, life: .4, dir: f.yaw + PI }); }
    if (e.type === 'glide') { snd('wind', live && e.id === 0 ? .8 : .3, v, 1.25); fx.puff(v.x, v.y + .6, v.z, { n: 7, c: ['#ffffff', '#dff3ff'], s: .24, sp: 2.4, up: .4, life: .4 }); if (e.id === 0) { glideTips = 9; toastT = min(toastT, .05); } }
    if ((e.type === 'spring' || e.type === 'pad') && live && e.id === 0 && glideTips < 3) { glideTips++; toast(usePad ? 'Hold Jump to glide' : 'Hold Space to glide', 1.6, 1, 'small'); }
    if (e.type === 'climb') snd('jump', .7, v, .85); if (e.type === 'guard') snd('guard', live && e.id === 0 ? 1 : .4, v);
    if (e.type === 'join') { const [, a, b] = FLAGS[f.flag], me = live && e.id === 0; fx.ring(v.x, v.y + .1, v.z, 2.6, '#ffffff', .5); fx.star(v.x, v.y + 1.1, v.z, 2, a, .25, 11); fx.spark(v.x, v.y + .9, v.z, { n: 22, c: [a, b, '#ffffff'], sp: 6, dir: 0, up: 3, w: .09, life: .7 }); snd('power', me ? .8 : .3, v, 1.2); }
    if (e.type === 'spawn') { if (e.id === 0) run = null; Object.assign(v, { px: f.x, py: f.y, pz: f.z, x: f.x, y: f.y, z: f.z, hold: 0, catch: 0, yaw: f.yaw }); rig.flip = 0; rig.capeFresh = 1; rig.sim.forEach(c => c.fresh = 1); if (e.id === 0 && live) { camYaw = f.yaw; pitch = 0; } }
    if (e.type === 'ko') {
      const c = FLAGS[f.flag]; fx.eruption(e.x, max(e.y, -14), e.z, c[1], c[2] === '#ffffff' ? '#ffd84a' : c[2]); snd('ko', mine ? 1.15 : .8, mine ? null : v); if (live) snd('crowd', mine ? 1.2 : .6, null, 1, .12); if (mine && !calm) shake = max(shake, .45 * T.shake); if (e.id === 0 && panels[0]) panels[0].hit = 1;
      if ((career.trip || STAGE) && e.id === 0 && !f.lives && live) lostT = 1.2;
      if (mode === 'play') { if (e.id === 0) toast(world.endless ? 'Fell off' : f.lives ? f.lives + (f.lives === 1 ? ' life left' : ' lives left') : 'You are out', 1.4, 2); else if (e.by === 0) toast('KO!', .9, 1, 'gold'); }
    }
    if (e.type === 'end' && live && (!career.trip && !STAGE || world.winner === 0)) { endT = 1.5; lostT = 0; }
  } world.events.length = 0;
}

/* ---------- camera ---------- */
const V = new THREE.Vector3();
/* The hero on the first screen. Picking one plays their victory move. */
const STAR = 15; let star = null, starT = 0, nearer = 0; // nearer: close on the face while it is being changed
function newStar() {
  const P = starPacks(), again = () => { if (idle() && have(starPacks())) { newStar(); star.k = starKey(); } }; if (!have(P)) return void need(P).then(again, () => {}); if (prizeOn() && !wearPrize) need(['prizes']).then(again, () => {}); /* the hero comes first, the prize as soon as it is here */ drop1(star); const [, a, b] = FLAGS[pick.flag]; star = new Rig(career.wears(), a, b, flagImg[pick.flag], career.shown()); if (prizeOn()) wearPrize?.(star, prizeOn()); scene.add(star.root, star.capeMesh); starT = 0; }
function starTick(dt) {
  if (!star) return; const on = mode === 'menu' || mode === 'shop' || mode === 'maker'; star.root.visible = on; star.capeMesh.visible = on && star.caped; if (!on) return; starT += dt; const run = !calm && starT < 3.6 && mode === 'menu';
  const held = mode === 'shop' ? career.holds() : ''; star.blades ||= { laser: laserSword }; star.show = mode === 'shop'; star.update({ st: 'free', weapon: held === 'laser' ? 'sword' : held || 'none', blade: held === 'laser' ? held : '', vx: 0, vy: 0, vz: 0, grounded: true, id: 0, t: 0, stun: 0, inv: 0, jumps: 1 }, dt, { rules: rigRules, clock, x: 0, y: 0, z: STAR, yaw: (W > H ? -.32 : 0) + (mode === 'shop' ? career.turn : mode === 'maker' ? creator.turn : 0), calm, win: run ? 1 + starT : 0 }); star.brolly?.tick(false, dt, clock, calm); star.root.position.y -= (star.up || 0) * .65; star.root.updateMatrixWorld(true); // jumps stay in the picture
}
/* Where the stick sends you. The camera's place is behind the player [LOCKED], so once you set off your course is held while the camera swings in behind, and pushing sideways then steers.
   A clear change of the stick sets a new course from what you see now. In a close fight you strafe round your rival instead, unless you keep pulling back to run. */
const STAY = { mx: 0, mz: 0, close: false }; let run = null, runT = 0, fightT = 0, go = STAY;
const ENGAGED = ['attack', 'charge', 'guard', 'limit', 'stun', 'down', 'dive'];
function course(dt, inp) {
  const f = world.f[0], m = hypot(inp.x, inp.y), a = atan2(inp.x, inp.y), e = world.f[lockId], busy = ENGAGED.includes(f.st); fightT = busy ? 1.2 : fightT - dt;
  const close = fightT > 0 && e && S.isEnemy(f, e) && hypot(e.x - f.x, e.z - f.z) < 5.5 && abs(e.y - f.y) < 4, adrift = f.flyT > 0 || f.st === 'zip' || f.st === 'dead' || !world.stage && (f.y < -.4 || S.groundAt(world, f.x, f.z, tower ? f.y : 99) === null);
  if (busy && run && m >= .2 && abs(S.wrap(a - run.a)) < .7) { runT = 0; } // attacking or blocking with the thumb still down keeps the same direction
  else if (m < .2 || busy || adrift || look.id !== null || look.rest > 0) { run = null; runT = 0; }
  else if (run) { if (close && inp.y > -.5) run = null; else if (abs(S.wrap(a - run.a)) > .7) run = { yaw: camYaw - a, a }; else { run.a += S.wrap(a - run.a) * ease(1.5, dt); run.yaw -= inp.x * T.turn * .55 * dt; } }
  else if ((runT = close && inp.y > -.5 ? 0 : runT + dt) > (close ? .5 : .1)) run = { yaw: camYaw - a, a };
  const yaw = run ? run.yaw : camYaw - a; return { mx: sin(yaw) * m, mz: cos(yaw) * m, close };
}
function camera(dt, inp) {
  if (view) { shake = max(0, shake - dt * 1.6); const q = view; q.camera(cam, M, dt, shake); camP.copy(cam.position); camYaw = q.yaw; return; }
  if (meeting) { camP.copy(cam.position); return card.camera(cam, dt); }
  if (falling.on) return falling.camera(cam, camP, lookP, falling.home ||= homeView(), W / H < 1, T.fov + (cam.aspect < 1 ? 14 : 0));
  if (tower?.up) return tower.orbit(cam, camP);
  const f = world.f[eye], v = M[eye], I = S.isleAt(world, f.x, f.z, f.y), home = S.inland(I, f.x, f.z), fly = f.flyT > 0 && hypot(f.vx, f.vz) > 4 || f.st === 'zip'; const rush = idle() ? 0 : f.sky && !f.grounded && (f.vy > 20 || f.vy < -30) ? 20 : f.st === 'stun' || f.st === 'leap' || f.st === 'limit' && !world.ten || f.st === 'attack' && f.kind === 'max' ? 6 : world.ten && f.st === 'limit' ? f.victim < 0 ? -6 * min(1, f.t / S.TEN.charge) : f.step > 8 ? 6 : 0 : f.st === 'charge' ? -5 * min(1, f.ct / S.RULES.charge.full) : max(0, hypot(f.vx, f.vz) - 5) * 1.6; cam.fov = lerp(cam.fov, T.fov + (cam.aspect < 1 ? 14 : 0) + (calm ? 0 : min(f.sky ? 16 : 6, rush)), ease(8, dt));
  if ((mode === 'menu' || mode === 'shop' || mode === 'maker') && star) { // the chosen hero, large beside the menu, with the fight going on behind
    const big = sizeOf(career.wears()), wide = W > H, d = wide ? 4.9 : mode === 'menu' ? 8.2 : 7.4, sway = calm ? 0 : sin(clock * .35) * .16; cam.fov = 28; nearer = lerp(nearer, mode === 'maker' ? creator.close : 0, calm ? 1 : .14); const D = d * lerp(1, wide ? .52 : .60, nearer) * (big > 1 ? big * (wide ? 1.04 : 1.16) : 1); cam.position.set(sway * D * .5, lerp(1.75, 2.0, nearer) * big, STAR + D); cam.lookAt(0, lerp(wide ? 1.42 : 1.3, wide ? 1.86 : 1.80, nearer) * big, STAR); cam.setViewOffset(W, H, wide ? -W * .235 : 0, wide ? 0 : H * (mode === 'menu' ? .165 : .215), W, H); cam.updateProjectionMatrix(); camP.copy(cam.position); return;
  }
  if (cam.view?.enabled) cam.clearViewOffset();
  if (idle()) { const a = clock * .14, wide = cam.aspect > 1; cam.position.set(sin(a) * 11.5, 4.6, cos(a) * 11.5); lookP.set(wide ? -cos(a) * -5 : 0, wide ? 0 : -5, wide ? sin(a) * -5 : 0); cam.lookAt(lookP); cam.updateProjectionMatrix(); camP.copy(cam.position); return; }
  look.rest -= dt; lockHold -= dt; const dead = f.st === 'dead', ten = world.ten && (f.st === 'limit' || f.st === 'lag' && f.kind === 'limit' && f.step > 9), held = ten && (f.victim >= 0 || f.step > 9); let cx = v.x, cy = v.y, cz = v.z;
  if (held) { if (f.st === 'limit') { const t = M[f.victim]; v.tx = t.x - sin(f.from) * 1.7; v.ty = v.y; v.tz = t.z - cos(f.from) * 1.7; } cx = v.tx; cy = v.ty; cz = v.tz; } // the fighter darts about, the camera stays behind the attack
  let e = world.f[lockId]; const d = e ? hypot(e.x - f.x, e.z - f.z) : 99; if (!e || !S.isEnemy(f, e) || d > 14) { e = null; lockId = -1; }
  if (e && (abs(e.y - f.y) > (tower ? 5 : 9) || tower && !S.seen(world, f, e))) { e = null; lockId = -1; } const n = S.nearest(world, f, 11); if (n && (!e || lockHold <= 0 && n !== e && hypot(n.x - f.x, n.z - f.z) < d * .55)) { lockId = n.id; e = n; }
  const high = f.sky && !f.grounded && !dead ? clamp((S.skyH(world, f) - 4) / 26, 0, 1) : 0, off = !dead && !fly && !world.stage && high < .2 && S.groundAt(world, f.x, f.z, tower ? f.y : 99) === null, flung = f.st === 'stun' && !f.grounded && hypot(f.vx, f.vz) > 7;
  const duel = world.moves && off && !flung && f.st !== 'stun' && e && d < 4.5 && !e.grounded && e.y > -1.5 && (f.y > .4 || f.st === 'attack' && f.y > -.6);
  if (look.rest <= 0 && look.id === null && !dead) {
    if (held) camYaw += S.wrap(f.from - camYaw) * ease(3, dt);
    else if (fly) camYaw += S.wrap(atan2(f.vx, f.vz) - camYaw) * ease(6, dt); // look where the launch pad is sending you
    else if (duel) ; // over the edge after a rival: hold still, so pulling back stays pulling back
    else if (off || flung && S.margin(I, f.x, f.z) < 3.5) camYaw += S.wrap(atan2(...home) - camYaw) * ease(4, dt); // face the island so the way back is visible
    else if (eye) camYaw += S.wrap(f.yaw - camYaw) * ease(1.2, dt);
    else {
      const still = hypot(inp.x, inp.y) < .2, fight = go.close, a = e ? S.wrap(atan2(e.x - f.x, e.z - f.z) - camYaw) : 0;
      if (run) camYaw += clamp(S.wrap(run.yaw - camYaw) * ease(7, dt), -7.5 * dt, 7.5 * dt); else if (!still && inp.y > -.55) camYaw -= inp.x * T.turn * .55 * dt;
      if (e && d < 7 && (fight && !run || still || run && inp.y > .6 && abs(a) < .8)) { if (abs(a) > .12 && inp.y > -.75) { const k = clamp(a, -1.4, 1.4) * ease(T.pull, dt); camYaw += k; if (run) run.yaw += k; } } // towards a rival in front of you or in a fight, never away from where you are running
      else if (still && f.st === 'free') camYaw += S.wrap(f.yaw - camYaw) * ease(2.5, dt);
    }
    pitch = lerp(pitch, 0, ease(1.2, dt));
  }
  const crowd = world.f.filter(x => S.isEnemy(f, x) && hypot(x.x - f.x, x.z - f.z) < 6).length;
  const dist = T.dist + (ten ? calm ? 1 : f.st === 'lag' || f.step > 9 ? 3.6 : f.step > 8 ? 2.2 : f.victim >= 0 ? .9 : -.5 : 0) + max(0, crowd - 1) * .5 + (off || flung ? 3 : fly ? 2.2 : 0), h = T.height + pitch + (off || flung ? 1.8 : fly ? .9 : 0) + max(0, crowd - 1) * .22;
  v.sky = lerp(v.sky || 0, f.vy < 12 ? high : 0, ease(3, dt)); // from up there you see where you could land
  v.up = lerp(v.up || 0, f.air && !f.grounded && !f.flyT && !(f.sky && f.vy > 12) ? clamp((f.y - (tower ? S.groundAt(world, f.x, f.z, f.y) ?? I.y : 0) - .5) / 3.5, 0, 1) : 0, ease(7, dt)); // looking down at the landing after a booster
  if (!dead) { const sx = -cos(camYaw) * T.side, sz = sin(camYaw) * T.side; V.set(cx - sin(camYaw) * dist + sx, max(cy, world.stage ? -9 : -5) + h + v.up * 1.5 + v.sky * 3.2, cz - cos(camYaw) * dist + sz); const k = ease(13, dt); camP.x = lerp(camP.x, V.x, k); camP.y = max(lerp(camP.y, V.y, ease(9, dt)), f.sky && !dead ? min(V.y, cy - 2.2) : -99); camP.z = lerp(camP.z, V.z, k); V.set(cx + sin(camYaw) * 2.4 + sx * .75, max(cy, -7) + 1.35 - v.up * 2.6 - v.sky * 2.2, cz + cos(camYaw) * 2.4 + sz * .75); lookP.lerp(V, ease(14, dt)); if (f.sky && f.vy > 12) lookP.y = max(lookP.y, cy + (W > H ? 3.2 : 2.2)); } else lookP.lerp(V.set(I.x, I.y, I.z), ease(1.5, dt)); if (tower && !dead) { tower.under(camP, v); tower.view?.(camP, lookP, v, f, dt, W < H); }
  shake = max(0, shake - dt * 1.6); const s = shake * shake * 2.2; cam.position.set(camP.x + (random() - .5) * s, camP.y + (random() - .5) * s, camP.z + (random() - .5) * s); cam.lookAt(lookP); cam.updateProjectionMatrix();
}

/* ---------- damage panels, labels, damage numbers and off-screen rivals ---------- */
const ov = $('ov'), c2 = ov.getContext('2d'); let W = 1, H = 1, oR = 1; const panels = [];
const HEAT = [[0, 255, 255, 255], [35, 255, 236, 120], [70, 255, 176, 46], [105, 255, 112, 58], [140, 255, 78, 62], [200, 255, 58, 84]];
function heat(d) { let i = 1; while (i < HEAT.length - 1 && d > HEAT[i][0]) i++; const a = HEAT[i - 1], b = HEAT[i], k = clamp((d - a[0]) / (b[0] - a[0]), 0, 1); return `rgb(${[1, 2, 3].map(q => round(lerp(a[q], b[q], k)))})`; }
/* A life: a glossy red heart with a dark outline, lit from the top left. A lost one is empty and grey. r is half its width. */
function heart(x, r, on = true) {
  const path = () => { x.beginPath(); x.moveTo(0, r * .92); x.bezierCurveTo(-r * .55, r * .5, -r, r * .1, -r, -r * .32); x.bezierCurveTo(-r, -r * .98, -r * .25, -r * 1.05, 0, -r * .42); x.bezierCurveTo(r * .25, -r * 1.05, r, -r * .98, r, -r * .32); x.bezierCurveTo(r, r * .1, r * .55, r * .5, 0, r * .92); x.closePath(); };
  x.lineJoin = 'round'; path(); x.lineWidth = r * .16; x.strokeStyle = '#4a0a1c'; x.stroke(); if (!on) { x.fillStyle = '#4a4560'; x.fill(); return; }
  const g = x.createRadialGradient(-r * .4, -r * .5, r * .1, -r * .1, -r * .1, r * 1.35); g.addColorStop(0, '#ff7a72'); g.addColorStop(.38, '#f4303a'); g.addColorStop(.72, '#cf1430'); g.addColorStop(1, '#8a0a2a'); x.fillStyle = g; x.fill();
  if (r < 10) return; x.save(); path(); x.clip(); x.fillStyle = '#6d0628'; x.globalAlpha = .45; x.beginPath(); x.moveTo(r * 1.1, -r * .5); x.quadraticCurveTo(r * .72, r * .3, -r * .35, r * .72); x.lineTo(0, r * 1.2); x.lineTo(r * 1.2, r); x.closePath(); x.fill(); x.globalAlpha = 1; x.restore(); // the shaded side
  x.fillStyle = '#ffffff'; x.save(); x.translate(-r * .48, -r * .44); x.rotate(-.6); x.beginPath(); x.ellipse(0, 0, r * .25, r * .14, 0, 0, 7); x.fill(); x.restore(); x.beginPath(); x.arc(-r * .72, -r * .1, r * .075, 0, 7); x.fill();
}
/* A portrait in a ring, a long framed damage bar with the Limit bar under it, a big number and the lives as red hearts. */
const pct = $('mine');
function fillPanel(box, f, name) {
  const [, c1, c2] = FLAGS[f.flag], face = portrait(f.look, f.flag), g = q => box.querySelector(q), paint = (cv, ...a) => { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(...a); }; box.style.setProperty('--c1', c1); box.style.setProperty('--c2', c2); paint(g('.face'), face, 0, 0, 256, 256); { const h = g('.hurt'), y = h.getContext('2d'); paint(h, face, 0, 0, 256, 256); y.globalCompositeOperation = 'color'; y.fillStyle = '#ff2a18'; y.fillRect(0, 0, 256, 256); y.globalCompositeOperation = 'destination-in'; y.drawImage(face, 0, 0, 256, 256); y.globalCompositeOperation = 'source-over'; } paint(g('.fl'), flagImg[f.flag], 0, 0, 48, 32); g('em').textContent = name; box.setAttribute('aria-label', name + ', ' + FLAGS[f.flag][0]);
  g('.lives').replaceChildren(...[0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 72; const x = c.getContext('2d'); x.translate(36, 37); heart(x, 30); return c; })); box.last = '';
}
function drawPanel(box, f) { const n = f.dmg.toFixed(1).split('.'), out = !f.lives && !world.endless, key = n + '|' + f.lives + '|' + round(f.gauge); if (key === box.last) return; box.last = key; const g = q => box.querySelector(q); g('.num i').textContent = out ? 'OUT' : n[0]; g('.num small').textContent = out ? '' : '%'; g('.num').style.color = out ? '#c3c9d6' : heat(f.dmg); g('.dm').style.setProperty('--v', clamp(f.dmg / 150, 0, 1)); g('.dm').style.setProperty('--h', heat(max(f.dmg, 45))); g('.li').style.setProperty('--v', f.gauge / 100); box.classList.toggle('full', f.gauge >= 100); box.classList.toggle('out', out); g('.lives').hidden = world.endless; [...g('.lives').children].forEach((c, k) => c.className = k < f.lives ? '' : 'off'); }
function buildPanels() {
  panels.length = 0; fillPanel(pct, world.f[0], 'You'); panels[0] = { box: pct, num: pct.querySelector('.num'), face: pct.querySelector('.face'), hurt: pct.querySelector('.hurt'), hit: 0, red: 0 }; panels[0].hurt.style.opacity = 0;
  $('mates').replaceChildren(...world.f.filter(f => f.id && f.team === 0).map(f => { const d = document.createElement('div'), c = document.createElement('canvas'), b = document.createElement('b'); d.className = 'chip mate'; c.width = c.height = 72; stamp(c.getContext('2d'), f.look, f.flag, [0, 0, 72, 72], true, 28, 44, 136); c.style.background = FLAGS[f.flag][1]; d.append(c, b); d.f = f; return d; })); layout();
}
const layout = () => { $('hud').classList.toggle('nopad', !usePad); $('hud').classList.toggle('tall', H > W); $('hud').style.setProperty('--z', clamp((W - (H > W ? 28 : 236)) / 2 / 262, .6, 1.12).toFixed(3)); };
function proj(x, y, z) { V.set(x, y, z).project(cam); return { x: (V.x + 1) * W / 2, y: (1 - V.y) * H / 2, in: V.z < 1 }; }
function overlay(dt) {
  c2.setTransform(oR, 0, 0, oR, 0, 0); c2.clearRect(0, 0, W, H); if (idle() || cheerT || meeting || TREASURE && mode === 'view') return; const me = world.f[eye], mv = M[eye]; c2.textBaseline = 'middle'; c2.lineJoin = 'round';
  const near = world.f.filter(f => f.id !== eye && f.st !== 'dead').map(f => [f, hypot(M[f.id].x - mv.x, M[f.id].z - mv.z) - (f.id === lockId ? 50 : 0)]).sort((a, b) => a[1] - b[1]), taken = []; let shown = 0, close = false;
  for (const [f] of near) {
    const v = M[f.id], p = proj(v.x, v.y + 2.65 * (f.boss ? max(1.18, sizeOf(f.boss) * 2.2 - 1.42) : 1) + (f.boss === 'orbit' ? .55 : 0), v.z), gone = f.pit && v.y < -1.2, foe = !gone && S.isEnemy(me, f), on = !gone && p.in && p.x > 8 && p.x < W - 8 && p.y > -60 && p.y < H - 8, d = hypot(v.x - mv.x, v.z - mv.z), tint = foe ? '#ff4a3d' : '#3da5ff';
    if (d > 17 || !tower && abs(v.y - mv.y) > 9 || tower && (abs(v.y - mv.y) > 5 || !S.seen(world, me, f) || foe && S.walled(world, me, f))) continue;
    if (foe && (on || d < 12)) close = true;
    if (on) { // damage over the nearest rivals' heads; numbers never overlap, and squadmates get only a pointer
      const lock = foe && f.id === lockId, k = clamp(9 / V.set(v.x, v.y, v.z).distanceTo(cam.position), lock ? .9 : .7, 1), px = lock ? clamp(p.x, 62, W - 62) : p.x, py = max((p.x < 200 ? 176 : p.x > W * .62 && W > H ? 74 : p.x > 310 && W > H ? 84 : 122) + (lock ? 16 : 0), p.y), q = lock ? 7 : 5.5, w = (lock ? 28 : 20) * k, h = (lock ? 32 : 20) * k, turn = foe && world.melee && (f.comes === eye || f.bot === null && d < 5), clear = foe && (!world.melee || lock) && shown < 5 && !taken.some(([x, y, a, b]) => abs(x - px) < w + a && abs(y - py) < max(h, b)); v.pop = max(0, (v.pop || 0) - dt * 4); c2.save(); c2.translate(px, py); c2.scale(k, k);
      if (clear) { shown++; taken.push([px, py, w, h]); const s = round(f.dmg) + '%', pop = lock && !calm ? v.pop : 0; if (lock) foeBar(f); c2.save(); c2.translate(pop * (random() - .5) * 6, lock ? -16 : 0); c2.scale(1 + pop * .3, 1 + pop * .3); c2.textAlign = 'center'; c2.font = (lock ? 15 : 12) + 'px "Lilita One",Rubik,sans-serif'; c2.lineWidth = 2; c2.strokeStyle = '#1d1a2ccc'; c2.strokeText(s, 0, -2); c2.fillStyle = heat(f.dmg); c2.fillText(s, 0, -2); c2.restore(); }
      if (world.melee && foe && !lock && !turn) c2.globalAlpha = .3; c2.fillStyle = lock ? '#ffd21f' : tint; c2.strokeStyle = '#1d1a2c'; c2.lineWidth = 1.2; c2.beginPath(); c2.moveTo(-q, 9); c2.lineTo(q, 9); c2.lineTo(0, 9 + q * 1.1); c2.closePath(); c2.stroke(); c2.fill(); c2.restore(); }
    else if (foe && !(LIMITS && view) && d < 12 && me.st !== 'dead') { // out of view: the rival's portrait in a bubble pointing their way, red when they attack
      const a = S.wrap(atan2(v.x - mv.x, v.z - mv.z) - camYaw), hot = d < 6 && (f.st === 'limit' || f.st === 'dive' || f.st === 'charge' || f.st === 'attack' && f.t < (f.move?.s || 0) + .1), x = W / 2 - sin(a) * W * .25, y = max(H * .47 - cos(a) * H * .30, H > W ? 250 : 140), r = hot ? 25 : 19;
      c2.save(); c2.translate(x, y); c2.save(); c2.rotate(-a); c2.fillStyle = hot ? '#ff3b30' : '#ffffff'; c2.strokeStyle = '#1d1a2c'; c2.lineWidth = 1.6; c2.beginPath(); c2.moveTo(-r * .55, -r * .86); c2.lineTo(0, -r - 13); c2.lineTo(r * .55, -r * .86); c2.closePath(); c2.stroke(); c2.fill(); c2.restore();
      c2.beginPath(); c2.arc(0, 0, r, 0, 7); c2.fillStyle = FLAGS[f.flag][1]; c2.fill(); c2.save(); c2.clip(); stamp(c2, f.look, f.flag, [-r, -r, r * 2, r * 2], true, 20, 38, 150); c2.restore(); c2.lineWidth = 3.6; c2.strokeStyle = '#1d1a2c'; c2.stroke(); c2.lineWidth = 2.2; c2.strokeStyle = hot ? '#ff3b30' : '#ffffff'; c2.stroke(); c2.restore(); }
  }
  if (!learn && !trial) names(dt, me, mv, near, taken); hunt(dt, close); wayOut(); { const g = tower?.guide?.(world); if (g && !eye && !(g.boss && hypot(g.x - world.f[0].x, g.z - world.f[0].z) < 13)) pointTo(g.x, g.y, g.z, '#ffd21f', .72); } speedLines(dt);
  c2.textAlign = 'center'; for (let i = floats.length; i--;) { const q = floats[i]; q.t += dt; if (q.t > .6) { floats.splice(i, 1); continue; } const p = proj(q.x, q.y + q.t * 1.6, q.z); p.x += (q.dx || 0) * (.6 + q.t); if (!p.in) continue; const pop = 1 + max(0, .12 - q.t) * 4; c2.save(); c2.translate(p.x, p.y); c2.transform(pop, 0, -.2 * pop, pop, 0, 0); c2.globalAlpha = min(1, (.6 - q.t) * 5); c2.font = `${q.b ? 36 : 23}px "Lilita One",Rubik,sans-serif`; c2.lineWidth = q.b ? 4 : 3; c2.strokeStyle = '#1d1a2c'; c2.strokeText(q.s, 0, 0); c2.fillStyle = q.c; c2.fillText(q.s, 0, 0); c2.restore(); }
}
/* The rival you are fighting wears a small bar over their head: damage, and lives as dots. It is kept small on purpose, so the fighters stay the thing you look at [owner]. With a Limit Break ready the bar becomes one solid colour that steps through eight, as the player's own Limit bar does; with reduced motion it stays green. */
const TAGS = { mate: 30, rival: 13, most: 3, size: 14 }; // [TEST] metres a name can be read from; rivals' names at once
/* Names over heads [owner, Dec 30], as in a shooter, without filling the screen: only real players have one, never yourself. Your team's always; a rival's when you fight them or they are close, three at most, nearest first. A name that would cover another name or number waits its turn, and names fade in and out. */
function names(dt, me, mv, near, taken) {
  const wide = W > H, busy = (x, y) => wide ? x < 300 && y < 150 || y < 92 && x > W * .4 && x < W * .6 || x < 165 && y > H - 165 || x > W - 205 && y > H - 195 : y < 160 || y > H - 235 && (x < 150 || x > W - 190); // your own panel, the clock, the stick and the buttons
  let rivals = 0; const l = near.filter(([f]) => f.name && !(f.pit && M[f.id].y < -1.2)).map(([f]) => ({ f, foe: S.isEnemy(me, f), lock: f.id === lockId })).sort((a, b) => a.foe - b.foe || b.lock - a.lock); // near is already sorted by distance
  for (const { f, foe, lock } of l) {
    const v = M[f.id], d = hypot(v.x - mv.x, v.y - mv.y, v.z - mv.z), p = proj(v.x, v.y + 2.65, v.z), mine = foe && lock, k = clamp(9 / V.set(v.x, v.y, v.z).distanceTo(cam.position), .82, 1), size = TAGS.size * k; c2.font = `700 ${size}px Rubik,sans-serif`; const w = (v.wide ||= c2.measureText(f.name).width / size) * size / 2 + 4, h = size * .6, x = clamp(p.x, w + 6, W - w - 6), y = p.y - (mine ? 27 : foe ? 16 : 4);
    const show = p.in && p.x > 0 && p.x < W && y > 24 && y < H - 40 && !busy(x, y) && (foe ? (d < TAGS.rival || mine) && rivals < TAGS.most : d < TAGS.mate) && !(tower && !S.seen(world, me, f)) && !taken.some(([a, b, q, r]) => abs(a - x) < q + w && abs(b - y) < r * .6 + h); if (show) { taken.push([x, y, w, h]); if (foe) rivals++; }
    v.tagK = clamp((v.tagK || 0) + (show ? dt : -dt) * 6, 0, 1); if (!v.tagK || !p.in) continue; c2.save(); c2.globalAlpha = v.tagK * (mine || !foe ? 1 : clamp(1.35 - d / TAGS.rival, .45, .95)); c2.textAlign = 'center'; c2.lineWidth = 4; c2.strokeStyle = foe ? '#12152bf0' : '#0c3f86'; c2.strokeText(f.name, x, y); c2.fillStyle = '#ffffff'; c2.fillText(f.name, x, y); c2.restore();
  }
}
const FB = 19; function slab(a, y, h, x1 = a) { c2.beginPath(); c2.moveTo(-a, y); c2.lineTo(x1, y); c2.lineTo(x1 - h * .45, y + h); c2.lineTo(-a, y + h); c2.closePath(); }
const LIMIT = ['#4fe39a', '#5fdcff', '#6fa4ff', '#a98bff', '#f47fe0', '#ff9a9a', '#ffe9a6', '#c4f59a'], bow = () => LIMIT[calm ? 0 : Math.floor(clock / .28 * 8) % 8]; // one solid colour at a time, in step with the player's own bar
function foeBar(f) {
  const lim = f.gauge >= 100 || f.st === 'limit', k = clamp(f.dmg / 150, 0, 1);
  if (lim) { c2.globalAlpha = .45; c2.fillStyle = bow(); slab(FB + 2.5, -10, 10); c2.fill(); c2.globalAlpha = 1; }
  c2.fillStyle = '#f3dfaecc'; slab(FB, -8, 6); c2.fill(); c2.fillStyle = '#2b2638'; slab(FB - .7, -7.4, 4.8); c2.fill();
  if (k > 0) { const x = -FB + .7 + (2 * FB - 2) * k; c2.save(); slab(FB - .7, -7.4, 4.8); c2.clip(); c2.fillStyle = heat(max(f.dmg, 45)); c2.fillRect(-FB, -8, x + FB, 6); c2.fillStyle = '#ffffff70'; c2.fillRect(-FB, -8, x + FB, 2); c2.restore(); }
  if (lim) { c2.fillStyle = bow(); slab(FB, -8, 6); c2.fill(); c2.fillStyle = '#ffffffc8'; slab(FB - 1, -5.9, 1.7); c2.fill(); c2.save(); c2.translate(FB + 1, -5); c2.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, r = i % 2 ? 3.4 : 7.5; c2.lineTo(sin(a) * r, -cos(a) * r); } c2.closePath(); c2.lineWidth = 1.2; c2.strokeStyle = '#1d1a2c'; c2.stroke(); c2.fillStyle = '#ffffff'; c2.fill(); c2.restore(); }
  if (!world.endless) for (let i = 0, n = f.most || 3; i < n; i++) { c2.save(); c2.translate((i - (n - 1) / 2) * 8, 3.6); heart(c2, 3.1, i < f.lives); c2.restore(); }
}
/* Ink lines rush in from the edges of the screen when you unleash. */
function speedLines(dt) {
  if (kick <= 0) return; kick -= dt; if (calm) return; const k = clamp(kick / .32, 0, 1), R = hypot(W, H) / 2; c2.save(); c2.translate(W / 2, H * .48); c2.fillStyle = '#ffffff'; c2.globalAlpha = .75 * k;
  for (let i = 0; i < 44; i++) { const a = i / 44 * 2 * PI + (i * 7.3 % 1) * .1, q = .55 + (i * .618 % 1) * .35 + (1 - k) * .25, w = .008 + (i * .37 % 1) * .014; c2.beginPath(); c2.moveTo(cos(a) * R * q, sin(a) * R * q); c2.lineTo(cos(a - w) * R * 1.1, sin(a - w) * R * 1.1); c2.lineTo(cos(a + w) * R * 1.1, sin(a + w) * R * 1.1); c2.fill(); } c2.restore();
}
/* Nobody to fight close by: a red arrow at the edge of the screen shows the way to the nearest enemy [owner, Dec 29, 2026]. It waits a moment before it comes, stays with one
   enemy unless another is clearly nearer, and slides instead of jumping. It keeps clear of the counters, the stick and the buttons. */
const prey = { id: -1, k: 0, a: 0, wait: 0 };
function hunt(dt, close) {
  const f = world.f[0], v = M[0], far = e => hypot(M[e.id].x - v.x, M[e.id].y - v.y, M[e.id].z - v.z), off = eye || close || world.stage || view || learn || trial || world.over || f.st === 'dead' || falling.on;
  prey.wait = off ? 0 : prey.wait + dt; if (prey.wait > .5) { const l = world.f.filter(e => S.isEnemy(f, e) && e.lives > 0).sort((a, b) => far(a) - far(b)), old = l.find(e => e.id === prey.id); if (l[0] && (!old || far(l[0]) < far(old) * .8)) prey.id = l[0].id; if (!l[0]) prey.wait = 0; }
  const on = prey.wait > .5, e = world.f[prey.id]; prey.k = clamp(prey.k + (on ? dt : -dt) * 5, 0, 1); if (!prey.k || !e || !M[prey.id]) return;
  const t = M[prey.id], flat = hypot(t.x - v.x, t.z - v.z), up = t.y - v.y, to = abs(up) > max(4, flat) ? up > 0 ? 0 : PI : S.wrap(atan2(t.x - v.x, t.z - v.z) - camYaw); prey.a = prey.k < .3 && on ? to : S.wrap(prey.a + S.wrap(to - prey.a) * ease(10, dt)); // right over or under you, as in the Spire: up or down
  const tall = H > W, dx = -sin(prey.a), dy = -cos(prey.a), top = tall ? 190 : 114, low = H - (tall ? 300 : 34), cy = H * .45, k = min(dx ? (W / 2 - 34) / abs(dx) : 1e9, dy ? (dy < 0 ? cy - top : low - cy) / abs(dy) : 1e9); let x = W / 2 + dx * k, y = cy + dy * k; if (!tall && abs(x - W / 2) > W * .16) y = min(y, H * .5); if (!tall && x < 300 && y < 166) { x = 34; y = 166; } // under your own panel
  // light, not a sign [owner]: a soft red glow, two thin chevrons, the front one white-hot, the one behind it fading
  const beat = calm ? .85 : .85 + sin(clock * 4) * .15, V_ = (o, w, col, a) => { c2.globalAlpha = prey.k * a; c2.lineWidth = w; c2.strokeStyle = col; c2.beginPath(); c2.moveTo(-7.5, o + 6); c2.lineTo(0, o - 2); c2.lineTo(7.5, o + 6); c2.stroke(); };
  c2.save(); c2.translate(x, y); c2.rotate(-prey.a); c2.lineCap = c2.lineJoin = 'round'; const g = c2.createRadialGradient(0, 1, 0, 0, 1, 21); g.addColorStop(0, '#ff5a46b8'); g.addColorStop(.45, '#ff3b3052'); g.addColorStop(1, '#ff3b3000'); c2.fillStyle = g; c2.globalAlpha = prey.k * beat; c2.fillRect(-21, -20, 42, 42);
  V_(3.5, 4.5, '#ff4a3d', .4 * beat); V_(-4, 7, '#ff4a3d', .5 * beat); V_(-4, 4, '#ff7a66', beat); V_(-4, 1.8, '#fff1ec', 1); c2.restore();
}
/* On a falling island, an arrow leads to the nearest launch pad that still works. */
function wayOut() {
  const f = world.f[eye]; if (eye || f.st === 'dead' || f.flyT) return; const I = S.isleAt(world, f.x, f.z, f.y); if (I.state !== 'warn') return; const p = world.pads.filter(q => world.isles[q.from] === I && S.padOn(world, q)).sort((a, b) => hypot(a.x - f.x, a.z - f.z) - hypot(b.x - f.x, b.z - f.z))[0]; if (!p) return;
  pointTo(p.x, I.y + 2.2, p.z, '#37e6ff');
}
/* An arrow over a place, or at the side of the view when it is out of sight. */
function pointTo(px, py, pz, col, size = 1) {
  const f = world.f[eye], q = proj(px, py, pz), on = q.in && q.x > 30 && q.x < W - 30 && q.y > 90 && q.y < H - 30, a = S.wrap(atan2(px - f.x, pz - f.z) - camYaw), x = on ? q.x : W / 2 - sin(a) * W * .27, y = (on ? q.y : H * .5 - cos(a) * H * .28) + (calm ? 0 : sin(clock * 6) * 5);
  c2.save(); c2.translate(x, y); c2.rotate(on ? PI : -a); c2.scale(size, size); c2.beginPath(); c2.moveTo(0, -26); c2.lineTo(22, 2); c2.lineTo(9, 2); c2.lineTo(9, 22); c2.lineTo(-9, 22); c2.lineTo(-9, 2); c2.lineTo(-22, 2); c2.closePath(); c2.lineWidth = 4.5; c2.strokeStyle = '#1d1a2c'; c2.stroke(); c2.fillStyle = col; c2.fill(); c2.lineWidth = 2; c2.strokeStyle = '#fff'; c2.stroke(); c2.restore();
}
/* Out of the match: follow a squadmate, or else whoever is nearest. */
function watch() { if (career.trip || world.stage || idle() || world.endless || world.f[0].lives || world.f[0].t < 1.2) return void (eye = 0); const ok = i => i && world.f[i].lives > 0; if (ok(eye) && (world.f[eye].team === 0 || !world.f.some(f => f.id && f.team === 0 && f.lives > 0))) return; const old = world.f[eye], to = world.f.find(f => f.id && f.team === 0 && f.lives > 0) || world.f.filter(f => f.lives > 0).sort((a, b) => hypot(a.x - old.x, a.z - old.z) - hypot(b.x - old.x, b.z - old.z))[0]; if (to) { eye = to.id; camYaw = to.yaw; lockId = -1; } }
/* Standing on a falling island: dust, a count of the last five seconds, and the shake. */
let crumb = 0; function trouble(dt) { if (mode !== 'play') return; const f = world.f[eye]; if (f.st === 'dead') return; const I = S.isleAt(world, f.x, f.z, f.y); if (I.state !== 'warn') { said = 9; return; } if (I.t > S.TIME.shake) return; const n = ceil(I.t); if (n !== said && n > 0) { said = n; if (!eye) toast(n + '', .8, 5, 'count'); snd('tick', 1.2, null, n === 1 ? 1.3 : 1); } if ((crumb -= dt) <= 0) { crumb = .09; const a = random() * 7, r = I.r ? I.r - .3 : 4; fx.puff(I.x + sin(a) * (I.hx ? 12 : r), I.y + .1, I.z + cos(a) * r, { n: 2, c: DUST, s: .4, sp: 2, up: -3, life: .8 }); if (!calm) shake = max(shake, .16 * T.shake); } }
let hudT = 0, alertK = '';
function hud(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) { $('toast').classList.remove('on'); toastP = 0; } const f = world.f[0];
  { const p = panels[0]; if (p.hit > 0 || p.shake) { p.hit = max(0, p.hit - dt * 4); const k = calm ? 0 : p.hit; p.shake = k > 0; p.num.style.transform = k ? `translate(${(random() - .5) * 9 * k}px,${(random() - .5) * 9 * k}px) scale(${1 + k * .28})` : ''; p.face.style.transform = p.hurt.style.transform = k ? `translate(${(random() - .5) * 7 * k}px,${(random() - .5) * 5 * k}px)` : ''; }
    if (p.hit > .3) p.red = .6; if (p.red > 0) { p.red = max(0, p.red - dt * .9); p.hurt.style.opacity = min(.85, p.red * 1.7).toFixed(2); } } // the red fades slowly, so a run of hits reads as one steady tint, never a flicker
  { const b = $('bA'), k = f.st === 'charge' ? min(1, f.ct / S.RULES.charge.full) : 0; if (k || b.dataset.k !== '0') { b.dataset.k = k ? 1 : 0; b.style.setProperty('--g', k * 100 + '%'); b.style.setProperty('--e', ENERGY[kin(f.look)]); b.classList.toggle('chg', k > 0); b.classList.toggle('rdy', k >= 1); $('letgo').hidden = k < 1; } } // the charge fills the ring round the button you are holding
  hudT -= dt; if (hudT > 0) return; hudT = .06; drawPanel(pct, f);
  const left = max(0, ceil(world.clock.stop - world.t)), say = world.full ? floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : ''; if ($('time').dataset.t !== say) { $('time').dataset.t = say; $('time').replaceChildren(...[...say].map(c => { const i = document.createElement('i'); i.textContent = c; if (c === ':') i.className = 'c'; return i; })); $('time').classList.toggle('late', left <= 45); }
  $('left').textContent = world.f.filter(q => q.lives > 0 && (!career.trip || q.team)).length; $('kos').textContent = f.kos; $('clock').hidden = !!world.stage || !world.full && !tower && !career.trip; for (const d of $('mates').children) { const q = d.f; d.lastChild.textContent = q.lives ? round(q.dmg) + '%' : 'Out'; d.lastChild.style.color = q.lives ? heat(q.dmg) : '#c3c9d6'; d.classList.toggle('out', !q.lives); }
  if (eye) { const q = world.f[eye]; $('watching').textContent = 'Watching ' + HERO[q.look].name + (q.team ? ', ' + FLAGS[q.flag][0] : ', your team'); }
  const full = f.gauge >= 100; $('bL').hidden = !(full && f.st !== 'limit'); $('pad').classList.toggle('off', !!eye);
  const elNow = orbIcon(f); if (($('bA').dataset.el || '') !== elNow) { if (elNow) $('bA').dataset.el = elNow; else delete $('bA').dataset.el; $('bA').dataset.w = ''; } const wNow = elNow || f.blade || (['oyama', 'orbit', 'nefra', 'sterling'].includes(f.boss) && f.weapon === 'none' ? 'sword' : f.weapon); if ($('bA').dataset.w !== wNow) { $('bA').dataset.w = wNow; $('bA').querySelector('use').setAttribute('href', '#i-' + wNow); $('bA').setAttribute('aria-label', elNow ? 'Throw ' + { fire: 'fire', ice: 'ice', bolt: 'lightning' }[elNow] : f.weapon === 'none' ? 'Attack' : 'Attack with ' + NAMES[wNow].toLowerCase()); } $('uses').hidden = f.weapon === 'none' && !elNow; $('uses').textContent = elNow ? f.shots : f.uses; $('uses').classList.toggle('low', !elNow && f.uses <= S.RULES.worn);
  const wing = f.air && !f.grounded && f.glideT > 0 ? 1 : 0; if (+$('bJ').dataset.air !== wing) { $('bJ').dataset.air = wing; $('bJ').classList.toggle('wing', !!wing); $('bJ').querySelector('use').setAttribute('href', wing ? '#i-glide' : '#i-jump'); $('bJ').setAttribute('aria-label', wing ? 'Hold to glide' : 'Jump'); }
  $('bG').style.setProperty('--u', f.guard / S.RULES.guardMax); if (world.moves) { $('store').hidden = !f.store; $('store').style.setProperty('--s', f.store + '%'); { const roll = f.roller || S.canRoll(f); $('bA').classList.toggle('answer', !!roll || f.ripT > world.t || f.store >= 100); $('bA').classList.toggle('roll', !!roll); } $('bA').style.setProperty('--ans', f.roller || f.ripT > world.t || S.canRoll(f) ? '#ffd21f' : STORE); } $('gear').replaceChildren(...[[f.shieldT, 'Shield', 'shield'], [f.surgeT, 'Surge', 'surge'], [f.quickT, 'Quick', 'quick'], [f.wings, 'Wings', 'wings'], ...(tower ? tower.chips(f) : [])].filter(a => a[0] > 0).map(([t, n, c]) => { const d = document.createElement('span'), i = document.createElement(PICS.includes(c) ? 'em' : 'i'), b = document.createElement('b'); d.className = 'chip'; if (PICS.includes(c)) i.innerHTML = `<svg viewBox="0 0 64 64"><use href="#i-${c === 'limit' ? 'burst' : c === 'shield' ? 'plasma' : c}"/></svg>`; else i.style.background = c; b.textContent = n === 'Wings' || n === 'Glowing' ? '' : ceil(t); d.append(i, n, b); return d; }));
}

/* ---------- loop ---------- */
let sizes = 0; function resize() { sizes++; if (SAFE > 6) ov.hidden = true; W = innerWidth || 1; H = innerHeight || 1; gl.setPixelRatio(ratio); gl.setSize(W, H, false); oR = min(devicePixelRatio || 1, 2); ov.width = W * oR; ov.height = H * oR; cam.aspect = W / H; cam.updateProjectionMatrix(); if (world) layout(); if (mode === 'play') clearInput(); }
addEventListener('resize', resize);
let last = 0, frames = 0, fpsT = 0, beats = 0;
export function frame(dt) {
  if (resizeNext) { resizeNext = false; resizeGL(); } // a new size wipes the picture, so it is always set just before drawing
  clock += dt; const ours = mode === 'play' && !falling.on, inp = ours ? readInput(dt) : { x: 0, y: 0 }; go = ours ? course(dt, inp) : STAY;
  if (!crowded && SAFE < 4 && (mode === 'menu' || mode === 'lobby') && have(RIVALS)) setup(true);
  if (!paused()) { if (!net) lobbyTick(dt); drawLine(); if (mode === 'lobby') { drawLobby(); if (!net && !room.queue && room.phase !== 'gathering' && $('hold').hidden) drop(); } if (!$('rooms').hidden && (listT -= dt) < 0) { listT = .3; drawRooms(); } if (nextT > 0 && mode === 'end') { nextT -= dt; $('again').textContent = (room?.custom ? 'Back to room ' : 'Next arena in ') + max(0, floor(nextT)); if (nextT <= 0) goNext(); } const outNow = room && mode === 'play' && !world.over && world.f[0].st === 'dead' && !world.f[0].lives; $('leaveNow').hidden = !outNow || !!net && !!room.net; $('watching').hidden = !(outNow && eye); }
  if (!paused()) {
    acc = min(acc + dt, .1);
    const live = net?.playing && net.world === world && !cheerT && net; if (live && !falling.on) live.frame(dt); if (cheerT || meeting || falling.on || mode === 'maker' || mode === 'trophies') acc = 0; // the stage is empty and still while a character is being made
    while (acc >= S.DT) {
      acc -= S.DT; world.f.forEach((f, i) => { M[i].px = f.x; M[i].py = f.y; M[i].pz = f.z; });
      const me = world.f[0]; me.wind = atkDown > .06 && me.st === 'free';
      const step = live ? (w, i) => live.tick(i[0] || {}) : S.step; step(world, mode === 'play' ? { 0: { mx: go.mx, mz: go.mz, light: press.light, heavy: press.heavy, charge: atkDown >= 0 && atkHeavy ? 1 : 0, jump: press.jump, hold: jumpHeld || !!keys.Space, limit: press.limit, guard: guardOn, target: lockId }, 1: learn && !learn.end ? learn.rival() : {} } : view ? { 0: view.input(world), 1: view.rival?.() || {} } : {});
      press.light = press.heavy = press.jump = press.limit = 0;
      events();
    }
    const shift = live && !falling.on; if (!cheerT) watch(); if (shift) { live.ease(dt); live.shift(M, 1); } sortFighters(); falling.tick(dt); /* first, so fighter and camera are drawn at the same moment however slow the phone */ world.f.forEach((f, i) => pose(M[i], falling.on ? falling.of(f, M[i]) : f, dt, acc / S.DT)); if (shift) live.shift(M, -1); crowdDone(); items(dt); shotsFx(dt); fx.tick(dt, cam); starTick(dt); if (mode === 'play') learn?.tick?.(dt); cheerT ? cheerTick(dt) : camera(dt, inp); trap.tick(world, clock, dt, camYaw, cam.position); hidden?.draw(dt); perils?.tick(world, clock, dt, cam.position); tower?.tick(dt, clock, world, M, eye, cam); { const k = idle() || cheerT || world.f[0].st === 'dead' ? 0 : trap.alert(world, S.isleAt(world, M[eye].x, M[eye].z, M[eye].y), clock), o = k.toFixed(2); if (o !== alertK) { alertK = o; $('alert').style.opacity = o; } } stageTick(clock, calm, world, dt, idle() || cheerT ? 0 : M[eye].x, idle() || cheerT ? 0 : M[eye].z, tower ? idle() ? 16 : cheerT ? cheerY : M[eye].y : 0); trouble(dt); if (!idle() && !cheerT) hud(dt); if (endT > 0 && (endT -= dt) <= 0 && world.over) celebrate(); if (lostT > 0 && (lostT -= dt) <= 0 && mode === 'play') { clearInput(); if (STAGE) finish(); else if (career.trip) career.lost(world); }
  }
  keepShaders(); if (SAFE > 7) strip(); gl.render(scene, cam); if (SAFE < 7) overlay(paused() ? 0 : dt);
}
let readout = null; if (location.hash === '#speed') import('./speed.js').then(m => { readout = m.speed({ gl, gfx, mode: () => mode }); });
function loop(t) {
  if (window.stopLoop) return; requestAnimationFrame(loop); const raw = (t - last) / 1000 || .016; last = t; const dt = min(raw, .1) * (view ? view.speed : 1); const began = performance.now(); frame(dt); readout?.(raw, performance.now() - began);
  frames++; fpsT += raw; if (fpsT >= 1) { const fps = frames / fpsT; if (++beats % 8 === 0 || beats < 7) step(`${mode} ${round(fps)} fps ${gl.info.memory.textures} pics ${gl.info.memory.geometries} shapes ${gl.info.programs.length} painters ${gl.info.render.calls} calls ${sizes} sizes`); if (pick.fps) $('fps').textContent = round(fps) + ' fps, ' + gfx.label; if (raw < .5 && (mode === 'play' || view)) gfx.tick(fps); frames = 0; fpsT = 0; }
}
/* A drawing program stays once it has been made. Effects come and go many times a minute; making and throwing away their programs each time is work for nothing, and risky on iPhones. */
const kept = new WeakSet(), keepShaders = () => { for (const p of gl.info.programs) if (!kept.has(p)) { kept.add(p); p.usedTimes++; } };
/* For the phone check only: takes the fighters, then the arena, then the sky out of the picture. */
let skyMesh = null; const strip = () => { if (!skyMesh) scene.traverse(o => { if (o.geometry?.parameters?.radius === 210 && o.visible && o.parent.visible) skyMesh ||= o; }); for (const c of scene.children) if (!c.isLight) c.visible = SAFE < 10 && c === skyMesh?.parent; if (SAFE > 8 && skyMesh) for (const c of skyMesh.parent.children) c.visible = c === skyMesh; };
const resizeGL = () => { gl.setPixelRatio(ratio); gl.setSize(W, H, false); };

/* ---------- menus ---------- */
const sprite = (el, id) => { if (id === 'en') { el.style.background = `url(${flagImg.en.toDataURL()}) 0 0/100% 100%`; return; } const { k, i, cols: n, rows } = groupOf(id); el.style.backgroundImage = `url(${url(`art/flags-${k}.webp`)})`; el.style.backgroundSize = `${n * 100}% ${rows * 100}%`; el.style.backgroundPosition = `${i % n / (n - 1) * 100}% ${rows > 1 ? (i / n | 0) / (rows - 1) * 100 : 0}%`; };
function markFlag() { sprite($('myflag'), pick.flag); $('flagName').textContent = FLAGS[pick.flag][0]; $('flagWhy').textContent = pick.chosen ? '' : guess ? 'Suggested from your time zone' : 'Choose who you play for'; }
function openFlags(on) { $('atlas').hidden = !on; if (!on) return $('flagB').focus({ preventScroll: true }); if (!$('grid').children.length) for (const [id] of LIST) { const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span'); sprite(i, id); t.textContent = FLAGS[id][0]; b.dataset.v = id; b.append(i, t); $('grid').append(b); } $('find').value = ''; findFlags(); const cur = $('grid').querySelector(`[data-v="${pick.flag}"]`); $('grid').querySelectorAll('.on').forEach(b => b.classList.remove('on')); cur?.classList.add('on'); cur?.scrollIntoView({ block: 'center' }); }
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), ALSO = { us: 'usa america', gb: 'uk britain england scotland wales', ae: 'uae dubai', ci: 'ivory coast', cd: 'drc', kr: 'korea', nl: 'holland', tr: 'turkey', cz: 'czech republic', sz: 'swaziland', mm: 'burma', cv: 'cape verde' };
function findFlags() { const q = plain($('find').value.trim()); let n = 0; for (const b of $('grid').children) { const hit = !q || plain(FLAGS[b.dataset.v][0] + ' ' + (ALSO[b.dataset.v] || '')).split(/[\s(,-]+/).some(w => w.startsWith(q)) || plain(FLAGS[b.dataset.v][0]).startsWith(q); b.hidden = !hit; n += hit; } $('none').hidden = n > 0; }
$('flagB').onclick = () => openFlags(true); $('closeF').onclick = () => openFlags(false); $('find').oninput = findFlags; $('grid').onclick = e => { const b = e.target.closest('button'); if (!b) return; hold([flagPack(b.dataset.v)], { t: 'Getting your flag' }, () => { pick.flag = b.dataset.v; pick.chosen = true; save(); markFlag(); openFlags(false); markHero(); setup(true); career.purse(); }); }; addEventListener('keydown', e => { if (e.code !== 'Escape') return; if (!$('namer').hidden) openNamer(false); else if (!$('atlas').hidden) openFlags(false); else if (!$('sides').hidden) $('sidesX').click(); else if (!$('pals').hidden) openPals(false); else if (!$('rooms').hidden) openRooms(false); else if (mode === 'lobby') leaveRoom(); }); $('code').addEventListener('input', () => $('codeGo').disabled = !$('code').value.trim()); markFlag();
function group(id, key, fn) { const mark = () => $(id).querySelectorAll('.pick').forEach(b => { b.classList.toggle('on', b.dataset.v === pick[key]); b.setAttribute('aria-pressed', b.dataset.v === pick[key]); }); $(id).addEventListener('click', e => { const b = e.target.closest('.pick'); if (!b) return; pick[key] = b.dataset.v; mark(); save(); fn?.(); }); mark(); return mark; }
const plates = ['go', 'tourB', 'roomsB', 'flagB'].map($), sel = p => { plates.forEach(q => q.classList.toggle('sel', q === p)); }; // the plate you are on is gold
for (const p of plates) { p.addEventListener('focusin', () => sel(p)); p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') sel(p); }); p.addEventListener('click', () => sel(p)); }
const markHero = () => { if (!pick.made || !have(packsFor(pick.mine))) return; const cv = $('looks').querySelector('canvas'), x = cv.getContext('2d'); if (cv.dataset.of === pick.mine + pick.flag) return; cv.dataset.of = pick.mine + pick.flag; x.clearRect(0, 0, 480, 400); x.drawImage(portrait(pick.mine, pick.flag, true), 0, 34, 512, 366, -16, 34, 512, 366); }; // your own panel is a photo of your character
/* Someone's face on a 144-pixel canvas: the drawn portrait for a hero, a photo of the model for a made character. */
function face(cv, l) { const x = cv.getContext('2d'); x.clearRect(0, 0, 144, 144); if (made(l) || have(l) || drawnFace(l, ...FLAGS[pick.flag].slice(1, 3))) stamp(x, l, pick.flag, [0, 0, 144, 144], false, 16, 0, 160); }
addEventListener('keydown', e => { if (mode !== 'menu' || !$('atlas').hidden || !$('rooms').hidden) return; const i = plates.findIndex(p => p.classList.contains('sel')), v = { ArrowUp: -1, ArrowDown: 1 }[e.code]; if (v) { const p = plates[(i + v + plates.length) % plates.length]; p.focus(); sfx.play('tap'); e.preventDefault(); } });
$('howB').onclick = () => startLesson(false); $('moreB').onclick = startMoves; markLessons();
$('swap').addEventListener('click', e => { const b = e.target.closest('.pick'); if (!b) return; const f = world.f[0]; if (b.dataset.v === 'limit') f.gauge = 100; else if (POWER[b.dataset.v]) S.power(world, f, b.dataset.v); else { f.weapon = b.dataset.v; f.uses = S.RULES.uses; } if (f.st === 'attack') f.st = 'free'; closeTune(); });
// the first Fight opens the lesson, once [owner]. A friend's link goes straight in: their arena is about to start
if (ONLINE) $('roomsB').querySelector('span').innerHTML = 'Play with friends<small>A quick fight or your own room</small>';
$('go').onclick = () => { if (link) return ONLINE ? join(link) : goIn({ code: link }); openMaker(() => { if (pick.learned || pick.offered) return goIn({}); pick.offered = true; save(); startLesson(true); }); }; $('again').onclick = () => goNext(); $('leaveNow').onclick = () => goNext(true); $('toMenu').onclick = goHome; $('leaveL').onclick = leaveRoom; $('quit').onclick = () => career.trip ? career.openMap() : goHome(); $('inviteB').onclick = invite; $('roomsB').onclick = () => ONLINE ? openPals(true) : openRooms(true); $('palsX').onclick = () => openPals(false); /* Your name. Nobody has to have one. */
const showName = () => { for (const b of document.querySelectorAll('.nameB')) { b.lastChild.textContent = pick.name || 'Add name'; b.setAttribute('aria-label', pick.name ? `Your name: ${pick.name}. Tap to change` : 'Add your name'); b.hidden = !ONLINE; } }; let namedFrom = null;
const openNamer = on => { $('namer').hidden = !on; if (on) { $('namerI').value = pick.name; $('namerW').textContent = ''; $('namerX').textContent = pick.name ? 'Remove my name' : 'Not now'; $('namerI').focus(); } else { $('namerI').blur(); namedFrom?.focus({ preventScroll: true }); } }, setName = n => { pick.name = n; save(); showName(); openNamer(false); };
for (const b of document.querySelectorAll('.nameB')) b.onclick = () => { namedFrom = b; openNamer(true); }; showName(); $('namerX').onclick = () => setName(''); $('namer').onclick = e => { if (e.target === $('namer')) openNamer(false); }; $('namerI').oninput = () => { const t = $('namerI').value; $('namerW').textContent = t.length < NICK.min ? '' : why(t); }; $('namer').firstChild.onsubmit = e => { e.preventDefault(); const t = $('namerI').value.trim(), no = why(t); if (no) $('namerW').textContent = no; else setName(t); };
$('sidesX').onclick = () => { openSides(false); openPals(true); }; for (const b of document.querySelectorAll('.way')) b.onclick = () => goOnline(lobby.newCode(), null, +b.dataset.v); $('swapB').onclick = () => { if (net) { snd('tick', 1); net.say({ t: 'pals', on: room.pals ? 0 : 1 }); } }; $('duelB').onclick = () => openSides(true); $('hostB').onclick = hostRoom; $('palF').onsubmit = e => { e.preventDefault(); const c = readCode($('palC').value); if (c) join(c); else $('palW').textContent = 'Codes have 5 letters and numbers, like K7QPW.'; }; $('closeR').onclick = () => openRooms(false);
$('list').onclick = e => { const b = e.target.closest('.room'); if (b) goIn({ room: +b.dataset.id }); };
$('codeF').onsubmit = e => { e.preventDefault(); const c = readCode($('code').value); if (c) return goIn({ code: c }); $('code').setAttribute('aria-invalid', 'true'); $('codeWhy').hidden = false; $('codeWhy').textContent = 'Arena codes have 5 letters and numbers, like K7QPW.'; };
const openTune = () => { clearInput(); $('copied').hidden = true; show('tune'); }, closeTune = () => show('play'); $('tuneB').onclick = openTune; $('resume').onclick = closeTune;
const muteText = () => $('mute').textContent = $('soundT').textContent = pick.sound ? 'Sound on' : 'Sound off'; muteText(); $('mute').onclick = $('soundT').onclick = () => { pick.sound = !pick.sound; sfx.mute(!pick.sound); muteText(); save(); };
const musicText = () => $('musicB').textContent = $('musicT').textContent = pick.music ? 'Music on' : 'Music off'; musicText(); $('musicB').onclick = $('musicT').onclick = () => { pick.music = !pick.music; music.allow(pick.music); musicText(); save(); }; music.allow(pick.music);
sfx.mute(!pick.sound); addEventListener('click', e => { audioOn(); if (e.target.closest('.sheet button')) sfx.play('tap'); }, true);
$('showfps').checked = pick.fps; $('fps').hidden = !pick.fps; $('showfps').onchange = e => { pick.fps = e.target.checked; $('fps').hidden = !pick.fps; save(); };
const refresh = [], label = {};
for (const [name, list] of SLIDERS) { const h = document.createElement('h3'); h.textContent = name; $('sliders').append(h); for (const [k, text, a, b, s] of list) { label[k] = text; const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input'); Object.assign(i, { type: 'range', min: a, max: b, step: s, id: 's-' + k }); const show = () => { i.value = T[k]; o.textContent = +T[k].toFixed(2) + (T[k] !== DEF[k] ? ' (was ' + DEF[k] + ')' : ''); o.className = T[k] !== DEF[k] ? 'ch' : ''; }; i.oninput = () => { T[k] = +i.value; show(); save(); if (k === 'fov') { cam.fov = T.fov; cam.updateProjectionMatrix(); } }; l.append(text, o, i); $('sliders').append(l); refresh.push(show); show(); } }
$('reset').onclick = () => { Object.assign(T, DEF); refresh.forEach(r => r()); save(); };
$('copy').onclick = async () => { const ch = Object.keys(DEF).filter(k => T[k] !== DEF[k]), t = 'Brawler feel settings\n' + (ch.length ? ch.map(k => `${label[k]}: ${+T[k].toFixed(2)} (was ${DEF[k]})`).join('\n') : 'All sliders at their starting values'); $('copied').textContent = t; $('copied').hidden = false; try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; setTimeout(() => $('copy').textContent = 'Copy settings', 1500); } catch { $('copy').textContent = 'Select the text below'; setTimeout(() => $('copy').textContent = 'Copy settings', 2500); } };
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') openTune(); });

if (!LAZY) await Promise.all([need(ALL())]); else if (VIEW_PAGE) await need([fightPacks(), placePack(STAGE || document.documentElement.dataset.view), STOPS.map((s, n) => STAGE && s.place === STAGE ? bossPack(n) : [])]); if (LIMITS || VIEW_PAGE && !STAGE && !SPIRE) await need([RIVALS]); setup(true); resize(); gfx.start(); show('menu');
if (document.documentElement.dataset.view === 'combos') { const { Combos } = await import('./combos.js'); view = new Combos({ S, calm, audioOn, place: goTo, mute: v => sfx.mute(v), gauge: ENERGY }); setup(false); view.reset(world, M); show('view'); } // the combo preview page uses the same game, with its own controls
 else if (TREASURE) { // Japan's three treasures, the closed shop and the trophy room
  const W = career.wallet; await need(['finds', 'prizes', 'trophies', ...LANDS.map(k => flagPack(k))]);
  const room = new Trophies({ ...trophyRoom(), wipe: () => { W.log = W.log.filter(e => !e.id.startsWith('find-')); W.back = ''; W.gold = false; W.save(); }, fillAll: () => { for (const l in SETS) for (const t of SETS[l].list) W.find(t.key); }, back: () => { tower.show(true); room.open(false); view = null; cam.clearViewOffset(); goHome(); } });
  const more = { near: () => { tower.open(false); audioOn(); const drop = skyDrop; skyDrop = false; start(); skyDrop = drop; SHOWS[STAGE].R.skip(world); for (const v of M) { const f = world.f[M.indexOf(v)]; Object.assign(v, { px: f.x, py: f.y, pz: f.z, x: f.x, y: f.y, z: f.z }); } const p = world.f[0]; camYaw = p.yaw; camP.set(p.x - sin(camYaw) * 9, p.y + 5, p.z - cos(camYaw) * 9); tip.play(1); }, room: () => { tower.open(false); tower.panel.hidden = true; tower.box.hidden = true; tower.show(false); view = room; room.open(true); show('view'); } }; if (/^#(test|lazy)$/.test(location.hash)) window.ROOM = room;
  const visit = async land => { const n = SETS[land].stage; if (tower?.panel) { tower.panel.remove(); tower.panel = null; tower.box.hidden = true; } STAGE = n; await need([placePack(n), ...STOPS.map((s, i) => s.place === n ? bossPack(i) : [])]); goTo(n); tower.panelOn(() => { audioOn(); start(); tip.play(); }); tower.more = more; goHome(); }; for (const l in SETS) more[l] = () => visit(l); await visit('br'); }
 else if (STAGE) { goTo(STAGE); tower.panelOn(() => { audioOn(); start(); }); goHome(); } // a World Tour stage's preview page
if (SPIRE) { goTo('tower'); tower.panelOn(() => { audioOn(); start(); }); setup(false); show('view'); tower.open(true); } // The Spire's preview page: nine fighters, no clock
if (document.documentElement.dataset.view === 'moves') { // the three trial moves: watch them, then try them with the real controls
  const { Moves, Practice } = await import('./moves.js'); const lesson = o => new Practice(lessonSet({ quit: () => trial.home(), spar: () => trial.spar(), ...o }));
  trial = { panel: new Moves({ S, calm, audioOn, place: goTo, go: at => { audioOn(); clearInput(); view = null; learn = {}; setup(false); show('play'); layout(); learn = lesson({ start: at, weapon: trial.panel.weapon }); }, spar: () => trial.spar() }),
    home() { learn?.close?.(); learn = null; clearInput(); view = this.panel; setup(false); view.reset(world, M); show('view'); view.open(true); },
    spar() { audioOn(); learn?.close?.(); learn = null; clearInput(); view = null; this.panel.open(false); setup(false); world.f.forEach((f, i) => { if (i) f.bot = 'normal'; if (i > 1) Object.assign(f, { st: 'dead', lives: 0, x: 0, z: -60 }); }); if (this.panel.weapon !== 'none') { world.f[0].weapon = this.panel.weapon; world.f[0].uses = 20; } show('play'); layout(); } };
  trial.home();
}
if (document.documentElement.dataset.view === 'bosses') { // the World Tour's bosses: watch, fight, or play as one
  const { Bosses, FITS } = await import('./bosses.js'); await need([BOSSES, GEAR.map(k => 'gear-' + k), ...LOOKS.flatMap(l => FITS.map(k => packsFor(l, k))), ...Object.values(ROSTER).map(c => flagPack(c.flag))]);
  trial = { panel: new Bosses({ calm, audioOn, size: sizeOf, sprite, flag: () => pick.flag, again: () => trial.home(), go: () => { audioOn(); trial.panel.intro(() => { view = null; start(trial.panel.crew(true), { timeline: false, endless: false }); trial.panel.give(world); }); } }),
    home() { clearInput(); cheerT = 0; view = this.panel; setup(false, this.panel.crew(false), { timeline: false, endless: true, drops: false }); view.reset(world, M); show('view'); view.open(true); music.play('menu'); },
    over() { this.panel.over(world.winner === 0); this.home(); } };
  trial.home();
}
if (document.documentElement.dataset.view === 'orbs') { // the mystery orbs: watch each prize, then play with them
  await need('powers'); const { Orbs } = await import('./orbs.js'), foes = () => HOSTS.filter(c => c !== pick.flag).slice(0, 3), how = { timeline: false, endless: true };
  trial = { panel: new Orbs({ S, calm, audioOn, set: () => world, again: () => trial.panel.reset(world, M), home: () => trial.home(), go: () => { audioOn(); trial.panel.open(false); view = null; slot.off(); start([{ team: 0, flag: pick.flag }, ...foes().map((flag, i) => ({ team: i + 1, flag, bot: 'easy' }))], { ...how, orbs: { first: 3.5, every: 6, next: trial.panel.next } }); } }),
    home() { clearInput(); cheerT = 0; view = this.panel; slot.off(); setup(false, [{ team: 0, flag: pick.flag }, ...foes().slice(0, 2).map((flag, i) => ({ team: i + 1, flag, bot: 'still' }))], { ...how, drops: false, orbs: { every: 0 } }); view.open(true); view.reset(world, M); show('view'); } };
  document.body.append(slot.el); trial.home();
}
if (document.documentElement.dataset.view === 'melee') { // fighting in a crowd, the new rules and the old ones side by side
  const { Melee } = await import('./melee.js'); let fresh = true; const foes = n => [...HOSTS, ...HOSTS].filter(c => c !== pick.flag).slice(0, n);
  trial = { panel: new Melee({ audioOn, get: () => fresh, set: on => { fresh = on; if (world) world.melee = on; }, home: () => trial.home(), go: n => { audioOn(); trial.panel.open(false); view = null; start([{ team: 0, flag: pick.flag }, ...foes(n).map((flag, i) => ({ team: i + 1, flag, bot: 'normal' }))], { timeline: false, endless: true, melee: fresh, orbs: null }); world.f.forEach((f, i) => { const a = i / world.f.length * 2 * PI; Object.assign(f, { x: sin(a) * 5, z: cos(a) * 5, y: 0, yaw: a + PI }); }); { const p = world.f[0]; camYaw = p.yaw; pitch = 0; camP.set(p.x - sin(camYaw) * 9, 5, p.z - cos(camYaw) * 9); cam.clearViewOffset(); cam.fov = T.fov; cam.updateProjectionMatrix(); } } }),
    home() { clearInput(); cheerT = 0; view = this.panel; setup(false, [{ team: 0, flag: pick.flag }, ...foes(6).map((flag, i) => ({ team: i + 1, flag, bot: 'normal' }))], { timeline: false, endless: true, melee: fresh, orbs: null }); world.f.forEach((f, i) => { f.bot = 'normal'; const a = i / 7 * 2 * PI; Object.assign(f, { x: sin(a) * 4, z: cos(a) * 4, y: 0, yaw: a + PI }); }); view.open(true); view.reset(world, M); show('view'); } };
  trial.home();
}
if (document.documentElement.dataset.view === 'secrets') { // the cracked stone and the golden vault, on Rooftops
  const [{ Hunt }, { Secrets }] = await Promise.all([import('./hunt.js'), import('./secrets.js')]), home = S.layout().isles[S.SECRET.isle], foes = n => HOSTS.filter(c => c !== pick.flag).slice(0, n), how = { timeline: false, endless: true, drops: false, orbs: null, melee: true };
  const crew = n => [{ team: 0, flag: pick.flag }, ...foes(n).map((flag, i) => ({ team: i + 1, flag, bot: n > 3 ? 'normal' : 'easy' }))], put = n => world.f.forEach((f, i) => { const a = i / world.f.length * 2 * PI + PI; Object.assign(f, { x: home.x + sin(a) * 5.6, z: home.z + cos(a) * 5.6, y: 0, yaw: a + PI }); if (!n) f.bot = 'still'; });
  const look3 = new Secrets(scene, fx, calm, beamMat); hidden = trial = { draw: dt => { look3.tick(world, camP, clock, dt); }, found: k => trial.panel.got(k), hint: () => {}, panel: new Hunt({ calm, audioOn, home: () => trial.home(), at: home, go: () => { audioOn(); trial.panel.open(false); view = null; start(crew(2), { ...how, secrets: { teach: 1 } }); put(1); const p = world.f[0]; camYaw = p.yaw; pitch = 0; camP.set(p.x - sin(camYaw) * 9, 5, p.z - cos(camYaw) * 9); cam.clearViewOffset(); cam.fov = T.fov; cam.updateProjectionMatrix(); } }),
    home() { clearInput(); cheerT = 0; view = this.panel; setup(false, crew(2), { ...how, secrets: {} }); put(0); view.open(true); show('view'); } };
  trial.home();
}
if (LIMITS) { // the ten-hit Limit Breaks: watch each one, then use it with the real controls
  const { Limits } = await import('./limits.js'); const again = () => { learn = null; clearInput(); setup(false); };
  trial = { panel: new Limits({ S, calm, audioOn, place: goTo, set: () => world, home: () => trial.home(), go: () => { audioOn(); view = null; again(); trial.panel.enter(world, M); const a = world.f[0].yaw; camYaw = a; pitch = 0; camP.set(world.f[0].x - sin(a) * 6, 4, world.f[0].z - cos(a) * 6); show('play'); layout(); learn = trial.panel; } }),
    home() { learn = null; clearInput(); view = this.panel; setup(false); view.reset(world, M); show('view'); view.open(true); } };
  trial.home();
}
/* The progress a player can keep in an account: everything in the wallet, and who they are. */
const WHO = ['name', 'flag', 'chosen', 'look', 'mine', 'made', 'learned', 'pro'];
account = new Account({ idle: () => mode === 'menu' && $('atlas').hidden, grab: () => { const w = career.wallet; return { log: w.log, tour: w.tour, hard: w.hard, own: { cape: w.cape, back: w.back, gold: w.gold, arm: w.arm, fits: w.fits, pick: Object.fromEntries(WHO.map(k => [k, pick[k]])) } }; },
  take: s => { const w = career.wallet, own = s.own, p = own?.pick; w.open({ log: s.log, tour: s.tour, hard: s.hard, ...(own || { cape: w.cape, back: w.back, gold: w.gold, arm: w.arm, fits: w.fits }) }); w.save(); if (p) { for (const k of WHO) if (typeof p[k] === typeof pick[k] && p[k] !== '') pick[k] = p[k]; save(); showName(); } career.purse(); },
  wipe: () => { try { localStorage.removeItem('brawler-wallet'); localStorage.setItem(KEY, JSON.stringify({ t: T, p: { sound: pick.sound, music: pick.music, fps: pick.fps, learned: pick.learned, offered: pick.offered } })); } catch {} } });
career.wallet.changed = () => account.changed(); career.account = account;
guard(gl, () => ONLINE && mode !== 'menu' && !career.trip ? room?.code || stay : ''); { const c = ONLINE && wasIn(); if (c) setTimeout(() => join(c)); } // after a fresh start: straight back to the same fight
if (phoneCheck) import('./check.js').then(m => m.check({ canvas: gl.domElement, playing: () => mode === 'play', fight: () => { career.openMap(); career.go(0); } }));
drew(() => fx.said.map(([n, t]) => n + ' ' + ((Date.now() - t) / 1000).toFixed(1)).join(' ')); if (SAFE > 5) fx.off(); step('ready'); markHero(); window.ready = true; count('open'); $('load').remove(); requestAnimationFrame(loop);
if (LAZY && !VIEW_PAGE) { setTimeout(lookAhead, 1200); }
if (/^#(test|lazy)$/.test(location.hash)) Object.assign(window, { G: { account, get star() { return star; }, have, need, flags: () => flagTex, career, creator, enlist, finishNow: () => finish(), turn(a) { camYaw = a; }, get view() { return view; }, get tower() { return tower; }, get trial() { return trial; }, get cam3() { return camP; }, get learn() { return learn; }, lobby, goIn, goOnline, get net() { return net; }, get queue() { return queue; }, seatKey, get room() { return room; }, fx, gfx, loop, artWait, portrait, frame, gl, S, T, pick, M, start, press, stick, keys, cam, scene, get world() { return world; }, get eye() { return eye; }, prey, get lock() { return lockId; }, drop, trap, falling, set sky(v) { skyDrop = v; }, place: goTo, music, get mode() { return mode; }, set guard(v) { guardOn = v; }, get camYaw() { return camYaw; }, set camYaw(v) { camYaw = v; } } });
