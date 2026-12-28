"""Builds site/sounds-data.js: every game sound, layered from CC0 recordings. Run: python sounds.py <game-sound-effects/public/sounds> <sfx-brain-kit/audio>
Each sound stacks a crack (sharp front), a body (low-mid weight), a thump (deep) and sometimes a tail, then is pushed gently into saturation, as fighting games do."""
import sys, os, glob, json, base64, subprocess, tempfile, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
G, K = sys.argv[1:3]; R = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); rng = np.random.default_rng(3)
files = {}
for p in glob.glob(G + '/*/*.mp3'): files[os.path.basename(p)[:-4]] = p
for p in glob.glob(K + '/*/*.wav'): files[os.path.basename(p)[:-4]] = p
raw = {}
def load(n):
    if n not in raw:
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', files[n], '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
        i = np.argmax(abs(x) > .06 * abs(x).max()); raw[n] = x[max(0, i - 60):] / (abs(x).max() + 1e-9)
    return raw[n]
def band(x, lo=0, hi=0):
    if lo: x = sosfilt(butter(2, lo, 'high', fs=R, output='sos'), x)
    if hi: x = sosfilt(butter(2, min(hi, 20000), 'low', fs=R, output='sos'), x)
    return x
def L(n, g=1, p=1, at=0, lo=0, hi=0, cut=0, full=False): # name, gain, pitch, delay, filters, length to keep
    x = load(n); x = np.interp(np.arange(0, len(x) - 1, p), np.arange(len(x)), x); x = band(x, lo, hi); x = x / (abs(x).max() + 1e-9)
    if cut: m = int(cut * R); x = x[:m]; k = min(len(x), int(m * .6)); x[-k:] *= np.linspace(1, 0, k) ** 2
    return np.concatenate([np.zeros(int(at * R)), x * g])
def thump(f0, f1, d, g=1, at=0): t = np.arange(int(d * R)) / R; f = f1 + (f0 - f1) * np.exp(-t * 28); return np.concatenate([np.zeros(int(at * R)), g * np.sin(2 * np.pi * np.cumsum(f) / R) * np.exp(-t * 5 / d) * np.minimum(1, t * 900)])
def mix(*ls, drive=1.6, room=0, end=0):
    n = max(map(len, ls)); y = np.zeros(n)
    for l in ls: y[:len(l)] += l
    if room: # a short open-air slap, so hits sit in the arena rather than in the speaker
        m = int(.32 * R); ir = rng.normal(size=m) * np.exp(-np.arange(m) / R * 16); ir = band(ir, 200, 3800); ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(y, ir); y = np.concatenate([y, np.zeros(m - 1)]) + room * w
    y = np.tanh(y * drive) / np.tanh(drive); y /= abs(y).max() + 1e-9
    q = np.nonzero(abs(y) > .004)[0]; y = y[:q[-1] + 1]
    if end: y = y[:int(end * R)]
    k = min(len(y), int(.03 * R)); y[-k:] *= np.linspace(1, 0, k); return y
