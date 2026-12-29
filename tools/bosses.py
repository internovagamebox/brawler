"""Sculpts the World Tour's bosses, one file each in site/parts/ [owner, Dec 28, 2026: named, awesome, each a different build].
Built like the heroes (sculpt.py), then every bone is made thicker or slimmer, so a bruiser and a sumo share the game's skeleton and moves. Run: python tools/bosses.py [zuma freya oyama orbit vento trueno nefra sterling]"""
import base64, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import sculpt as S
from sculpt import *

class Boss(S.Hero):
    """grow: bone -> (across the bone, front to back, along it). wide: how far the shoulders move out. """
    def __init__(s, name, fem, grow, wide=0., hipw=0., sink=(0, 0, 0), rise=0.): super().__init__(name, fem); s.rise = rise; s.grow, s.wide, s.hipw, s.sink = grow, wide, hipw, V(*sink)
    def near(s, v, names, idx, bones):  # wide trousers: each leg follows its own bones only
        W = super().near(v, names, idx, bones)
        if s.name == 'vento':
            for b in bones:
                if b in ('thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'): W[:, idx[b]] *= np.where((v[:, 1] < .80) & (v[:, 0] * (1 if b[2] == 'L' else -1) < 0), 1e-9, 1)
        return W
    def build(s):
        k, d = super().build(); names = [b[0] for b in d['bones']]; old = {b[0]: V(*b[2:]) for b in d['bones']}; par = {b[0]: b[1] for b in d['bones']}; M, new = {}, {}
        own = lambda n: s.grow.get(n) or s.grow.get(n[:2]) if n[:2] in ('ua', 'fa', 'ha', 'th', 'sh', 'ft') else s.grow.get(n)
        for n in names:
            g = own(n); q = par[n]
            if g and n == 'neck': M[n] = np.diag([g[0], g[2], g[1]])
            elif g and n in END:
                y = END[n] - old[n]; y = y / np.linalg.norm(y); z = V(0, 0, 1) - y * y[2]; z = z / np.linalg.norm(z) if np.linalg.norm(z) > .2 else V(1, 0, 0); x = np.cross(y, z); B = np.column_stack([x, z, y]); M[n] = B @ np.diag(g) @ B.T
            else: M[n] = M[q] if q and n not in ('neck', 'head') else np.eye(3)  # hair and cloth keep to what they hang from
            new[n] = old[n].copy() if not q else new[q] + (M[q] @ (old[n] - old[q]) if n[:2] not in ('ua', 'th') and n not in ('neck', 'head', 'chest', 'spine') else old[n] - old[q])
            if n in ('neck', 'head'): new[n] = new[n] + s.sink * (.6 if n == 'neck' else .4)
            if not q: new[n] = new[n] + V(0, s.rise, 0)  # longer legs: the whole body stands higher
            if n[:2] == 'ua': new[n] = new[n] + V(s.wide if n[-1] == 'L' else -s.wide, 0, 0)
            if n[:2] == 'th': new[n] = new[n] + V(s.hipw if n[-1] == 'L' else -s.hipw, 0, 0)
        un = lambda t, ty, w: np.frombuffer(base64.b64decode(t), ty).reshape(-1, w).astype(float)
        p, nr, bi, bw = un(d['p'], '<i2', 3) / 12000, un(d['n'], 'i1', 3) / 127, un(d['bi'], 'u1', 4).astype(int), un(d['bw'], 'u1', 4) / 255; P, N = np.zeros_like(p), np.zeros_like(p)
        A = np.stack([M[n] for n in names]); I = np.stack([np.linalg.inv(M[n]).T for n in names]); O = np.stack([old[n] for n in names]); W = np.stack([new[n] for n in names])
        for j in range(4): b = bi[:, j]; w = bw[:, j:j + 1]; P += w * (np.einsum('nij,nj->ni', A[b], p - O[b]) + W[b]); N += w * np.einsum('nij,nj->ni', I[b], nr)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; b64 = lambda a, ty: base64.b64encode(np.ascontiguousarray(a).astype(ty).tobytes()).decode()
        d['p'] = b64(np.round(P * 12000), '<i2'); d['n'] = b64(np.round(N * 127), 'i1'); d['bones'] = [[n, par[n], *np.round(new[n], 4).tolist()] for n in names]; return k, d

def base(h, face=True, trousers=None, boots=True, glove='leather', looseness=1., cloth=1900):
    F = h.fem
    if face: plain_head(F)(h)
    h.add('skin', lambda p: neck(p, F), (-.08, 1.39, -.1), (.08, 1.64, .07), 200, ['neck', 'head', 'chest'], .007)
    f = trousers or (lambda p: smax(leg(p, 0, looseness), p[:, 1] - 1.0, .01)); h.add('cloth', f, (-.34, .14, -.20), (.34, 1.04, .22), cloth, LEG, .007)
    if boots: h.add('leather', boot, (-.24, -.02, -.13), (.24, .36, .23), 800, ['shL', 'ftL', 'shR', 'ftR'], .006); h.add('sole', lambda p: np.maximum(boot(p, .009), p[:, 1] - .026), (-.24, -.02, -.14), (.24, .05, .24), 260, ['ftL', 'ftR'], .006)
    h.add(glove, hand, (-.72, .82, -.09), (.72, 1.1, .09), 1500, ['haL', 'haR'], .0045); return f
def spike(h, slot, bone, a, d, r, l, sides=7):  # a cone: from a, along d
    a, d = V(*a), V(*d); d = d / np.linalg.norm(d); h.lock(slot, bone, [tuple(a), tuple(a + d * l * .5), tuple(a + d * l)], r, r, ('v', 0, 0, 1) if abs(d[2]) < .8 else ('v', 0, 1, 0), 5, sides, lambda t: 1 - .93 * t, raw=True)
def armplate(h, slot, e, a, b, sweep=None, tris=500, side=0, upper=False):  # a plate round the arm, a to b along it. sweep: only the outer part of the turn
    F = h.fem; o, L = (SH, .285) if upper else (EL, .255)
    def f(p):
        q = mir(p); t = ((q - o) @ D) / L; d = smax(arm(p, F, e(t) if callable(e) else e), np.maximum(a - t, t - b) * L, .006)
        if sweep is not None: d = smax(d, sweep - (q - o) @ V(.714, .70, 0), .005)
        return np.maximum(d, -p[:, 0] * side + .1) if side else d
    h.add(slot, f, (-.66, .86, -.18), (.66, 1.58, .18), tris, (['uaL', 'uaR'] if upper else ['faL', 'faR']), .006); return f

# ---------- Zuma, Nigeria: the big bruiser. Bare arms like trees, iron gauntlets, a champion's belt ----------
def zuma():
    h = Boss('zuma', False, dict(ua=(1.72, 1.72, 1.), fa=(1.60, 1.60, 1.), ha=(1.55, 1.55, 1.30), chest=(1.42, 1.34, 1.), spine=(1.36, 1.24, 1.), hips=(1.24, 1.20, 1.), th=(1.34, 1.34, 1.), sh=(1.26, 1.26, 1.), ft=(1.20, 1.15, 1.), neck=(1.75, 1.6, 1.)), .085, .030, (0, -.050, .030)); F = False
    base(h, looseness=1.2)
    def body(p):  # carved muscle
        q = mir(p); x, y = q[:, 0], p[:, 1]; d = torso(p, F, .002); d = su(.022, d, ell(q, V(.078, 1.352, .062), (.088, .062, .048)), ell(q, V(.150, 1.24, -.035), (.050, .13, .062)), cone(q, V(.030, 1.555, -.030), V(.185, 1.440, -.02), .040, .052), cone(q, V(0, 1.47, -.03), V(0, 1.56, -.02), .062, .050))
        for i, yy in enumerate((1.225, 1.170, 1.115)): d = su(.014, d, ell(q, V(.034, yy, .070 - i * .003), (.033, .027, .028)))
        front = p[:, 2] > 0; d = d + front * (.007 * np.exp(-(x / .010) ** 2) * (y < 1.40) + .006 * np.exp(-((x - .075) / .012) ** 2) * (y < 1.27)); return smax(smax(d, .97 - y, .01), y - 1.60, .012)
    h.add('skin', body, (-.30, .9, -.22), (.30, 1.64, .24), 3000, TOR + ['neck'], .0055)
    I = lambda pts, w=.0052, both=True: h.ink('skin', body, pts, w, TOR, both)
    I([(.012, 1.300, .16), (.060, 1.288, .16), (.120, 1.300, .14), (.160, 1.335, .10)], .0068); I([(0, 1.395, .15), (.001, 1.33, .16), (0, 1.29, .16)], .005, False); I([(0, 1.25, .16), (.002, 1.16, .16), (0, 1.07, .15)], .0045, False)
    for y in (1.198, 1.143): I([(.012, y, .16), (.040, y - .004, .16), (.066, y + .006, .14)], .004)
    I([(.10, 1.27, .13), (.085, 1.18, .13), (.092, 1.09, .12)], .0045); I([(.165, 1.27, .08), (.140, 1.235, .10), (.112, 1.225, .12)], .004); I([(.170, 1.235, .07), (.145, 1.20, .09), (.118, 1.19, .11)], .004); I([(0, 1.44, -.2), (.002, 1.25, -.2), (0, 1.05, -.2)], .005, False); I([(.03, 1.42, -.2), (.10, 1.36, -.2), (.13, 1.25, -.18)], .005)
    A = lambda p: smax(arm(p, F), .130 - np.abs(p[:, 0]), .01); h.add('skin', A, (-.62, .97, -.12), (.62, 1.52, .12), 1500, ARM, .0055); arm_pens(h, 'skin', A, True)
    # gauntlets: heavy iron that flares to the elbow, gold bands, studs on the knuckles
    armplate(h, 'metal', lambda t: .020 + .020 * np.clip(.9 - t, 0, 1), .10, 1.02, tris=900); armplate(h, 'gold', .046, .10, .20, tris=300); armplate(h, 'gold', .033, .86, .98, tris=300); armplate(h, 'c1', .038, .46, .60, tris=300)
    h.add('metal', lambda p: smax(hand(p, 1.) - .009, ((mir(p) - WR) @ D) - .082, .006), (-.72, .82, -.10), (.72, 1.12, .10), 700, ['haL', 'haR'], .006)
    for s, b in ((1, 'haL'), (-1, 'haR')):
        for z in (-.032, -.010, .012, .034): c = WR + .088 * D + V(.714, .70, 0) * .034; spike(h, 'gold', b, (s * c[0], c[1], z), (s * (.9), -.05, 0), .012, .036)
    # one great shoulder: three gold-edged iron plates and horns
    def plates(p, g=0., only=None):
        q = (p - SH - V(.030, .034, 0)) @ rot(0, 0, -.58); d = None
        for i in range(3):
            if only is not None and i != only: continue
            o = ell(q, V(.010 + i * .030, -.010 - i * .046, 0), (.122 - i * .010, .086, .122 - i * .008)); s = np.maximum(np.abs(o + .006 - g) - .009, -.022 - i * .046 - q[:, 1] - .012 - g); d = s if d is None else np.minimum(d, s)
        return d
    h.add('metal', plates, (.05, 1.20, -.17), (.44, 1.60, .17), 1500, ['uaL'], .0055)
    for i in range(3): h.add('gold', lambda p, i=i: np.maximum(plates(p, .005, i), np.abs(((p - SH - V(.030, .034, 0)) @ rot(0, 0, -.58))[:, 1] + .030 + i * .046) - .008), (.05, 1.16, -.18), (.45, 1.58, .18), 340, ['uaL'], .006, False)
    for z, l in ((-.072, .085), (0, .125), (.072, .085)): spike(h, 'gold', 'uaL', (.262 + abs(z) * .15, 1.488, z), (.72, .70, z * 7), .028, l * 1.15)
    n = V(.80, .60, 0); n = n / np.linalg.norm(n)
    for sgn in (1,): h.add('strap', lambda p: smax(smax(body(p) - .019, slab(p, V(.02, 1.27, 0), V(-.66, .75, 0), .024), .006), 1.02 - p[:, 1], .01), (-.30, .95, -.22), (.30, 1.52, .24), 620, TOR, .0055)
    h.add('gold', lambda p: np.maximum(ell(p, V(0, 1.300, .100), (.046, .046, .036)), -9), (-.06, 1.23, .05), (.06, 1.36, .19), 220, ['chest'], .004); h.add('c1', lambda p: ell(p, V(0, 1.300, .130), (.028, .028, .012)), (-.04, 1.25, .10), (.04, 1.35, .20), 130, ['chest'], .004)
    armband(h, .60, .74, 'gold', .010, 260, side=-1); armband(h, .64, .70, 'c1', .016, 200, side=-1)
    # the champion's belt
    belt(h, 1.012, .046, 'strap', e=.026, tris=460); h.add('gold', lambda p: smax(ell(p, V(0, 1.012, .118), (.098, .074, .044)), -.0 - p[:, 2] + .10, .006), (-.12, .92, .08), (.12, 1.10, .18), 460, ['hips'], .0045); h.add('c1', lambda p: ell(p, V(0, 1.012, .156), (.050, .040, .014)), (-.07, .95, .13), (.07, 1.07, .19), 180, ['hips'], .004)
    h.add('gold', lambda p: smax(cone(mir(p), V(.0, 1.030, .172), V(.030, 1.010, .172), .010, .006), -p[:, 2], .01), (-.05, .98, .15), (.05, 1.06, .19), 90, ['hips'], .004, False)
    for s in (1, -1): h.add('gold', lambda p, s=s: ell(p, V(s * .128, 1.012, .086), (.036, .040, .036)), (min(s * .08, s * .18), .96, .03), (max(s * .08, s * .18), 1.07, .14), 160, ['hips'], .005)
    for i, (x, z, o, w) in enumerate([(.150, .02, (1, 0, .15), .088), (-.150, .02, (-1, 0, .15), .088), (.078, -.115, (.3, 0, -1), .082), (-.078, -.115, (-.3, 0, -1), .082)]): tail(h, 'st%d' % i, x, z, o, w, .42, 'c1', 'c2', 1.0)
    h.add('metal', lambda p: smax(ell(mir(p), V(.122, .530, .034), (.098, .098, .110)) - .006 * np.exp(-((mir(p)[:, 0] - .122) / .010) ** 2), .030 - p[:, 2], .006), (-.28, .40, .0), (.28, .66, .20), 520, ['thL', 'shL', 'thR', 'shR'], .0055); h.add('gold', lambda p: np.maximum(np.maximum(ell(mir(p), V(.122, .530, .034), (.104, .104, .116)), np.abs(p[:, 1] - .530) - .012), .032 - p[:, 2]), (-.28, .48, .0), (.28, .58, .20), 260, ['thL', 'shL', 'thR', 'shR'], .005)
    h.add('metal', lambda p: np.maximum(smax(boot(p, .013), np.maximum(.10 - p[:, 1], p[:, 1] - .285), .008), -.02 - p[:, 2]), (-.25, .08, -.04), (.25, .32, .17), 460, ['shL', 'shR'], .006); bootband(h, .275, .013, 'gold', .020)
    beard(False)(h); L = h.lock  # a broad beard and a crest of short thick hair
    f = scalp(h, .003, 1.728, 1.60, 1.655)
    for i, t in enumerate(np.linspace(-.42, 1.25, 8)): y, z = 1.672 + np.cos(t) * .098, -.012 - np.sin(t) * .102; L('hair', 'head', [(0, y - .01, z), (0, y + np.cos(t) * .045 + .012, z - np.sin(t) * .035 + .012), (0, y + np.cos(t) * .075 + .014, z - np.sin(t) * .065 - .012)], .034, .024, ('v', 1, 0, 0), 5, 6, lambda q: 1 - .55 * q ** 2)
    for s in (1, -1): h.add('gold', lambda p, s=s: np.hypot(np.hypot(p[:, 1] - 1.594, p[:, 2] + .012) - .014, p[:, 0] - s * .104) - .0042, (min(s * .09, s * .12), 1.56, -.04), (max(s * .09, s * .12), 1.63, .02), 90, ['head'], .003, False)
    return h

