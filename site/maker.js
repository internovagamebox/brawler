// The player's own fighter: a ninja in the colour they choose [owner, Jan 1, 2027: it replaces the face and hair maker; the hood covers both]. Its code is a person's code with the colour at the end, such as @m-1-2-scarf-0-none-3-n4.
// A person's code without a colour, such as @m-5-3-coils-0-none-2, is how the World Tour's enemies are made.
// The code is all another phone needs to draw the same character, so later the server only has to pass the code along. No drawing here.
export const SKINS = [['Porcelain', '#f8d9c4'], ['Fair', '#f0c3a0'], ['Golden', '#e3ad7c'], ['Olive', '#c98f62'], ['Bronze', '#a96f49'], ['Brown', '#87553a'], ['Deep', '#65402e'], ['Ebony', '#472d24']];
export const HAIRS = [['waves', 'Waves'], ['straight', 'Straight'], ['spikes', 'Spikes'], ['bun', 'Bun'], ['fade', 'Flat top'], ['none', 'Shaved'], ['coils', 'Coils'], ['afro', 'Afro'], ['locs', 'Locs'], ['braids', 'Braids'], ['scarf', 'Scarf'], ['turban', 'Turban']];
export const DYES = [['Black', '#24202c'], ['Dark brown', '#3e271e'], ['Chestnut', '#6e3f26'], ['Copper', '#b4552a'], ['Blonde', '#e2b65e'], ['Silver', '#d3d8e2'], ['Teal', '#1f8c96'], ['Violet', '#6c45b0'], ['Rose', '#d9568c'], ['Scarlet', '#b52a35']];
export const FACES = [['Bold', 'bold'], ['Gentle', 'gentle'], ['Sharp', 'sharp'], ['Warm', 'warm']];
export const EYES = [['Brown', '#8a5230'], ['Hazel', '#a8842e'], ['Green', '#27b07c'], ['Blue', '#2f94e0'], ['Violet', '#8f5be0'], ['Grey', '#8595a8'], ['Amber', '#eea01e'], ['Red', '#d8404a']];
export const EXTRAS = [['none', 'None'], ['beard', 'Beard'], ['goatee', 'Goatee'], ['scar', 'Scar'], ['paint', 'Face paint'], ['freckles', 'Freckles']];
export const BUILDS = [['m', 'Broad'], ['f', 'Slim']];
export const COVERS = ['none', 'scarf', 'turban']; // no hair showing, so no hair colour to choose
const LISTS = { skin: SKINS, face: FACES, dye: DYES, eye: EYES }, NAMED = { build: BUILDS, hair: HAIRS, extra: EXTRAS }, ORDER = ['build', 'skin', 'face', 'hair', 'dye', 'extra', 'eye'];
export const made = look => typeof look === 'string' && look[0] === '@';
/* cloth, its dark side, trim, second trim, and the colour behind the picture */
export const NINJAS = [['Red', '#d3262f', '#8e1a28', '#ffd24a', '#f4f0ff', '#2c63c8'], ['Blue', '#2467d6', '#1a4798', '#8fe8ff', '#f4f0ff', '#f0a02c'], ['Green', '#1f9a50', '#15693a', '#c8f56a', '#f4f0ff', '#5b36a8'], ['Yellow', '#f5b91f', '#c08412', '#2b2430', '#2b2430', '#1f4aa0'], ['Purple', '#7a3fe0', '#4f2599', '#ffd24a', '#f4f0ff', '#3aa596'], ['Pink', '#f0569f', '#b03272', '#ffffff', '#ffffff', '#2b2f78'], ['White', '#eef1f8', '#aeb8d0', '#d3262f', '#d3262f', '#c62f45'], ['Black', '#22232f', '#191a24', '#e8323c', '#ffffff', '#8c9cc4'],
  ['Night Blade', '#1f1c22', '#131115', '#ffbf33', '#fff0b8', '#4a3008']]; // the last is not a colour but the special ninja, a fighter of its own in the shop [owner, Jan 2, 2027]. Looks only: no stronger than anybody
export const NIGHT = NINJAS.length - 1, INKS = NINJAS.slice(0, NIGHT);
/* The special ninja, in either build. */
export const night = build => ninja(NIGHT, build);
export const isNight = look => picOf(look) === 'ninja' + NIGHT;
export const write = c => '@' + ORDER.map(k => c[k]).join('-') + (c.ninja >= 0 ? '-n' + c.ninja : '');
export const ninja = (n, build = 'm') => write({ build, skin: 1, face: 2, hair: 'scarf', dye: 0, extra: 'none', eye: 3, ninja: n });
/* Reads a code. Anything it does not know gives null, so a made-up code can never break another player's screen. */
export function read(code) {
  if (!made(code) || code.length > 60) return null; const v = code.slice(1).split('-'), c = {}; if (v.length === ORDER.length + 1) { const n = /^n(\d)$/.exec(v.pop()); if (!n || !NINJAS[+n[1]]) return null; c.ninja = +n[1]; } if (v.length !== ORDER.length) return null;
  for (let i = 0; i < ORDER.length; i++) { const k = ORDER[i]; if (LISTS[k]) { if (!/^(0|[1-9]\d?)$/.test(v[i]) || !LISTS[k][+v[i]]) return null; c[k] = +v[i]; } else { if (!NAMED[k].some(o => o[0] === v[i])) return null; c[k] = v[i]; } } return c;
}
export const looks = c => ({ name: 'You', skin: SKINS[c.skin][1], hair: DYES[c.dye][1], eye: EYES[c.eye][1], brow: brow(c), fem: c.build === 'f' ? 1 : 0, face: FACES[c.face][1], extra: c.extra, shape: `${c.build}/${c.ninja >= 0 ? 'hood' : c.hair}/${c.extra === 'beard' ? 'beard' : ''}`, made: 1, ...(c.ninja >= 0 ? { ninja: c.ninja } : {}), ...(c.ninja === NIGHT ? { skin: '#2b2019', eye: '#ffd257', brow: '#15100c' } : {}) });
const brow = c => { const h = DYES[c.dye][1], n = i => parseInt(h.slice(i, i + 2), 16) * (c.dye > 3 ? .62 : .8) | 0; return '#' + [1, 3, 5].map(i => n(i).toString(16).padStart(2, '0')).join(''); };

/* Whose painted picture stands for this fighter: art/card-… and art/face-… One drawing, in every ninja colour [owner, Jan 2, 2027]. */
export const picOf = look => { const n = made(look) ? read(look)?.ninja : -1; return n >= 0 ? 'ninja' + n : look; };
