// The character a player makes. What can be chosen, and the short code that stands for one character, such as @m-5-3-coils-0-none-2.
// The code is all another phone needs to draw the same character, so later the server only has to pass the code along. No drawing here.
export const SKINS = [['Porcelain', '#f8d9c4'], ['Fair', '#f0c3a0'], ['Golden', '#e3ad7c'], ['Olive', '#c98f62'], ['Bronze', '#a96f49'], ['Brown', '#87553a'], ['Deep', '#65402e'], ['Ebony', '#472d24']];
export const HAIRS = [['none', 'Shaved'], ['fade', 'Flat top'], ['coils', 'Coils'], ['afro', 'Afro'], ['locs', 'Locs'], ['braids', 'Braids'], ['spikes', 'Spikes'], ['waves', 'Waves'], ['straight', 'Straight'], ['bun', 'Bun'], ['scarf', 'Scarf'], ['turban', 'Turban']];
export const DYES = [['Black', '#24202c'], ['Dark brown', '#3e271e'], ['Chestnut', '#6e3f26'], ['Copper', '#b4552a'], ['Blonde', '#e2b65e'], ['Silver', '#d3d8e2'], ['Teal', '#1f8c96'], ['Violet', '#6c45b0'], ['Rose', '#d9568c'], ['Scarlet', '#b52a35']];
export const FACES = [['Bold', 'bold'], ['Gentle', 'gentle'], ['Sharp', 'sharp'], ['Warm', 'warm']];
export const EYES = [['Brown', '#8a5230'], ['Hazel', '#a8842e'], ['Green', '#27b07c'], ['Blue', '#2f94e0'], ['Violet', '#8f5be0'], ['Grey', '#8595a8'], ['Amber', '#eea01e'], ['Red', '#d8404a']];
export const EXTRAS = [['none', 'None'], ['beard', 'Beard'], ['goatee', 'Goatee'], ['scar', 'Scar'], ['paint', 'Face paint'], ['freckles', 'Freckles']];
export const BUILDS = [['m', 'Broad'], ['f', 'Slim']];
export const COVERS = ['none', 'scarf', 'turban']; // no hair showing, so no hair colour to choose
const LISTS = { skin: SKINS, face: FACES, dye: DYES, eye: EYES }, NAMED = { build: BUILDS, hair: HAIRS, extra: EXTRAS }, ORDER = ['build', 'skin', 'face', 'hair', 'dye', 'extra', 'eye'];
export const made = look => typeof look === 'string' && look[0] === '@';
export const write = c => '@' + ORDER.map(k => c[k]).join('-');
/* Reads a code. Anything it does not know gives null, so a made-up code can never break another player's screen. */
export function read(code) {
  if (!made(code) || code.length > 60) return null; const v = code.slice(1).split('-'); if (v.length !== ORDER.length) return null; const c = {};
  for (let i = 0; i < ORDER.length; i++) { const k = ORDER[i]; if (LISTS[k]) { if (!/^(0|[1-9]\d?)$/.test(v[i]) || !LISTS[k][+v[i]]) return null; c[k] = +v[i]; } else { if (!NAMED[k].some(o => o[0] === v[i])) return null; c[k] = v[i]; } } return c;
}
export function surprise(rnd = Math.random, last) {
  const any = l => l[Math.min(l.length - 1, rnd() * l.length | 0)]; const at = l => Math.min(l.length - 1, rnd() * l.length | 0);
  for (;;) { const build = any(BUILDS)[0], c = { build, skin: at(SKINS), face: at(FACES), hair: any(HAIRS)[0], dye: rnd() < .6 ? at(DYES.slice(0, 5)) : at(DYES), extra: rnd() < .55 ? 'none' : any(EXTRAS)[0], eye: at(EYES) }; if (build === 'f' && (c.extra === 'beard' || c.extra === 'goatee')) c.extra = 'freckles'; if (write(c) !== last) return c; }
}
export const looks = c => ({ name: 'You', skin: SKINS[c.skin][1], hair: DYES[c.dye][1], eye: EYES[c.eye][1], brow: brow(c), fem: c.build === 'f' ? 1 : 0, face: FACES[c.face][1], extra: c.extra, shape: `${c.build}/${c.hair}/${c.extra === 'beard' ? 'beard' : ''}`, made: 1 });
const brow = c => { const h = DYES[c.dye][1], n = i => parseInt(h.slice(i, i + 2), 16) * (c.dye > 3 ? .62 : .8) | 0; return '#' + [1, 3, 5].map(i => n(i).toString(16).padStart(2, '0')).join(''); };
