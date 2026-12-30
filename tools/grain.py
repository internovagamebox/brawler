# Draws site/art/grain.webp, the one small picture that gives rock (red), grass (green) and sand or plaster (blue) their surface: python3 tools/grain.py  (needs numpy and Pillow). Its edges meet, so it can repeat.
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
N = 512; R = np.random.default_rng(5); yy, xx = np.mgrid[0:N, 0:N] / N
def fog(lo, hi, p=1.6, sx=1, sy=1):
    f = np.fft.fft2(R.normal(size=(N, N))); k = np.hypot(np.fft.fftfreq(N)[:, None] * N * sy, np.fft.fftfreq(N)[None] * N * sx); w = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** p, 0); a = np.fft.ifft2(f * w).real; a -= a.min(); return a / a.max()
def norm(a, lo=1, hi=99): l, h = np.percentile(a, [lo, hi]); return np.clip((a - l) / (h - l), 0, 1)
def cells(n, wx, wy):
    P = R.random((n, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy(); own = np.zeros((N, N))
    for i, (px, py) in enumerate(P):
        dx = np.abs(xx + wx - px); dx = np.minimum(dx % 1, 1 - dx % 1); dy = np.abs(yy + wy - py); dy = np.minimum(dy % 1, 1 - dy % 1); d = np.hypot(dx, dy * 1.7); near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); own = np.where(near, i, own); d1 = np.where(near, d, d1)
    return d2 - d1, np.random.default_rng(9).random(n)[own.astype(int)]
# rock: blocks with worn faces, dark cracks between them, thin layers across
w1, w2 = (fog(2, 9) - .5) * .16, (fog(2, 9) - .5) * .12; crack, tone = cells(26, w1, w2); small, t2 = cells(110, w2 * .7, w1 * .7)
layers = .5 + .5 * np.sin((yy * 7 + (fog(1, 5) - .5) * 1.4) * 2 * np.pi); rock = .42 + .30 * tone + .10 * t2 + .10 * layers + .24 * (fog(6, 90, 1.2) - .5); rock *= .30 + .70 * np.clip(crack / .035, 0, 1) ** .7; rock *= .78 + .22 * np.clip(small / .014, 0, 1); rock += .20 * np.exp(-((crack - .05) / .018) ** 2) * (yy * 0 + 1); rock = norm(rock)
# grass: blade over blade, each lighter towards its tip
S = 2; im = Image.new('L', (N * S, N * S), 40); d = ImageDraw.Draw(im); M = 3600
for i in range(M):
    x, y = R.random(2) * N * S; a = R.normal(0, .55); l = (16 + R.random() * 26) * S; k = i / M; b = 45 + 150 * k + R.normal(0, 16); s = 0
    for q in range(5):
        t0, t1 = q / 5, (q + 1) / 5; f = lambda t: (x + np.sin(a + t * a * .7) * l * t, y - np.cos(a) * l * t); w = (5.4 - 4.4 * t0) * S; p0, p1 = f(t0), f(t1)
        for ox in (-N * S, 0, N * S):
            for oy in (0, N * S): d.line([p0[0] + ox, p0[1] + oy, p1[0] + ox, p1[1] + oy], fill=int(np.clip(b * (.72 + .5 * t1), 0, 255)), width=max(1, int(w)))
grass = norm(np.asarray(im.resize((N, N), Image.LANCZOS)).astype(float)) * .85 + .15 * fog(1, 5)
# sand and plaster: soft ripples, grain and a few pebbles
rip = np.sin((yy * 13 + (fog(1, 6) - .5) * 3.2) * 2 * np.pi); sand = .5 + .13 * rip * norm(fog(1, 3)) + .30 * (fog(3, 30, 1.3) - .5) + .10 * R.normal(size=(N, N)) * .5
for _ in range(90):
    px, py = R.random(2); dx = np.abs(xx - px); dx = np.minimum(dx, 1 - dx); dy = np.abs(yy - py); dy = np.minimum(dy, 1 - dy); r = .003 + R.random() * .005; e = np.hypot(dx, dy) / r; sand = np.where(e < 1, sand + (.22 if R.random() < .5 else -.22), sand)
out = np.concatenate([rock, norm(grass), norm(sand)], 1); Image.fromarray((out * 255).round().astype(np.uint8)).save('site/art/grain.webp', quality=80, method=6); print(os.path.getsize('site/art/grain.webp') // 1024, 'KB')  # side by side: one colour picture would mix them up