# ---------- Freya Storm, Iceland: the athlete. Quick, long braid, a fur mantle, knees of steel ----------
def freya():
    h = Boss('freya', True, dict(ua=(1.14, 1.14, 1.), fa=(1.10, 1.10, 1.), chest=(1.08, 1.04, 1.), spine=(.93, .96, 1.), hips=(.98, .98, 1.), th=(.90, .92, 1.), sh=(.88, .92, 1.), neck=(1.05, 1.05, 1.)), .012, .0); F = True
    base(h, trousers=lambda p: smax(leg(p, -.004, 0.), p[:, 1] - 1.0, .01)); f = vest(h, 'c1', low=.95); body_pens(h, 'c1', f, low=False)
    A = lambda p: smax(arm(p, F), .150 - np.abs(p[:, 0]), .01); h.add('skin', A, (-.62, .97, -.1), (.62, 1.52, .1), 1000, ARM, .006); arm_pens(h, 'skin', A, True)
    # a steel breastplate over the blue suit, with a gold ridge
    pl = lambda p: smax(torso(p, F, .017) - .007 * np.exp(-(p[:, 0] / .016) ** 2) * (p[:, 2] > 0), np.maximum(np.maximum(1.155 - p[:, 1] + np.abs(p[:, 0]) * .42 - .04, p[:, 1] - 1.415), np.hypot(np.abs(p[:, 0]) - .02, (p[:, 1] - 1.30) * .55) - .118), .010); h.add('metal', pl, LO, HI, 1100, TOR, .0055)
    h.add('gold', lambda p: np.maximum(smax(torso(p, F, .024), np.abs(1.127 - p[:, 1] + np.abs(p[:, 0]) * .42) - .010, .005), np.abs(p[:, 0]) - .112), LO, HI, 420, TOR, .0055)
    h.add('c2', lambda p: smax(torso(p, F, .028), np.abs(p[:, 0]) + np.abs(p[:, 1] - 1.250) * .8 - .026, .004) + (p[:, 2] < 0) * 1., (-.06, 1.18, .05), (.06, 1.32, .18), 160, ['chest'], .004)
    def fur(p):  # the mantle: thick white fur round the shoulders, open at the throat
        q = mir(p); a = np.arctan2(q[:, 0], p[:, 2]); d = su(.03, cone(q, V(.055, 1.462, .072), V(.135, 1.470, .015), .036, .046), cone(q, V(.135, 1.470, .015), V(.085, 1.500, -.092), .046, .050), cone(q, V(.085, 1.500, -.092), V(0, 1.505, -.108), .050, .052)); return d - .010 * np.abs(np.sin(a * 11 + p[:, 1] * 60)) * np.abs(np.sin(p[:, 1] * 95 + a * 5))
    h.add('cream', fur, (-.24, 1.38, -.20), (.24, 1.60, .15), 1700, ['chest'], .0055)
    for i, (x, z, a) in enumerate([(.175, .035, 1.2), (.185, -.03, 1.6), (.14, -.10, 2.4), (.05, -.14, 2.9), (-.05, -.14, 3.4), (-.14, -.10, 3.9), (-.185, -.03, 4.7), (-.175, .035, 5.1), (.11, .085, .7), (-.11, .085, 5.6)]): h.lock('cream', 'chest', [(x * .9, 1.475, z * .9), (x * 1.12, 1.455, z * 1.12), (x * 1.18, 1.385, z * 1.2)], .034, .017, ('v', np.sin(a), .2, np.cos(a)), 5, 5, raw=True)
    h.add('gold', lambda p: np.minimum(ell(mir(p), V(.060, 1.432, .108), (.024, .024, .014)), cone(p, V(-.05, 1.428, .114), V(.05, 1.428, .114), .006, .006)), (-.10, 1.39, .08), (.10, 1.47, .14), 180, ['chest'], .004)
    cape = h.chain('sc0', 'chest', [(0, 1.44, -.130), (0, 1.26, -.150), (0, 1.06, -.165), (0, .86, -.175), (0, .68, -.180)]); h.lock('c2', cape, [(0, 1.47, -.110), (0, 1.32, -.155), (0, 1.02, -.168), (0, .60, -.185)], .118, .010, ('v', 0, .1, -1), 13, 8, lambda t: (.92 + .42 * t) * (1 if t < .95 else .86), raw=True)
    # arms: steel and leather to the elbow, a blue band above
    bracer(h, .12, .98, 'leather', .009, 420); armplate(h, 'metal', .017, .20, .88, .004, 480); bracer(h, .82, .92, 'gold', .018, 220); bracer(h, .14, .22, 'gold', .018, 220); armband(h, .52, .66, 'c2', .008)
    belt(h, 1.012, .032, 'strap', e=.019, tris=360); h.add('gold', lambda p: ell(p, V(0, 1.012, .112), (.040, .036, .016)), (-.06, .96, .09), (.06, 1.06, .15), 160, ['hips'], .0045)
    for i, (x, z, o, w) in enumerate([(.140, .015, (1, 0, .2), .070), (-.140, .015, (-1, 0, .2), .070)]): tail(h, 'st%d' % i, x, z, o, w, .26, 'c1', 'gold', 1.0)
    # knees of steel: a ridged plate with a point, for the flying knee
    kn = lambda e: lambda p: smax(ell(mir(p), V(.122, .535, .036), (.076 + e, .092 + e, .088 + e)) - .010 * np.exp(-((mir(p)[:, 0] - .122) / .012) ** 2), .034 - p[:, 2], .005)
    h.add('metal', kn(0), (-.28, .40, .0), (.28, .66, .20), 520, ['thL', 'shL', 'thR', 'shR'], .005); h.add('gold', lambda p: np.maximum(kn(.005)(p), np.abs(np.hypot(mir(p)[:, 0] - .122, (p[:, 1] - .535) * .85) - .060) - .006), (-.28, .40, .0), (.28, .66, .20), 420, ['thL', 'shL', 'thR', 'shR'], .0048, False)
    for s, b in ((1, 'shL'), (-1, 'shR')): spike(h, 'metal', b, (s * .122, .555, .118), (0, .45, 1), .020, .060)
    h.add('metal', lambda p: np.maximum(smax(boot(p, .010), np.maximum(.075 - p[:, 1], p[:, 1] - .215), .008), -.01 - p[:, 2]), (-.25, .06, -.04), (.25, .24, .17), 460, ['shL', 'shR'], .006)
    def cuff(p): q = mir(p); a = np.arctan2(q[:, 0] - .139, p[:, 2] + .012); return np.hypot(np.hypot(q[:, 0] - .139, p[:, 2] + .012) - .072, (p[:, 1] - .262) * .72) - .027 - .008 * np.abs(np.sin(a * 6)) * np.abs(np.sin(p[:, 1] * 85 + a * 3))
    h.add('cream', cuff, (-.27, .19, -.15), (.27, .33, .13), 900, ['shL', 'shR'], .006)
    # platinum hair swept off the face, one long braid with gold rings, a steel circlet
    cap(h, .013, 1.722, 1.60, tris=900)
    for s in (1, -1):
        for a, b, c, w in [((.012, 1.768, .070), (.050, 1.810, .060), (.080, 1.745, -.070), .036), ((.045, 1.758, .066), (.092, 1.770, .035), (.080, 1.690, -.085), .034), ((.072, 1.735, .052), (.108, 1.715, .010), (.070, 1.640, -.095), .030)]: h.lock('hair', 'head', [(s * a[0], *a[1:]), (s * b[0], *b[1:]), (s * c[0], *c[1:])], w, .015)
        h.lock('hair', 'head', [(s * .068, 1.742, .058), (s * .108, 1.680, .080), (s * .094, 1.560, .076)], .017, .009); h.lock('hair', 'head', [(s * .02, 1.785, .01), (s * .06, 1.79, -.07), (s * .03, 1.72, -.135)], .042, .018)
    h.lock('hair', 'head', [(.020, 1.770, .066), (.052, 1.805, .120), (.072, 1.700, .112)], .020, .010)
    def band(p): q = hp(p); d = ell(q, V(0, 1.676, -.014), (.105, .116, .119)); return smax(d, slab(q, V(0, 1.718, .06), V(0, 1, -.22), .0085), .004) * HS
    h.add('metal', band, (-.17, 1.62, -.19), (.17, 1.86, .17), 420, ['head'], .005, False); h.add('c2', lambda p: ell(hp(p), V(0, 1.722, .106), (.015, .019, .010)) * HS, (-.04, 1.70, .08), (.04, 1.79, .16), 110, ['head'], .004, False)
    for s in (1, -1):
        for i, (dy, l) in enumerate(((.045, .125), (.010, .105), (-.022, .080))): h.lock('metal', 'head', [(s * .106, 1.700 + dy * .3, -.010), (s * .128, 1.715 + dy, -.050), (s * .122, 1.728 + dy * 1.9, -.030 - l)], .020, .008, ('v', s, 0, 0), 6, 6, lambda t: 1 - .85 * t ** 1.5)
    pts = [(0, 1.735, -.135), (0, 1.58, -.225), (0, 1.40, -.250), (0, 1.20, -.245), (0, 1.00, -.262), (0, .82, -.262)]; ch = h.chain('br', 'head', pts)
    def braid(p):
        d = None
        for i in range(15):
            t = i / 14; c = V(0, 1.70 - t * .80, np.interp(t, [0, .2, .4, 1], [-.180, -.245, -.270, -.262])); r = .048 * (1 - .40 * t)
            for s in (1, -1): q = ell((p - c - V(s * r * .42, -s * .013, 0)) @ rot(0, 0, s * .75), V(0, 0, 0), (r * .94, r * .62, r * .74)); d = q if d is None else smin(d, q, .004)
        return d
    h.add('hair', braid, (-.08, .84, -.33), (.08, 1.77, -.12), 1700, ch, .0052, False)
    for y, z, r in ((1.56, -.244, .047), (1.26, -.267, .041), (.915, -.262, .033)): h.add('gold', lambda p, y=y, z=z, r=r: np.maximum(np.hypot(p[:, 0], p[:, 2] - z) - r, np.abs(p[:, 1] - y) - .014), (-.07, y - .03, z - .07), (.07, y + .03, z + .07), 120, ch, .005, False)
    h.lock('hair', ch[-1], [(0, .90, -.264), (0, .82, -.272), (0, .70, -.250)], .036, .026, ('v', 0, 0, -1), 5, 6, raw=True); return h

