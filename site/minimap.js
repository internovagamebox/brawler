// The marks every small map shares: you, your squad's faces, rivals, mystery orbs and "about to fall" [owner, Dec 29, 2026: benchmarked against other games' maps; then: "obstructive", so no plate, a quarter smaller, floors you can see through].
// Each map places its own floors: game.js the arena, tower.js The Spire, carnival.js the World Tour stages. Drawing only.
const PX = 2.25, { PI, sin } = Math;
export const INK = '#1d1a2c', ROUTE = '#5fe6ff';
/* A sharp canvas `w` x `h` units big, cleared; 112 units are 84 px on screen in the arena. */
export function sheet(cv, w, h) { const W = Math.round(w * PX), H = Math.round(h * PX); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const x = cv.getContext('2d'); x.setTransform(PX, 0, 0, PX, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = x.lineCap = 'round'; return x; }
/* One slow pulse, under two a second; with reduced motion it stays at full. */
export const pulse = (t, calm) => calm ? 1 : .5 + .5 * sin(t * 8);
export const floor = (x, on, warn, t, calm) => { x.lineWidth = 2; x.strokeStyle = INK + 'd0'; x.stroke(); x.fillStyle = warn ? `rgb(${190 + 65 * pulse(t, calm) | 0},${30 + 45 * pulse(t, calm) | 0},${26 + 36 * pulse(t, calm) | 0})` : on ? '#ffffffd9' : '#dbe6f8b8'; x.fill(); };
export function bang(x, px, py, s = 11) { x.font = `${s}px "Lilita One",Rubik,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 2.6; x.strokeStyle = INK; x.strokeText('!', px, py + .5); x.fillStyle = '#fff'; x.fillText('!', px, py + .5); }
export function route(x, a, b, c, d, bright) { if (!bright) return; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.setLineDash([.1, 4]); x.lineWidth = 2.6; x.strokeStyle = ROUTE; x.stroke(); x.setLineDash([]); }
export function foe(x, px, py) { x.beginPath(); x.arc(px, py, 2.6, 0, 7); x.lineWidth = 1.6; x.strokeStyle = INK; x.stroke(); x.fillStyle = '#ff4a3d'; x.fill(); }
export function orb(x, px, py) { x.beginPath(); x.arc(px, py, 5, 0, 7); x.fillStyle = '#7a4fc0'; x.lineWidth = 1.4; x.strokeStyle = '#fff'; x.fill(); x.stroke(); x.font = '8px "Lilita One",Rubik,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd98a'; x.fillText('?', px, py + .5); }
/* `face(x, f, r)` draws a fighter's portrait in a square from -r to r. */
export function mate(x, px, py, f, face, r = 6.5) { x.save(); x.translate(px, py); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fillStyle = '#3da5ff'; x.fill(); x.save(); x.clip(); face?.(x, f, r); x.restore(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke(); x.lineWidth = 1.8; x.strokeStyle = '#4db4ff'; x.stroke(); x.restore(); }
/* You: a yellow arrow, a white edge, and a soft cone for what the camera sees. `a` = turn from straight up, clockwise. */
export function you(x, px, py, a, cone = 26, s = 1) { x.save(); x.translate(px, py); x.rotate(a); if (cone) { const g = x.createRadialGradient(0, 0, 3, 0, 0, cone); g.addColorStop(0, '#ffe98ab0'); g.addColorStop(1, '#ffe98a00'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, cone, -PI / 2 - .55, -PI / 2 + .55); x.closePath(); x.fill(); }
  x.scale(s, s); x.beginPath(); x.moveTo(0, -8); x.lineTo(6, 6); x.lineTo(0, 3); x.lineTo(-6, 6); x.closePath(); x.lineWidth = 4.6; x.strokeStyle = INK; x.stroke(); x.lineWidth = 2.6; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#ffc400'; x.fill(); x.restore(); }
