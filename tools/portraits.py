# Turns the drawn portraits (art-src/portraits/*.jpg) into site/art/face-*.webp: python tools/portraits.py  (needs numpy, scipy, Pillow)
# Each file is two squares side by side: the cut-out picture, then where the country's first (red) and second (green) colours go.
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
N = 320
BOX = dict(tarn=(118, 26, 838, 746), sable=(172, 196, 804, 828), rook=(180, 170, 820, 810), juno=(180, 124, 830, 774))
Y, X = np.mgrid[:1024, :1024]
for n, box in BOX.items():
    a = np.asarray(Image.open(f'art-src/portraits/{n}.jpg').convert('RGB')).astype(float)
    bg = np.median(np.concatenate([a[:12].reshape(-1, 3), a[:300, :12].reshape(-1, 3)]), 0); d = np.abs(a - bg).max(2)
    lab, _ = nd.label(d < 26); out = set(np.unique(np.concatenate([lab[0], lab[:600, 0], lab[:600, -1]]))) - {0}
    m = nd.binary_opening(~np.isin(lab, list(out)), iterations=2); L, _ = nd.label(m); m = L == np.argmax(np.bincount(L.ravel())[1:]) + 1
    if n == 'juno':  # the backdrop also shows between the locks
        g, k = nd.label(nd.binary_opening(d < 20, iterations=1) & m & ((X < 345) | (X > 640))); sz = np.bincount(g.ravel()); m &= ~nd.binary_dilation(np.isin(g, [i for i in range(1, k + 1) if sz[i] > 60]), iterations=2)
    al = nd.gaussian_filter(nd.binary_erosion(m, iterations=2).astype(float), 1.1)
    hsv = np.asarray(Image.fromarray(a.astype('uint8')).convert('HSV')).astype(float); h, s, v = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    soft = lambda q: np.clip(nd.gaussian_filter(q.astype(float), 1.0), 0, 1)
    def area(q, grow=3): return nd.binary_closing(nd.binary_opening(q, iterations=1), iterations=grow) & (v > .02)
    red = (h > 344) | (h < 11)
    if n == 'tarn': one = (h > 208) & (h < 246) & (s > .55) & (Y > 600); two = red & (s > .6) & (Y > 700)
    if n == 'sable': one = (h > 62) & (h < 160) & (s > .3); two = (s < .16) & (v > .66) & (Y > 730)
    if n == 'rook': face = (X > 335) & (X < 606) & (Y > 425) & (Y < 575); two = (h > 19) & (h < 60) & (s > .4) & (Y > 655); one = ((h > 335) | (h < 21)) & (s > .45) & ~(face & (h > 8)) & ~two
    if n == 'juno': two = red & (s > .72) & (v > .45) & ((Y < 660) | (v > .7)) & ((X < 345) | (X > 540)); one = (h > 318) & (h < 354) & (s > .3) & (v > .24) & (Y > 648) & ~nd.binary_dilation(two, iterations=3)
    one, two = area(one), area(two)
    if n == 'rook':  # all of the scarf, its deep shade included
        im = Image.new('L', (1024, 1024)); ImageDraw.Draw(im).polygon([(328, 706), (345, 700), (405, 728), (485, 746), (590, 722), (680, 674), (742, 748), (640, 832), (540, 885), (460, 885), (370, 830), (304, 768)], fill=1); two |= (np.asarray(im) > 0) & (s > .35) & (h < 60)
    one &= ~two
    lum = a @ [.3, .59, .11]
    if n in ('rook', 'juno'):  # the same skin as the hero in the arena
        skin = (h > 12) & (h < 36) & (s > .28) & (v > (.5 if n == 'rook' else .56)); im = Image.new('L', (1024, 1024)); dr = ImageDraw.Draw(im)
        dr.polygon([(330, 470), (345, 420), (480, 380), (615, 420), (632, 560), (345, 560)] if n == 'rook' else [(322, 480), (346, 470), (356, 392), (400, 366), (600, 366), (622, 430), (632, 500), (662, 480), (664, 560), (616, 610), (590, 690), (640, 800), (640, 1023), (340, 1023), (380, 800), (400, 690), (348, 600), (322, 550)], fill=1)
        k = soft(nd.binary_dilation(area(skin & (np.asarray(im) > 0), 5), iterations=2))[..., None]; a = a * (1 - k) + a * ([.64, .60, .56] if n == 'rook' else [.68, .64, .62]) * k
    if n == 'rook':  # gold eyes
        e = np.zeros_like(m)
        for cx in (418, 552): e |= (X - cx) ** 2 + (Y - 505) ** 2 < 21 ** 2
        k = soft(e & (s < .3) & (v < .8))[..., None]; a = a * (1 - k) + np.clip(lum[..., None] / 105 * [240, 171, 30], 0, 255) * k
    def fit(ch): return Image.fromarray(np.clip(ch, 0, 255).astype('uint8')).crop(box).resize((N, N), Image.LANCZOS)
    # shade: how light the cloth is against its usual lightness, so the game can put any colour under the same shading
    for q in (one, two): a = np.where(q[..., None] & True, np.repeat(np.clip(lum / np.median(lum[q]) * 150, 0, 255)[..., None], 3, 2), a)
    w = Image.new('RGBA', (N * 2, N)); w.paste(fit(np.dstack([a, al * 255])), (0, 0)); w.paste(fit(np.dstack([soft(one) * 255, soft(two) * 255, a[..., 0] * 0, a[..., 0] * 0 + 255])), (N, 0))
    w.save(f'site/art/face-{n}.webp', quality=86, method=6, exact=True, alpha_quality=95); import os; print(n, os.path.getsize(f'site/art/face-{n}.webp') // 1024, 'KB')