# ---------- Oyama, Japan: the samurai in black armour [owner's picture: horned helmet, purple mask, laced plates, a rope belt] ----------
def oyama():  # [owner, Dec 29, 2026: taller, "a muscular but athletic frame, like modern Street Fighter characters": the big belly went]
    h = Boss('oyama', False, dict(ua=(1.56, 1.56, 1.), fa=(1.42, 1.42, 1.), ha=(1.34, 1.34, 1.14), chest=(1.36, 1.24, 1.), spine=(1.12, 1.08, 1.), hips=(1.06, 1.04, 1.), th=(1.24, 1.22, 1.10), sh=(1.16, 1.16, 1.10), ft=(1.18, 1.12, 1.), neck=(1.62, 1.5, 1.)), .092, .022, (0, -.040, .020), .085); F = False
    def legs(p):  # strong thighs under close-cut cloth
        q = mir(p); d = leg(p, .0, 0.); d = su(.03, d, ell(q, V(.122, .720, .040), (.056, .150, .054)), ell(q, V(.085, .620, .032), (.038, .062, .044)), ell(q, V(.150, .700, .0), (.042, .150, .058)), ell(q, V(.100, .74, -.050), (.056, .14, .048))); return smax(smax(d + .030 * np.clip((.56 - p[:, 1]) / .10, 0, 1), p[:, 1] - 1.0, .01), .44 - p[:, 1], .01)
    base(h, trousers=legs)
    def body(p):  # the V: great shoulders and chest, wide back, six ridges, a narrow waist
        q = mir(p); d = torso(p, F, .0)
        d = su(.018, d, ell(q, V(.082, 1.350, .064), (.092, .066, .050)), cone(q, V(.156, 1.325, -.044), V(.098, 1.130, -.028), .062, .028), cone(q, V(.026, 1.560, -.030), V(.186, 1.440, -.018), .038, .052), cone(q, V(.100, 1.36, -.085), V(.050, 1.20, -.078), .046, .028))
        for yy in (1.232, 1.178, 1.124): d = su(.012, d, ell(q, V(.034, yy, .068), (.034, .026, .030)))
        return su(.012, d, ell(q, V(.092, 1.09, .046), (.026, .070, .034)))
    B, HB = (-.32, .86, -.24), (.32, 1.64, .26); pec = lambda p: 1.292 - .30 * np.clip(.030 - np.abs(p[:, 0]), 0, 1) + .55 * np.clip(np.abs(p[:, 0]) - .115, 0, 1); hole = lambda p: -cone(mir(p), SH + V(.012, -.005, 0), SH + V(.09, -.03, 0), .070, .084)
    h.add('cloth', lambda p: smax(smax(body(p), 1.36 - p[:, 1], .01), p[:, 1] - 1.60, .012), B, HB, 700, ['chest', 'neck', 'spine'], .006)
    # [owner: "fully covered in his armour"] a throat guard of three lapped rings, up under the mask
    def gorget(p): u = ((p[:, 1] - 1.425) / .045) % 1; return smax(neck(p, F) - .022 - .010 * (1 - u) - .10 * np.clip(1.47 - p[:, 1], 0, 1), np.maximum(1.425 - p[:, 1], p[:, 1] - 1.560), .005)
    h.add('metal', gorget, (-.16, 1.40, -.17), (.16, 1.60, .15), 900, ['neck', 'chest'], .0050)
    # the belly plates: narrow laced rows that follow the muscle, each lapping the one below
    def row(p): u = ((p[:, 1] - .955) / .056) % 1; return body(p) - .008 - .013 * (1 - u) + .006 * np.exp(-(p[:, 0] / .009) ** 2) * (p[:, 2] > 0)
    low = lambda p: np.maximum(.950 - p[:, 1], p[:, 1] - pec(p) - .012); h.add('metal', lambda p: smax(row(p), low(p), .006), B, HB, 3000, TOR, .0048)
    for i in range(1, 6): y = .955 + i * .056 - .002; h.ink('metal', lambda p: smax(row(p), low(p), .006), [(np.sin(a) * .20, y, np.cos(a) * .19) for a in np.linspace(-1.3, 1.3, 13)], .0046, TOR, False)
    def ties(p):
        a = np.arctan2(p[:, 0], p[:, 2]); u = ((p[:, 1] - .955) / .056) % 1; k = a / .40 - .5; return np.maximum(np.maximum(np.abs(row(p)) - .0060, np.abs(u - .52) * .056 - .0125), np.maximum(np.abs(np.abs(k - np.round(k)) * .40 * .15 - .0085) - .0040, np.maximum(low(p) + .010, .50 - np.abs(a))))  # none over the six ridges, so the muscle reads
    h.add('gold', ties, B, HB, 900, TOR, .0040, False)
    # the chest: one lacquered plate beaten to the shape of the muscle, a gold edge all round
    throat = lambda p: .096 - np.hypot(p[:, 0], (p[:, 2] + .012) * .92) - .9 * np.clip(1.44 - p[:, 1], 0, 1)  # cut round the neck, and up over the shoulders
    edge = lambda p: np.maximum(np.maximum(pec(p) - p[:, 1], throat(p)), np.maximum(hole(p), p[:, 1] - 1.530)); plate = lambda p: smax(body(p) - .020 + .006 * np.exp(-(p[:, 0] / .012) ** 2) * (p[:, 2] > 0) - .012 * np.exp(-((np.abs(p[:, 0]) - .085) / .050) ** 2 - ((p[:, 1] - 1.345) / .045) ** 2) * (p[:, 2] > 0), edge(p), .008); h.add('metal', plate, B, HB, 2200, TOR, .0050)
    h.add('gold', lambda p: np.maximum(np.abs(body(p) - .022) - .0065, np.abs(edge(p) + .006) - .0062), B, HB, 1300, TOR, .0048, False)
    h.ink('metal', plate, [(.018, 1.418, .2), (.075, 1.424, .2), (.140, 1.440, .15)], .0052, TOR); h.ink('metal', plate, [(0, 1.415, .2), (0, 1.375, .2), (0, 1.33, .2)], .0056, TOR, False); h.ink('metal', plate, [(0, 1.44, -.2), (.002, 1.36, -.2), (0, 1.30, -.2)], .0050, TOR, False)
    h.add('gold', lambda p: ell(p, V(0, 1.290, .124), (.032, .032, .020)), (-.06, 1.24, .08), (.06, 1.34, .18), 200, ['chest'], .0042); h.add('c2', lambda p: ell(p, V(0, 1.290, .140), (.021, .021, .011)), (-.04, 1.25, .10), (.04, 1.33, .18), 130, ['chest'], .004)
    # the rope: two thick turns, knotted in front, its ends hanging
    def rope(y, X, Z):
        def f(p): a = np.arctan2(p[:, 0] / X, p[:, 2] / Z); r = (np.hypot(p[:, 0] / X, p[:, 2] / Z) - 1) * (X + Z) / 2; v = p[:, 1] - y - .008 * np.cos(a); t = np.arctan2(v, r); return np.hypot(r, v) - .024 - .0068 * np.abs(np.cos(1.5 * t + a * 10)) + .003
        return f
    for y, X_, Z_ in ((1.018, .152, .118), (.972, .156, .122)): h.add('cream', rope(y, X_, Z_), (-.24, .91, -.20), (.24, 1.08, .20), 1400, ['hips', 'spine'], .0050, False)
    h.add('cream', lambda p: su(.010, ell(p, V(0, .996, .162), (.040, .042, .030)), ell(mir(p), V(.056, 1.014, .150), (.036, .026, .024))), (-.12, .92, .09), (.12, 1.07, .22), 620, ['hips'], .0048, False)
    for i, s in enumerate((1, -1)): ch = h.chain('kb%d' % i, 'hips', [(s * .024, .97, .172), (s * .036, .83, .206), (s * .044, .70, .226)]); h.lock('cream', ch, [(s * .016, .985, .172), (s * .036, .85, .212), (s * .050, .65, .234)], .019, .018, ('v', 0, 0, 1), 9, 7, lambda t: 1 + .10 * np.sin(t * 40) + (.45 if t > .90 else 0), raw=True)
    # thigh plates: lapped rows round each leg
    def cuisse(p): q = mir(p); u = ((p[:, 1] - .56) / .060) % 1; return smax(smax(legs(p) - .007 - .011 * (1 - u), np.maximum(.560 - p[:, 1], p[:, 1] - .860), .005), .016 - q[:, 0], .006)
    h.add('metal', cuisse, (-.30, .53, -.16), (.30, .93, .20), 1700, ['thL', 'thR'], .0052)
    # skirt: stiff laced panels all the way round, short enough to show the legs
    for i in range(8):
        a = (i + .5) / 8 * 2 * np.pi; o = (np.sin(a), 0, np.cos(a)); x, z = o[0] * .164, o[2] * .132; g = lambda q: 1 + .46 * q; k = [0, .5, 1]; ch = h.chain('sa%d' % i, 'hips', [(x * g(q), .970 - .25 * q, z * g(q)) for q in k]); cr = [(x * g(q), .988 - .28 * q, z * g(q)) for q in (0, .33, .66, 1)]
        h.lock('metal', ch, cr, .060, .010, ('v', *o), 15, 6, lambda t: 1.02 + .34 * t + .11 * ((t * 4) % 1), raw=True)
        for j in range(3):
            q = (j + .62) / 4; c = V(x * g(q), .988 - .28 * q, z * g(q)) + V(*o) * .011; b = ch[min(2, int(q * 3))]
            for s in (-1, 1): e = c + V(o[2], 0, -o[0]) * s * .030; h.lock('gold', b, [tuple(e + V(0, .009, 0)), tuple(e), tuple(e - V(0, .009, 0))], .0060, .005, ('v', *o), 2, 5, lambda t: 1, raw=True)
    # shoulders: five broad laced rows down the arm
    X = V(.905, -.425, 0); X = X / np.linalg.norm(X); N = V(.425, .905, 0); N = N / np.linalg.norm(N)
    def sode(p, e=0., gap=None):
        q = mir(p) - SH - V(-.020, .070, 0); a, b, c = q @ X, q[:, 2], q @ N; d = None
        for i in range(5):
            s = .014 + i * .042; z = .100 + i * .006; o = np.maximum(np.maximum(np.abs(a - s - .020) - .027, np.abs(b) - z), np.abs(c + b * b * 3.2 + (a - s) * .30 - .012 - .006 * i + a * a * .9) - .0085 - e); d = o if d is None else np.minimum(d, o)
        return d - .003
    h.add('metal', sode, (-.50, 1.14, -.17), (.50, 1.60, .17), 1900, ['uaL', 'uaR'], .0050)
    def sties(p):
        q = mir(p) - SH - V(-.020, .070, 0); a, b = q @ X, q[:, 2]; u = (a - .014) / .042; k = b / .046; return np.maximum(np.maximum(sode(p, .006), np.abs(u - np.floor(u) - .42) * .042 - .0085), np.maximum(np.abs(k - np.round(k)) * .046 - .0055, np.abs(b) - .10))
    h.add('gold', sties, (-.50, 1.14, -.17), (.50, 1.60, .17), 1000, ['uaL', 'uaR'], .0040, False)
    # powerful arms, plated to the wrist: the lapped rows follow the muscle
    def A(p):
        q = mir(p); o, up = V(0, 0, 1), V(.714, .70, 0); B_ = np.array([D, up, o]).T; d = arm(p, F); d = su(.014, d, ell((q - SH - .040 * D) @ B_, V(0, .008, 0), (.080, .058, .064)), ell((q - SH - .170 * D - .020 * o) @ B_, V(0, .004, 0), (.072, .036, .036)), ell((q - SH - .150 * D + .026 * o) @ B_, V(0, 0, 0), (.084, .036, .034))); return smax(d, .130 - np.abs(p[:, 0]), .01)
    h.add('cloth', A, (-.62, .97, -.12), (.62, 1.54, .12), 900, ARM, .0052);
    def upper(p): t = ((mir(p) - SH) @ D) / .285; u = (t * 5) % 1; return smax(A(p) - .010 - .012 * u, np.maximum(.10 - t, t - 1.02) * .285, .005)
    h.add('metal', upper, (-.56, 1.08, -.17), (.56, 1.56, .17), 1700, ['uaL', 'uaR', 'faL', 'faR'], .0050)
    h.add('gold', lambda p: np.maximum(np.maximum(np.abs(upper(p)) - .0055, np.abs((((mir(p) - SH) @ D) / .057) % 1 - .45) * .057 - .0110), np.abs(np.abs(p[:, 2] - .030) - .012) - .0045) + (p[:, 2] < 0) * 1., (-.56, 1.08, -.17), (.56, 1.56, .17), 420, ['uaL', 'uaR'], .0040, False)
    armplate(h, 'metal', lambda t: .018 + .010 * (1 - (t * 4 % 1)), .02, .96, tris=1000); armplate(h, 'gold', .031, .90, .99, tris=260); armplate(h, 'c2', .034, .0, .07, tris=260)
    h.add('metal', lambda p: smax(smax(hand(p) - .008, ((mir(p) - WR) @ D) - .070, .006), -((mir(p) - WR) @ V(.714, .70, 0)) + .004, .006), (-.72, .82, -.10), (.72, 1.12, .10), 520, ['haL', 'haR'], .0055)
    # shins and knees
    h.add('metal', lambda p: np.maximum(smax(boot(p, .014) , np.maximum(.095 - p[:, 1], p[:, 1] - .30), .008), -.045 - p[:, 2]), (-.26, .07, -.07), (.26, .33, .17), 700, ['shL', 'shR'], .0055)
    h.add('metal', lambda p: np.maximum(smax(path(mir(p), [((.130, .44, .002), .086), ((.138, .26, -.010), .072)]) - .006 * ((p[:, 1] * 22) % 1), np.maximum(.24 - p[:, 1], p[:, 1] - .455), .008), -9.), (-.28, .22, -.14), (.28, .48, .16), 1100, ['shL', 'shR'], .0055)
    h.add('metal', lambda p: np.maximum(ell(mir(p), V(.126, .520, .070), (.072, .078, .064)), .02 - p[:, 2]), (-.28, .42, .0), (.28, .62, .18), 460, ['thL', 'shL', 'thR', 'shR'], .0055)
    for y in (.250, .445): h.add('gold', lambda p, y=y: np.maximum(path(mir(p), [((.130, .44, .002), .095), ((.138, .26, -.010), .082)]), np.abs(p[:, 1] - y) - .009), (-.28, y - .03, -.14), (.28, y + .03, .16), 220, ['shL', 'shR'], .0055, False)
    # the helmet: a ribbed bowl, a brim, laced neck guard, great horns; the mask below it
    def bowl(p): q = hp(p); a = np.arctan2(q[:, 0], q[:, 2] + .014); return smax(ell(q, V(0, 1.690, -.014), (.112, .128, .126)) - .004 * np.abs(np.cos(a * 6)) ** 6, 1.704 - q[:, 1] - .05 * np.clip(-q[:, 2], 0, 1), .006) * HS
    h.add('metal', bowl, (-.18, 1.66, -.20), (.18, 1.92, .18), 1500, ['head'], .005)
    def brim(p): q = hp(p); a = np.arctan2(q[:, 0], q[:, 2] + .014); r = np.hypot(q[:, 0] / .112, (q[:, 2] + .014) / .126); return np.maximum(np.maximum(np.abs(q[:, 1] - 1.712 + (r - 1) * .10) - .006, r - 1.36 + .10 * np.abs(a)), np.maximum(.90 - r, np.abs(a) - 1.25)) * HS
    h.add('metal', brim, (-.22, 1.64, -.10), (.22, 1.80, .24), 420, ['head'], .005, False)
    def guard(p):  # five laced rows, wider as they fall
        q = hp(p); a = np.arctan2(q[:, 0], q[:, 2] + .014); r = np.hypot(q[:, 0], (q[:, 2] + .014) * .92); u = (1.712 - q[:, 1]) / .032; d = np.abs(r - .122 - (1.712 - q[:, 1]) * .62 - .010 * (u % 1)) - .0058
        return smax(smax(d, np.maximum(q[:, 1] - 1.712, 1.552 - q[:, 1]), .003), 1.02 - np.abs(a), .006) * HS - .002
    h.add('metal', guard, (-.29, 1.48, -.30), (.29, 1.78, .14), 1700, ['head'], .0050)
    def gties(p):
        q = hp(p); k = np.arctan2(q[:, 0], q[:, 2] + .014) / .24; u = (1.712 - q[:, 1]) / .032; return np.maximum(np.maximum(guard(p) - .0055, np.abs((u % 1) - .5) * .032 - .0075), np.maximum(np.abs(k - np.round(k)) * .24 * .19 - .0045, 1.10 - np.abs(k * .24)))
    h.add('gold', gties, (-.30, 1.48, -.31), (.30, 1.78, .14), 1000, ['head'], .0042, False)
    h.add('gold', lambda p: np.maximum(brim(p) - .003, 1.30 - .10 * np.abs(np.arctan2(p[:, 0], p[:, 2])) - np.hypot(hp(p)[:, 0] / .112, (hp(p)[:, 2] + .014) / .126)), (-.23, 1.62, -.10), (.23, 1.80, .25), 260, ['head'], .0042, False)
    h.add('gold', lambda p: ell(hp(p), V(0, 1.752, .118), (.026, .026, .014)) * HS, (-.05, 1.72, .08), (.05, 1.84, .16), 140, ['head'], .0045, False)
    for s in (1, -1): h.lock('gold', 'head', [(s * .012, 1.752, .116), (s * .105, 1.735, .150), (s * .225, 1.800, .120), (s * .215, 1.985, .070)], .026, .010, ('v', 0, .1, 1), 14, 6, lambda t: (1 - .92 * t ** 1.6))
    h.lock('metal', 'head', [(0, 1.800, -.014), (0, 1.835, -.014), (0, 1.872, -.014)], .016, .016, ('v', 0, 0, 1), 3, 7, lambda t: 1.3 - .6 * t)
    H = lambda p: head(p, F)
    def mask(p):  # a snarling half mask: cheeks, a hooked nose, a wide mouth of teeth
        q = hp(p); m = mir(q); d = head(p, F) / HS - .012; d = su(.012, d, ell(m, V(.050, 1.612, .066), (.028, .024, .020)), cone(q, V(0, 1.660, .094), V(0, 1.618, .122), .009, .014), ell(q, V(0, 1.535, .068), (.036, .022, .030)), cone(m, V(.014, 1.606, .112), V(.062, 1.600, .078), .008, .009)); d = smax(d, -ell(m, V(.014, 1.574, .100), (.044, .0165, .046)), .004)
        return smax(smax(d, q[:, 1] - 1.632 - .028 * np.exp(-(q[:, 0] / .020) ** 2) + .16 * np.clip(np.abs(q[:, 0]) - .05, 0, 1), .006), .010 - q[:, 2], .006) * HS
    h.add('c2', mask, (-.14, 1.44, -.02), (.14, 1.72, .18), 1900, ['head'], .0040)
    h.add('cloth', lambda p: ell(hp(p), V(0, 1.574, .052), (.054, .020, .046)) * HS, (-.08, 1.54, .0), (.08, 1.62, .14), 160, ['head'], .004, False)
    for s in (1, -1):
        for x, l in ((.007, .011), (.020, .012), (.033, .021), (.045, .010)): z = .104 - x * x * 13; h.lock('cream', 'head', [(s * x, 1.561, z), (s * x, 1.561 + l * .6, z + .002), (s * x, 1.561 + l, z + .002)], .0066, .005, ('v', 0, 0, 1), 3, 5, lambda t: 1 - .75 * t); h.lock('cream', 'head', [(s * x, 1.588, z), (s * x, 1.588 - l * .5, z + .002), (s * x, 1.588 - l * .75, z + .002)], .0062, .005, ('v', 0, 0, 1), 3, 5, lambda t: 1 - .75 * t)
        for pts in ([(.030, 1.622, .1), (.060, 1.622, .09), (.082, 1.606, .05)], [(.056, 1.590, .09), (.066, 1.560, .08), (.050, 1.535, .08)]): h.ink('c2', mask, [((V(s * a, b, c) - HC) * HS + HC) for a, b, c in pts], .0050, ['head'], False)
    return h

