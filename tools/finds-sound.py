"""Writes and records the treasure sounds, with the same free sampled orchestra as the music (FluidR3, MIT licence).
   python finds-sound.py <soundfont.sf2> <work folder>   makes site/parts/music-find.js and music-set.js. All tunes are our own; they borrow the first notes of our victory theme."""
import sys, os, subprocess, json, base64, numpy as np, mido
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SF, WORK = sys.argv[1], sys.argv[2]; SR = 44100; PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def n(s): return PC[s[0]] + s.count('#') - s.count('b') + 12 * (int(s[-1]) + 1)
# name: program (-1 drums), gain, pan, hall, low cut
MIX = dict(harp=(46, 1.0, -.3, .4, 150), celesta=(8, .8, .3, .5, 400), glock=(9, .45, .25, .5, 600), strings=(48, .7, -.2, .4, 180), pizz=(45, .7, .1, .3, 150), horn=(60, .85, -.3, .45, 110), brass=(61, .8, 0, .3, 160), trumpet=(56, .6, .15, .35, 250), choir=(52, .5, 0, .5, 220), flute=(73, .5, .2, .4, 300), timpani=(47, .8, 0, .35, 45), bells=(14, .4, .1, .5, 300), cym=(-1, .4, 0, .4, 300))
def run(notes, t0, step, v0, v1, d=.9): return [(t0 + i * step, n(p), d, int(v0 + (v1 - v0) * i / max(1, len(notes) - 1))) for i, p in enumerate(notes)]
def chord(t, ps, d, v): return [(t, n(p), d, v) for p in ps.split()]
UP = 'A3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6'.split()
PIECES = {
 # One treasure: a harp sweeps up, bells answer, warm strings open underneath
 'find': (2.9, dict(harp=run(UP, 0, .042, 62, 104, 1.6) + chord(.62, 'D3 A3 F#4 D5', 1.8, 84), celesta=[(.62, n('F#5'), .3, 96), (.80, n('A5'), .3, 100), (.98, n('B5'), .3, 104), (1.16, n('F#6'), 1.4, 112)], glock=[(1.16, n('F#6'), 1.4, 90), (1.42, n('A6'), 1.2, 62), (1.62, n('D7'), 1.2, 50)],
   strings=chord(.55, 'D3 A3 D4 F#4', .6, 74) + chord(1.1, 'D3 A3 E4 F#4 A4', 1.2, 84), horn=[(.62, n('A3'), .5, 80), (1.14, n('D4'), 1.1, 92)], cym=[(1.14, 51, 1, 46)])),
 # A country's full set: three rising steps, G, A, then home to D with everybody
 'set': (5.6, dict(harp=run(UP, 0, .04, 60, 100, 1.4) + run(UP[2:] + ['F#6'], 2.05, .035, 70, 112, 1.6), trumpet=[(.55, n('A4'), .15, 98), (.72, n('D5'), .15, 100), (.89, n('F#5'), .15, 104), (1.06, n('B5'), .46, 110), (1.56, n('A5'), .2, 104), (1.80, n('C#6'), .5, 110), (2.42, n('D6'), 2.0, 118)],
   brass=chord(.55, 'D4 F#4 A4', .45, 92) + chord(1.06, 'G3 D4 G4 B4', .46, 100) + chord(1.56, 'A3 E4 A4 C#5', .8, 104) + chord(2.42, 'D3 A3 D4 F#4 A4 D5', 2.0, 116), horn=chord(1.06, 'G3 B3', .46, 94) + chord(1.56, 'A3 C#4', .8, 98) + [(2.42, n('D4'), .5, 104), (2.94, n('E4'), .25, 100), (3.2, n('F#4'), .9, 106)], strings=chord(.55, 'D3 A3 D4', .45, 84) + chord(1.06, 'G3 D4 G4 B4', .46, 92) + chord(1.56, 'A3 E4 A4 C#5', .8, 98) + chord(2.42, 'D3 A3 D4 F#4 A4', 2.1, 106),
   choir=chord(1.06, 'G4 B4', .5, 80) + chord(1.56, 'A4 C#5', .8, 88) + chord(2.36, 'D4 F#4 A4 D5', 2.1, 104), timpani=[(.55, n('D2'), .3, 98), (1.06, n('G2'), .3, 96)] + [(1.56 + i * .07, n('A2'), .1, 58 + i * 5) for i in range(12)] + [(2.42, n('D2'), 1.4, 122)], glock=[(2.42 + i * .13, n(p), 1.2, 96 - i * 6) for i, p in enumerate('D6 F#6 A6 D7'.split())], bells=[(2.42, n('D5'), 2, 92)], cym=[(2.42, 49, 2, 104)])),
}
def make(name):
    total, parts = PIECES[name]; N = int(total * SR); dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
    for k, ev in parts.items():
        prog, g, pan, rv, hp = MIX[k]; c = 9 if prog < 0 else 0; mf = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=480000)); s = lambda t: int(t * 1000)
        lag = dict(strings=-.06, choir=-.09, horn=-.03, brass=-.015).get(k, 0); msgs = [(0, 0, mido.Message('program_change', channel=c, program=max(0, prog)))]
        for t, p, d, v in ev: a = s(max(0, t + lag)); msgs += [(a, 2, mido.Message('note_on', channel=c, note=p, velocity=v)), (a + s(d), 1, mido.Message('note_off', channel=c, note=p))]
        msgs.sort(key=lambda m: (m[0], m[1])); at = 0
        for t, _, m in msgs: tr.append(m.copy(time=t - at)); at = t
        mid, raw = f'{WORK}/{name}-{k}.mid', f'{WORK}/{name}-{k}.raw'; mf.save(mid); subprocess.run(['fluidsynth', '-ni', '-g', '.5', '-R', '0', '-C', '0', '-r', str(SR), '-O', 'float', '-T', 'raw', '-F', raw, SF, mid], check=True, capture_output=True)
        x = np.fromfile(raw, np.float32).reshape(-1, 2).astype(float)[:N]; x = sosfilt(butter(2, hp, 'hp', fs=SR, output='sos'), x, axis=0); act = np.abs(x).max(1) > 1e-3; x *= .09 * g / (np.sqrt((x[act] ** 2).mean()) + 1e-9); x = x * [np.sqrt(1 - pan), np.sqrt(1 + pan)]; dry[:len(x)] += x; wet[:len(x)] += x * rv
    r = np.random.default_rng(2); T = int(1.5 * SR); ir = r.normal(size=(T, 2)) * np.exp(-np.arange(T) / SR * 4.4)[:, None]; ir = sosfilt(butter(2, [250, 7000], 'bp', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); y = dry + .9 * np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
    y += sosfilt(butter(2, 5200, 'hp', fs=SR, output='sos'), y, axis=0) * .3; y = np.tanh(y / np.abs(y).max() * 1.5); f = int(.5 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5; y *= .8 / np.abs(y).max(); wavfile.write(f'{WORK}/{name}.wav', SR, (y * 32767).astype(np.int16))
    mp3 = f'{WORK}/{name}.mp3'; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{WORK}/{name}.wav', '-b:a', '112k', mp3], check=True)
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../site/parts/music-{name}.js'), 'w').write('// Made by tools/finds-sound.py.\nexport default ' + json.dumps(dict(loop=[0, total], data=base64.b64encode(open(mp3, 'rb').read()).decode())) + ';\n'); print(name, total, 's', os.path.getsize(mp3) // 1024, 'KB')
os.makedirs(WORK, exist_ok=True); [make(k) for k in sys.argv[3:] or PIECES]
