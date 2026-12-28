// Builds the preview of the five trial moves from the same game files. node tools/moves-page.mjs <folder>
import fs from 'fs'; const out = process.argv[2]; fs.cpSync('site', out, { recursive: true }); let t = fs.readFileSync('site/index.html', 'utf8');
const swap = (a, b) => { if (!a.test(t)) throw Error('index.html changed: ' + a); t = t.replace(a, b); };
swap(/<html lang="en">/, '<html lang="en" data-view="moves">'); swap(/<title>.*?<\/title>/, '<title>Five new moves</title>');
swap(/(<meta name="claude:search" content=")[^"]*"/, '$1A playable preview of five trial moves for a 3D cel-shaded arena brawler: a running attack, a low sweep that goes under a block, a downward smash past the edge, a timed counter, and a breakout charged by blocked hits. Watch each one from the side, practise it with the real touch or keyboard controls, then try all five in a free fight against a computer rival."');
swap(/<div class="big" style="font-size:34px">[^<]*<\/div><div id="loadT">[^<]*</, '<div class="big" style="font-size:34px">Five new moves</div><div id="loadT">Loading the fighters…<'); fs.writeFileSync(out + '/index.html', t);
