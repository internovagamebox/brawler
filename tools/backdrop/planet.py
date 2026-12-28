"""Paints the ringed planet over the Star Fleet and saves site/art/night-planet.webp.   python planet.py   (run from the project folder)"""
import os, sys, subprocess, tempfile, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
W, H, Z = 1024, 608, 2; w, h = W * Z, H * Z; R = .172; SX = .32
hexc = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255; rs = np.random.RandomState(11); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2); X = X * SX; Y = Y * SX * H / W
def noise(u, v, n=5, seed=0): # smooth cloud noise, read at any point
    g = np.random.RandomState(seed).rand(64, 64); o = 0; k = .5
    for i in range(n): o = o + k * mc(g, [v * 2 ** i % 64, u * 2 ** i % 64], order=1, mode='grid-wrap'); k /= 2
    return o / (1 - k * 2)
t = np.radians(-20); A = X * np.cos(t) + Y * np.sin(t); B = -X * np.sin(t) + Y * np.cos(t)          # along the rings, across them
r = np.hypot(X, Y) / R; z = np.sqrt(np.clip(1 - r * r, 0, 1)); tip = np.arcsin(1 / 4.2); a, b = A / R, B / R
lat = b * np.cos(tip) + z * np.sin(tip); dep = z * np.cos(tip) - b * np.sin(tip); lon = np.arctan2(a, dep)  # the ball's own latitude and longitude, so the bands curve round it
# cloud bands, bent by swirling wind
wob = (noise(lon * 3 + 20, lat * 7 + 20, 5, 1) - .5) * .17 + (noise(lon * 9 + 9, lat * 22 + 9, 4, 2) - .5) * .06; L = lat + wob
stops = [(-1, '#5c2f86'), (-.72, '#7d3d9c'), (-.56, '#c86aa8'), (-.44, '#8f479f'), (-.30, '#e58fb0'), (-.16, '#f7c1b4'), (-.05, '#d9789f'), (.06, '#f9cdb6'), (.20, '#ee9db3'), (.31, '#a4509f'), (.42, '#d980ad'), (.58, '#8d4aa5'), (.74, '#b56bb8'), (1, '#6a3b96')]
P = np.array([hexc(c) for _, c in stops]); K = [s for s, _ in stops]; ball = np.stack([np.interp(L, K, P[:, i]) for i in range(3)], -1)
fine = noise(lon * 2.5 + 5, L * 46 + 30, 4, 3); ball *= (.80 + .40 * fine)[..., None]
for lo, la, s, c in [(.62, .10, .075, '#ffd3bd'), (-.42, .30, .035, '#efb0cb')]: # long soft storms
    e = np.hypot((lon - lo) / 3.4, L * .45 + lat * .55 - la) / s; k = (st(1.25, .35, e) * .75)[..., None]; ball = ball * (1 - k) + hexc(c) * (.90 + .16 * fine[..., None]) * k; ball *= (1 - .16 * np.exp(-((e - 1.3) / .3) ** 2))[..., None]
sun = np.array([.52, .55, .65]); sun /= np.linalg.norm(sun); d = X / R * sun[0] + Y / R * sun[1] + z * sun[2]; d = d + (noise(X * 60 + 9, Y * 60 + 9, 4, 6) - .5) * .12; lit = st(-.22, .66, d)[..., None]
night = hexc('#2a1560'); ball = ball * lit + (ball * .20 + night * .75) * (1 - lit); ball += hexc('#ffe9d8') * (st(.80, 1.0, d) * .16)[..., None]
# rings: many thin bands of ice with gaps
q = np.hypot(a, b * 4.2); cut = lambda lo, hi, f=.006: st(lo - f, lo + f, q) * st(hi + f, hi - f, q); g1 = gf(np.random.RandomState(4).rand(700), 1.6); g1 = (g1 - g1.min()) / np.ptp(g1); g2 = gf(np.random.RandomState(8).rand(700), 9); g2 = (g2 - g2.min()) / np.ptp(g2)
ix = np.clip((q - 1.2) / .7 * 699, 0, 699); band = np.interp(ix, range(700), g1 * .55 + g2 * .45)
ra = (cut(1.24, 1.46) * (.30 + .55 * band) + cut(1.50, 1.74) * (.55 + .45 * band) + cut(1.78, 1.85) * .42) ; rc = hexc('#6f6fd0') * (1 - band[..., None]) + hexc('#c9efff') * band[..., None]; rc = rc * .82 + hexc('#ffc9e2') * .18 * st(1.3, 1.6, q)[..., None]
front = b < 0; back = ~front; mask = st(1.004, .996, r)
sh = st(1.02, .90, np.hypot(X / R + .55 * sun[0] / sun[2] * 1.3, (Y / R + .35) * 1.0)) * back; rc = rc * (1 - .72 * sh)[..., None]                                                   # the planet's shadow over the far side
band_shadow = mask * st(1.16, 1.36, np.hypot(a, (b + .13) * 4.2)) * st(1.96, 1.68, np.hypot(a, (b + .13) * 4.2)) * (b < .05); ball *= (1 - .24 * band_shadow)[..., None]            # and the rings' shadow on the clouds
# put together: far rings, planet, near rings, a thin glow of air on the lit edge
al = ra * back; col = rc * al[..., None]
col = col * (1 - mask)[..., None] + ball * mask[..., None]; al = al * (1 - mask) + mask; f = ra * front; col = col * (1 - f)[..., None] + rc * f[..., None]; al = al * (1 - f) + f
edge = np.exp(-((r - 1) / .022) ** 2) * st(-.1, .7, X / R * .62 + Y / R * .78) * (1 - f); col += hexc('#ffc4ea') * (edge * .45)[..., None]; al = np.maximum(al, edge * .5)
im = np.dstack([np.clip(col / np.maximum(al, .004)[..., None], 0, 1), np.clip(al, 0, 1)]); tmp = tempfile.mkdtemp(); one, two = tmp + '/a.png', tmp + '/b.png'
Image.fromarray((im * 255).astype(np.uint8)).save(one); subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paint.py'), one, two, '5'], check=True) # the same brush as the other pictures
p = np.asarray(Image.open(two)).astype(np.float32); air = np.array([58, 30, 116]); g = p[..., :3].mean(-1, keepdims=True); p[..., :3] = (g + (p[..., :3] - g) * .82) * .80 + air * .20 # softened into the distance, like the ships
p[..., :3] *= p[..., 3:] / 255; o = np.stack([np.asarray(Image.fromarray(p[..., i]).resize((W, H), Image.LANCZOS)) for i in range(4)], -1); o[..., :3] /= np.maximum(o[..., 3:] / 255, .01)
Image.fromarray(o.clip(0, 255).astype(np.uint8)).save('site/art/night-planet.webp', quality=88, method=6); print(os.path.getsize('site/art/night-planet.webp') // 1024, 'KB')
