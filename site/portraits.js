// The small round pictures: each fighter's painted card, cropped to the face, on its own colour [owner, Dec 31, 2026].
import { image, pack } from './packs.js'; import { NINJAS, picOf } from './maker.js';
const HEROES = ['tarn', 'sable', 'rook', 'juno', 'zuma', 'freya', 'oyama', 'orbit', 'vento', 'trueno', 'nefra', 'sterling', ...NINJAS.map((_, i) => 'ninja' + i)], N = 320, art = {}, made = {};
/* One pack each. Until it arrives, the game shows its own picture of that hero. */
for (const k of HEROES) pack('face-' + k, 25, () => image('art/face-' + k + '.webp').then(i => { art[k] = i; }, () => {})); // a missing picture is no reason to stop
export function drawnFace(look) { look = picOf(look);
  if (made[look]) return made[look]; if (!art[look]) return null; const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').drawImage(art[look], 0, 0, N, N); return made[look] = cv;
}
