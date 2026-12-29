"""Sculpts the World Tour's bosses, one file each in site/parts/ [owner, Dec 28, 2026: named, awesome, each a different build].
Built like the heroes (sculpt.py), then every bone is made thicker or slimmer, so a bruiser and a sumo share the game's skeleton and moves. Run: python tools/bosses.py [zuma freya oyama orbit]"""
import base64, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import sculpt as S
from sculpt import *

class Boss(S.Hero):
    """grow: bone -> (across the bone, front to back, along it). wide: how far the shoulders move out. """
    def __init__(s, name, fem, grow, wide=0., hipw=0., sink=(0, 0, 0), rise=0.): super().__init__(name, fem); s.rise = rise; s.grow, s.wide, s.hipw, s.sink = grow, wide, hipw, V(*sink)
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

def base(h, face=True, trousers=None, boots=True, glove='leather', looseness=1.):
    F = h.fem
    if face: plain_head(F)(h)
    h.add('skin', lambda p: neck(p, F), (-.08, 1.39, -.1), (.08, 1.64, .07), 200, ['neck', 'head', 'chest'], .007)
    f = trousers or (lambda p: smax(leg(p, 0, looseness), p[:, 1] - 1.0, .01)); h.add('cloth', f, (-.34, .14, -.20), (.34, 1.04, .22), 1900, LEG, .007)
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