# ---------- Severin (first called Max Orbit), USA: the champion. Seven foot, lean and carved, silver hair to the waist, a long open coat, a slim blade, and boots that fly.
# An original [owner asked for the mood of a famous silver-haired swordmaster; nothing of that character's own is copied: no wing, no crossed straps, no layered pauldrons, no very long sword] ----------
def orbit():
    h = Boss('orbit', False, dict(ua=(1.34, 1.34, 1.), fa=(1.22, 1.22, 1.), ha=(1.12, 1.12, 1.06), chest=(1.22, 1.16, 1.), spine=(1.02, 1.03, 1.), hips=(1.00, 1.02, 1.), th=(1.04, 1.08, 1.12), sh=(1.02, 1.04, 1.12), ft=(1.08, 1.08, 1.), neck=(1.26, 1.22, 1.), head=(.95, .95, .96)), .052, .010, (0, -.002, .006), .100); F = False
    def legs(p):
        q = mir(p); d = leg(p, -.008, 0.); d = su(.03, d, ell(q, V(.122, .720, .038), (.052, .150, .050)), ell(q, V(.085, .620, .030), (.036, .062, .042)), ell(q, V(.148, .700, .0), (.040, .150, .055)), ell(q, V(.100, .74, -.048), (.054, .14, .044))); return smax(smax(d, p[:, 1] - 1.0, .01), .470 - p[:, 1], .01)
    base(h, trousers=legs, boots=False)
    def body(p):  # the V: wide lats, square chest, six ridges, a narrow waist
        q = mir(p); x, y = q[:, 0], p[:, 1]; d = torso(p, F, .002)
        d = su(.018, d, ell(q, V(.080, 1.350, .064), (.088, .060, .044)), cone(q, V(.150, 1.330, -.046), V(.098, 1.130, -.030), .060, .030), cone(q, V(.026, 1.555, -.030), V(.180, 1.436, -.018), .032, .046), cone(q, V(.100, 1.36, -.085), V(.050, 1.20, -.078), .046, .028))
        for i, yy in enumerate((1.232, 1.178, 1.124)): d = su(.012, d, ell(q, V(.033, yy, .068 - i * .002), (.032, .026, .029)))
        d = su(.012, d, ell(q, V(.092, 1.09, .046), (.026, .070, .034)))
        front = p[:, 2] > 0; d = d + front * (.008 * np.exp(-(x / .009) ** 2) * (y < 1.41) + .007 * np.exp(-((x - .072) / .011) ** 2) * (y < 1.265)); return smax(smax(d, .95 - y, .01), y - 1.60, .012)
    h.add('skin', body, (-.30, .9, -.22), (.30, 1.64, .24), 2800, TOR + ['neck'], .0055)
    I = lambda pts, w=.0050, both=True: h.ink('skin', body, pts, w, TOR, both)
    I([(.012, 1.298, .16), (.060, 1.286, .16), (.120, 1.298, .14), (.158, 1.335, .10)], .0066); I([(0, 1.25, .16), (.002, 1.16, .16), (0, 1.07, .15)], .0042, False)
    for y in (1.206, 1.152): I([(.010, y, .16), (.038, y - .004, .16), (.062, y + .006, .14)], .0038)
    I([(.092, 1.265, .13), (.074, 1.18, .13), (.080, 1.09, .12)], .0042); I([(.020, 1.452, .09), (.075, 1.436, .09), (.135, 1.440, .06)], .0042)
    # the coat: no sleeves, open to the belt, a lining of hot orange, silver at the edges
    gap = lambda p: np.interp(p[:, 1], [.95, 1.06, 1.22, 1.36, 1.47], [.062, .070, .098, .112, .088])
    def shellc(p, e=0.): return smax(smax(body(p) - .016 - e, .955 - p[:, 1], .008), -cone(mir(p), SH + V(.020, .0, 0), SH + V(.07, -.02, 0), .072, .084), .010)
    def coat(p): return smax(smax(np.maximum(shellc(p), -body(p) - .010), gap(p) - np.abs(p[:, 0]) - 9. * (p[:, 2] < .0), .006), p[:, 1] - 1.485, .008)
    h.add('c1', coat, (-.32, .9, -.24), (.32, 1.54, .26), 2200, TOR, .0055)
    h.add('c2', lambda p: np.maximum(np.maximum(shellc(p, .005), np.abs(np.abs(p[:, 0]) - gap(p) - .004) - .0085), np.maximum(p[:, 1] - 1.475, -p[:, 2] + .01)), (-.18, .94, .0), (.18, 1.50, .26), 560, TOR, .0048, False)
    J = lambda pts, w=.0046, both=True: h.ink('c1', coat, pts, w, TOR, both); J([(0, 1.44, -.2), (.002, 1.25, -.2), (0, .98, -.2)], .005, False); J([(.165, 1.30, .10), (.150, 1.18, .12), (.138, 1.02, .12)]); J([(.05, 1.40, -.2), (.125, 1.33, -.2), (.140, 1.18, -.18)])
    def collar(p):  # stands high at the back, open at the throat
        a = np.arctan2(p[:, 0], p[:, 2] + .020); r = np.hypot(p[:, 0], p[:, 2] + .020); R = .098 + (p[:, 1] - 1.44) * .42; top = 1.500 + .090 * np.clip(.5 - .5 * np.cos(a), 0, 1) + .020 * np.abs(np.sin(a)); return smax(smax(np.abs(r - R) - .0085, np.maximum(1.425 - p[:, 1], p[:, 1] - top), .006), .78 - np.abs(a), .02)
    h.add('c1', collar, (-.22, 1.40, -.24), (.22, 1.64, .14), 760, ['chest'], .0055)
    def lining(p):
        a = np.arctan2(p[:, 0], p[:, 2] + .020); r = np.hypot(p[:, 0], p[:, 2] + .020); R = .087 + (p[:, 1] - 1.44) * .42; top = 1.496 + .090 * np.clip(.5 - .5 * np.cos(a), 0, 1) + .020 * np.abs(np.sin(a)); return np.maximum(np.maximum(np.abs(r - R) - .005, np.maximum(1.44 - p[:, 1], p[:, 1] - top)), .80 - np.abs(a))
    h.add('c2', lining, (-.22, 1.42, -.24), (.22, 1.64, .14), 420, ['chest'], .0055, False)
    # each shoulder is a small silver world with a ring round it
    U = V(.55, .835, 0); C_ = SH + V(.030, .030, 0); R_ = rot(0, 0, -.62) @ rot(.30, 0, 0)
    h.add('metal', lambda p: smax(ell(mir(p) - C_, V(0, 0, 0), (.094, .086, .092)), -.004 - (mir(p) - C_) @ U, .010), (-.40, 1.34, -.13), (.40, 1.58, .13), 620, ['uaL', 'uaR'], .0052)
    def halo(p): q = (mir(p) - C_ - U * .018) @ R_; r = np.hypot(q[:, 0], q[:, 2]); return np.maximum(np.abs(r - .110) - .011, np.abs(q[:, 1]) - .0048)
    h.add('gold', halo, (-.46, 1.28, -.18), (.46, 1.64, .18), 560, ['uaL', 'uaR'], .0052, False)
    # bare arms, the muscle cut deep
    def A(p):
        q = mir(p); o, up = V(0, 0, 1), V(.714, .70, 0); B = np.array([D, up, o]).T; d = arm(p, F); d = su(.014, d, ell((q - SH - .040 * D) @ B, V(0, .008, 0), (.078, .056, .062)), ell((q - SH - .170 * D - .020 * o) @ B, V(0, .004, 0), (.070, .034, .034)), ell((q - SH - .150 * D + .026 * o) @ B, V(0, 0, 0), (.082, .034, .032))); return smax(d, .130 - np.abs(p[:, 0]), .01)
    h.add('skin', A, (-.62, .97, -.12), (.62, 1.54, .12), 1800, ARM, .0050); arm_pens(h, 'skin', A, True); P = lambda a, b, c: SH + a * D + b * V(0, 0, 1) + c * V(.714, .70, 0)
    for q in ([(.075, .075, .025), (.108, .06, .0)], [(.115, .05, -.02), (.17, .055, -.026), (.225, .05, -.018)]): h.ink('skin', A, [P(*x) for x in q], .0044, ARM)
    # long dark gloves with silver guards
    armplate(h, 'leather', .009, .06, 1.02, tris=760); armplate(h, 'metal', lambda t: .020 + .010 * np.clip(1. - t, 0, 1), .22, .88, .006, 620); armplate(h, 'c2', .016, .04, .13, tris=240); armplate(h, 'gold', .020, .90, .98, tris=240)
    # belt: his ringed planet for a buckle
    belt(h, .995, .030, 'strap', e=.024, tris=460); PC = V(0, .995, .130); Rr = rot(0, 0, .42)
    h.add('c2', lambda p: ell(p, PC, (.034, .034, .022)), (-.06, .94, .09), (.06, 1.05, .17), 200, ['hips'], .0040)
    def ring_(p): q = (p - PC) @ Rr; return np.maximum(np.abs(np.hypot(q[:, 0] / .066, (q[:, 1] + .30 * (q[:, 2] - .016)) / .018) - 1.) * .018 - .0050, np.abs(q[:, 2] - .018) - .010)
    h.add('gold', ring_, (-.09, .92, .08), (.09, 1.07, .19), 320, ['hips'], .0040, False)
    # the tails of the coat, to the calf, orange inside
    for i, (x, z, w, o) in enumerate([(.152, .062, .062, (1, 0, .75)), (-.152, .062, .062, (-1, 0, .75)), (.135, -.075, .082, (.9, 0, -.8)), (-.135, -.075, .082, (-.9, 0, -.8)), (0, -.130, .080, (0, 0, -1))]):
        o = tuple(V(*o) / np.linalg.norm(o)); dx, dz = o[0] * .10, o[2] * .10; T = [(0, 1.0), (.6, .82), (1.25, .56), (1.7, .27)]; pt = lambda k, y, g=0.: (x + dx * k + o[0] * g, y, z + dz * k + o[2] * g)
        ch = h.chain('ct%d' % i, 'hips', [pt(0, .98), pt(.55, .80), pt(1.05, .60), pt(1.45, .40)]); cr = [pt(*t) for t in T]; W = lambda t: (.90 + .52 * t) * (1 if t < .96 else .9)
        h.lock('c1', ch, cr, w, .009, ('v', *o), 11, 6, W, raw=True); h.lock('c2', ch, [pt(*t, -.011) for t in T], w * .985, .005, ('v', *o), 11, 6, W, raw=True)
        e = V(*cr[-1]); h.lock('metal', ch[-1], [tuple(e + V(0, .050, 0)), tuple(e + V(0, .025, 0)), tuple(e + V(0, .002, 0))], w * 1.42, .013, ('v', *o), 2, 6, lambda t: 1, raw=True)
    for q in ([(.075, .86, .11), (.095, .74, .12), (.085, .61, .11)], [(.150, .80, .09), (.145, .70, .11), (.128, .62, .11)]): h.ink('cloth', legs, q, .0040, LEG)
    # the rocket boots: dark leather and silver to the knee, an engine on each calf, a bell under it, one fin
    def shell(p, e=0.):
        q = mir(p); d = path(q, [((.128, .510, .010), .100), ((.134, .360, -.004), .094), ((.139, .230, -.012), .076), ((.142, .120, -.018), .066)], .04); d = su(.03, d, cone(q, V(.143, .070, -.050), V(.150, .062, .070), .058, .062), cone(q, V(.150, .058, .080), V(.157, .044, .165), .060, .044)); return smax(smax(d - e, -(p[:, 1] - .012), .01), p[:, 1] - .490 - .45 * np.clip(p[:, 2], 0, .1), .008)
    h.add('leather', shell, (-.29, -.02, -.17), (.29, .58, .26), 1700, ['shL', 'ftL', 'shR', 'ftR'], .0055)
    h.add('sole', lambda p: np.maximum(shell(p, .010), p[:, 1] - .034), (-.29, -.02, -.17), (.29, .06, .27), 280, ['ftL', 'ftR'], .006)
    h.add('metal', lambda p: np.maximum(smax(shell(p, .010) - .006 * np.exp(-((mir(p)[:, 0] - .134) / .012) ** 2), np.maximum(.150 - p[:, 1], -9.), .006), .030 - p[:, 2]), (-.28, .13, .0), (.28, .58, .20), 760, ['shL', 'shR'], .0052)  # shin guards
    h.add('metal', lambda p: np.maximum(smax(shell(p, .010), .075 - p[:, 2], .006), .036 - p[:, 1]), (-.26, .02, .05), (.26, .13, .26), 260, ['ftL', 'ftR'], .0055)  # toe caps
    h.add('gold', lambda p: np.maximum(shell(p, .014), np.abs(p[:, 1] - .160) - .010), (-.29, .12, -.17), (.29, .20, .19), 300, ['shL', 'shR'], .0055, False); h.add('gold', lambda p: np.maximum(np.maximum(shell(p, .016), np.abs(p[:, 1] - .475 - .45 * np.clip(p[:, 2], 0, .1)) - .012), -9.), (-.29, .42, -.17), (.29, .56, .19), 320, ['shL', 'shR'], .0055, False)
    eng = lambda p: su(.012, cone(mir(p), V(.136, .400, -.108), V(.139, .230, -.114), .032, .042), ell(mir(p), V(.136, .430, -.106), (.030, .050, .030)))
    h.add('metal', eng, (-.23, .17, -.21), (.23, .52, -.04), 560, ['shL', 'shR'], .0052); h.add('c2', lambda p: np.maximum(eng(p) - .006, np.abs(p[:, 1] - .330) - .012), (-.23, .30, -.21), (.23, .36, -.04), 200, ['shL', 'shR'], .0055, False)
    def bell(p): q = mir(p); r = np.hypot(q[:, 0] - .139, p[:, 2] + .115); t = np.clip((.215 - p[:, 1]) / .075, 0, 1); return np.maximum(np.abs(r - .026 - .026 * t ** .7) - .006, np.maximum(.138 - p[:, 1], p[:, 1] - .215))
    h.add('gold', bell, (-.23, .12, -.20), (.23, .23, -.05), 460, ['shL', 'shR'], .0045)
    for s, b in ((1, 'shL'), (-1, 'shR')): h.lock('c2', b, [(s * .200, .450, -.050), (s * .250, .345, -.080), (s * .272, .215, -.130)], .046, .008, ('v', s, .3, 0), 6, 6, lambda t: 1 - .70 * t ** 1.4, raw=True)
    # hair: a flame, standing straight up [owner, Dec 29, 2026]. Tongues of fire in three rings, the inner ones tallest, each with a lick at its tip. The game moves and colours it (heroes.js, fire)
    h.fire = 1; cap(h, .010, 1.712, 1.60, tris=700); L = h.lock; tongue = lambda t: (.50 + 1.5 * t if t < .28 else .92 * (1 - ((t - .28) / .72) ** 1.15)) + .015
    # (how many, foot, belly, height, width, turned): the heart burns to one high point, the outer rings flare wide and break off in licks
    for ring, (n, r0, r1, top, w, turn) in enumerate([(1, .0, .012, 2.24, .076, 0), (4, .040, .062, 2.13, .056, .5), (7, .072, .108, 2.00, .046, .0), (11, .094, .142, 1.90, .037, .5)]):
        for i in range(n):
            a = (i + turn) / n * 2 * np.pi; sx, cz = np.sin(a), np.cos(a); k = (i * 7 + ring * 3) % 5 / 4; y1 = top - (.15 if ring else 0) * k - (.03 if ring == 3 and cz > .4 else 0); y0 = 1.760 - .040 * ring - (.022 * ring * max(0, -cz)) + (.014 * ring * max(0, cz)); lick = (.030 + .020 * k) * (1 if i % 2 else -1); R0, R1, B = r0, r1, w
            if ring == 3 and cz > .55: R0, R1, B, y0, y1, lick = .086, .101, .029, y0 + .012, y1 + .02, lick * .5  # over the brow they stand close, so the forehead stays clear
            if ring == 2 and cz > .55: R1 = .092
            m = y1 - y0
            q = lambda t, r, o=0.: (sx * r + cz * o, y0 + m * t, -.014 + cz * r * 1.04 - sx * o - .07 * t * t)
            L('hair', 'head', [q(0, R0), q(.20, R1, lick * .3), q(.44, R1 * 1.02, -lick * .4), q(.72, R1 * .80, lick * .7), q(1, R1 * (1.05 if ring == 3 else .72), lick * 2.0)], B, B * (.95 if ring < 2 else .62), ('p', 0, 1.72, -.02), seg=13, prof=tongue)
    for s in (1, -1): L('hair', 'head', [(s * .090, 1.700, .036), (s * .112, 1.690, .030), (s * .118, 1.760, .016), (s * .134, 1.850, -.010)], .020, .012, ('p', 0, 1.66, -.02), seg=8, prof=tongue)  # a small one over each ear
    # a black cloth over the nose and mouth, wrapped round under the hair [owner, Dec 29, 2026]
    def veil(p): q = hp(p); x = np.abs(q[:, 0]); f = .0016 * np.sin(q[:, 1] * 150 + x * 60); return smax(smax(head(p, F) - .012 - f, ell(q, V(0, 1.60, -.01), (.2, .2, .2)), .004), np.maximum(q[:, 1] - 1.640 + .16 * np.clip(x - .012, 0, 1) - .10 * np.clip(x - .07, 0, 1), 1.520 - q[:, 1]) * HS, .005)
    h.add('cloth', veil, (-.15, 1.46, -.18), (.15, 1.74, .19), 1100, ['head', 'neck'], .0045)
    onhead = lambda x, y, z: (V(x, y, z) - HC) * HS + HC
    for q in ([(.062, 1.622, .09), (.040, 1.602, .11), (.014, 1.592, .12)], [(-.066, 1.606, .08), (-.044, 1.586, .10), (-.018, 1.578, .12)], [(.070, 1.590, .07), (.046, 1.570, .10), (.020, 1.562, .11)]): h.ink('cloth', veil, [onhead(*x) for x in q], .0032, ['head'], False)
    return h

