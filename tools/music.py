# Writes the battle theme from scratch and records it with free sampled instruments (FluidR3, MIT licence).
#   python music.py <soundfont.sf2> <work folder>   makes site/music-data.js. Needs fluidsynth, ffmpeg, numpy, scipy, mido.
import sys, os, subprocess, base64, random, numpy as np, mido
from scipy.signal import butter, sosfilt, fftconvolve
from concurrent.futures import ThreadPoolExecutor
SF, WORK = sys.argv[1], sys.argv[2]; SR = 44100; PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def n(s):
    p = PC[s[0]]; i = 1
    while s[i] in '#b': p += 1 if s[i] == '#' else -1; i += 1
    return p + 12 * (int(s[i:]) + 1)
def line(txt):  # "D5 .75, r .5"
    out, t = [], 0
    for q in txt.split(','):
        a, d = q.split(); d = float(d)
        if a != 'r': out.append((t, n(a), d))
        t += d
    return out, t
A1 = "D5 .75,D5 .25,A5 1.5,G5 .5,F5 .5,E5 .5, F5 1.5,D5 .5,Bb4 1,D5 1, E5 .75,E5 .25,G5 1.5,F5 .5,E5 .5,C5 .5, D5 3,r .5,A4 .5, Bb4 .75,C5 .25,D5 1,G5 1.5,F5 .5, F5 1,D5 .5,F5 .5,Bb5 1.5,A5 .5, "
MEL = dict(A=A1 + "G5 1,E5 .5,G5 .5,C6 1.5,Bb5 .5, A5 2.5,E5 .5,C#5 .5,E5 .5",
  A2=A1 + "G5 1,C6 1,E6 1,D6 .5,C#6 .5, D6 3,r 1",
  B="A5 2,G5 .5,F5 .5,C5 1, G5 1.5,E5 .5,C5 2, F5 1,A5 1,D6 1.5,C6 .5, Bb5 2,A5 .5,G5 .5,F5 1, C6 2,A5 1,F5 1, Bb5 1.5,A5 .5,G5 1,D5 1, F5 1,G5 1,A5 1,Bb5 1, C6 3,E6 1",
  C="D5 .25,F5 .25,G5 .5,A5 .5,G5 .25,F5 .25,D5 .5,C5 .25,D5 .25,r 1, D5 .25,F5 .25,G5 .5,A5 .5,C6 .5,A5 .5,G5 .5,A5 1, C5 .25,E5 .25,F5 .5,G5 .5,F5 .25,E5 .25,C5 .5,Bb4 .25,C5 .25,r 1, C5 .25,E5 .25,G5 .5,Bb5 .5,A5 .5,G5 .5,E5 .5,G5 1, Bb5 .75,A5 .25,G5 .5,F5 .5,G5 .5,F5 .5,D5 1, D5 .5,F5 .5,Bb5 1,A5 .5,G5 .5,F5 1, E5 .5,A5 .5,C#6 1,Bb5 .5,A5 .5,G5 1, A4 .25,C#5 .25,D5 .25,E5 .25,F5 .25,G5 .25,A5 .25,Bb5 .25,C#6 .5,E6 1.5",
  P="G4 1,Bb4 1,D5 1,G5 1, F5 1,Bb5 1,D6 2, E5 1,G5 1,C6 1,E6 1, E6 2,C#6 1,A5 1")
# Victory: a rising fanfare in D major (V), then a proud march that repeats under the results (W).
MEL.update(V="A4 .5,D5 .25,E5 .25,F#5 1,A5 2, B5 1.5,A5 .5,G5 1,B5 1, A5 .75,G5 .25,F#5 .5,G5 .5,E5 1,A5 1, D6 3,r 1",
  W="F#5 1,A5 .5,F#5 .5,D5 1,A4 1, E5 1,C#5 .5,E5 .5,A5 2, D5 .5,E5 .5,F#5 1,B5 1,A5 1, G5 1.5,F#5 .5,G5 .5,A5 .5,B5 1, A5 1,F#5 .5,A5 .5,D6 2, B5 1,G5 .5,B5 .5,E6 1,D6 1, C#6 .75,B5 .25,A5 1,E5 .5,G5 .5,C#6 1, D6 2.5,A4 .5,D5 .5,E5 .5")
CH = dict(V='D G A D', W='D A Bm G D G A D', I='Dm Bb C A', A='Dm Bb C Dm Gm Bb C A', A2='Dm Bb C Dm Gm Bb C Dm', B='F C Dm Bb F Gm Bb C', C='Dm Dm C C Bb Bb A A', P='Gm Bb C A')
TRI = dict(D=('D', 'F#', 'A'), G=('G', 'B', 'D'), Bm=('B', 'D', 'F#'), Dm=('D', 'F', 'A'), Bb=('Bb', 'D', 'F'), C=('C', 'E', 'G'), Gm=('G', 'Bb', 'D'), A=('A', 'C#', 'E'), F=('F', 'A', 'C'))
# name: program, gain, pan, reverb, low cut
MIX = dict(brass=(61, .95, -.10, .22, 160), trumpet=(56, .62, .12, .24, 250), horn=(60, .62, -.35, .34, 110), strings=(48, .78, -.30, .30, 180), high=(48, .46, .35, .32, 400), violin=(40, .62, .18, .30, 250), choir=(52, .55, 0, .42, 220), rhythm=(29, .30, -.55, .06, 120), rhythm2=(30, .22, .55, .06, 120), lead=(30, .46, .10, .20, 250), bass=(33, .85, 0, .02, 38), slap=(36, .75, 0, .03, 45), timpani=(47, .85, .08, .30, 40), bells=(14, .34, .30, .45, 300), glock=(9, .20, .4, .35, 900), drums=(-1, 1.05, 0, .10, 32))
# The home menu: a slower, grander march in C minor for orchestra alone, no guitars, so a fight still feels like a step up. MI opens, MA the horns' theme, MB the violins, MF everyone, MD a breath before it comes round again.
MEL.update(MI="r 4, r 4, C4 1.5,G4 .5,C5 2, D5 1,B4 1,G4 2",
  MA="G4 1.5,C5 .5,D5 .5,Eb5 1.5, C5 1,Eb5 .5,D5 .5,C5 1,Ab4 1, Bb4 1.5,Eb5 .5,F5 .5,G5 1.5, F5 2,D5 .5,Eb5 .5,F5 1, G5 1.5,F5 .5,Eb5 .5,D5 .5,C5 1, Ab5 1.5,G5 .5,F5 1,Eb5 1, D5 1,G5 1,F5 .5,Eb5 .5,D5 .5,B4 .5, C5 3,r 1",
  MB="G5 2,F5 .5,Eb5 .5,Bb4 1, F5 2,Eb5 .5,D5 .5,F5 1, Eb5 1.5,D5 .5,C5 1,G5 1, C6 2,Bb5 .5,Ab5 .5,G5 1, Bb5 2.5,G5 .5,Eb5 1, Ab5 1.5,G5 .5,F5 1,C5 1, Eb5 1,F5 1,G5 1,Ab5 1, B5 2,G5 1,D5 1",
  MF="G5 1.5,C6 .5,Bb5 .5,G5 1.5, Ab5 1,C6 .5,Bb5 .5,Ab5 1,Eb5 1, G5 1.5,Eb5 .5,F5 .5,G5 1.5, F5 1,Bb5 1,D6 2, C6 1.5,Bb5 .5,Ab5 .5,G5 .5,Eb5 1, Ab5 1.5,G5 .5,F5 .5,G5 .5,Ab5 1, G5 1,B5 1,D6 1.5,B5 .5, C6 3,r 1",
  MD="G5 1,Eb5 1,C5 2, Ab5 1,Eb5 1,C5 2, F5 1,Ab5 1,C6 2, B5 2,G5 1,D5 1")