# ---------- Oyama, Japan: the sumo in black armour [owner's picture: horned helmet, purple mask, laced plates, a rope belt] ----------
def oyama():
    h = Boss('oyama', False, dict(ua=(1.62, 1.62, 1.), fa=(1.55, 1.55, 1.), ha=(1.40, 1.40, 1.18), chest=(1.30, 1.22, 1.), spine=(1.18, 1.16, 1.), hips=(1.20, 1.14, 1.), th=(1.52, 1.46, 1.), sh=(1.36, 1.36, 1.), ft=(1.24, 1.16, 1.), neck=(1.9, 1.8, 1.)), .120, .062, (0, -.075, .035)); F = False
    trousers = lambda p: smax(su(.05, leg(p, .006, .4), cone(mir(p), V(.10, .90, -.004), V(.128, .54, .0), .112, .096)), np.maximum(p[:, 1] - 1.0, .40 - p[:, 1]), .01); base(h, trousers=trousers)
    belly = lambda p: su(.09, torso(p, F, .010), ell(p, V(0, 1.120, .055), (.262, .215, .240)), ell(p, V(0, 1.325, .006), (.226, .160, .142)), cone(mir(p), V(.02, 1.53, -.02), V(.19, 1.43, -.01), .060, .062))
    def lames(e=.0, step=.080):  # rows of laced plates, each lapping the one below
        def f(p): u = ((p[:, 1] - .955) / step) % 1; return belly(p) - .015 - e - .018 * (1 - u)
        return f
    B, HB = (-.36, .86, -.30), (.36, 1.64, .37); row = lames(); cut = lambda p: np.maximum(np.maximum(.955 - p[:, 1], p[:, 1] - 1.445 + 1.1 * np.clip(.10 - np.abs(p[:, 0]), 0, 1) * (p[:, 2] > 0) * .55), -cone(mir(p), SH + V(.015, -.005, 0), SH + V(.09, -.03, 0), .078, .092))
    h.add('metal', lambda p: smax(row(p), cut(p), .008), B, HB, 4600, TOR, .0050); h.add('cloth', lambda p: smax(belly(p), p[:, 1] - 1.580, .012), B, HB, 800, TOR + ['neck'], .008)
    for i in range(1, 7):  # the seams between rows, then the gold lacing
        y = .955 + i * .080 - .003; k = np.interp(y, [1.12, 1.45], [1, .72]); h.ink('metal', lambda p: smax(row(p), cut(p), .008), [(np.sin(a) * .31 * k, y, np.cos(a) * .325 * k) for a in np.linspace(-1.35, 1.35, 13)], .0060, TOR, False)
    def ties(p):
        a = np.arctan2(p[:, 0], p[:, 2]); u = ((p[:, 1] - .955) / .080) % 1; k = a / .33; return np.maximum(np.maximum(np.abs(row(p)) - .0065, np.abs(u - .52) * .080 - .0165), np.maximum(np.abs(np.abs(k - np.round(k)) * .33 * .25 - .0125) - .0052, cut(p) + .012))
    h.add('gold', ties, B, HB, 1500, TOR, .0040, False)
    h.add('gold', lambda p: np.maximum(np.abs(row(p) - .004) - .007, np.abs(cut(p) + .006) - .006) + (p[:, 1] < 1.30) * 1., (-.34, 1.25, -.26), (.34, 1.50, .30), 900, TOR, .0055, False)
    h.add('gold', lambda p: smax(ell(p, V(0, 1.265, .248), (.054, .054, .024)), -9 + 0 * p[:, 0], .01), (-.07, 1.20, .19), (.07, 1.33, .30), 240, ['chest'], .0045); h.add('c2', lambda p: np.minimum(ell(p, V(0, 1.265, .266), (.034, .034, .014)), 9), (-.05, 1.22, .22), (.05, 1.31, .30), 150, ['chest'], .004)
    # the rope: two thick turns, knotted in front, its ends hanging
    def rope(y, R):
        def f(p): a = np.arctan2(p[:, 0], p[:, 2] - .03); r = np.hypot(p[:, 0] / 1.04, p[:, 2] - .03) - R; v = p[:, 1] - y - .010 * np.cos(a); t = np.arctan2(v, r); return np.hypot(r, v) - .031 - .0085 * np.abs(np.cos(1.5 * t + a * 13)) + .004
        return f
    for y, R in ((1.018, .272), (.960, .262)): h.add('cream', rope(y, R), (-.38, .89, -.32), (.38, 1.10, .38), 1700, ['hips', 'spine'], .0055, False)
    h.add('cream', lambda p: su(.012, ell(p, V(0, .990, .325), (.056, .050, .036)), ell(mir(p), V(.062, 1.008, .312), (.044, .036, .030))) - .004 * np.abs(np.sin(p[:, 0] * 120 + p[:, 1] * 90)), (-.14, .90, .24), (.14, 1.08, .40), 620, ['hips'], .0055, False)
    for i, s in enumerate((1, -1)): ch = h.chain('kb%d' % i, 'hips', [(s * .030, .96, .340), (s * .045, .83, .352), (s * .055, .71, .352)]); h.lock('cream', ch, [(s * .02, .975, .337), (s * .045, .85, .364), (s * .06, .67, .354)], .024, .022, ('v', 0, 0, 1), 9, 7, lambda t: 1 + .10 * np.sin(t * 40) + (.45 if t > .90 else 0), raw=True)
    # skirt: stiff laced panels all the way round
    for i in range(8):
        a = (i + .5) / 8 * 2 * np.pi; o = (np.sin(a), 0, np.cos(a)); x, z = o[0] * .262, o[2] * .240 + .030; k = [0, .5, 1]; ch = h.chain('sa%d' % i, 'hips', [(x * (1 + .28 * q), .965 - .33 * q, z * (1 + .28 * q)) for q in k]); cr = [(x * (1 + .30 * q), .985 - .36 * q, z * (1 + .30 * q)) for q in (0, .33, .66, 1)]
        h.lock('metal', ch, cr, .092, .012, ('v', *o), 15, 6, lambda t: 1.02 + .20 * t + .11 * ((t * 5) % 1), raw=True)
        for j in range(4):
            q = (j + .62) / 5 * 1.; c = V(x * (1 + .30 * q), .985 - .36 * q, z * (1 + .30 * q)) + V(*o) * .013; b = ch[min(2, int(q * 3))]
            for s in (-1, 1): e = c + V(o[2], 0, -o[0]) * s * .042; h.lock('gold', b, [tuple(e + V(0, .010, 0)), tuple(e), tuple(e - V(0, .010, 0))], .0065, .005, ('v', *o), 2, 5, lambda t: 1, raw=True)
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
    s = sleeves(h, 'cloth', .010, .6, 900); arm_pens(h, 'cloth', s, False)
    armplate(h, 'metal', lambda t: .018 + .010 * (1 - (t * 4 % 1)), .02, .96, tris=1000); armplate(h, 'gold', .031, .90, .99, tris=260); armplate(h, 'c2', .034, .0, .07, tris=260)
    h.add('metal', lambda p: smax(smax(hand(p) - .008, ((mir(p) - WR) @ D) - .070, .006), -((mir(p) - WR) @ V(.714, .70, 0)) + .004, .006), (-.72, .82, -.10), (.72, 1.12, .10), 520, ['haL', 'haR'], .0055)
    # shins and knees
    h.add('metal', lambda p: np.maximum(smax(boot(p, .014) , np.maximum(.095 - p[:, 1], p[:, 1] - .30), .008), -.045 - p[:, 2]), (-.26, .07, -.07), (.26, .33, .17), 700, ['shL', 'shR'], .0055)
    h.add('metal', lambda p: np.maximum(smax(path(mir(p), [((.134, .44, .002), .098), ((.138, .26, -.010), .080)]) - .006 * ((p[:, 1] * 22) % 1), np.maximum(.24 - p[:, 1], p[:, 1] - .455), .008), -9.), (-.28, .22, -.14), (.28, .48, .16), 1100, ['shL', 'shR'], .0055)
    h.add('metal', lambda p: np.maximum(ell(mir(p), V(.126, .520, .070), (.086, .080, .072)), .02 - p[:, 2]), (-.28, .42, .0), (.28, .62, .18), 460, ['thL', 'shL', 'thR', 'shR'], .0055)
    for y in (.250, .445): h.add('gold', lambda p, y=y: np.maximum(path(mir(p), [((.134, .44, .002), .108), ((.138, .26, -.010), .091)]), np.abs(p[:, 1] - y) - .009), (-.28, y - .03, -.14), (.28, y + .03, .16), 220, ['shL', 'shR'], .0055, False)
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

