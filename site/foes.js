// Who stands in your way in each country, by look [owner, Jan 1, 2027: different kinds of enemy per country, and what they wear tells you how they fight]. Looks only: how each one fights stands in the country's own file.
// Everything is made from outfits and hair the game already has, in colours of its own. Few different shapes per country, so it stays quick to fetch. pal: the outfit's colours, by number (heroes.js palette).
import { write, FACES } from './maker.js'; import { rgb, hasFit } from './heroes.js';
const person = s => { const [build, skin, face, hair, dye, extra, eye] = s.split('-'); return write({ build, skin: +skin, face: FACES.findIndex(q => q[1] === face), hair, dye: +dye, extra, eye: +eye }); };
const foe = (who, fit, pal) => ({ look: person(who), fit, pal });
const NINJA = (cloth, dark, trim, second = '#f4f0ff') => ({ 2: cloth, 3: trim, 4: dark, 5: '#15161f', 9: second, 10: dark, 11: dark }); // the colour says what they throw
const AGENT = { 2: '#1a1b24', 3: '#0c0c12', 4: '#181922', 5: '#101016', 6: '#08080c', 9: '#f8f9ff', 10: '#2c2e3c' }, ARMY = { 2: '#7f8a4a', 3: '#c2b27c', 4: '#7f8a4a', 5: '#2a2a22', 7: '#9aa08a', 10: '#47522c', 11: '#565c38' };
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
  nigeria: {
    ball: foe('m-6-bold-fade-0-none-0', 'starter', { 0: '#80503a', 2: '#109a50', 3: '#ffffff', 4: '#f2f4f8', 5: '#14151c', 9: '#ffffff', 10: '#0b6a38' }),
    ball2: foe('m-6-warm-fade-0-none-0', 'starter', { 0: '#8a5840', 2: '#f2f4f8', 3: '#109a50', 4: '#109a50', 5: '#14151c', 9: '#109a50', 10: '#b9c2cf' }),
    dance: foe('f-6-warm-braids-0-none-0', 'silk', { 0: '#86553c', 2: '#e85a1c', 3: '#2a50c8', 4: '#2a2b58', 5: '#14151c', 9: '#ffd23a', 10: '#a83a10' }),
    dance2: foe('f-6-gentle-braids-0-none-0', 'silk', { 0: '#7c4d37', 2: '#8a2ac0', 3: '#ffc928', 4: '#3a1458', 5: '#14151c', 9: '#3fe0c8', 10: '#5a1a80' }),
    door: foe('m-6-bold-none-0-none-0', 'marshal', { 0: '#80503a', 2: '#17181f', 3: '#17181f', 4: '#17181f', 5: '#0f1018', 7: '#17181f', 8: '#f2bf45', 9: '#23252f', 10: '#101118', 11: '#0f1018' }),
    chief: foe('m-6-sharp-coils-0-none-0', 'silk', { 0: '#8a5840', 2: '#f4f1e6', 3: '#0f8a48', 4: '#e6e0d0', 5: '#6b4532', 9: '#0f8a48', 10: '#c9c2ae' }),
  },
  egypt: {
    raid: foe('m-4-sharp-turban-9-none-0', 'silk', { 1: '#d9a441', 2: '#c9a468', 3: '#7a3b22', 4: '#6b5138', 5: '#3b2a1e', 9: '#efe2c2', 10: '#9a7a48' }),
    raid2: foe('f-5-sharp-braids-0-none-0', 'silk', { 2: '#1b8f96', 3: '#f2c04a', 4: '#f0e6cf', 5: '#6b4532', 9: '#fff6e0', 10: '#116068' }),
    tomb: foe('m-6-bold-none-0-none-0', 'iron', { 0: '#86553c', 2: '#1f3f9c', 3: '#f2bf45', 4: '#efe6d0', 5: '#6b4532', 7: '#f6c64a', 8: '#ffdf7a', 9: '#f2bf45', 10: '#152c70', 11: '#a06a1a' }),
    shadow: foe('f-4-sharp-straight-0-none-0', 'ninja', { 2: '#1b1c26', 3: '#f2bf45', 4: '#15161f', 5: '#15161f', 9: '#f2bf45', 10: '#12131b', 11: '#3a2f1a' }),
  },
  japan: {
    green: foe('m-1-sharp-spikes-0-none-0', 'ninja', NINJA('#1f8f4a', '#15693a', '#c8f56a')),
    green2: foe('f-2-warm-straight-0-none-0', 'ninja', NINJA('#1f8f4a', '#15693a', '#c8f56a')),
    red: foe('f-1-gentle-straight-0-none-0', 'ninja', NINJA('#c8262f', '#8e1a28', '#ffd24a')),
    blue: foe('m-2-bold-fade-0-none-0', 'ninja', NINJA('#2467d6', '#1a4798', '#8fe8ff')),
    yellow: foe('f-2-warm-bun-0-none-0', 'ninja', NINJA('#f0b41c', '#c08412', '#2b2430', '#2b2430')),
    black: foe('m-1-sharp-spikes-5-none-0', 'ninja', NINJA('#22232f', '#191a24', '#e8323c', '#ffffff')),
  },
  iceland: {
    isle: foe('m-0-warm-waves-4-none-0', 'wool', {}),
    isle2: foe('f-1-gentle-straight-4-none-0', 'wool', { 2: '#2a7fa8', 3: '#f4f6fb', 4: '#37405c', 9: '#ffffff', 10: '#9be8ff' }),
    viking: foe('m-0-bold-waves-3-beard-0', 'iron', { 2: '#7a4a2c', 3: '#d9c9a8', 4: '#4a3a30', 5: '#33261e', 7: '#b9c4d2', 9: '#d9c9a8', 10: '#5a3520', 11: '#3b2619' }),
    raider: foe('f-0-sharp-braids-5-none-0', 'iron', { 2: '#8fd6f2', 3: '#ffffff', 4: '#41608f', 5: '#2b3f66', 7: '#e6f6ff', 9: '#ffffff', 10: '#5aa6cc', 11: '#41608f' }),
  },
  usa: { // the agents' suits and the soldiers' uniforms are made for them (suit and army in tools/sculpt.py): no badge, no flag, no real agency or unit
    crew: foe('m-5-bold-locs-0-none-0', 'starter', { 2: '#7b3fd0', 3: '#ffd23a', 4: '#3b5a92', 5: '#f0f0f5', 7: '#e2e6f0', 9: '#f6f6fb', 10: '#54289a', 11: '#20202b' }),
    crew2: foe('m-1-gentle-waves-3-none-0', 'starter', { 2: '#ff7a2a', 3: '#1c1d28', 4: '#3c4052', 5: '#f0f0f5', 9: '#1c1d28', 10: '#c0540e', 11: '#20202b' }),
    agent: foe('m-1-sharp-fade-0-none-0', 'suit', AGENT), agent2: foe('f-6-bold-bun-0-none-0', 'suit', AGENT),
    army: foe('m-3-bold-fade-0-none-0', 'army', ARMY), army2: foe('f-5-bold-fade-0-none-0', 'army', ARMY),
  },
  england: {
    ball: foe('f-1-warm-straight-3-none-0', 'starter', { 2: '#f6f7fb', 3: '#d8232f', 4: '#24336e', 5: '#15161f', 9: '#d8232f', 10: '#c9cede' }),
    ball2: foe('m-5-gentle-fade-0-none-0', 'starter', { 2: '#d8232f', 3: '#ffffff', 4: '#f2f4f8', 5: '#15161f', 9: '#ffffff', 10: '#9a1822' }),
    guard: foe('m-1-bold-fade-0-none-0', 'guard', {}),
    night: foe('f-5-sharp-fade-0-none-0', 'guard', { 2: '#24336e', 3: '#e0242f', 4: '#1b1d2b', 9: '#ffffff', 10: '#182350' }),
    knight: foe('m-2-bold-waves-2-none-0', 'iron', { 2: '#d8dee9', 3: '#c8283f', 4: '#6b7488', 5: '#4a5060', 7: '#eef3fa', 9: '#c8283f', 10: '#aab4c6', 11: '#6b4532' }),
  },
};
/* A statue: every colour turns to sandstone, and back to what it was when they wake. */
const ROCK = ['#b79a6c', '#a88b5f', '#b2956a', '#c6aa7a', '#a98d61', '#9c8157', '#b79a6c', '#c0a474', '#cbb084', '#c6aa7a', '#94794f', '#8d734b'];
export const petrify = (rig, on) => { const p = rig.mat.uniforms.pal.value; if (on) { rig.was = p.map(c => c.clone()); p.forEach((c, i) => c.copy(rgb(ROCK[i]))); } else if (rig.was) { p.forEach((c, i) => c.copy(rig.was[i])); rig.was = null; } };
const BY = new Map(Object.values(FOES).flatMap(c => Object.values(c)).map(f => [f.look, f]));
export const foeOf = look => BY.get(look) || null;
/* Puts the colours on. */
export const robe = (rig, f) => { if (f && hasFit(f.fit, f.look)) for (const k in f.pal) rig.mat.uniforms.pal.value[k].copy(rgb(f.pal[k])); };
