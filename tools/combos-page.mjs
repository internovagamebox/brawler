// Builds the playable combo preview: the same game files, opened straight into the combos. node tools/combos-page.mjs <folder>
import fs from 'fs'; const out = process.argv[2]; fs.cpSync('site', out, { recursive: true }); let t = fs.readFileSync('site/index.html', 'utf8');
const swap = (a, b) => { if (!a.test(t)) throw Error('index.html changed: ' + a); t = t.replace(a, b); };
swap(/<html lang="en">/, '<html lang="en" data-view="combos">'); swap(/<title>.*?<\/title>/, '<title>Brawler combos</title>');
swap(/(<meta name="claude:search" content=")[^"]*"/, '$1A playable preview of the attack combos in a 3D cel-shaded arena brawler. Pick bare hands, a sword, a hammer or a stun gun, then tap Attack to play each hit or let the whole five-hit combo repeat. Slow motion, a night arena and a camera that turns by dragging. Seen from the side, with the name and damage of every hit."');
swap(/<div class="big" style="font-size:34px">[^<]*<\/div><div id="loadT">[^<]*</, '<div class="big" style="font-size:34px">Combos</div><div id="loadT">Loading the fighters…<'); fs.writeFileSync(out + '/index.html', t);
