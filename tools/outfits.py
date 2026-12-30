# Turns pictures of the real outfits into the shop's cards, site/art/fit-*.webp: python tools/outfits.py <folder of <id>.png from G.portrait('tarn', 'us', true, id)>  (needs Pillow)
# An outfit has its own colours whatever the country (WEAR in site/heroes.js), so the picture and the clothes always match. Run it again after changing either.
import os, sys
from PIL import Image
BOX = (76, 0, 512, 436)  # hair to belt
CLOSE = {'titan': (120, 74, 480, 434)}  # a helmet has no hair above it: closer in
for n in ('ninja', 'marshal', 'silk', 'iron', 'ring', 'titan'):
    Image.open(f'{sys.argv[1]}/{n}.png').convert('RGBA').crop(CLOSE.get(n, BOX)).resize((360, 360), Image.LANCZOS).save(f'site/art/fit-{n}.webp', quality=88, method=6, alpha_quality=92); print(n, os.path.getsize(f'site/art/fit-{n}.webp') // 1024, 'KB')