# ---------- Vento, Brazil: the kick dancer. All leg, barefoot, a mantle of macaw feathers on one shoulder, wide white trousers ----------
def carved(p, k=1.):  # a lean athlete's torso: square chest, six ridges, a narrow waist
    q = mir(p); x, y = q[:, 0], p[:, 1]; d = torso(p, False, -.002)
    d = su(.018, d, ell(q, V(.078, 1.350, .060), (.084, .056, .040)), cone(q, V(.145, 1.330, -.044), V(.094, 1.130, -.028), .052, .028), cone(q, V(.026, 1.555, -.030), V(.180, 1.432, -.018), .030, .042), cone(q, V(.098, 1.36, -.080), V(.048, 1.20, -.074), .042, .026))
    for i, yy in enumerate((1.232, 1.178, 1.124)): d = su(.012, d, ell(q, V(.033, yy, .066 - i * .002), (.032, .026, .029 * k)))
    d = su(.012, d, ell(q, V(.092, 1.09, .044), (.026, .070, .034)))
    front = p[:, 2] > 0; d = d + front * (.007 * np.exp(-(x / .009) ** 2) * (y < 1.41) + .006 * np.exp(-((x - .072) / .011) ** 2) * (y < 1.265)); return smax(smax(d, .95 - y, .01), y - 1.60, .012)
def carve_pens(h, slot='skin', body=carved):
    I = lambda pts, w=.0048, both=True: h.ink(slot, body, pts, w, TOR, both)
    I([(.012, 1.298, .16), (.060, 1.286, .16), (.120, 1.298, .14), (.156, 1.335, .10)], .0060); I([(0, 1.25, .16), (.002, 1.16, .16), (0, 1.07, .15)], .0040, False)
    for y in (1.206, 1.152): I([(.010, y, .16), (.038, y - .004, .16), (.062, y + .006, .14)], .0036)
    I([(.094, 1.255, .13), (.078, 1.18, .13)], .0036); I([(.020, 1.452, .09), (.075, 1.436, .09), (.135, 1.440, .06)], .0040); I([(0, 1.42, -.2), (.002, 1.25, -.2), (0, 1.05, -.2)], .0046, False); I([(.05, 1.40, -.2), (.115, 1.33, -.2), (.118, 1.20, -.18)], .0040)
def feather(h, slot, bone, a, d, l, w, out, curl=0., seg=7, tip=None):  # one broad quill from a along d
    a, d, o = V(*a), V(*d), V(*out); d = d / np.linalg.norm(d); pts = [a, a + d * l * .35 + o * .02 * l / .15, a + d * l * .75 + o * (.02 + curl), a + d * l + o * curl * 1.8]
    h.lock(slot, bone, [tuple(q) for q in pts], w, .007, ('v', *out), seg, 5, lambda t: min(1, .45 + 2.4 * t) * (1 - t ** 3.4), raw=True)
    if tip: h.lock(tip, bone, [tuple(q + o * .006) for q in (pts[1] * .4 + pts[2] * .6, pts[2] * .6 + pts[3] * .4, pts[3])], w * .80, .006, ('v', *out), 4, 5, lambda t: 1 - t ** 2.6, raw=True)
def barefoot(h, wrap='cream'):
    foot = lambda p: boot(p, -.005); h.add('skin', foot, (-.24, -.02, -.13), (.24, .36, .23), 1000, ['shL', 'ftL', 'shR', 'ftR'], .006)
    for x in (.112, .138, .163, .185): h.ink('skin', foot, [(x, .060, .172), (x + .004, .040, .20), (x + .005, .024, .215)], .0032, ['ftL', 'ftR'])
    if wrap:
        f = lambda p: smax(boot(p, .005) - .0035 * np.abs(np.sin(p[:, 1] * 110 + 2 * np.sin(np.arctan2(mir(p)[:, 0] - .14, p[:, 2])))), np.maximum(.060 - p[:, 1] + .12 * np.clip(p[:, 2], 0, 1), np.maximum(p[:, 1] - .270, p[:, 2] - .115)), .006); h.add(wrap, f, (-.25, .02, -.14), (.25, .30, .16), 760, ['shL', 'ftL', 'shR', 'ftR'], .0055)
