// Who stands in your way in each country, by look [owner, Jan 1, 2027: different kinds of enemy per country, and what they wear tells you how they fight]. Looks only: how each one fights stands in the country's own file.
// Everything is made from outfits and hair the game already has, in colours of its own. Few different shapes per country, so it stays quick to fetch. pal: the outfit's colours, by number (heroes.js palette).
import { write, FACES } from './maker.js'; import { rgb, hasFit } from './heroes.js';
const person = s => { const [build, skin, face, hair, dye, extra, eye] = s.split('-'); return write({ build, skin: +skin, face: FACES.findIndex(q => q[1] === face), hair, dye: +dye, extra, eye: +eye }); };
const foe = (who, fit, pal) => ({ look: person(who), fit, pal });
const GREEN = '#119a4e', YELLOW = '#ffd21f';
export const FOES = {
  brazil: {
    ball: foe('m-4-gentle-waves-0-none-0', 'starter', { 2: YELLOW, 3: GREEN, 4: '#2a50c8', 5: '#14151c', 9: GREEN, 10: '#d0a010' }),
    ball2: foe('m-6-warm-waves-0-none-0', 'starter', { 2: GREEN, 3: YELLOW, 4: '#f2f4f8', 5: '#14151c', 9: YELLOW, 10: '#0c6e38' }),
    party: foe('f-5-warm-afro-0-none-0', 'ring', { 2: '#d8379c', 3: YELLOW, 4: '#5a2aa8', 5: YELLOW, 9: '#3fe0c8', 10: '#96206a' }),
    party2: foe('f-3-gentle-afro-8-none-0', 'ring', { 2: '#16b3b0', 3: '#ff8a2a', 4: '#d8379c', 5: '#ff8a2a', 9: YELLOW, 10: '#0e7a78' }),
    party3: foe('f-6-bold-afro-0-none-0', 'ring', { 2: '#ff8a2a', 3: '#5a2aa8', 4: '#127a8a', 5: '#5a2aa8', 9: '#fff2d0', 10: '#b85a10' }),
    kick: foe('m-6-bold-locs-0-none-0', 'gi', { 3: GREEN, 2: '#efeaf0', 4: '#e6e0ec' }),
    kick2: foe('m-4-sharp-locs-1-none-0', 'gi', { 3: '#2a62e0', 2: '#efeaf0', 4: '#e6e0ec' }),
    master: foe('m-5-sharp-locs-5-none-0', 'gi', { 3: '#d8232f', 2: '#ffd21f', 4: '#119a4e', 9: '#fff2b0', 10: '#c99a10' }),
    chief: foe('f-7-sharp-afro-9-none-0', 'ring', { 2: '#5a1aa0', 3: '#ffc928', 4: '#1f1038', 5: '#ffc928', 9: '#ffc928', 10: '#3a0f6a' }),
  },
  mexico: {
    thief: foe('m-3-sharp-fade-0-none-0', 'ring', { 2: '#17a8a0', 3: '#ff7ab8', 4: '#3a1e5c', 5: '#ff7ab8', 9: '#fff2d0', 10: '#0f6f70' }),
    thief2: foe('m-3-warm-fade-0-none-0', 'ring', { 2: '#f08a1c', 3: '#2a50c8', 4: '#1f2a5c', 5: '#2a50c8', 9: '#fff2d0', 10: '#a85a0c' }),
    thief3: foe('f-2-sharp-braids-0-none-0', 'ring', { 2: '#e8489c', 3: '#8fe03a', 4: '#4a1c5c', 5: '#8fe03a', 9: '#fff2d0', 10: '#a02a6a' }),
    wrestler: foe('m-3-bold-fade-0-none-0', 'ring', { 2: '#e0282f', 3: '#ffffff', 4: '#1c7a45', 5: '#ffffff', 9: '#ffffff', 10: '#9a1a22' }),
    wrestler2: foe('f-3-bold-braids-2-none-0', 'ring', { 2: '#2a50c8', 3: YELLOW, 4: '#c8232f', 5: YELLOW, 9: YELLOW, 10: '#1a3590' }),
    rider: foe('m-2-warm-waves-0-none-0', 'marshal', { 2: '#1f2030', 3: '#d9a441', 4: '#1f2030', 5: '#14151c', 7: '#3b2a1e', 8: '#f2bf45', 9: '#f6f0e2', 10: '#14151c', 11: '#6b4532' }),
    night: foe('m-4-sharp-none-0-none-0', 'ring', { 2: '#22232f', 3: '#f2bf45', 4: '#15161f', 5: '#f2bf45', 9: '#f2bf45', 10: '#111219' }),
  },
};
const BY = new Map(Object.values(FOES).flatMap(c => Object.values(c)).map(f => [f.look, f]));
export const foeOf = look => BY.get(look) || null;
/* Puts the colours on. */
export const robe = (rig, f) => { if (f && hasFit(f.fit, f.look)) for (const k in f.pal) rig.mat.uniforms.pal.value[k].copy(rgb(f.pal[k])); };