v = lambda n, c: [n + '_%03d' % i for i in c]
S = {}
P, H, SF, GR = v('impactPunch_medium', range(5)), v('impactPunch_heavy', range(5)), v('impactSoft_heavy', range(5)), v('footstep_grass', range(5))
ME, MH, PL, ML = v('impactMetal_medium', range(5)), v('impactMetal_heavy', range(5)), v('impactPlate_heavy', range(5)), v('impactMetal_light', range(5))
S['punch'] = [mix(L(P[i], 1), L('impact-light-hard', .5, 1.1 - i * .07), L(SF[i], .6, .9), thump(170, 62, .16, .8), drive=2, room=.12, end=.3) for i in range(4)]
S['smack'] = [mix(L(H[i], 1, .95), L('impact-heavy-hard', .9, 1.05 - i * .08), L(['impact-medium-hard', 'impact-medium-firm', 'impact-light-hard'][i], .6, 1.2), thump(200, 48, .34, 1.1), L('explosionCrunch_00%d' % i, .3, 1.3, .01, 300, 5000, .3), drive=2.4, room=.28, end=.75) for i in range(3)]
S['huge'] = [mix(L(H[i + 3], 1, .8), L('ground_slam-%d' % (i + 1), 1, .9, cut=1), L('impact-heavy-hard', .9, .8), L('boom-hit-strong', .9, 1, 0, 0, 900, 1.1), thump(230, 38, .6, 1.2), L('explosionCrunch_00%d' % (i + 3), .5, .9, .02, 200, 6000, .7), drive=2.8, room=.4, end=1.3) for i in range(2)]
S['cut'] = [mix(L(P[i + 1], .8, .95), L(ML[i], .5, 1.25, 0, 1800, 0, .22), L('whoosh-fast-hard', .45, 1.7, 0, 1500, 0, .12), L('impact-light-hard', .7, 1.3), thump(190, 60, .16, .7), drive=2, room=.15, end=.38) for i in range(3)]
S['clang'] = [mix(L(MH[i], .9, .8), L(H[i], 1, .85), L(SF[i], .8, .7), L('hammer-%d' % (i + 1), .5, .8, cut=.4), thump(180, 45, .35, 1), drive=2.4, room=.25, end=.7) for i in range(3)]
S['plasma'] = [mix(L('laserSmall_00%d' % i, .45, .8, 0, 0, 5000, .2), L(P[i], .9, .9), L('electric-1', .5, 1.2 + i * .1, 0, 700, 0, .22), thump(260, 70, .2, .8), drive=2, room=.2, end=.45) for i in range(3)]
S['block'] = [mix(L(ME[i], .7, .9, cut=.35), L('impactWood_heavy_00%d' % i, .9, .9), L('impact-medium-hard', .6), thump(150, 80, .12, .6), drive=1.8, room=.18, end=.45) for i in range(3)]
S['soak'] = [mix(L('glass_00%d' % (i + 1), .4, .7, 0, 500), L('impactGlass_medium_00%d' % i, .5, .6, cut=.3), L('electric-1', .3, 1.6, 0, 1200, 0, .2), thump(330, 150, .22, .8), drive=1.5, room=.3, end=.5) for i in range(2)]
S['break'] = [mix(L('impactGlass_heavy_000', 1, .8), L('impactGlass_heavy_003', .7, 1.1, .05), L('impactMetal_heavy_002', .5, .7, cut=.5), L('boom-hit-medium', .8, 1.1, 0, 0, 700, .7), thump(240, 45, .4, 1), drive=2, room=.4, end=1.1)]
S['swish'] = [mix(L(['whoosh-fast-medium', 'whoosh-fast-hard', 'whoosh-fast-soft'][i], 1, 1.12 - i * .1, 0, 180), L('cloth%d' % (i + 1), .3, 1.2, 0, 400, 0, .15), drive=1.2, end=.3) for i in range(3)]
S['blade'] = [mix(L('whoosh-fast-hard', 1, 1.25 - i * .12, 0, 400), L(ML[i + 1], .16, 1.7, .03, 3500, 0, .35), L('whoosh-medium-hard', .4, 1.9, 0, 900), drive=1.3, room=.12, end=.42) for i in range(3)]
S['heft'] = [mix(L('whoosh-medium-hard', 1, 1 - i * .12, 0, 60), L('whoosh-fast-hard', .6, .6, .08), thump(90, 60, .3, .3, .08), drive=1.5, end=.55) for i in range(2)]
S['shot'] = [mix(L('laserLarge_00%d' % i, .7, 1.1, 0, 0, 6000, .35), L('electric-1', .45, 1.5, 0, 900, 0, .2), L('impact-medium-hard', .6), thump(300, 55, .25, .9), drive=1.9, room=.25, end=.6) for i in range(2)]
S['wind'] = [mix(L('reverse-whoosh-short-soft', 1, 1), drive=1.1), mix(L('reverse-whoosh-short-strong', 1, .92), drive=1.1)]
S['zap'] = [mix(L('electric-1', 1, 1, 0, 300, 0, .7), L('laserLarge_003', .3, .7, 0, 0, 3000, .4), thump(140, 60, .4, .5), drive=1.8, room=.2, end=.85)]
S['snap'] = [mix(L('impactPlank_medium_001', 1, 1.1), L('impactWood_heavy_003', .8, 1.2, .02), L('impactMetal_light_003', .4, 1.2, .03, 1000), drive=1.8, room=.2, end=.5)]
S['full'] = [mix(L('digital-power-up', .8), L('riser-1s-soft', .4, 1.4), L('impactBell_heavy_001', .5, 1.5, .28, 300, 0, .8), drive=1.2, room=.3, end=1.2)]
S['limit'] = [mix(L('riser-1s-strong', .7, 1.8, cut=.6), L('cinematic-slam-big', 1, 1.15, .0, 0, 3000, 1), L('impactBell_heavy_000', .4, .8, .02, 200, 0, 1), thump(130, 40, .8, 1), drive=2, room=.35, end=1.4)]
S['grab'] = [mix(L('metalLatch', .7, 1), L('impactMetal_light_000', .5, 1.2, .05, 900, 0, .3), L('clothBelt', .6), thump(160, 90, .1, .4), drive=1.5, end=.45)]
S['power'] = [mix(L('magic-1', .6, 1.1, cut=.9), L('digital-power-up', .6, 1.2), thump(220, 330, .3, .3), drive=1.2, room=.25, end=1)]
S['jump'] = [mix(L(['cloth1', 'cloth3'][i], .8, 1.2, cut=.25), L('whoosh-fast-soft', .8, 1.3 - i * .1, 0, 250), thump(110, 170, .1, .4), drive=1.3, end=.28) for i in range(2)]
S['leap'] = [mix(L('whoosh-medium-hard', 1, 1.2), L('cloth2', .4), thump(90, 180, .2, .5), drive=1.4, room=.1, end=.55)]
S['land'] = [mix(L(GR[i], .9, .85), L('impactSoft_medium_00%d' % i, 1, .8), thump(110, 55, .12, .6), drive=1.6, end=.28) for i in range(3)]
S['step'] = [mix(L(g, 1, .95), thump(95, 60, .06, .3), drive=1.2, end=.18) for g in GR]
S['roll'] = [mix(L('whoosh-fast-soft', 1, 1), L('cloth4', .7, 1.1, .02, 0, 0, .25), drive=1.2, end=.32)]
S['guard'] = [mix(L('clothBelt2', .7, 1.2, cut=.18), L('impactSoft_medium_001', .8, 1.2), drive=1.3, end=.2)]
S['ko'] = [mix(L('lowFrequency_explosion_000', 1, 1.1), L('boom-drop-strong', .9, 1.3, 0, 0, 1200, 1.8), L('cinematic-thunder-big', .5, 1.3, .03, 0, 5000, 1.8), L('explosionCrunch_002', .7, .8), thump(200, 32, 1, 1.1), drive=2.6, room=.4, end=2.2)]
S['crowd'] = [mix(L('crowd-1', 1, 1, cut=2.4), L('celebration-applause-big', .35, 1, .1, 0, 0, 2.4), drive=1.1, end=2.5)]
S['fight'] = [mix(L('cinematic-drum-big', 1, 1.1, cut=1.5), L('impactBell_heavy_002', .45, .7, 0, 150, 0, 1.3), thump(120, 45, .5, .7), drive=1.8, room=.3, end=1.6)]
S['drop'] = [mix(L('magic-3', .5, 1.2, cut=.6), L('whoosh-slow-soft', .6, 1.5), drive=1.1, end=.8)]
S['tap'] = [mix(L('click-rocker-soft', 1, 1.1), thump(300, 200, .05, .3), drive=1.1, end=.12)]
S['siren'] = [mix(L('siren-1', .8, 1, 0, 250, 5200, 2.3), L('time-alarm', .25, .7, 0, 300, 4000, 2.2), L('bass-rumble-long', .5, 1, 0, 0, 400, 2.3), drive=1.3, room=.35, end=2.6)]
S['toll'] = [mix(*[L('impactBell_heavy_00%d' % i, 1, .42, i * .75, 60, 4200, 1.6) for i in range(3)], L('bass-rumble-long', .6, .9, 0, 0, 380, 2.4), drive=1.4, room=.45, end=2.9)]
S['burst'] = [mix(L('lowFrequency_explosion_001', 1, 1), L('explosionCrunch_001', .9, .7), L('boom-drop-strong', .7, 1.4, 0, 0, 1000, 1.2), L('ground_slam-2', .7, .8, .08, cut=.9), thump(170, 34, .8, 1), drive=2.4, room=.45, end=1.7)]
S['stone'] = [mix(L('explosionCrunch_00%d' % i, .8, 1.15, 0, 90, 6500, .5), L('ground_slam-%d' % (i + 1), .9, 1.15, cut=.6), thump(200, 48, .3, 1), drive=2.2, room=.3, end=.75) for i in range(3)]
S['creak'] = [mix(L('creak%d' % i, 1, .7, 0, 80, 5000, .8), L('chain-%d' % i, .7, .8, .1, 200, 7000, .7), L('impactMetal_heavy_00%d' % i, .25, .6, 0, 0, 2500, .5), drive=1.6, room=.25, end=1) for i in (1, 2)]
S['ram'] = [mix(L('whoosh-slow-soft', 1, .75, 0, 40), L('whoosh-medium-hard', .8, .6, .25, 40, 4000), L('bass-sub-drop-medium', .5, 1.2, .2, 0, 500, .8), drive=1.6, end=1.2)]
S['tick'] = [mix(L('impactWood_light_001', 1, 1.1), drive=1.1, end=.15)]
S['charge'] = [mix(L('riser-1s-soft', .9, 1.05, cut=1), L('riser-1s-strong', .35, 1.1, 0, 300, 0, 1), L('electric-1', .12, .8, .2, 900, 0, .6), drive=1.2, end=1)]
S['charged'] = [mix(L('impactBell_heavy_001', .7, 1.9, 0, 500, 0, .6), L('digital-power-up', .5, 1.7, cut=.4), thump(330, 520, .12, .4), drive=1.2, room=.25, end=.7)]
S['unleash'] = [mix(L('whoosh-medium-hard', 1, .85, 0, 60), L('cinematic-slam-big', .9, 1.3, .04, 0, 3500, .8), L('whoosh-fast-hard', .7, .8, .03), thump(160, 45, .5, 1, .03), drive=2, room=.3, end=1)]
S['laser'] = [mix(L('laserSmall_00%d' % i, 1, .9 + i * .06, 0, 300, 9000, .22), L('laserLarge_00%d' % i, .5, 1.6, 0, 0, 5000, .16), thump(900, 160, .13, .55), drive=1.6, room=.15, end=.34) for i in range(3)]
# Hits are steered towards the balance measured in the owner's reference videos, so the weight sits where a phone speaker can play it.
def share(y): p = abs(np.fft.rfft(y, 16384 * 4)) ** 2; f = np.fft.rfftfreq(16384 * 4, 1 / R); e = np.array([p[(f >= a) & (f < b)].sum() for a, b in ((0, 150), (150, 600), (600, 2500), (2500, 20000))]); return e / e.sum()
def steer(y, want):
    n = len(y) + 4096; f = np.fft.rfftfreq(n, 1 / R); g = np.zeros(4)
    for _ in range(12):
        c = np.interp(np.log2(np.maximum(f, 20)), np.log2([90, 300, 1200, 5000]), g); z = np.fft.irfft(np.fft.rfft(y, n) * 10 ** (c / 20), n)[:len(y)]; g = np.clip(g + 5 * np.log10(np.array(want) / (share(z) + 1e-9)), -14, 14)
    z = np.tanh(z / abs(z).max() * 1.5); k = min(len(z), int(.02 * R)); z[-k:] *= np.linspace(1, 0, k); return z / abs(z).max()
