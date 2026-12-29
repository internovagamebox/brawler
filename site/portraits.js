// The drawn portraits, wearing each country's colours. The files come from tools/portraits.py.
import { image, pack } from './packs.js';
const HEROES = ['tarn', 'sable', 'rook', 'juno', 'zuma', 'freya', 'oyama', 'orbit', 'vento', 'trueno', 'nefra', 'sterling'], N = 320, art = {}, made = {};
/* One pack each. Until it arrives, the game shows its own picture of that hero. */
for (const k of HEROES) pack('face-' + k, 25, () => image('art/face-' + k + '.webp').then(i => { art[k] = i; }, () => {})); // a missing picture is no reason to stop
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export function drawnFace(look, c1, c2) {
  const key = look + c1 + c2; if (made[key]) return made[key]; if (!art[look]) return null;
  const cv = document.createElement('canvas'); cv.width = N * 2; cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(art[look], 0, 0);
  const a = x.getImageData(0, 0, N, N), m = x.getImageData(N, 0, N, N).data, p = a.data, C = [rgb(c1), rgb(c2)];
  for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 2; k++) { const w = m[i + k] / 255; if (w < .02) continue; const s = p[i] / 150; for (let j = 0; j < 3; j++) { const c = C[k][j], t = s < 1 ? c * s : c + (255 - c) * Math.min(1, (s - 1) * .9); p[i + j] += (t - p[i + j]) * w; } }
  cv.width = N; x.putImageData(a, 0, 0); return made[key] = cv;
}
