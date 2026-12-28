// Builds the Spire trial: the same game files, opened straight into the tower. node tools/tower-page.mjs <folder>
import fs from 'fs'; const out = process.argv[2]; fs.cpSync('site', out, { recursive: true }); let t = fs.readFileSync('site/index.html', 'utf8');
const swap = (a, b) => { if (!a.test(t)) throw Error('index.html changed: ' + a); t = t.replace(a, b); };
swap(/<html lang="en">/, '<html lang="en" data-view="tower">'); swap(/<title>.*?<\/title>/, '<title>The Spire demo</title>');
swap(/(<meta name="claude:search" content=")[^"]*"/, '$1A playable trial of a vertical arena for a 3D cel-shaded brawler: a three-floor tower with a hollow core, three small perches, lifts, launch pads, a zip line and rooms to hide in, with two squadmates and six computer rivals. At sunset, with nine fighters and no clock."');
swap(/<div class="big" style="font-size:34px">[^<]*<\/div><div id="loadT">[^<]*</, '<div class="big" style="font-size:34px">The Spire</div><div id="loadT">Loading the tower…<'); fs.writeFileSync(out + '/index.html', t);