HIT = (.27, .43, .20, .10)
for n in ('punch', 'smack', 'huge', 'clang', 'plasma', 'break', 'shot', 'limit', 'land', 'snap'): S[n] = [steer(y, HIT) for y in S[n]]
for n in ('cut', 'block'): S[n] = [steer(y, (.18, .37, .25, .20)) for y in S[n]]
for n in ('ko', 'fight'): S[n] = [steer(y, (.34, .42, .17, .07)) for y in S[n]]
# Every sound to an even loudness, then on one strip. A click at the start lets the page correct for the delay some phones add when unpacking.
LOUD = dict(huge=.30, ko=.30, smack=.27, limit=.25, fight=.23, clang=.26, step=.10, swish=.13, blade=.14, wind=.12, jump=.11, roll=.12, guard=.10, land=.15, tap=.10, tick=.10, crowd=.13, drop=.10, charge=.13, charged=.17, unleash=.27, laser=.17)
strip, at, table = [], int(.12 * R), {}; head = np.zeros(at); head[:24] = .9; strip.append(head)
for n, vs in S.items():
    for y in vs:
        w = int(.05 * R); loud = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'full').max()); y = y * min(LOUD.get(n, .2) / loud, .97 / abs(y).max()); table.setdefault(n, []).append([round(at / R, 4), round(len(y) / R, 3)]); pad = np.zeros(int(.03 * R)); strip += [y, pad]; at += len(y) + len(pad)
x = np.concatenate(strip); t = tempfile.mktemp('.mp3'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', t], input=x.astype(np.float32).tobytes(), check=True)
open(HERE + '/../site/sounds-data.js', 'w').write('// Made by tools/sounds.py from CC0 recordings (Kenney, OpenGameArt, Freesound, Wyzowl SFX Kit).\nexport default { TABLE: ' + json.dumps(table, separators=(',', ':')) + ',\nSTRIP: \'' + base64.b64encode(open(t, 'rb').read()).decode() + '\';\n')
print(len(table), 'sounds', sum(map(len, S.values())), 'takes', '%.1f s' % (len(x) / R), os.path.getsize(t) // 1024, 'KB')
for n in ('punch', 'smack', 'huge', 'cut', 'clang', 'ko', 'block'): print('  %-6s <150 %.2f  150-600 %.2f  600-2.5k %.2f  >2.5k %.2f' % (n, *share(S[n][0])), ' %.2f s' % (len(S[n][0]) / R))
