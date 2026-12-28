// Builds the preview of the ten-hit Limit Breaks from the same game files. node tools/limits-page.mjs <folder>
import fs from 'fs'; const out = process.argv[2]; fs.cpSync('site', out, { recursive: true }); let t = fs.readFileSync('site/index.html', 'utf8');
const swap = (a, b) => { if (!a.test(t)) throw Error('index.html changed: ' + a); t = t.replace(a, b); };
swap(/<html lang="en">/, '<html lang="en" data-view="limits">'); swap(/<title>.*?<\/title>/, '<title>Ten-hit Limit Breaks</title>');
swap(/(<meta name="claude:search" content=")[^"]*"/, '$1A playable preview of ten-hit Limit Breaks for a 3D cel-shaded arena brawler: bare hands end in a fireball, a sword calls down lightning, a hammer sets off a fire eruption and a stun gun bursts into a dome of lightning. Watch each one against one rival or a crowd, slow it down, then try it with the real touch or keyboard controls."');
swap(/<div class="big" style="font-size:34px">[^<]*<\/div><div id="loadT">[^<]*</, '<div class="big" style="font-size:34px">Ten-hit Limit Breaks</div><div id="loadT">Loading the fighters…<'); fs.writeFileSync(out + '/index.html', t);