def vento():
    h = Boss('vento', False, dict(ua=(1.12, 1.12, 1.), fa=(1.12, 1.12, 1.), ha=(1.06, 1.06, 1.), chest=(1.10, 1.06, 1.), spine=(.94, .96, 1.), hips=(.96, .98, 1.), th=(1.0, 1.0, 1.12), sh=(1.0, 1.0, 1.12), neck=(1.12, 1.08, 1.)), .022, .006, (0, 0, 0), .100); F = False
    def flare(p):  # high and close at the hip, wide as bells at the ankle
        q = mir(p); a = np.arctan2(q[:, 0] - .134, q[:, 2] + .004); d = path(q, [((.080, .93, -.004), .099), ((.108, .72, .004), .092), ((.124, .50, .010), .086), ((.134, .33, .0), .106), ((.139, .165, .002), .140)], .05)
        d = d + (.010 * np.sin(a * 6 + 1) + .004 * np.sin(a * 11)) * np.clip((.46 - p[:, 1]) * 3.4, 0, 1) + .004 * np.sin(p[:, 1] * 95 + a * 2) * np.exp(-((p[:, 1] - .53) / .08) ** 2)
        d = smax(d, .016 - np.abs(p[:, 0]) - np.clip(p[:, 1] - .80, 0, 1) * 4, .012)  # two legs, never a skirt
        return smax(smax(su(.05, d, ell(p, V(0, .955, -.002), (.140, .080, .100))), p[:, 1] - 1.0, .01), .170 - p[:, 1], .008)
    base(h, trousers=flare, boots=False, glove='skin', cloth=1900 if S.DETAIL > .5 else 4200); barefoot(h)
    for q in ([(.030, .885, .12), (.070, .855, .12), (.125, .862, .11)], [(.040, .585, .12), (.085, .560, .12), (.125, .572, .12)], [(.175, .545, .11), (.135, .520, .12), (.095, .525, .12)], [(.150, .44, .10), (.145, .34, .13), (.165, .20, .14)], [(.095, .42, .10), (.092, .32, .12), (.070, .20, .13)], [(.12, .46, -.12), (.13, .32, -.14), (.12, .20, -.15)]): h.ink('cloth', flare, q, .0040, LEG)
    for s_, side in ((1, 'L'), (-1, 'R')): h.add('c2', lambda p, s_=s_: np.maximum(np.maximum(flare(p) - .006, np.abs(p[:, 1] - .192) - .020), .010 - s_ * p[:, 0]), (min(s_ * .004, s_ * .34), .14, -.20), (max(s_ * .004, s_ * .34), .25, .22), 220 if S.DETAIL > .5 else 420, ['sh' + side], .0062)
    st = lambda p, e, w: np.maximum(np.maximum(flare(p) - e, np.abs(p[:, 2] - .002) - w), np.maximum(.112 - np.abs(p[:, 0]), p[:, 1] - .95))
    Y_ = np.linspace(.145, .955, 8)  # the stripe in seven short pieces, so it bends with the knee; each is a thin skin on the cloth
    for a, b in zip(Y_, Y_[1:]):
        for c, e, w, t in (('c2', .006, .036, 130), ('gold', .011, .014, 80)): h.add(c, lambda p, a=a, b=b, e=e, w=w: np.maximum(np.maximum(st(p, e, w), -flare(p) - .010), np.maximum(a - .002 - p[:, 1], p[:, 1] - b - .002)), (-.32, a - .02, -.06), (.32, b + .02, .06), t if S.DETAIL > .5 else 260, LEG, .0052, False)
    h.add('skin', carved, (-.30, .9, -.22), (.30, 1.64, .24), 2600, TOR + ['neck'], .0055); carve_pens(h)
    A = lambda p: smax(arm(p, F), .130 - np.abs(p[:, 0]), .01); h.add('skin', A, (-.62, .97, -.12), (.62, 1.54, .12), 1500, ARM, .0052); arm_pens(h, 'skin', A, True)
    bracer(h, .42, 1.0, 'cream', .007, 520)  # wrapped wrists, and thin bright bands above
    for t, c in ((.40, 'c2'), (.33, 'gold')): bracer(h, t, t + .055, c, .012, 200)
    armband(h, .56, .62, 'gold', .008, 180, side=-1); armband(h, .64, .70, 'c1', .008, 180, side=-1)
    # the mantle: three rows of macaw feathers over the left shoulder, held by a cord across the chest
    h.add('strap', lambda p: smax(smax(carved(p) - .013, slab(p, V(.02, 1.29, 0), V(-.60, .80, 0), .013), .005), 1.02 - p[:, 1], .01), (-.30, .95, -.22), (.30, 1.54, .24), 460, TOR, .0055)
    for t, c in ((-.10, 'gold'), (-.055, 'c2'), (-.01, 'gold'), (.035, 'c2'), (.08, 'gold')):
        x, y = .02 + t, 1.29 + t * .75; z = zat(lambda p: carved(p) - .013, x, y); h.add(c, lambda p, x=x, y=y, z=z: ell(p, V(x, y, z + .004), (.0125, .0125, .010)), (x - .02, y - .02, z - .02), (x + .02, y + .02, z + .03), 60, ['chest', 'spine'], .004, False)
    pad = lambda p: smax(ell(p - SH - V(.014, .022, 0), V(0, 0, 0), (.098, .072, .100)), -.030 - (p - SH) @ V(.4, .9, 0), .01); h.add('c1', pad, (.06, 1.30, -.13), (.36, 1.54, .13), 460, ['uaL', 'chest'], .006)
    X = V(.86, -.51, 0); U = V(.51, .86, 0)
    for r, (off, l, w, n, c, tip) in enumerate([(.052, .235, .036, 8, 'c1', 'gold'), (.012, .185, .034, 8, 'c2', None), (-.034, .150, .032, 7, 'gold', None), (-.075, .120, .030, 6, 'c1', None)]):
        for i in range(n):
            a = (i - (n - 1) / 2) / ((n - 1) / 2); z = a * .098; o = V(0, 0, 1) * a * .95 + U * .7; o = o / np.linalg.norm(o); feather(h, c, 'uaL', SH + V(.010, .006, 0) + X * off + U * (.082 - .044 * a * a - r * -.004) + V(0, 0, z), X * .86 + V(0, -.30, 0) + V(0, 0, a * .55), l * (1 - .12 * a * a), w, tuple(o), .012, tip=tip)
    for i, (a, l, c) in enumerate([(.1, .20, 'c1'), (.5, .24, 'c2'), (.9, .27, 'c1'), (1.3, .26, 'gold'), (1.7, .22, 'c1')]): feather(h, c, 'chest', (.135 + .02 * np.cos(a), 1.468, -.055 - .035 * np.sin(a)), (.38 * np.cos(a) + .10, .62, -.75 * np.sin(a)), l, .034, (np.cos(a) * .4, .3, -1), .02, tip='gold' if c != 'gold' else 'c1')
    # belt: a woven sash with the quills of a long tail
    belt(h, 1.000, .032, 'c2', e=.020, tris=420); belt(h, 1.000, .010, 'gold', e=.026, tris=280); h.add('gold', lambda p: ell(p, V(.0, 1.000, .118), (.034, .034, .016)), (-.05, .95, .09), (.05, 1.05, .15), 140, ['hips'], .0045); h.add('c1', lambda p: ell(p, V(.0, 1.000, .130), (.019, .019, .010)), (-.03, .97, .10), (.03, 1.03, .16), 90, ['hips'], .004)
    for i, (x, z, o, l, c, tip) in enumerate([(.050, -.112, (.35, 0, -1), .52, 'c1', 'gold'), (-.050, -.112, (-.35, 0, -1), .52, 'c1', 'gold'), (.0, -.118, (0, 0, -1), .62, 'c2', 'gold'), (.105, -.085, (.8, 0, -.8), .42, 'gold', 'c1'), (-.105, -.085, (-.8, 0, -.8), .42, 'gold', 'c1')]):
        o = V(*o) / np.linalg.norm(o); pt = lambda t: (x + o[0] * .16 * t, 1.0 - l * t, z + o[2] * .16 * t); ch = h.chain('st%d' % i, 'hips', [pt(0), pt(.33), pt(.66), pt(.98)])
        h.lock(c, ch, [pt(0), pt(.33), pt(.7), pt(1.05)], .040, .008, ('v', *o), 9, 5, lambda t: (.45 + .75 * t) * (1 - t ** 7), raw=True); h.lock(tip, ch[-1], [tuple(V(*pt(q)) + o * .004) for q in (.78, .92, 1.03)], .036, .008, ('v', *o), 4, 5, lambda t: 1 - t ** 3, raw=True)
    # short twists swept up and back, dipped in gold
    scalp(h, .003, 1.728, 1.60, 1.655); C_ = V(0, 1.678, -.014)
    for r, (el, n, l) in enumerate([(.42, 9, .062), (.78, 8, .080), (1.12, 6, .096), (1.46, 3, .104)]):
        for i in range(n):
            a = (i + .5 * (r % 2)) / n * 2 * np.pi + .2; g = V(np.sin(a) * np.cos(el), np.sin(el), np.cos(a) * np.cos(el))
            if g[2] > .50 and el < .7: continue
            b = C_ + g * V(.090, .102, .104); u = g * .62 + V(0, .62, -.30); u = u / np.linalg.norm(u); k = l * (1 + .15 * np.sin(i * 7 + r)); m = V(np.sin(i * 5.), 0, np.cos(i * 3.)) * .010
            h.lock('hair', 'head', [tuple(b - g * .012), tuple(b + g * k * .30 + u * k * .2), tuple(b + u * k * .85 + m)], .0165, .0165, ('v', 0, .1, 1), 5, 6, lambda t: 1 - .30 * t); e = b + u * k * .62 + g * k * .10 + m; h.lock('gold', 'head', [tuple(e), tuple(e + u * k * .24), tuple(e + u * k * .46)], .0150, .0150, ('v', 0, .1, 1), 3, 6, lambda t: 1 - .75 * t ** 1.6)
    for s in (1, -1): h.add('gold', lambda p, s=s: np.hypot(np.hypot(p[:, 1] - 1.592, p[:, 2] + .012) - .015, p[:, 0] - s * .104) - .0040, (min(s * .09, s * .12), 1.56, -.04), (max(s * .09, s * .12), 1.63, .02), 80, ['head'], .003, False)
    return h

