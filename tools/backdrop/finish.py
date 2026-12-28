"""Paints a render, softens it into the distance and saves the game's pictures in site/art.
python finish.py day|night <panorama.png> <near.png>   (run from the project folder)"""
import sys, os, subprocess, numpy as np
from PIL import Image
name, pano, near = sys.argv[1:4]; here = os.path.dirname(os.path.abspath(__file__)); air = np.array([178, 217, 242] if name == 'day' else [46, 26, 100])
def paint(src, r):
    out = src[:-4] + '-painted.png'; subprocess.run([sys.executable, os.path.join(here, 'paint.py'), src, out, str(r)], check=True); return np.asarray(Image.open(out)).astype(np.float32)
def fade(a, wash, rich):  # wash: how much of the air's colour lies over it; rich: how much colour is kept
    g = a[..., :3].mean(-1, keepdims=True); a[..., :3] = (g + (a[..., :3] - g) * rich) * (1 - wash) + air * wash; return a
a = fade(paint(pano, 5 if name == 'day' else 3), .16 if name == 'day' else .10, .85 if name == 'day' else .8); H, W = a.shape[:2]
k = int(H * 2 / 34); a[-k:, :, 3] *= np.linspace(1, 0, k)[:, None]  # the bottom edge melts away
im = Image.fromarray(a.clip(0, 255).astype(np.uint8)); q = dict(quality=84, method=6)
im.crop((0, 0, W // 2, H)).save(f'site/art/{name}-a.webp', **q); im.crop((W // 2, 0, W, H)).save(f'site/art/{name}-b.webp', **q); im.resize((4096, round(4096 * H / W)), 1).save(f'site/art/{name}-small.webp', **q)
n = fade(paint(near, 3 if name == 'day' else 2), .24, .85); Image.fromarray(n.clip(0, 255).astype(np.uint8)).save(f'site/art/{name}-near.webp', **q)
for f in sorted(os.listdir('site/art')): print(f, os.path.getsize('site/art/' + f) // 1024, 'KB')
