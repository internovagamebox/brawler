# Turns the drawn portraits (art-src/cards/<look>.png, not in the public repo) into the "Choose your fighter" panels: site/art/card-<look>.webp
# Every face ends up at the same place and about the same size, so the panels can crop to any shape. python3 -I tools/cards.py <folder of portraits>
import sys
from PIL import Image
# across, down: the middle of the face · size: how tall the slice of the portrait is (1 = its full width)
FACE = {'tarn': (.40, .36, 1.0), 'sable': (.5, .33, 1.0), 'rook': (.33, .36, 1.0), 'juno': (.40, .36, 1.0), 'vento': (.40, .36, 1.0), 'trueno': (.5, .4, 1.1), 'zuma': (.46, .31, .95), 'nefra': (.5, .33, 1.0), 'oyama': (.5, .36, 1.1), 'sterling': (.5, .33, 1.0), 'freya': (.33, .3, .95), 'orbit': (.5, .38, 1.05)}
W, H = 480, 400
for k, (x, y, z) in FACE.items():
    try: m = Image.open(f'{sys.argv[1]}/{k}.png').convert('RGB')
    except FileNotFoundError: print('no', k); continue
    w = m.width; h = z * w; q = h * W / H; bg = m.resize((60, 80), Image.BOX).getpixel((1, 1)); a, b = x * w - q / 2, max(0, y * m.height - .42 * h)
    o = Image.new('RGB', (round(q), round(h)), bg); o.paste(m, (round(-a), round(-b))); o.resize((W, H), Image.LANCZOS).save(f'site/art/card-{k}.webp', quality=80, method=6); print(k, '#%02x%02x%02x' % bg)
