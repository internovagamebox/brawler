// Every point of a fighter or weapon carries a colour number, and it must stay inside the list of 12: iPhones lost the 3D picture when painted surfaces used 20 and 21 (Dec 30, 2026).
import { readFileSync } from 'fs';
const src = readFileSync(new URL('../site/heroes.js', import.meta.url), 'utf8'), ok = (t, v) => { console.log((v ? 'ok ' : 'FAIL ') + t); if (!v) process.exitCode = 1; };
const at = src.indexOf('const label ='), line = src.slice(at, src.indexOf('\n', at)), { label, labels } = new Function(line + ' return { label, labels };')();
const all = labels(Uint8Array.from([0, 255, 11, 0, 20, 255, 21, 0, 20, 0])); const nums = [...all].filter((_, i) => i % 2 === 0);
ok('painted surfaces keep a colour number from 0 to 11', nums.every(n => n >= 0 && n < 12)); ok('the shade and the painted kind both survive', JSON.stringify([...all]) === JSON.stringify([0, 1, 11, 0, 2, 3, 2, 4, 2, 2]));
ok('nothing sends 20 or 21 to the chip', (src.match(/\('sa', /g) || []).length === 2 && /'sa', labels\(d\.sa\)/.test(src) && /label\(d\.team \? 21 : 20, 1\)/.test(src)); ok('the outline never looks past the list', /pal\[clamp\(s, 0, 11\)\]/.test(src) && !/pal\[s >/.test(src)); ok('every colour asked for is inside the list', !/case 1[2-9]|i < 1[3-9]/.test(src));