CH.update(MI='Cm Cm Ab G', MA='Cm Ab Eb Bb Cm Fm G Cm', MB='Eb Bb Cm Ab Eb Fm Ab G', MF='Cm Ab Eb Bb Cm Fm G Cm', MD='Cm Ab Fm G')
TRI.update(Cm=('C', 'Eb', 'G'), Ab=('Ab', 'C', 'Eb'), Eb=('Eb', 'G', 'Bb'), Fm=('F', 'Ab', 'C'))
MIX.update(cello=(48, .80, -.20, .20, 70), contra=(43, .75, .10, .10, 38), tuba=(58, .55, .20, .22, 45), bone=(57, .55, .30, .26, 90), taiko=(116, .95, -.05, .30, 35))
def compose_menu(form):
    ev = {k: [] for k in MIX}; rng = random.Random(7); bar = 0; add = lambda tr, t, p, d, v: ev[tr].append((t, p, d, v))
    for sec in form:
        ch = CH[sec].split(); t0 = bar * 4; mel, total = line(MEL[sec]); assert abs(total - 4 * len(ch)) < 1e-6, (sec, total)
        for t, p, d in mel:
            a = 100 + (10 if t % 4 == 0 else 5 if t % 2 == 0 else 0); g = d * .94
            if sec == 'MI': add('horn', t0 + t, p, d, 96); add('bone', t0 + t, p - 12, d, 84)
            if sec == 'MA': add('horn', t0 + t, p, g, a); add('horn', t0 + t, p - 12, g, a - 14); add('bone', t0 + t, p - 12, g, a - 10); (t >= 16 and add('trumpet', t0 + t, p, g, a - 10)); (t >= 16 and add('strings', t0 + t, p, d, 86))
            if sec == 'MB': add('violin', t0 + t, p, d * .99, a - 4); add('high', t0 + t, p, d, 92); add('strings', t0 + t, p - 12, d, 86); (t >= 16 and add('horn', t0 + t, p - 12, d, 84)); (d >= 2 and add('glock', t0 + t, p + 12, 1, 70))
            if sec == 'MF': add('brass', t0 + t, p, g, a + 4); add('trumpet', t0 + t, p, g, a + 2); add('horn', t0 + t, p - 12, g, a); add('bone', t0 + t, p - 12, g, a - 6); add('high', t0 + t, p + 12, d, 96); add('violin', t0 + t, p + 12, d, 88); (d >= 1 and add('glock', t0 + t, p + 12, 1, 72))
            if sec == 'MD': add('glock', t0 + t, p + 12, 1, 80); add('high', t0 + t, p, d, 70); add('violin', t0 + t, p, d, 66)
        for i, c in enumerate(ch):
            b = t0 + i * 4; tri = [n(x + '4') for x in TRI[c]]; root = n(TRI[c][0] + '2'); root -= 12 if root > n('A2') else 0; low = sorted(q - 12 if q > n('F4') else q for q in tri); last = i == len(ch) - 1; soft = sec in ('MB', 'MD')
            # the gallop: low strings, long-short-short, never stopping
            for k in range(8):
                v = (60 if sec == 'MD' else 74 if sec == 'MB' else 76 + i * 6 if sec == 'MI' else 100)
                for h, q in [(0, root + 12), (.25, root + 12), (.375, root + 19 if k % 4 == 3 else root + 12)]: (sec != 'MD' or k % 2 == 0) and add('cello', b + k * .5 + h, q, .16 if h else .22, v if h == 0 else v - 14)
            if sec in ('MA', 'MF', 'MB'):
                for k in range(8): add('strings', b + k * .5 + .25, low[[0, 1, 2, 1, 0, 2, 1, 2][k]] + (12 if sec == 'MF' else 0), .22, 70 if soft else 82)
            for h, q in ([(0, 0), (2, 7)] if soft else [(0, 0), (1.5, 0), (2, 7), (3, 0), (3.5, 7)]): add('contra', b + h, root + q, 1.8 if soft else .5, 88 if soft else 108)
            if sec == 'MF' or sec == 'MA' and i >= 4: add('tuba', b, root + 12, 1.9, 96); add('tuba', b + 2, root + 7, 1.8, 92)
            if sec != 'MA' or i >= 4:
                for q in low: add('choir', b, q + 12, 3.95, dict(MI=52 + i * 10, MA=72, MB=66, MF=92, MD=74 + i * 4)[sec])
            if sec == 'MF':
                for h in (0, 1.5, 3): [add('bone', b + h, q, .45, 88) for q in low]
            # big drums, timpani, snare and cymbals: a march, not a drum kit
            D = lambda h, p, v: add('drums', b + h, p, .2, v + rng.randint(-5, 5))
            if sec in ('MA', 'MF', 'MI'):
                for h, v in [(0, 118), (.75, 84), (1.5, 104), (2, 112), (3, 100), (3.5, 92)]: (sec != 'MI' or i > 0) and add('taiko', b + h, 48 if h in (0, 2) else 55, .5, v - (22 if sec == 'MI' else 0))
            else: add('taiko', b, 48, .6, 84)
            for h in ([0, 2] if sec != 'MF' else [0, 1.5, 2, 3.5]): add('timpani', b + h, root + (12 if h != 2 else 7), .6, 84 if soft else 104)
            if last or sec == 'MD' and i == 3:
                for k in range(12): add('timpani', b + 2.5 + k * .125, root + 12, .12, 56 + k * 5)
            if sec in ('MA', 'MF'):
                for h, v in [(0, 74), (.5, 58), (.75, 62), (1, 92), (2, 72), (2.5, 58), (2.75, 62), (3, 96), (3.5, 66), (3.75, 72)]: D(h, 38, v)
            if last or sec == 'MI' and i == 3: [D(2 + k * .125, 38, 46 + k * 4) for k in range(16)]
            if i == 0 and sec != 'MD': D(0, 49, 112); D(0, 57, 96); D(0, 36, 110)
            if sec == 'MF' and i == 4: D(0, 49, 104); D(0, 36, 108)
            if i % 4 == 0: add('bells', b, n(TRI[c][0] + '4'), 3, 86)
        bar += len(ch)
    return ev, bar