# ---------- El Trueno, Mexico: the masked wrestler. A blue mask with gold lightning, a huge burning mane, claws of steel ----------
def trueno():
    h = Boss('trueno', False, dict(ua=(1.50, 1.50, 1.), fa=(1.55, 1.55, 1.), ha=(1.42, 1.42, 1.20), chest=(1.38, 1.28, 1.), spine=(1.18, 1.14, 1.), hips=(1.12, 1.10, 1.), th=(1.28, 1.28, .97), sh=(1.22, 1.22, .97), ft=(1.16, 1.12, 1.), neck=(1.75, 1.6, 1.)), .072, .024, (0, -.040, .028), -.020); F = False
    def tights(p): q = mir(p); d = su(.03, leg(p, -.002, .25), ell(q, V(.124, .720, .034), (.056, .150, .052)), ell(q, V(.150, .700, .0), (.040, .150, .056))); return smax(smax(d, p[:, 1] - 1.0, .01), .425 - p[:, 1], .01)
    base(h, trousers=tights, boots=False, glove='leather'); body = lambda p: carved(p, 1.2); h.add('skin', body, (-.30, .9, -.22), (.30, 1.64, .24), 2800, TOR + ['neck'], .0055); carve_pens(h, body=body)
    A = lambda p: smax(arm(p, F), .130 - np.abs(p[:, 0]), .01); h.add('skin', A, (-.62, .97, -.12), (.62, 1.54, .12), 1500, ARM, .0052); arm_pens(h, 'skin', A, True)
    zig = lambda u, n: np.abs(((u * n) % 1) * 2 - 1)
    h.add('gold', lambda p: np.maximum(np.maximum(tights(p) - .006, np.abs(p[:, 2] - .012 - (zig(p[:, 1], 6.5) - .5) * .070) * .72 - .012), np.maximum(np.maximum(p[:, 1] - .92, .45 - p[:, 1]), .110 - np.abs(p[:, 0]))), (-.30, .42, -.07), (.30, .95, .09), 760, LEG, .0050, False)  # lightning down each leg
    belt(h, 1.000, .042, 'strap', e=.024, tris=460); h.add('gold', lambda p: smax(ell(p, V(0, 1.000, .116), (.100, .072, .042)), .10 - p[:, 2], .006), (-.12, .91, .08), (.12, 1.09, .18), 440, ['hips'], .0045)
    def bolt(c, k, z0, z1):  # a flat lightning bolt
        P_ = np.array([(.10, 1.), (-.55, -.05), (-.05, -.05), (-.18, -1.), (.55, .18), (.05, .18), (.42, 1.)]) * k
        def f(p):
            q = p[:, :2] - np.array(c); d = np.full(len(p), 9.); ins = np.zeros(len(p), bool)
            for i in range(len(P_)):
                a, b = P_[i], P_[(i + 1) % len(P_)]; e = b - a; w = q - a; t = np.clip(w @ e / (e @ e), 0, 1); d = np.minimum(d, np.hypot(*(w - t[:, None] * e).T)); c1 = (a[1] > q[:, 1]) != (b[1] > q[:, 1]); ins ^= c1 & (q[:, 0] < (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
            return np.maximum(np.where(ins, -d, d), np.maximum(z0 - p[:, 2], p[:, 2] - z1))
        return f
    h.add('c1', bolt((0, 1.000), .058, .10, .170), (-.06, .93, .08), (.06, 1.07, .19), 240, ['hips'], .0038, False)
    for s in (1, -1): h.add('gold', lambda p, s=s: ell(p, V(s * .130, 1.000, .084), (.034, .040, .036)), (min(s * .08, s * .18), .95, .03), (max(s * .08, s * .18), 1.05, .14), 150, ['hips'], .005)
    for i, (x, z, o, w) in enumerate([(.152, .015, (1, 0, .15), .078), (-.152, .015, (-1, 0, .15), .078), (.0, -.120, (0, 0, -1), .105)]): tail(h, 'st%d' % i, x, z, o, w, .30, 'c1', 'gold', 1.0)
    # tall laced boots, a knee pad with a bolt
    def shell(p, e=0.): q = mir(p); d = path(q, [((.128, .47, .008), .092), ((.134, .35, -.004), .094), ((.139, .23, -.014), .072), ((.142, .12, -.018), .062)], .04); d = su(.03, d, cone(q, V(.143, .062, -.046), V(.150, .056, .070), .056, .060), cone(q, V(.150, .054, .080), V(.156, .042, .155), .058, .044)); return smax(smax(d - e, -(p[:, 1] - .004), .01), p[:, 1] - .455, .008)
    h.add('c1', shell, (-.27, -.02, -.16), (.27, .50, .25), 1500, ['shL', 'ftL', 'shR', 'ftR'], .0058); h.add('sole', lambda p: np.maximum(shell(p, .010), p[:, 1] - .030), (-.27, -.02, -.16), (.27, .06, .26), 260, ['ftL', 'ftR'], .006)
    h.add('gold', lambda p: np.maximum(shell(p, .010), np.abs(p[:, 1] - .440) - .016), (-.27, .40, -.15), (.27, .48, .16), 300, ['shL', 'shR'], .0055)
    for y in (.14, .19, .24, .29, .34, .39): h.add('cream', lambda p, y=y: np.maximum(np.maximum(shell(p, .009), np.abs(p[:, 1] - y - (np.abs(mir(p)[:, 0] - .138) - .02) * .7) - .0055), np.maximum(np.abs(mir(p)[:, 0] - .138) - .034, -p[:, 2])), (-.20, y - .04, .0), (.20, y + .05, .16), 150, ['shL', 'shR'], .0045, False)
    knee = lambda p, e=0.: smax(ell(mir(p), V(.124, .535, .030), (.088 + e, .092 + e, .094 + e)), .010 - p[:, 2], .006); h.add('leather', knee, (-.28, .42, .0), (.28, .65, .20), 520, ['thL', 'shL', 'thR', 'shR'], .0055)
    for s in (1, -1): h.add('gold', lambda p, s=s: np.maximum(bolt((s * .124, .535), .050, .05, .3)(p), np.maximum(knee(p, .007), -knee(p, -.004))), (s * .124 - .05, .47, .05), (s * .124 + .05, .60, .16), 200, ['thL', 'shL'] if s > 0 else ['thR', 'shR'], .0040, False)
    # gauntlets: fur at the elbow, blue steel, four claws on each hand
    armplate(h, 'c1', lambda t: .016 + .016 * np.clip(.9 - t, 0, 1), .16, 1.02, tris=820); armplate(h, 'gold', .030, .88, .99, tris=280); armplate(h, 'gold', lambda t: .036, .16, .25, tris=280)
    h.add('metal', lambda p: smax(smax(hand(p) - .008, ((mir(p) - WR) @ D) - .076, .006), -((mir(p) - WR) @ V(.714, .70, 0)) - .004, .006), (-.72, .82, -.10), (.72, 1.12, .10), 560, ['haL', 'haR'], .0055)
    for s, b in ((1, 'haL'), (-1, 'haR')):
        m = V(s, 1, 1)
        for z in (-.032, .0, .032): a = WR + .070 * D + V(.714, .70, 0) * .034 + V(0, 0, z); h.lock('metal', b, [tuple(a * m), tuple((a + .050 * D + V(.714, .70, 0) * .022) * m), tuple((a + .135 * D + V(.714, .70, 0) * .010) * m), tuple((a + .185 * D - V(.714, .70, 0) * .040) * m)],   .0215, .017, ('v', s * .7, .7, 0), 7, 6, lambda t: 1.0 - .93 * t ** 1.5, raw=True)
        for i in range(9): g = i / 9 * 2 * np.pi; r = V(.714, .70, 0) * np.cos(g) + V(0, 0, 1) * np.sin(g); a = EL + .035 * D + r * .052; h.lock('hair', 'faL' if s > 0 else 'faR', [tuple(a * m), tuple((a + r * .034 - .030 * D) * m), tuple((a + r * .046 - .085 * D) * m)], .024, .012, ('v', *(r * m)), 5, 5, lambda t: 1 - t ** 2, raw=True)
    # the mask: close to the skin, open at the eyes and mouth, gold lightning flying back from the eyes
    H = lambda p: head(p, F); ey = lambda p, r, q=1.: (np.hypot((mir(hp(p))[:, 0] - .038) / 1.38, (hp(p)[:, 1] - 1.651 - (mir(hp(p))[:, 0] - .038) * .22)) - r) * HS
    def spike_(p):  # the gold flare: teeth pointing up and back
        m = mir(hp(p)); x, y = m[:, 0] - .038, hp(p)[:, 1] - 1.651; a = np.arctan2(y, x); r = np.hypot(x / 1.38, y - x * .22); k = np.clip(np.cos(a - .75), 0, 1); return (r - .0245 - .017 * k * (1 - zig(a / (2 * np.pi) + .02, 9)) - .010 * k) * HS
    mo = lambda p: ell(hp(p), V(0, 1.572, .10), (.032, .0165, .05)) * HS; shell_ = lambda p, e: smax(H(p) - e, np.maximum(-ey(p, .0205), -mo(p)) + (p[:, 2] < 0) * -9., .003)
    h.add('c1', lambda p: smax(shell_(p, .0085), 1.500 - p[:, 1], .008), (-.15, 1.46, -.17), (.15, 1.88, .19), 2300, ['head'], .0042)
    h.add('gold', lambda p: np.maximum(np.maximum(shell_(p, .0125), spike_(p)), .0 - p[:, 2]), (-.15, 1.58, .0), (.15, 1.82, .18), 900, ['head'], .0036, False)
    h.add('gold', lambda p: np.maximum(np.maximum(H(p) - .0125, np.abs(mo(p) - .0045) - .0050), .02 - p[:, 2]), (-.08, 1.51, .02), (.08, 1.63, .18), 320, ['head'], .0034, False)
    h.add('gold', lambda p: np.maximum(bolt((0, HC[1] + (1.722 - HC[1]) * HS), .042, .0, .3)(p), H(p) - .0135), (-.05, 1.69, .04), (.05, 1.82, .19), 260, ['head'], .0036, False)
    h.add('c1', lambda p: smax(cone(p, V(0, 1.45, -.020), V(0, 1.57, -.010), .064, .062), np.maximum(1.478 - p[:, 1], p[:, 1] - 1.56), .008), (-.1, 1.44, -.11), (.1, 1.58, .08), 260, ['neck', 'head'], .006)
    for s in (1, -1): h.lock('c1', 'head', [(s * .070, 1.752, .030), (s * .100, 1.800, .010), (s * .118, 1.872, -.010)], .024, .016, ('v', s, .3, 1), 6, 6, lambda t: 1 - .92 * t ** 1.4); h.lock('gold', 'head', [(s * .076, 1.762, .042), (s * .100, 1.800, .026), (s * .114, 1.848, .008)], .012, .010, ('v', s, .3, 1), 5, 5, lambda t: 1 - .92 * t ** 1.4)
    # the mane: rows of great locks, up, out and far down the back
    L = h.lock; pr = lambda t: min(1, .62 + 1.6 * t) * (1 - t ** 1.7); C_ = V(0, 1.680, -.030)
    for r, (el, n, l, back) in enumerate([(1.30, 5, .27, .25), (.92, 9, .33, .45), (.52, 11, .37, .6), (.12, 11, .38, .7), (-.30, 10, .36, .7)]):
        for i in range(n):
            a = (i / (n - 1) - .5) * (3.6 if r else 2.6); g = V(np.sin(a) * np.cos(el), np.sin(el), -np.cos(a) * np.cos(el)); b = C_ + g * V(.094, .100, .100); k = l * (1 + .16 * np.sin(i * 5.1 + r * 2)); u = g + V(0, .30 - .16 * r, -.35 * back); u = u / np.linalg.norm(u); e = b + u * k + V(0, -k * .20, -.03)
            L('hair' if (i + r) % 4 else 'c2', 'head', [tuple(b - g * .02), tuple(b + g * k * .40 + V(0, .045, 0)), tuple(b + u * k * .80 + V(0, .05, 0)), tuple(e)], .052, .023, ('v', *g), 9, 5, pr)
    bk = h.chain('br', 'head', [(0, 1.66, -.16), (0, 1.48, -.25), (0, 1.28, -.28), (0, 1.08, -.27), (0, .90, -.25)])
    for i in range(9): a = (i - 4) / 4; e = .86 + .07 * (i % 3) + .16 * abs(a); L('hair' if i % 3 else 'c2', bk, [(a * .10, 1.72 - .04 * a * a, -.130), (a * .20, 1.62, -.27 + .05 * a * a), (a * .22, 1.36, -.32 + .07 * a * a), (a * .19 + .02 * (-1) ** i, 1.10, -.28 + .05 * a * a), (a * .13, e, -.27)], .054, .030, ('v', a * .9, .1, -1), seg=12, prof=pr, raw=True)
    for s in (1, -1):
        for dy, l in ((.02, .20), (-.04, .22), (-.09, .20)): L('hair', 'head', [(s * .090, 1.660 + dy, -.020), (s * .150, 1.690 + dy, -.010), (s * .172, 1.620 + dy, .010), (s * .140, 1.660 + dy - l, .020)], .034, .020, ('v', s, 0, .4), 8, 6, pr)
    return h

def slimleg(p, e=0.):
    q = mir(p); d = path(q, [((.080, .93, -.004), .094), ((.108, .72, .004), .083), ((.123, .52, .012), .064), ((.131, .37, -.006), .068), ((.137, .26, -.012), .052), ((.140, .13, -.018), .046)], .05); d = su(.06, d, ell(p, V(0, .955, -.002), (.138, .085, .098))); return smax(d - e, p[:, 1] - 1.0, .01)
def slimboot(p, e=0.): q = mir(p); d = su(.03, cone(q, V(.137, .27, -.012), V(.141, .12, -.020), .056, .048), cone(q, V(.143, .060, -.044), V(.149, .052, .066), .044, .050), cone(q, V(.149, .050, .076), V(.154, .036, .158), .048, .030)); return smax(d - e, -(p[:, 1] - .002), .01)

# ---------- Nefra, Egypt: the spear dancer. Tall, still, gold at the throat, a black braided bob hung with beads ----------
def nefra():
    h = Boss('nefra', True, dict(ua=(1.10, 1.10, 1.03), fa=(1.08, 1.08, 1.03), chest=(1.05, 1.02, 1.), spine=(.92, .94, 1.), hips=(1.0, .98, 1.), th=(.98, .98, 1.10), sh=(.94, .96, 1.10), neck=(1.0, 1.0, 1.)), .010, .0, (0, .012, 0), .095); F = True
    base(h, trousers=lambda p: smax(slimleg(p, -.016 * np.clip((.60 - p[:, 1]) / .06, 0, 1)), .445 - p[:, 1], .008), boots=False, glove='skin'); h.add('gold', slimboot, (-.24, -.02, -.13), (.24, .33, .23), 900, ['shL', 'ftL', 'shR', 'ftR'], .0055); h.add('sole', lambda p: np.maximum(slimboot(p, .009), p[:, 1] - .026), (-.24, -.02, -.14), (.24, .05, .24), 240, ['ftL', 'ftR'], .006); f = vest(h, 'c1', low=.95); body_pens(h, 'c1', f, low=False)
    A = lambda p: smax(arm(p, F), .150 - np.abs(p[:, 0]), .01); h.add('skin', A, (-.62, .97, -.1), (.62, 1.52, .1), 1100, ARM, .0055); arm_pens(h, 'skin', A, True)
    # the broad collar: rows of gold, turquoise and red round the neck, with drops along its edge
    R_ = lambda p: np.hypot(p[:, 0] * .92, p[:, 2] + .012 - (p[:, 1] - 1.45) * .0); ds = lambda p: np.linalg.norm((p - V(0, 1.480, -.020)) * V(.95, 1.15, 1.05), axis=1); skin_ = lambda p: np.minimum(torso(p, F, .012), arm(p, F, .010))
    for i, (r0, r1, c) in enumerate([(.082, .098, 'gold'), (.098, .114, 'c2'), (.114, .124, 'gold'), (.124, .142, 'strap'), (.142, .152, 'gold'), (.152, .170, 'c2'), (.170, .184, 'gold')]):
        h.add(c, lambda p, r0=r0, r1=r1, i=i: np.maximum(np.abs(skin_(p) - .004) - .006 - (.0025 if c == 'gold' else 0), np.maximum(r0 - ds(p), ds(p) - r1)), (-.24, 1.26, -.20), (.24, 1.52, .18), 520, ['chest'], .0048, i == 6)
    for i in range(18):
        a = (i + .5) / 18 * 2 * np.pi; g = V(np.sin(a), -.86 + .20 * abs(np.sin(a)), np.cos(a)); g = g / np.linalg.norm(g); t = np.linspace(.10, .24, 200); P_ = V(0, 1.480, -.020) + t[:, None] * g; e = P_[np.argmin(np.abs(ds(P_) - .186))]
        for _ in range(8): gg, dd = grad(skin_, e[None]); e = e - gg[0] * (dd[0] - .008)
        h.add('gold', lambda p, e=e: ell(p, e + V(0, -.006, 0), (.0085, .016, .0085)), tuple(e - .024), tuple(e + .024), 50, ['chest'], .004, False)
    # gold on the arms, a gold belt, long white panels edged with turquoise
    bracer(h, .30, .98, 'gold', .010, 480); bracer(h, .44, .52, 'c2', .016, 200); bracer(h, .72, .80, 'c2', .015, 200); armband(h, .46, .62, 'gold', .009, 260); armband(h, .51, .57, 'c2', .014, 180)
    belt(h, 1.010, .034, 'gold', e=.018, tris=420); belt(h, 1.010, .012, 'c2', e=.024, tris=300)
    h.add('gold', lambda p: np.maximum(ell(p, V(0, 1.008, .108), (.048, .050, .024)), -9.), (-.07, .94, .07), (.07, 1.07, .15), 200, ['hips'], .0045); h.add('strap', lambda p: ell(p, V(0, 1.008, .126), (.026, .030, .014)), (-.04, .97, .10), (.04, 1.05, .15), 120, ['hips'], .004)
    for i, (x, z, o, w, l, c, e) in enumerate([(0, .108, (0, 0, 1), .072, .62, 'c1', 'c2'), (0, -.112, (0, 0, -1), .098, .66, 'c1', 'c2'), (.138, .01, (1, 0, .1), .060, .34, 'c2', 'gold'), (-.138, .01, (-1, 0, .1), .060, .34, 'c2', 'gold')]): tail(h, 'st%d' % i, x, z, o, w, l, c, e, 1.0)
    Q_ = [(0, 1.0 - .62 * 1.05 * q, .120 + .09 * q) for q in (0, .32, .66, .98)]; h.lock('gold', ['st00', 'st01', 'st02', 'st03'], Q_, .017, .007, ('v', 0, 0, 1), 9, 5, lambda t: .8 + .5 * t, raw=True)  # a gold strip that hangs exactly as the cloth does
    # greaves and sandals of gold
    greave = lambda p, e=0.: np.minimum(slimleg(p, .013 + e), slimboot(p, .008 + e)); h.add('gold', lambda p: smax(greave(p) - .007 * np.exp(-((mir(p)[:, 0] - .133) / .012) ** 2) * (p[:, 2] > 0), np.maximum(.13 - p[:, 1], p[:, 1] - .500 - .55 * np.clip(p[:, 2], -.03, .1)), .008), (-.27, .10, -.17), (.27, .60, .17), 1500 if S.DETAIL > .5 else 2600, ['shL', 'shR'], .0050)
    for y in (.20, .40): h.add('c2', lambda p, y=y: np.maximum(np.maximum(greave(p, .007), np.abs(p[:, 1] - y) - .010), -9.), (-.27, y - .03, -.17), (.27, y + .03, .17), 340, ['shL', 'shR'], .0048, False)
    # hair: a black bob of fine braids with a straight fringe, beads at the ends, a gold band and a sun disc
    cap(h, .015, 1.728, 1.60, tris=900); L = h.lock; Cc = V(0, 1.69, -.014)
    for i in range(23):
        a = -2.32 + 4.64 * i / 22 + np.pi; g = V(np.sin(a), 0, np.cos(a)); fr = np.clip(g[2], 0, 1); b = Cc + V(g[0] * .080, .070, g[2] * .092); e = Cc + V(g[0] * (.128 + .012 * (i % 2)), -.185 - .012 * (i % 2), g[2] * .128 - .004); m = Cc + V(g[0] * .136, -.020, g[2] * .138)
        L('hair', 'head', [tuple(b), tuple(m + V(0, .080, 0)), tuple(m + V(0, -.05, 0)), tuple(e)], .0170, .0145, ('v', *g), 9, 6, lambda t: (min(1, .6 + 2 * t)) * (1 + .13 * np.sin(t * 44)), raw=False)
        L('gold', 'head', [tuple(e + V(0, .016, 0)), tuple(e + V(0, .004, 0)), tuple(e + V(0, -.012, 0))], .0165, .0150, ('v', *g), 2, 6, lambda t: 1.0)
    for i in range(7): x = (i - 3) * .0215; z = .103 - x * x * 6.; L('hair', 'head', [(x * .8, 1.785, .040), (x, 1.768, z + .002), (x * 1.06, 1.712, z + .010), (x * 1.08, 1.686 + abs(x) * .06, z + .006)], .0135, .010, ('v', x * 6, 0, 1), 7, 6, lambda t: 1.0 if t < .97 else .9)
    def band(p): q = hp(p); return smax(ell(q, V(0, 1.690, -.014), (.121, .128, .134)), slab(q, V(0, 1.738, 0), V(0, 1, -.10), .0095), .003) * HS
    h.add('gold', band, (-.18, 1.66, -.20), (.18, 1.86, .19), 620, ['head'], .0048, False)
    h.add('gold', lambda p: np.maximum(np.hypot(hp(p)[:, 0], hp(p)[:, 1] - 1.782) - .030, np.abs(hp(p)[:, 2] - .112) - .007) * HS, (-.05, 1.76, .10), (.05, 1.86, .15), 200, ['head'], .0036, False); h.add('strap', lambda p: ell(hp(p), V(0, 1.782, .119), (.019, .019, .008)) * HS, (-.04, 1.78, .11), (.04, 1.85, .16), 120, ['head'], .0036, False)
    for s in (1, -1): L('c2', 'head', [(s * .030, 1.752, .112), (s * .062, 1.795, .100), (s * .078, 1.862, .070)], .013, .006, ('v', s * .4, 0, 1), 6, 5, lambda t: (.6 + 1.1 * t) * (1 - t ** 4)); L('gold', 'head', [(s * .020, 1.752, .116), (s * .040, 1.800, .108), (s * .046, 1.850, .090)], .009, .006, ('v', s * .3, 0, 1), 5, 5, lambda t: (.6 + 1.1 * t) * (1 - t ** 4))
    return h

# ---------- Lady Sterling, England: the fencer. A racing-green tailcoat, a white cravat, tall boots, a small tilted top hat ----------
def sterling():
    h = Boss('sterling', True, dict(ua=(.96, .96, 1.), fa=(.96, .96, 1.), chest=(.98, .98, 1.), spine=(.86, .90, 1.), hips=(.94, .94, 1.), th=(.94, .94, 1.08), sh=(.92, .94, 1.08), neck=(.94, .94, 1.)), .0, .0, (0, .006, 0), .075); F = True
    base(h, trousers=slimleg, boots=False, glove='cream')
    def shell(p, e=0.): q = mir(p); d = path(q, [((.124, .510, .012), .077), ((.131, .37, -.006), .079), ((.137, .26, -.012), .062), ((.140, .13, -.018), .053)], .04); d = su(.03, d, cone(q, V(.143, .064, -.044), V(.149, .056, .066), .046, .052), cone(q, V(.149, .052, .076), V(.154, .036, .160), .050, .030)); return smax(smax(d - e, -(p[:, 1] - .004), .01), p[:, 1] - .470 - .55 * np.clip(p[:, 2], 0, .1), .008)
    h.add('leather', shell, (-.26, -.02, -.15), (.26, .57, .24), 1500, ['shL', 'ftL', 'shR', 'ftR'], .0055); h.add('sole', lambda p: np.maximum(shell(p, .008), p[:, 1] - .026), (-.26, -.02, -.15), (.26, .05, .25), 240, ['ftL', 'ftR'], .006)
    h.add('strap', lambda p: np.maximum(shell(p, .008), np.abs(p[:, 1] - .455 - .55 * np.clip(p[:, 2], 0, .1)) - .024), (-.26, .40, -.14), (.26, .57, .17), 380, ['shL', 'shR'], .0055); h.add('metal', lambda p: np.maximum(shell(p, .009), np.abs(p[:, 1] - .125 - .25 * p[:, 2]) - .010), (-.24, .06, -.13), (.24, .20, .12), 240, ['shL', 'shR', 'ftL', 'ftR'], .0055, False)
    for q in ([(.150, .40, .10), (.146, .30, .10), (.150, .20, .08)], [(.100, .34, .10), (.120, .24, .08)]): h.ink('leather', shell, q, .0036, ['shL', 'shR'])
    # waistcoat, coat with wide lapels and silver edges
    w_ = vest(h, 'c2', low=.955); op = lambda p: np.interp(p[:, 1], [.96, 1.08, 1.18, 1.32, 1.46], [.105, .052, .040, .072, .100]); wa = lambda p, e=0.: smax(smax(torso(p, F, .023 + e) - .010 * np.exp(-((p[:, 1] - 1.12) / .05) ** 2) * 0, .985 - p[:, 1], .01), p[:, 1] - 1.470, .012)
    J_ = lambda p: smax(wa(p), np.where(p[:, 2] > 0, op(p) - np.abs(p[:, 0]), -1), .006); h.add('c1', J_, LO, HI, 1700, TOR + ['neck'], .0060); I = lambda q, both=True: h.ink('c1', J_, q, .0040, TOR, both); I([(.150, 1.34, .08), (.125, 1.24, .10), (.112, 1.10, .10), (.128, 1.0, .10)]); I([(.13, 1.36, -.12), (.090, 1.24, -.13), (.066, 1.10, -.12), (.075, 1.0, -.12)]); I([(0, 1.44, -.13), (.002, 1.25, -.13), (0, 1.0, -.12)], False)
    h.add('metal', lambda p: np.maximum(np.maximum(wa(p, .004), np.abs(np.abs(p[:, 0]) - op(p) - .002) - .0060), -p[:, 2] + .01), LO, HI, 460, TOR, .0048, False)
    lap = lambda p: np.maximum(np.maximum(wa(p, .010), np.maximum(op(p) - np.abs(p[:, 0]), np.abs(p[:, 0]) - op(p) - .046 * np.clip((p[:, 1] - 1.17) / .20, 0, 1) - (.022 * (np.abs(p[:, 1] - 1.385) > .010)) * (p[:, 1] > 1.36))), np.maximum(1.17 - p[:, 1], p[:, 1] - 1.455)) + (p[:, 2] < 0) * 1.; h.add('c1dark', lap, (-.22, 1.15, -.01), (.22, 1.48, .18), 520, TOR, .0048, False)
    for y in (1.075, 1.130): z = zat(lambda p: wa(p), .078, y); h.add('metal', lambda p, y=y, z=z: ell(mir(p), V(.078, y, z + .003), (.012, .012, .008)), (-.10, y - .02, z - .02), (.10, y + .02, z + .03), 110, TOR, .004, False)
    for y in (1.02, 1.075, 1.13, 1.185): z = zat(w_, 0, y); h.add('gold', lambda p, y=y, z=z: ell(p, V(0, y, z + .002), (.0095, .0095, .007)), (-.02, y - .02, z - .02), (.02, y + .02, z + .03), 60, TOR, .004, False)
    s = sleeves(h, 'c1', .012, .84, 1700); arm_pens(h, 'c1', s, False); bracer(h, .66, .84, 'c1dark', .021, 380); bracer(h, .81, .86, 'metal', .026, 240)
    def frill(p): q = mir(p); t = ((q - EL) @ D) / .255; g = np.arctan2(q[:, 2], (q - EL) @ V(.714, .70, 0)); return np.maximum(np.abs(arm(p, F, .012 + .055 * np.clip(t - .84, 0, .2) / .2) + .005 * np.sin(g * 9)) - .006, np.maximum(.84 - t, t - 1.03) * .255)
    h.add('cream', frill, (-.62, .94, -.12), (.62, 1.16, .12), 620, ['faL', 'faR'], .0055, False)
    # the cravat: three falls of ruffles and a red stone
    h.add('cream', lambda p: smax(cone(p, V(0, 1.44, -.018), V(0, 1.520, -.010), .058, .052), np.maximum(1.440 - p[:, 1], p[:, 1] - 1.520), .008), (-.09, 1.42, -.10), (.09, 1.54, .07), 220, ['neck', 'chest'], .006)
    for i, (y, w, l) in enumerate([(1.330, .054, .085), (1.375, .048, .080), (1.420, .042, .075)]):
        for x in (-1, 0, 1): z = zat(lambda p: torso(p, F, .020), 0, y); h.lock('cream', 'chest', [(x * w * .25, y + .030, z + .006 + i * .004), (x * w * .62, y, z + .020 + i * .004), (x * w * .92, y - l * .62, z + .012 + i * .002)], .026, .010, ('v', x * .4, 0, 1), 6, 6, lambda t: (.55 + .8 * t) * (1 if t < .93 else .8), raw=True)
    h.add('gold', lambda p: ell(p, V(0, 1.448, .092), (.020, .020, .012)), (-.03, 1.42, .06), (.03, 1.48, .12), 100, ['chest'], .004, False); h.add('c2', lambda p: ell(p, V(0, 1.448, .101), (.0125, .0125, .009)), (-.02, 1.43, .08), (.02, 1.47, .12), 80, ['chest'], .0036, False)
    # the tails, crimson inside, and a sword belt
    belt(h, .985, .018, 'strap', e=.030, tris=360); h.add('gold', lambda p: box(p, V(0, .985, .128), (.024, .024, .010), .006), (-.04, .94, .09), (.04, 1.03, .16), 80, ['hips'], .0045)
    for i, (x, z, w, o, end) in enumerate([(.074, -.104, .082, (.34, 0, -1), .30), (-.074, -.104, .082, (-.34, 0, -1), .30), (.148, -.028, .062, (1, 0, -.4), .52), (-.148, -.028, .062, (-1, 0, -.4), .52)]):
        o = V(*o) / np.linalg.norm(o); T = [(0, 1.0), (.6, 1 - (1 - end) * .3), (1.2, 1 - (1 - end) * .68), (1.6, end)]; pt = lambda k, y, g=0.: tuple(V(x, y, z) + o * (.085 * k + g)); ch = h.chain('ct%d' % i, 'hips', [pt(k, y) for k, y in ((0, .98), (.55, 1 - (1 - end) * .28), (1.1, 1 - (1 - end) * .6), (1.45, end + .10))]); W = lambda t: (.95 + .28 * t) * (1 if t < .9 else 1 - (t - .9) * 5)
        h.lock('c1', ch, [pt(*t) for t in T], w, .009, ('v', *o), 10, 6, W, raw=True); h.lock('c2', ch, [pt(*t, -.010) for t in T], w * .98, .005, ('v', *o), 10, 6, W, raw=True); h.lock('metal', ch, [pt(*t, .003) for t in T], w * 1.03, .005, ('v', *o), 10, 6, W, raw=True)
    # copper hair: swept to one side, pinned up in a knot, one long curl; the hat tilted over the right eye
    cap(h, .013, 1.722, 1.60, tris=800); L = h.lock; pr = lambda t: min(1, .7 + 1.4 * t) * (1 - t ** 3)
    for a, b, c, d, w in [((-.030, 1.765, .068), (.030, 1.812, .100), (.090, 1.764, .062), (.099, 1.690, .016), .030), ((-.035, 1.770, .056), (.060, 1.822, .060), (.112, 1.730, .010), (.092, 1.620, -.050), .036), ((-.030, 1.760, .070), (-.070, 1.790, .075), (-.104, 1.735, .030), (-.094, 1.650, -.034), .028), ((-.03, 1.780, .03), (-.085, 1.800, .01), (-.112, 1.700, -.05), (-.05, 1.62, -.11), .036), ((.02, 1.79, .02), (.07, 1.80, -.07), (.08, 1.69, -.14), (.02, 1.62, -.125), .040), ((-.02, 1.79, .0), (-.05, 1.80, -.09), (-.07, 1.69, -.145), (-.01, 1.62, -.125), .040)]: L('hair', 'head', [a, b, c, d], w, .017, ('p', 0, 1.66, -.02), 9, 6, pr)
    for x0, x1, y1, w in ((-.050, -.016, 1.694, .020), (-.030, .030, 1.690, .024), (-.010, .066, 1.684, .024), (.020, .084, 1.690, .018)): L('hair', 'head', [(x0, 1.772, .060), ((x0 + x1) / 2 - .01, 1.790, .112), (x1 * .9, 1.745, .116 - abs(x1) * .35), (x1 * 1.12, y1, .110 - abs(x1) * .55)], w, .011, ('p', 0, 1.66, -.02), 8, 6, lambda t: min(1, .6 + 2 * t) * (1 - t ** 2.4))
    h.add('hair', lambda p: ell(hp(p), V(0, 1.640, -.140), (.052, .050, .044)) * HS - .004 * np.sin(np.arctan2(p[:, 0], p[:, 1] - 1.653) * 3 + np.hypot(p[:, 0], p[:, 1] - 1.653) * 90), (-.08, 1.57, -.24), (.08, 1.74, -.09), 420, ['head'], .005)
    for s, n in ((1, 3), (-1, 2)):
        for i in range(n): x = s * (.094 - i * .010); z = -.012 - i * .038; L('hair', 'head', [(x, 1.660, z), (x * 1.18, 1.600, z + .012), (x * .98, 1.545, z - .006), (x * 1.16, 1.490, z + .010), (x * 1.0, 1.435 - .03 * (i == 0), z)], .0155, .011, ('p', 0, 1.6, -.02), 11, 6, lambda t: (1 - t ** 3) * (1 + .15 * np.sin(t * 20)), thru=True)
    B_ = rot(.10, 0, .36); HP = V(-.034, 1.765, .010); tq = lambda p: (hp(p) - HP) @ B_
    h.add('c1', lambda p: smax(np.hypot(tq(p)[:, 0], tq(p)[:, 2]) - .066 - .12 * np.clip(tq(p)[:, 1] - .03, 0, 1), np.maximum(-tq(p)[:, 1], tq(p)[:, 1] - .105), .006) * HS, (-.26, 1.78, -.13), (.09, 2.06, .16), 620, ['head'], .0050)
    h.add('c1', lambda p: np.maximum(np.hypot(tq(p)[:, 0] / 1.0, tq(p)[:, 2]) - .108, np.abs(tq(p)[:, 1] - .004 - 1.6 * tq(p)[:, 0] ** 2) - .0055) * HS, (-.26, 1.72, -.15), (.13, 1.96, .18), 520, ['head'], .0048, False)
    h.add('c2', lambda p: np.maximum(np.hypot(tq(p)[:, 0], tq(p)[:, 2]) - .072, np.abs(tq(p)[:, 1] - .024) - .013) * HS, (-.24, 1.76, -.13), (.09, 1.98, .16), 300, ['head'], .0048, False)
    c = HP + B_ @ V(.060, .026, .044)
    for d, l, w, k in (((.35, 1, -.35), .20, .022, 'cream'), ((.6, .8, -.5), .15, .018, 'metal')): d = V(*d) / np.linalg.norm(d); L(k, 'head', [tuple(c), tuple(c + d * l * .5 + V(.02, .02, 0)), tuple(c + d * l * .9 + V(.03, 0, -.04)), tuple(c + d * l + V(.05, -.05, -.07))], w, .006, ('v', 1, 0, .8), 8, 5, lambda t: min(1, .3 + 2 * t) * (1 - t ** 3))
    h.add('gold', lambda p: ell(hp(p), c, (.013, .013, .013)) * HS, tuple((c - HC) * HS + HC - .02), tuple((c - HC) * HS + HC + .02), 60, ['head'], .0036, False)
    return h

BOSS = dict(zuma=zuma, freya=freya, oyama=oyama, orbit=orbit, vento=vento, trueno=trueno, nefra=nefra, sterling=sterling)
def one(n):
    S.DETAIL = .62; k, d = BOSS[n]().build()
    for key, det, keys in (('low', .09, ('p', 'f', 'bi', 'bw', 'head')), ('mid', .24, ('p', 'n', 'sa', 'uv', 'f', 'bi', 'bw', 'head'))): S.DETAIL = det; q = BOSS[n]().build()[1]; d[key] = {x: q[x] for x in keys}
    file = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/parts/hero-%s.js' % n); open(file, 'w').write('export default ' + json.dumps({n: d}, separators=(',', ':')) + ';\n'); print('saved', n, os.path.getsize(file) // 1024, 'KB', flush=True)
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: list(ex.map(one, sys.argv[1:] or list(BOSS)))