# ---------- Max Orbit, USA: the champion. Seven foot, lean and carved, silver hair to the waist, a long open coat, a slim blade, and boots that fly.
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
    # hair: silver, swept straight back off the brow in one great wave, falling past the waist; a single loose strand
    cap(h, .012, 1.722, 1.60, tris=800); L = h.lock; pr = lambda t: min(1, .70 + 1.6 * t) * (1 - t ** 3)
    for i, (x, up) in enumerate([(-.066, .010), (-.042, .044), (-.015, .064), (.015, .070), (.042, .050), (.066, .014)]): L('hair', 'head', [(x * .84, 1.712 - abs(x) * .22, .088 - abs(x) * .42), (x * 1.16, 1.790 + up, .102 - abs(x) * .5), (x * 1.42, 1.815 + up, -.030), (x * 1.38, 1.735 + up * .5, -.130)], .034, .026, ('p', 0, 1.66, -.02), seg=10, prof=pr)
    for s in (1, -1): L('hair', 'head', [(s * .072, 1.735, .050), (s * .114, 1.735, .010), (s * .112, 1.660, -.070), (s * .080, 1.580, -.135)], .032, .015, ('p', 0, 1.64, -.02), seg=8, prof=pr); L('hair', 'head', [(s * .074, 1.722, .050), (s * .112, 1.700, .040), (s * .104, 1.600, .026), (s * .098, 1.470, .030)], .015, .009, ('p', 0, 1.64, -.02), seg=8, prof=lambda t: 1 - t ** 2.2)
    L('hair', 'head', [(.022, 1.762, .076), (.050, 1.800, .128), (.062, 1.720, .132), (.046, 1.632, .118)], .013, .008, ('p', 0, 1.66, -.02), seg=9, prof=lambda t: 1 - t ** 2.4)
    bk = h.chain('br', 'head', [(0, 1.74, -.12), (0, 1.56, -.215), (0, 1.36, -.245), (0, 1.16, -.250), (0, .96, -.255), (0, .78, -.255)]); Q_ = lambda t: min(1, .60 + 1.6 * t) * (1 - t ** 3.2)
    for i in range(11):
        a = (i - 5) / 5; e = .74 + .055 * (i % 3) + .12 * abs(a); L('hair', bk, [(a * .070, 1.800 - .03 * a * a, -.060), (a * .125, 1.760, -.140 + .05 * a * a), (a * .150, 1.56, -.205 + .055 * a * a), (a * .150 + .012 * (-1) ** i, 1.28, -.245 + .045 * a * a), (a * .125, 1.02, -.250 + .035 * a * a), (a * .100 + .018 * (-1) ** i, e, -.245)], .036, .020, ('v', a * .9, .1, -1), seg=13, prof=Q_)
    return h

BOSS = dict(zuma=zuma, freya=freya, oyama=oyama, orbit=orbit)
def one(n):
    S.DETAIL = .62; k, d = BOSS[n]().build()
    for key, det, keys in (('low', .09, ('p', 'f', 'bi', 'bw', 'head')), ('mid', .24, ('p', 'n', 'sa', 'uv', 'f', 'bi', 'bw', 'head'))): S.DETAIL = det; q = BOSS[n]().build()[1]; d[key] = {x: q[x] for x in keys}
    file = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/parts/hero-%s.js' % n); open(file, 'w').write('export default ' + json.dumps({n: d}, separators=(',', ':')) + ';\n'); print('saved', n, os.path.getsize(file) // 1024, 'KB', flush=True)
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: list(ex.map(one, sys.argv[1:] or list(BOSS)))