def compose(form):
    ev = {k: [] for k in MIX}; rng = random.Random(4); bar = 0; add = lambda tr, t, p, d, v: ev[tr].append((t, p, d, v))
    for sec in form:
        ch = CH[sec].split(); t0 = bar * 4
        if sec in MEL:
            mel, total = line(MEL[sec]); assert abs(total - 4 * len(ch)) < 1e-6, (sec, total)
            for t, p, d in mel:
                a = 104 + (10 if t % 4 == 0 else 5 if t % 2 == 0 else 0); g = d * (.92 if d > .3 else .8)
                if sec in 'A A2': add('brass', t0 + t, p, g, a); add('trumpet', t0 + t, p, g, a - 6); add('horn', t0 + t, p - 12, g, a - 8)
                if sec == 'V': add('brass', t0 + t, p, g, a + 4); add('trumpet', t0 + t, p, g, a + 4); add('horn', t0 + t, p - 12, g, a); add('high', t0 + t, p + 12, d, 90); (d >= 1 and add('glock', t0 + t, p + 12, 1, 84))
                if sec == 'W': add('trumpet', t0 + t, p, g, a - 2); add('horn', t0 + t, p - 12, d, 92); add('violin', t0 + t, p, d * .98, 98); add('high', t0 + t, p + 12, d, 84); add('glock', t0 + t, p + 12, .6, 66); (i4 := int(t // 16)) and add('brass', t0 + t, p, g, a - 4)
                if sec == 'A2': add('high', t0 + t, p + 12, g, 92); add('lead', t0 + t, p, g, 78)
                if sec == 'B': add('violin', t0 + t, p, d * .98, a - 6); add('strings', t0 + t, p - 12, d, 88); add('high', t0 + t, p, d, 84); (d >= 1 and add('glock', t0 + t, p + 12, 1, 74))
                if sec == 'C': add('lead', t0 + t, p, g, a + 4); add('trumpet', t0 + t, p, g * .7, 74)
                if sec == 'P': add('brass', t0 + t, p, d, 90 + int(t * 2)); add('high', t0 + t, p + 12, d, 86 + int(t * 2)); add('violin', t0 + t, p, d, 96)
        for i, c in enumerate(ch):
            b = t0 + i * 4; tri = [n(x + '4') for x in TRI[c]]; root = n(TRI[c][0] + '2'); root -= 12 if root > n('A2') else 0; fifth = root + 7; low = [q - 12 if q > n('F4') else q for q in tri]
            # strings keep the engine running: driving broken chords
            if sec in ('I', 'A', 'A2', 'P', 'C', 'V', 'W'):
                patt = [0, 2, 1, 2, 0, 2, 1, 2] if sec != 'C' else [0, 0, None, 0, None, 0, 1, 2]
                for k in range(16):
                    q = patt[(k // 2) % 8] if k % 2 == 0 else patt[(k // 2) % 8]
                    if q is None or (sec in ('A',) and k % 4 == 3): continue
                    add('strings', b + k * .25, sorted(low)[q] + (12 if k % 8 == 6 else 0), .20, 96 if k % 4 == 0 else 74)
            if sec in ('A2', 'B', 'P', 'I', 'V', 'W'):
                for q in low: add('choir', b, q + 12, 3.9, 70 + (i * 5 if sec == 'P' else 10 if sec == 'A2' else 0))
            if sec == 'B':
                for q in low: add('horn', b, q, 3.8, 72)
                for k in range(8): add('strings', b + k * .5, sorted(low)[[0, 1, 2, 1, 0, 1, 2, 1][k]], .45, 66)
            # rhythm guitar chugs
            hits = dict(V=[], W=[], I=[], A=[0, .75, 1.5, 2, 2.75, 3.5], A2=[0, .75, 1.5, 2, 2.5, 3, 3.5], B=[0, 1.5, 3], C=[0, .75, 1.5, 2.5, 3.25], P=[k * .5 for k in range(8)])[sec]
            for k, h in enumerate(hits):
                d = (hits[k + 1] if k + 1 < len(hits) else 4) - h
                for tr in ('rhythm', 'rhythm2'):
                    for q in (root + 12, fifth + 12, root + 24): add(tr, b + h, q, d * (.55 if sec != 'B' else .95), 100 if h in (0, 1.5) else 82)
            # bass
            if sec == 'C':
                for h, q, v in [(0, 0, 118), (.5, 12, 96), (.75, 0, 90), (1.5, 0, 112), (1.75, 12, 92), (2.5, 7, 104), (3, 10, 96), (3.25, 12, 108), (3.75, 0, 88)]: add('slap', b + h, root + q, .22, v)
            elif sec == 'B':
                for h, q in [(0, 0), (1, 7), (1.5, 12), (2, 7), (3, 0), (3.5, 7)]: add('bass', b + h, root + q, .48, 100)
            elif sec == 'W':
                for h, q in [(0, 0), (1, 7), (1.5, 7), (2, 12), (3, 7)]: add('bass', b + h, root + q, .6, 108)
            elif sec not in ('I', 'V'):
                for k in range(8): add('bass', b + k * .5, root + [0, 0, 12, 0, 7, 0, 12, 10 if c in ('Dm', 'Gm') else 7][k], .40, 112 if k % 4 == 0 else 96)
            else: add('bass', b, root, 3.8, 104)
            # timpani and bells
            if sec in ('I', 'P', 'V'):
                for h in ([0, 1.5, 3, 3.5] if i < 3 else [0, 1, 2, 2.5, 3, 3.25, 3.5, 3.75]): add('timpani', b + h, root + 12, .5, 92 + int(h * 5))
            elif i % 2 == 0: add('timpani', b, root + 12, 1, 104)
            if i % 4 == 0: add('bells', b, n(TRI[c][0] + '4'), 3, 92)
            # drums: 36 kick, 38/40 snare, 42 hat, 46 open, 49/57 crash, 51 ride, toms
            D = lambda h, p, v: add('drums', b + h, p, .2, v + rng.randint(-5, 5)); last = i == len(ch) - 1
            if i == 0: D(0, 49, 112); D(0, 57, 90)
            if sec == 'V':
                D(0, 49, 108); [D(h, 36, 112) for h in (0, 1.5, 3)]; [D(h, 38, 104) for h in (1.5, 3)]
                if i >= 2: [D(2 + k * .25, 38, 64 + k * 6) for k in range(8)]
                continue
            if sec == 'W':
                D(0, 36, 112); D(2, 36, 104); D(1, 38, 104); D(3, 38, 108); [D(h, 38, 62) for h in (1.5, 1.75, 2.5, 3.5, 3.75)]; [D(h, 51, 74) for h in range(4)]; (i == 4 and D(0, 49, 100))
                if last: [D(2 + k * .25, 48 if k < 4 else 45, 84 + k * 4) for k in range(8)]
                continue
            if sec == 'I':
                for h in (0, 1.5, 3): D(h, 36, 108)
                if last: [D(2 + k * .25, 38, 70 + k * 7) for k in range(8)]
                else: [D(k * .5, 42, 64) for k in range(8)]
                continue
            if sec == 'P':
                for h in range(4): D(h, 36, 112); D(h + .5, 46, 78)
                for k in range(16): D(k * .25, 38, 52 + i * 14 + (k % 4 == 0) * 12)
                continue
            for h in dict(A=[0, .75, 2, 2.75], A2=[0, .5, 1.5, 2, 2.75, 3.5], B=[0, 1.5, 2.5], C=[0, .75, 1.5, 2.5, 3.25])[sec]: D(h, 36, 116)
            for h in (1, 3): D(h, 40 if sec != 'B' else 38, 116); D(h, 39, 70) if sec == 'C' else None
            for k in range(16 if sec in ('C', 'A2') else 8):
                st = .25 if sec in ('C', 'A2') else .5; D(k * st, 51 if sec == 'B' else 42, (84 if k * st % 1 == 0 else 60))
            if sec in ('A', 'C') and i % 2: D(3.5, 46, 88); D(1.75, 38, 46)
            if last or i == 3:
                for k, p in enumerate([38, 38, 48, 48, 45, 45, 41, 41] if last else [38, 48, 45, 41]): D((2 if last else 3) + k * .25, p, 94 + k * 3)
        bar += len(ch)
    return ev, bar
# The grand battle theme [owner, Dec 31, 2026: a full orchestra in the spirit of the big crossover fighting games]. Our own tune, in G minor. EI opens, EA the brass theme, EB lifts into B flat for the violins, EC the low brass threat, EP the climb back.
_R = lambda a, b, c, d, e: f"{a} .5,{a} .25,{a} .25,{b} .5,{a} .5,{c} .5,{d} .25,{b} .25,{e} .5,r .5"
MEL.update(EI="G4 .5,G4 .25,G4 .25,D5 1,r 2, F4 .5,F4 .25,F4 .25,C5 1,r 2, Eb4 .5,Eb4 .25,Eb4 .25,Bb4 1,Eb5 1,G5 1, F#5 3,r 1",
  EA="G4 .5,D5 1,C5 .25,D5 .25,Bb4 1,A4 .5,Bb4 .5, C5 .5,Bb4 .5,G4 2,Bb4 .5,C5 .5, A4 .5,C5 1,F5 1,Eb5 .5,D5 .5,C5 .5, D5 3,r .25,D5 .25,D5 .25,D5 .25, Eb5 1.5,D5 .5,C5 .5,D5 .5,Eb5 1, G5 1.5,F5 .5,Eb5 .5,D5 .5,Bb4 1, C5 1,D5 .5,Eb5 .5,F5 1,A5 1, F#5 2,D5 .5,A4 .5,D5 1",
  EA2="G4 .5,D5 1,C5 .25,D5 .25,Bb4 1,A4 .5,Bb4 .5, C5 .5,Bb4 .5,G4 2,Bb4 .5,C5 .5, A4 .5,C5 1,F5 1,Eb5 .5,D5 .5,C5 .5, D5 3,r .25,D5 .25,D5 .25,D5 .25, Eb5 1,G5 1,C6 1.5,Bb5 .5, Bb5 1.5,G5 .5,Eb5 1,F5 1, A5 1,F5 .5,A5 .5,C6 1,D6 1, D6 3,r 1",
  EB="D5 1.5,F5 .5,Bb5 2, A5 1.5,G5 .5,F5 1,C5 1, D5 1,G5 1,Bb5 1.5,A5 .5, G5 3,F5 .5,Eb5 .5, D5 1.5,F5 .5,Bb5 1,D6 1, C6 1.5,Bb5 .5,A5 1,F5 1, G5 1,Bb5 1,Eb6 1.5,D6 .5, C6 2,A5 .5,Bb5 .5,C6 1",
  EC=', '.join([_R('G3', 'Bb3', 'D4', 'C4', 'F3')] * 2 + [_R('Ab3', 'C4', 'Eb4', 'Db4', 'Ab3')] * 2 + [_R('C4', 'Eb4', 'G4', 'F4', 'C4')] * 2 + [_R('D4', 'F#4', 'A4', 'G4', 'D4')] * 2),
  EP="G4 1,Bb4 1,Eb5 1,G5 1, A4 1,C5 1,F5 1,A5 1, D5 1,F#5 1,A5 1,D6 1, D6 1.5,C6 .5,A5 1,F#5 1")
CH.update(EI='Gm F Eb D', EA='Gm Eb F Gm Cm Eb F D', EA2='Gm Eb F Gm Cm Eb F Gm', EB='Bb F Gm Eb Bb F Eb F', EC='Gm Gm Ab Ab Cm Cm D D', EP='Eb F D D')
MIX.update(flute=(73, .34, .28, .34, 500), picc=(72, .22, .34, .36, 900), marc=(48, .62, -.22, .20, 200), trem=(44, .40, .25, .34, 300), hit=(55, .50, 0, .34, 80), harp=(46, .30, -.4, .34, 200))
def compose_epic(form):
    ev = {k: [] for k in MIX}; rng = random.Random(11); bar = 0; add = lambda tr, t, p, d, v: ev[tr].append((t, p, d, v))
    for sec in form:
        ch = CH[sec].split(); t0 = bar * 4; mel, total = line(MEL[sec]); assert abs(total - 4 * len(ch)) < 1e-6, (sec, total)
        for t, p, d in mel:
            a = 104 + (10 if t % 4 == 0 else 5 if t % 2 == 0 else 0); g = d * (.93 if d > .3 else .78)
            if sec in ('EI', 'EP'): add('trumpet', t0 + t, p, g, a); add('horn', t0 + t, p - 12, g, a); add('bone', t0 + t, p - 12, g, a - 4); add('brass', t0 + t, p, g, a - 2); (sec == 'EP' and (add('high', t0 + t, p + 12, d, 84 + int(t * 2)), add('violin', t0 + t, p, d, 96)))
            if sec == 'EA': add('horn', t0 + t, p, g, a + 4); add('horn', t0 + t, p - 12, g, a - 8); add('brass', t0 + t, p, g, a); add('trumpet', t0 + t, p, g, a - 4 if t >= 16 else a - 16); (t >= 16 and add('bone', t0 + t, p - 12, g, a - 6))
            if sec == 'EA2': add('trumpet', t0 + t, p, g, a + 6); add('brass', t0 + t, p, g, a + 2); add('horn', t0 + t, p - 12, g, a); add('bone', t0 + t, p - 12, g, a - 8); add('high', t0 + t, p + 12, d, 96); add('violin', t0 + t, p + 12, d, 88); (d >= 1 and add('glock', t0 + t, p + 12, 1, 74)); add('flute', t0 + t, p + 12, g, 86)
            if sec == 'EB': add('violin', t0 + t, p, d * .99, a); add('high', t0 + t, p + 12, d, 94); add('strings', t0 + t, p, d, 92); add('strings', t0 + t, p - 12, d, 86); add('flute', t0 + t, p + 12, d, 88); (d >= 1.5 and add('glock', t0 + t, p + 12, 1, 72)); (t >= 16 and (add('horn', t0 + t, p - 12, d, 96), add('trumpet', t0 + t, p, g, a - 8)))
            if sec == 'EC': add('bone', t0 + t, p, g, a + 6); add('tuba', t0 + t, p - 12, g, a); add('cello', t0 + t, p, g, a); add('horn', t0 + t, p, g, a - 4); add('rhythm', t0 + t, p, g, 90); add('rhythm2', t0 + t, p, g, 90)
        for i, c in enumerate(ch):
            b = t0 + i * 4; tri = [n(x + '4') for x in TRI[c]]; root = n(TRI[c][0] + '2'); root -= 12 if root > n('Bb2') else 0; low = sorted(q - 12 if q > n('F4') else q for q in tri); last = i == len(ch) - 1; D = lambda h, p, v: add('drums', b + h, p, .2, v + rng.randint(-5, 5))
            # short strings racing in sixteenths: the engine of the whole piece
            arp = low + [low[0] + 12]; patt = dict(EA=[0, 2, 1, 2, 3, 2, 1, 2], EA2=[0, 2, 3, 2, 1, 2, 3, 2], EB=[0, 1, 2, 3, 2, 1, 2, 1]).get(sec, [0, 0, 1, 0, 2, 0, 1, 2])
            for k in range(16): add('marc', b + k * .25, arp[patt[k % 8]] + (12 if sec == 'EC' else 0), .19, 100 if k % 4 == 0 else 78 if k % 2 == 0 else 66)
            for k in range(8): sec != 'EC' and add('cello', b + k * .5, root + [12, 12, 19, 12, 24, 12, 19, 12][k], .3, 98 if k % 4 == 0 else 80)
            # held chords: choir, horns, trembling strings
            if sec != 'EA' or i >= 4:
                for q in low: add('choir', b, q + 12, 3.95, dict(EI=78 + i * 6, EA=70, EA2=90, EB=82, EC=74 + i * 3, EP=84 + i * 8)[sec])
            if sec in ('EC', 'EP', 'EI'): [add('trem', b, q + 12, 3.95, 72 + i * (4 if sec == 'EC' else 9)) for q in low]
            if sec == 'EB': [add('horn', b, q, 3.9, 74) for q in low]; [add('harp', b + k * .5, (low + [q + 12 for q in low] + low)[[0, 1, 2, 3, 4, 5, 4, 2][k]] + 12, .9, 82) for k in range(8)]
            # brass answers between the phrases of the tune
            if sec in ('EA', 'EA2') and i % 4 == 3 and not last or sec == 'EC' and i % 2:
                for h, v in [(2.5, 96), (2.75, 92), (3, 108)] if sec != 'EC' else [(3.5, 112)]: [add('trumpet', b + h, q + 12, .2 if h < 3 else .4, v) for q in low]
            if sec == 'EC' and i % 2:  # the woodwinds and violins run up the scale
                sc = [q for q in range(60, 100) if (q - n('G2')) % 12 in (0, 1 if c == 'Ab' else 2, 3, 5, 7, 8, 10 if c != 'D' else 11)]; j = next(x for x, q in enumerate(sc) if q >= low[0] + 12)
                for k in range(8): [add(tr, b + 2 + k * .25, sc[j + k] + o, .24, 74 + k * 5) for tr, o in (('flute', 0), ('picc', 12), ('high', 0))]
            if sec in ('EI', 'EC') and i % 2 == 0 or i == 0: [add('hit', b, q, .8, 104) for q in (low[0], low[0] + 12)]
            # bass: electric and double basses together, with a skip in it
            for h, q, v in ([(0, 0, 112), (.75, 0, 96), (1.5, 12, 100), (2, 0, 108), (2.75, 7, 96), (3.5, 12, 100)] if sec != 'EI' else [(0, 0, 110)]): d = .42 if sec != 'EI' else 3.6; add('bass', b + h, root + q, d, v); add('contra', b + h, root + q, d, v - 8)
            if sec in ('EA2', 'EB', 'EP'): add('tuba', b, root + 12, 1.9, 92); add('tuba', b + 2, root + 7, 1.8, 88)
            if sec in ('EA2', 'EP'): [add(tr, b + h, q, .35, 84) for tr in ('rhythm', 'rhythm2') for h in (0, .75, 1.5, 2, 2.75, 3.5) for q in (root + 12, root + 19)]
            # timpani, great drums and bells
            for h in ([0, 1.5, 2, 3.5] if sec != 'EB' else [0, 2]): add('timpani', b + h, root + (12 if h != 2 else 7), .5, 100)
            for h, v in [(0, 118), (.75, 86), (1.5, 104), (2, 110), (2.75, 84), (3.25, 90), (3.5, 98)]: sec != 'EB' and add('taiko', b + h, 48 if h in (0, 2) else 55, .5, v)
            if i % 4 == 0: add('bells', b, n(TRI[c][0] + '4'), 3, 94)
            if last or sec == 'EP' and i >= 2: [add('timpani', b + 2 + k * .125, root + 12, .12, 58 + k * 4) for k in range(16)]
            # the kit: rock drums under an orchestra, with a marching snare
            if i == 0 or sec == 'EP' or i == 4: D(0, 49, 112); D(0, 57, 96)
            if sec == 'EI':
                [D(h, 36, 110) for h in (0, .5, .75, 1)]; [D(h, 38, 104) for h in (0, .5, .75, 1)] if i < 3 else None
                [D(2 + k * .125, 38, 46 + k * 4) for k in range(16)] if i in (1, 3) else None; continue
            if sec == 'EP': [D(h, 36, 114) for h in range(4)]; [D(k * .25, 38, 56 + i * 12 + (k % 4 == 0) * 14) for k in range(16)]; continue
            for h in dict(EA=[0, .75, 1.5, 2, 2.75], EA2=[0, .5, .75, 1.5, 2, 2.5, 2.75, 3.5], EB=[0, .75, 2, 2.75], EC=[0, .5, .75, 1.5, 2, 2.5, 3])[sec]: D(h, 36, 116)
            for h in (1, 3): D(h, 40, 118); D(h, 38, 96)
            for h in (1.75, 2.25, 3.75): D(h, 38, 50)
            for k in range(8): D(k * .5, 51 if sec == 'EB' else 42, 88 if k % 2 == 0 else 66)
            if sec == 'EC' and i % 2: D(3.5, 46, 92)
            if last or i == 3: [D((2 if last else 3) + k * .25, p, 96 + k * 3) for k, p in enumerate([38, 38, 48, 48, 45, 45, 41, 41] if last else [38, 48, 45, 41])]
        bar += len(ch)
    return ev, bar
# Severin's own theme [owner, Dec 31, 2026: a battle theme, but dark and cynical]. D minor, always leaning on the wrong note next door. SI a harpsichord smirks alone, SA the machine starts, SB his theme with choir and organ, SC he plays with you, SD everything falls on you, SP the stairs up.
MEL.update(SI="D5 .5,A5 .5,G#5 .5,A5 .5,F5 .5,E5 .5,Eb5 .5,D5 .5, r .5,A5 .5,Bb5 .5,A5 .5,G#5 1,r 1, D5 .5,A5 .5,G#5 .5,A5 .5,C#6 .5,D6 .5,A5 .5,F5 .5, Eb5 .75,D5 .25,C#5 .5,D5 .5,A4 1,r 1",
  SA="r 4, D4 1.5,Eb4 .5,D4 1,A3 1, r 4, Eb4 1.5,F4 .5,G4 1,Bb4 1, A4 3,G#4 .5,A4 .5, D5 2,C#5 1,D5 1, F5 1.5,E5 .5,D5 1,Bb4 1, A4 1,C#5 1,E5 1,G5 1",
  SB="D5 2,A4 .5,D5 .5,F5 1, F5 1,E5 .5,Eb5 .5,D5 2, G5 1.5,F5 .5,Eb5 .5,D5 .5,Bb4 1, C#5 1.5,D5 .5,E5 1,C#5 1, D5 1,F5 1,A5 1.5,G#5 .5, G5 2,Eb5 1,Bb5 1, Bb5 1,A5 .5,G5 .5,D5 1,G5 1, A5 3,r 1",
  SC="G5 .5,r .5,F#5 .25,G5 .25,Bb5 .5,D5 .5,r .5,Eb5 .5,D5 .5, F5 .5,r .5,E5 .25,F5 .25,A5 .5,G#5 .5,A5 .5,D5 1, G5 .5,r .5,F#5 .25,G5 .25,D6 .5,C#6 .5,C6 .5,Bb5 1, A5 .5,G#5 .5,G5 .5,F#5 .5,F5 .5,E5 .5,Eb5 .5,D5 .5, G5 .5,r .5,Bb5 .5,r .5,Eb6 1,D6 1, F5 .5,r .5,Bb5 .5,r .5,D6 1,C6 1, C#6 .5,r .5,A5 .5,r .5,E5 .5,r .5,C#5 .5,r .5, E5 .5,F5 .5,G5 .5,G#5 .5,A5 1,r 1",
  SD="D5 1,Eb5 1,D5 1,A5 1, G#5 1,A5 1,F5 2, Eb5 1,E5 .5,Eb5 .5,G5 1,Bb5 1, A5 1,G5 .5,F5 .5,Eb5 2, D6 1.5,C#6 .5,D6 1,A5 1, Bb5 1.5,A5 .5,G5 1,D5 1, G#5 1,B5 1,D6 1,F6 1, E6 2,C#6 1,A5 1",
  SP="D4 1,F4 1,G#4 1,A4 1, Eb4 1,G4 1,Bb4 1,D5 1, G#4 1,B4 1,D5 1,F5 1, A4 .5,C#5 .5,E5 .5,G5 .5,Bb5 1,A5 1")
CH.update(SI='Dm Dm Dm A', SA='Dm Dm Eb Eb Dm Dm Bb A', SB='Dm Bb Gm A Dm Eb Gm A', SC='Gm Dm Gm Dm Eb Bb A A', SD='Dm Dm Eb Eb Dm Gm G#o A', SP='Dm Eb G#o A')
TRI['G#o'] = ('G#', 'B', 'D')
MIX.update(harpsi=(6, .60, .22, .26, 200), organ=(19, .52, 0, .34, 90), pizz=(45, .55, -.25, .24, 120), bassoon=(70, .55, -.15, .20, 80), mute=(59, .46, .28, .22, 250), celesta=(8, .26, .35, .40, 500))
def compose_severin(form):
    ev = {k: [] for k in MIX}; rng = random.Random(13); bar = 0; add = lambda tr, t, p, d, v: ev[tr].append((t, p, d, v))
    for sec in form:
        ch = CH[sec].split(); t0 = bar * 4; mel, total = line(MEL[sec]); assert abs(total - 4 * len(ch)) < 1e-6, (sec, total)
        for t, p, d in mel:
            a = 102 + (10 if t % 4 == 0 else 5 if t % 2 == 0 else 0); g = d * (.94 if d > .5 else .7); T = t0 + t
            if sec == 'SI': add('harpsi', T, p, g, a); add('celesta', T, p + 12, d, 70)
            if sec == 'SA': [add(k, T, p, d * .97, a - o) for k, o in (('bone', 2), ('horn', 0), ('cello', 6))]; add('tuba', T, p - 12, d, a - 8); (t >= 16 and add('brass', T, p, g, a - 6))
            if sec == 'SB': add('brass', T, p, g, a + 2); add('horn', T, p, g, a); add('horn', T, p - 12, g, a - 6); add('bone', T, p - 12, g, a - 2); add('violin', T, p + 12, d, 92); add('high', T, p + 12, d, 90); (t >= 16 and add('trumpet', T, p, g, a))
            if sec == 'SC': add('harpsi', T, p, g, a + 6); add('pizz', T, p, .3, a); add('mute', T, p, g * .8, a - 8); add('bassoon', T, p - 24, g * .8, a); (t >= 16 and add('celesta', T, p + 12, d, 84))
            if sec == 'SD': add('trumpet', T, p, g, a + 6); add('brass', T, p, g, a + 4); add('horn', T, p - 12, g, a + 2); add('bone', T, p - 12, g, a); add('high', T, p + 12, d, 96); add('violin', T, p, d, 96); add('lead', T, p, g, 82); add('organ', T, p, d, 90)
            if sec == 'SP': [add(k, T, p, d * .96, 86 + int(t * 2)) for k in ('brass', 'horn', 'violin', 'organ')]; add('bone', T, p - 12, d, 96); add('high', T, p + 12, d, 84 + int(t * 2))
        for i, c in enumerate(ch):
            b = t0 + i * 4; tri = [n(x + '4') for x in TRI[c]]; root = n(TRI[c][0] + '2'); root -= 12 if root > n('Bb2') else 0; low = sorted(q - 12 if q > n('F4') else q for q in tri); last = i == len(ch) - 1; D = lambda h, p, v: add('drums', b + h, p, .2, v + rng.randint(-5, 5)); wrong = root + 1
            if sec == 'SI':
                add('organ', b, root + 12, 3.98, 72); add('organ', b, root + 19, 3.98, 64); add('contra', b, root, 3.9, 84); add('bells', b, n(TRI[c][0] + '3'), 3.5, 104); add('timpani', b, root + 12, 1, 96); [add('pizz', b + h, root + 24, .3, 78) for h in (1, 2, 3)]
                if last: [add('timpani', b + 2 + k * .125, root + 12, .12, 56 + k * 4) for k in range(16)]; [D(2 + k * .125, 38, 44 + k * 4) for k in range(16)]; [add('trem', b, q + 12, 3.95, 92) for q in low]
                continue
            # the machine: a limping riff that trips over the half step above home, in guitars and low strings together
            riff = dict(SC=[(0, root), (1.5, root + 7), (2, root + 12), (3.5, wrong)], SP=[(k * .5, root) for k in range(8)]).get(sec, [(0, root), (.5, root), (.75, root), (1.5, wrong), (2, root), (2.5, root + 6), (2.75, root + 7), (3.5, wrong)])
            for k, (h, q) in enumerate(riff):
                d = (riff[k + 1][0] if k + 1 < len(riff) else 4) - h; add('bass', b + h, q, d * .85, 114 if h in (0, 2) else 98); add('contra', b + h, q, d * .8, 104); sec != 'SC' and add('cello', b + h, q + 12, d * .7, 106)
                if sec != 'SC': [add(tr, b + h, x, d * .5, 104 if h in (0, 2) else 88) for tr in ('rhythm', 'rhythm2') for x in (q + 12, q + 19)]
            # short strings, close and nervous
            arp = low + [low[0] + 12]
            if sec != 'SC': [add('marc', b + k * .25, [arp[0], arp[0] + 1, arp[0], arp[1], arp[0], arp[0] + 1, arp[2], arp[1]][k % 8] + (12 if sec == 'SD' else 0), .18, 98 if k % 4 == 0 else 70) for k in range(16)]
            else: [add('pizz', b + h, q, .25, 84) for h in (1, 3) for q in low]; [add('trem', b, q + 12, 3.9, 56 + i * 4) for q in low if i >= 4]
            # men's choir and organ
            if sec in ('SB', 'SD', 'SP') or sec == 'SA' and i >= 4: [add('choir', b, q, 3.95, 92) for q in low]; [add('choir', b, q + 12, 3.95, 70 if sec == 'SA' else 86) for q in low]
            if sec in ('SB', 'SD'): [add('organ', b, q, 3.95, 82) for q in low]; add('organ', b, root, 3.95, 92)
            if sec == 'SD' or sec == 'SA' and i % 2 == 0: [add('hit', b, q, .7, 104) for q in (low[0], low[0] + 12)]
            if sec == 'SB' and i % 4 == 3: [add('harpsi', b + 2 + k * .25, q, .2, 96) for k, q in enumerate([81, 80, 81, 76, 75, 76, 73, 69])]  # the smirk again
            for h in ([0, .75, 2, 3.5] if sec != 'SC' else [0]): add('timpani', b + h, root + (12 if h != 2 else 6 if sec == 'SA' else 7), .5, 102)
            if sec != 'SC':
                for h, v in [(0, 120), (.75, 90), (1.5, 100), (2, 114), (2.75, 92), (3.5, 106)]: add('taiko', b + h, 45 if h in (0, 2) else 52, .5, v)
            if i % 2 == 0: add('bells', b, n(TRI[c][0] + ('3' if sec != 'SC' else '4')), 3, 98 if sec != 'SC' else 76)
            if last: [add('timpani', b + 2 + k * .125, root + 12, .12, 60 + k * 4) for k in range(16)]
            if i == 0 or i == 4 or sec == 'SP': D(0, 49, 110); D(0, 57, 94)
            if sec == 'SC': [D(h, 37, 88) for h in (1, 3)]; D(0, 36, 100); D(2, 36, 90); [D(k * .5, 42, 60) for k in range(8)]; (last and [D(2 + k * .25, 38, 66 + k * 7) for k in range(8)]); continue
            if sec == 'SP': [D(h, 36, 116) for h in range(4)]; [D(k * .25, 38, 58 + i * 13 + (k % 4 == 0) * 12) for k in range(16)]; continue
            # heavy half time: one great backbeat, double kicks under it
            for h in ([0, .5, .75, 1.5, 2.5, 2.75, 3.5] if sec != 'SD' else [k * .25 for k in range(16) if k % 8 != 4]): D(h, 36, 116 if h % 1 == 0 else 100)
            for h in ([2] if sec != 'SD' else [1, 3]): D(h, 40, 122); D(h, 38, 108)
            for k in range(8): D(k * .5, 51 if sec == 'SD' else 42, 84 if k % 2 == 0 else 60)
            if last or i == 3: [D((2 if last else 3) + k * .25, p, 98 + k * 3) for k, p in enumerate([38, 38, 48, 48, 45, 45, 41, 41] if last else [48, 45, 41, 41])]
        bar += len(ch)
    return ev, bar
def render(name, form, loops_from, bpm, up):
    # the looping part is played twice and the second pass kept, so its start already carries the ring of its end
    ev, bars = (compose_menu if name == 'menu' else compose_epic if name == 'boss' else compose_severin if name == 'severin' else compose)(form + form[loops_from:]); once = sum(len(CH[s].split()) for s in form); intro = sum(len(CH[s].split()) for s in form[:loops_from]); spb = 60 / bpm; os.makedirs(WORK, exist_ok=True); rng = random.Random(9)
    def stem(k):
        prog = MIX[k][0]; mf = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=int(60e6 / bpm))); c = 9 if prog < 0 else 0; msgs = [(0, 0, mido.Message('program_change', channel=c, program=16 if prog < 0 else prog)), (0, 0, mido.Message('control_change', channel=c, control=91, value=0)), (0, 0, mido.Message('control_change', channel=c, control=93, value=0))]
        lag = {'choir': -.09, 'strings': -.035, 'high': -.05, 'violin': -.03, 'horn': -.03, 'brass': -.015}.get(k, 0) / spb
        for t, p, d, v in ev[k]:
            p += 0 if prog < 0 else up; a = max(0, int((t + lag) * 480 + rng.randint(-3, 3) * (prog >= 0))); e = a + max(20, int(d * 480)); v = max(1, min(127, v + rng.randint(-4, 4))); msgs += [(a, 2, mido.Message('note_on', channel=c, note=p, velocity=v)), (e, 1, mido.Message('note_off', channel=c, note=p))]
        msgs.sort(key=lambda m: (m[0], m[1])); at = 0
        for t, _, m in msgs: tr.append(m.copy(time=t - at)); at = t
        mid, raw = f'{WORK}/{name}-{k}.mid', f'{WORK}/{name}-{k}.raw'; mf.save(mid); subprocess.run(['fluidsynth', '-ni', '-g', '.5', '-R', '0', '-C', '0', '-r', str(SR), '-O', 'float', '-T', 'raw', '-F', raw, SF, mid], check=True, capture_output=True); return k, np.fromfile(raw, np.float32).reshape(-1, 2).astype(np.float64)
    total = int((once + bars - once + 2) * 4 * spb * SR); dry = np.zeros((total, 2)); wet = np.zeros((total, 2)); low = np.zeros((total, 2))
    with ThreadPoolExecutor(4) as ex:
        for k, x in ex.map(stem, [k for k in MIX if ev[k]]):
            _, g, pan, rv, hp = MIX[k]; x = sosfilt(butter(2, hp, 'hp', fs=SR, output='sos'), x, axis=0); act = np.abs(x).max(1) > 1e-3; x = x / (np.sqrt((x[act] ** 2).mean()) + 1e-9) * .09  # every part starts equally loud, then the mix decides
            if k in ('lead', 'rhythm', 'rhythm2'): x = np.tanh(x * 5) / 5
            m = x.mean(1); x = x * .55 + m[:, None] * .45; x = x * [np.sqrt(1 - pan), np.sqrt(1 + pan)] * g; L = min(total, len(x)); (low if k in ('bass', 'slap') else dry)[:L] += x[:L]; wet[:L] += x[:L] * rv
            if k == 'drums': env = sosfilt(butter(1, 9, fs=SR, output='sos'), np.abs(sosfilt(butter(2, 110, fs=SR, output='sos'), m))); kick = np.zeros(total); kick[:L] = env[:L] / env.max()
    r = np.random.default_rng(2); T = int(1.7 * SR); ir = r.normal(size=(T, 2)) * np.exp(-np.arange(T) / SR * 4.2)[:, None]; ir[:int(.012 * SR)] = 0; ir = sosfilt(butter(2, [250, 6500], 'bp', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); hall = np.stack([fftconvolve(wet[:, c], ir[:, c])[:total] for c in (0, 1)], 1)
    y = dry + hall * .9 + low * (1 - .45 * kick)[:, None]  # the bass ducks a little under each kick
    y += sosfilt(butter(2, 5200, 'hp', fs=SR, output='sos'), y, axis=0) * .35; lv = np.sqrt(sosfilt(butter(1, 3, fs=SR, output='sos'), (y ** 2).mean(1)).clip(1e-9)); y *= (np.minimum(1, (.17 / lv.clip(.05))) ** .35)[:, None]; y = np.tanh(y / np.abs(y).max() * 1.35); y *= .84 / np.abs(y).max()
    b = lambda q: int(round(q * 4 * spb * SR)); loop = bars - once; tail = int(.5 * SR); xf = int(.02 * SR); A, B = b(intro), b(once)
    # file: intro + second pass of the loop + a little of its start again
    head = y[:A].copy(); body = y[B:B + b(loop)].copy(); f = np.linspace(0, 1, xf)[:, None]; pre = y[B - xf:B]
    for q in (head, body):
        if len(q): q[-xf:] = q[-xf:] * (1 - f) + pre * f
    out = np.concatenate([head, body, body[:tail]]); wav, mp3 = f'{WORK}/{name}.wav', f'{WORK}/{name}.mp3'; from scipy.io import wavfile; wavfile.write(wav, SR, (out * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-b:a', '112k', mp3], check=True)
    st = out; seam = np.abs(st[len(head) + len(body)] - st[len(head) + len(body) - 1]).max(); print(name, 'length', round(len(out) / SR, 1), 's, loudness', round(20 * np.log10(np.sqrt((out ** 2).mean())), 1), 'dB, loop', round(len(head) / SR, 2), 'to', round((len(head) + len(body)) / SR, 2), 'join step', round(float(seam), 4), os.path.getsize(mp3) // 1024, 'KB')
    return dict(loop=[len(head) / SR, (len(head) + len(body)) / SR], data=base64.b64encode(open(mp3, 'rb').read()).decode())
if __name__ == '__main__':
    import json  # python music.py <soundfont> <work folder> [battle final boss severin victory menu]: no names means all of them
    FORMS = dict(battle=(['I', 'A', 'A2', 'B', 'C', 'P'], 1, 156, 0), final=(['A2', 'C', 'B', 'P'], 0, 172, 2), victory=(['V', 'W'], 1, 132, 0), severin=(['SI', 'SA', 'SB', 'SC', 'SD', 'SP'], 1, 146, 0), boss=(['EI', 'EA', 'EA2', 'EB', 'EC', 'EP'], 1, 152, 0), menu=(['MI', 'MA', 'MB', 'MF', 'MD'], 1, 126, 0)); names = sys.argv[3:] or list(FORMS)
    for k in names: open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../site/parts/music-{k}.js'), 'w').write('// Made by tools/music.py.\nexport default ' + json.dumps(render(k, *FORMS[k])) + ';\n')  # one file for each track
