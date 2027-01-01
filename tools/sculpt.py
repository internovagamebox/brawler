"""Sculpts the four heroes and writes one file for each in site/parts/.
Each body part is a smooth solid (a signed distance field) turned into a mesh, trimmed to a phone-sized
triangle count, shaded for creases, and bound to a skeleton. Hair and cloth tails are drawn as tapered locks.
Units: metres, about 1.8 tall, facing +z, arms out in an A shape. Left is +x. Run: python tools/sculpt.py
"""
import base64, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from skimage import measure
import fast_simplification as fs
DETAIL = .56  # share of the full triangle count kept, to stay inside the phone budget
FINE = 1.  # the higher-detail trial (tarnhd) is cut from a finer grid and has rounder locks

V = lambda *a: np.array(a, float)
SLOT = dict(skin=0, hair=1, c1=2, c2=3, cloth=4, leather=5, sole=6, metal=7, gold=8, cream=9, c1dark=10, strap=11)

# ---------- skeleton ----------
D = V(.70, -.714, 0)
J = {'hips': V(0, .96, 0), 'spine': V(0, 1.07, 0), 'chest': V(0, 1.22, 0), 'neck': V(0, 1.465, -.012), 'head': V(0, 1.555, 0)}
PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
SH = V(.195, 1.405, -.01); EL = SH + .285 * D; WR = EL + .255 * D; HA = WR + .075 * D
for s, n in ((1, 'L'), (-1, 'R')):
    m = V(s, 1, 1)
    J.update({'ua' + n: SH * m, 'fa' + n: EL * m, 'ha' + n: WR * m, 'th' + n: V(.095, .92, 0) * m, 'sh' + n: V(.125, .505, .012) * m, 'ft' + n: V(.142, .095, -.02) * m})
    PAR.update({'ua' + n: 'chest', 'fa' + n: 'ua' + n, 'ha' + n: 'fa' + n, 'th' + n: 'hips', 'sh' + n: 'th' + n, 'ft' + n: 'sh' + n})
END = {'hips': V(0, .9, 0), 'spine': J['chest'], 'chest': V(0, 1.42, 0), 'neck': J['head'], 'head': V(0, 1.75, 0), 'uaL': EL, 'faL': WR, 'haL': HA, 'thL': J['shL'], 'shL': J['ftL'], 'ftL': V(.15, .04, .13)}
for k in list(END):
    if k.endswith('L'): END[k[:-1] + 'R'] = END[k] * V(-1, 1, 1)

# ---------- solids ----------
def ell(p, c, r):
    q = p - c; r = np.asarray(r, float); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cone(p, a, b, ra, rb):
    ba = b - a; t = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); return np.linalg.norm(p - a - t[:, None] * ba, axis=1) - (ra + (rb - ra) * t)
def path(p, pts, k=.03):
    d = None
    for (a, ra), (b, rb) in zip(pts, pts[1:]):
        q = cone(p, V(*a), V(*b), ra, rb); d = q if d is None else smin(d, q, k)
    return d
def box(p, c, h, r=.006, rot=None):
    q = p - c
    if rot is not None: q = q @ rot
    q = np.abs(q) - np.asarray(h) + r; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def su(k, *ds):
    d = ds[0]
    for q in ds[1:]: d = smin(d, q, k)
    return d
mir = lambda p: np.column_stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]])
def slab(p, c, n, w): n = n / np.linalg.norm(n); return np.abs((p - c) @ n) - w
def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])

# ---------- body forms ----------
def torso(p, fem, e=0):
    q = mir(p)
    if fem:
        d = su(.06, ell(p, V(0, 1.31, -.008), (.148, .15, .092)), ell(p, V(0, 1.135, .002), (.104, .13, .076)), ell(p, V(0, .985, -.004), (.142, .09, .103)))
        d = su(.04, d, ell(q, V(.066, 1.325, .058), (.062, .058, .052)))
        d = su(.045, d, cone(q, V(0, 1.45, -.02), V(.15, 1.415, -.014), .04, .04))
    else:
        d = su(.06, ell(p, V(0, 1.325, -.012), (.172, .15, .106)), ell(p, V(0, 1.135, .002), (.124, .135, .084)), ell(p, V(0, .985, -.002), (.138, .09, .098)))
        d = su(.03, d, ell(q, V(.074, 1.36, .056), (.084, .058, .046)), ell(q, V(.13, 1.27, -.03), (.055, .11, .06)))
        d = su(.045, d, cone(q, V(0, 1.468, -.03), V(.165, 1.42, -.016), .046, .044))
    return d - e
def arm(p, fem, e=0):
    q = mir(p); f = .86 if fem else 1; o = V(0, 0, 1); up = V(.714, .70, 0)
    d = su(.03, cone(q, SH - .01 * D, SH + .11 * D, .070 * f, .050 * f), cone(q, SH, EL, .052 * f, .041 * f))
    if True: d = su(.022, d, ell((q - SH - .165 * D - .016 * o) @ np.array([D, up, o]).T, V(0, 0, 0), (.08, .040 * f, .040 * f)), ell((q - SH - .15 * D + .02 * o) @ np.array([D, up, o]).T, V(0, 0, 0), (.085, .038 * f, .036 * f)))
    d = su(.025, d, cone(q, EL, WR, .042 * f, .030 * f), ell((q - EL - .07 * D - .008 * up) @ np.array([D, up, o]).T, V(0, 0, 0), (.085, .046 * f, .043 * f)))
    return d - e
def leg(p, e=0, loose=1.):
    q = mir(p); y = q[:, 1]; cx = np.interp(y, [.1, .5, .92], [.142, .125, .095]); cz = np.interp(y, [.1, .3, .5, .92], [-.02, -.008, .012, 0])
    d = path(q, [((.08, .93, -.004), .100), ((.112, .70, .004), .090), ((.124, .52, .012), .083), ((.133, .37, -.002), .096), ((.137, .285, -.01), .090), ((.139, .235, -.014), .066)], .05)
    d = su(.06, d, ell(p, V(0, .955, -.002), (.142, .085, .102)))
    a = np.arctan2(q[:, 0] - cx, q[:, 2] - cz)  # cloth folds, gathering at the knee and above the boot
    w1 = np.exp(-((y - .29) / .075) ** 2); w2 = np.exp(-((y - .52) / .08) ** 2) * (.5 + .5 * np.cos(a)); w3 = np.exp(-((y - .84) / .07) ** 2) * .7
    fold = w1 * .0085 * np.sin(y * 165 + 1.6 * np.sin(a * 2) + 1.2 * np.sin(a * 3 + 1)) + w2 * .006 * np.sin(y * 120 + 2 * np.sin(a)) + w3 * .005 * np.sin((y + q[:, 0] * .9) * 110) + .004 * np.sin(a * 4 + y * 14) * np.clip((.8 - y) * 3, 0, 1)
    return d + fold * loose - e
def boot(p, e=0):
    q = mir(p); d = su(.03, cone(q, V(.139, .27, -.014), V(.142, .12, -.02), .064, .052), cone(q, V(.143, .06, -.045), V(.15, .052, .07), .050, .056), cone(q, V(.15, .05, .08), V(.156, .038, .15), .055, .042))
    return smax(d - e, -(p[:, 1] - .002), .01)
def hand(p, grow=1.0):
    q = mir(p); n = V(.714, .70, 0); t = V(0, 0, 1); q = (q - WR) @ np.column_stack([D, t, n]) / 1.22
    d = box(q, V(.042, 0, .004), (.036, .036, .024), .018)
    for i in range(4):
        z = (i - 1.5) * .0195; r = [.0115, .0125, .0125, .012][i]; k = .076 - abs(i - 1.8) * .003
        f = path(q, [((.06, z, .018), r), ((k + .004, z, .006), r), ((k, z, -.026), r), ((.044, z, -.034), r * .95)], .004); d = smin(d, f, .005)
    d = smin(d, path(q, [((.02, .034, -.002), .015), ((.05, .044, -.018), .0135), ((.062, .022, -.040), .012)], .01), .008)
    return d * 1.22
HS = 1.13; HC = V(0, 1.535, -.005)  # head scale and pivot
hp = lambda p: (p - HC) / HS + HC
def head(p, fem):
    p = hp(p); q = mir(p); j = .92 if fem else 1; w = .95 if fem else 1
    d = su(.05, ell(p, V(0, 1.672, -.012), (.086, .098, .100)), ell(p, V(0, 1.630, .018), (.066 * w, .078, .070)))
    d = su(.030, d, cone(q, V(.047 * j, 1.588, .014), V(.011 * j, 1.547, .066), .021 * w, .0135 if fem else .0155))  # a slim jaw running to a small firm chin
    d = su(.022, d, ell(q, V(.047 * w, 1.622, .046), (.020, .015, .024)))  # cheekbone
    d = su(.012, d, cone(q, V(.012, 1.667, .083), V(.050 * w, 1.670, .062), .0060, .0045))  # brow ridge
    d = smax(d, -ell(q, V(.036, 1.651, .113), (.027, .0135, .024)), .014)
    d = su(.014, d, cone(p, V(0, 1.658, .083), V(0, 1.604, .1015), .0040, .0052 if fem else .0060))  # long straight nose
    d = su(.022, d, ell(p, V(0, 1.571, .072), (.020, .010, .0115)))  # a soft swell for the mouth; the lips themselves are drawn
    d = su(.01, d, ell(q, V(.087, 1.637, -.008), (.010, .026, .017)))
    return d * HS
def neck(p, fem): f = .84 if fem else 1; return cone(p, V(0, 1.43, -.022), V(0, 1.60, -.012), .052 * f, .046 * f)

# ---------- meshing ----------
def polygonise(f, lo, hi, res, tris):
    tris = max(60, int(tris * DETAIL)); res = res * FINE
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / res).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); d = np.concatenate([f(c) for c in np.array_split(P, max(1, len(P) // 400000))]).reshape(n)
    v, t, _, _ = measure.marching_cubes(d, 0, spacing=(res,) * 3); v = v + lo
    if len(t) > tris: v, t = fs.simplify(v.astype(np.float32), t.astype(np.uint32), target_reduction=1 - tris / len(t), agg=3 if DETAIL > .5 else 5 if DETAIL > .2 else 9); v = v.astype(float)
    for _ in range(2): g, dd = grad(f, v); v = v - g * dd[:, None] * .8
    g, _ = grad(f, v); c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (np.einsum('ij,ij->i', c, g[t[:, 0]]) < 0).mean() > .5: t = t[:, ::-1]
    return v, t, g
def grad(f, v, h=.0025):
    g = np.column_stack([f(v + np.eye(3)[i] * h) - f(v - np.eye(3)[i] * h) for i in range(3)]) / (2 * h); l = np.linalg.norm(g, axis=1, keepdims=True); return g / np.maximum(l, 1e-6), f(v)

def loft(ctrl, w, th, out, seg=8, sides=6, prof=None, twist=0., thru=False):
    """A tapered lock along a smooth curve. out: direction the broad face looks (vector, or a point to look away from)."""
    ctrl = np.array(ctrl, float); n = len(ctrl); ts = np.linspace(0, 1, seg + 1); pts = []
    if thru:  # a curve through every point, for waves
        for t in ts: u = t * (n - 1); i = min(int(u), n - 2); u -= i; a, b, p0, p3 = ctrl[i], ctrl[i + 1], ctrl[max(i - 1, 0)], ctrl[min(i + 2, n - 1)]; pts.append(.5 * (2 * a + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3))
    for t in ts if not thru else []:  # Bezier of any order
        c = ctrl.copy()
        while len(c) > 1: c = c[:-1] * (1 - t) + c[1:] * t
        pts.append(c[0])
    pts = np.array(pts); tan = np.gradient(pts, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True); prof = prof or (lambda t: min(1, .55 + 2.2 * t) * (1 - t ** 2.2)); v, nr = [], []
    for i, t in enumerate(ts):
        o = np.array(out[1:]) if out[0] == 'v' else pts[i] - np.array(out[1:]); o = o - (o @ tan[i]) * tan[i]; o /= np.linalg.norm(o) + 1e-9; b = np.cross(tan[i], o); k = max(prof(t), .012)
        for s in range(sides):
            a = 2 * np.pi * s / sides + twist * t; c, q = np.cos(a), np.sin(a); v.append(pts[i] + b * c * w * k + o * q * th * k); m = b * c / w + o * q / th; m /= np.linalg.norm(m); m = tan[i] * .9 + m * .1 if i == seg and k < .05 else m; nr.append(m / np.linalg.norm(m))
    f = []
    for i in range(seg):
        for s in range(sides): a, b2 = i * sides + s, i * sides + (s + 1) % sides; f += [[a, b2, a + sides], [b2, b2 + sides, a + sides]]
    for s in range(1, sides - 1): f.append([0, s + 1, s]); k = seg * sides; f.append([k, k + s, k + s + 1])
    v, nr, f = np.array(v), np.array(nr), np.array(f); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); 
    if np.einsum('ij,ij->i', c, nr[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    return v, f, nr, np.repeat(ts, sides)

def pen(f, mv, mt, pts, w, step=.007, lift=.0024):
    """A tapered ribbon along a path, resting on the finished mesh."""
    ctrl = np.array(pts, float); L = np.linalg.norm(np.diff(ctrl, axis=0), axis=1).sum(); n = max(4, int(L / step)); c = []
    for t in np.linspace(0, 1, n + 1):  # passes through every point given
        u = t * (len(ctrl) - 1); i = min(int(u), len(ctrl) - 2); u -= i; a, b = ctrl[i], ctrl[i + 1]; p0, p3 = ctrl[max(i - 1, 0)], ctrl[min(i + 2, len(ctrl) - 1)]
        c.append(.5 * (2 * a + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3))
    c = np.array(c)
    for _ in range(12): g, d = grad(f, c); c = c - g * np.clip(d, -.01, .01)[:, None] * .8
    g, _ = grad(f, c); tan = np.gradient(c, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9; side = np.cross(tan, g); side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    k = np.sin(np.pi * np.linspace(.06, .97, n + 1)) ** .6 * w / 2; v = []
    A, E1, E2 = mv[mt[:, 0]], mv[mt[:, 1]] - mv[mt[:, 0]], mv[mt[:, 2]] - mv[mt[:, 0]]
    for i in range(n + 1):
        for s in (-1, 1):
            o = c[i] + side[i] * s * k[i]; q = g[i]; h = np.cross(q, E2); det = np.einsum('ij,ij->i', E1, h); det = np.where(np.abs(det) < 1e-12, 1e-12, det); r = o - A; u = np.einsum('ij,ij->i', r, h) / det; z = np.cross(r, E1); vv = z @ q / det; T = np.einsum('ij,ij->i', E2, z) / det
            hit = T[(u > -.02) & (vv > -.02) & (u + vv < 1.02) & (np.abs(T) < .012)]; v.append(o + q * ((hit.max() if len(hit) else 0) + lift))
    v = np.array(v)
    if not np.isfinite(v).all(): return None
    t = []
    for i in range(n): a = i * 2; t += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
    t = np.array(t); nr = np.repeat(g, 2, 0); cr = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if np.einsum('ij,ij->i', cr, nr[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return v, t, nr

class Hero:
    def __init__(s, name, fem): s.name, s.fem, s.parts, s.solid, s.bones, s.par, s.chains, s.loose = name, fem, [], [], dict(J), dict(PAR), [], False  # loose: every part belongs to the head
    def add(s, slot, f, lo, hi, tris, bones, res=.007, solid=True, shade=1.):
        s.parts.append(('sdf', slot, f, lo, hi, tris, bones, res, shade)); 
        if solid: s.solid.append(f)
    def lock(s, slot, bone, ctrl, w, th, out=('p', 0, 1.66, -.02), seg=7, sides=6, prof=None, shade=1., raw=False, twist=0., thru=False):
        c = [np.array(q, float) for q in ctrl]; o = out
        if not raw: c = [(q - HC) * HS + HC for q in c]; w *= HS; th *= HS; o = ('p', *((np.array(out[1:]) - HC) * HS + HC)) if out[0] == 'p' else out
        if DETAIL < .5: seg, sides = min(seg, 4 if DETAIL > .2 else 3), min(sides, 4)
        if FINE < 1: seg, sides = seg * 2, 12 if slot == 'hair' else 10
        b = loft(c, w, th, o, seg, sides, prof, twist, thru); s.parts.append(('loft', slot, b, bone, shade))
        if slot == 'hair' and w > .044 and DETAIL > .5 and not getattr(s, 'fire', 0):  # one pen line along the lock
            v, _, nr, ts = b; r = np.arange(1, seg - 1) * sides; q = np.concatenate([np.stack([v[r + (1 if FINE == 1 else 2)] * (1 - k) + v[r + (2 if FINE == 1 else 3)] * k for k in ((.30, .36) if FINE == 1 else (.46, .53))], 1).reshape(-1, 3)]); m = np.repeat((nr[r + 1] + nr[r + 2]) / 2, 2, 0); m /= np.linalg.norm(m, axis=1, keepdims=True); q = q + m * .0012
            t = np.array([x for i in range(len(r) - 1) for x in ([i * 2, i * 2 + 1, i * 2 + 2], [i * 2 + 1, i * 2 + 3, i * 2 + 2])]); cr = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); t = t[:, ::-1] if np.einsum('ij,ij->i', cr, m[t[:, 0]]).sum() < 0 else t
            s.parts.append(('loft', 'sole', (q, t, m, np.repeat(ts[r], 2)), bone, 0.))
    def ink(s, slot, f, pts, w, bones, both=True, use='sole', lift=.0024):
        """A thin black pen line lying on the last part added with this slot. f: that part's solid. pts: a rough path, pulled onto the surface."""
        if DETAIL < .5: return
        at = max(i for i, q in enumerate(s.parts) if q[0] == 'sdf' and q[1] == slot)
        for m in ((1, -1) if both else (1,)): s.parts.append(('ink', at, f, [V(*q) * V(m, 1, 1) for q in pts], w, bones, use, lift))
    def chain(s, name, parent, pts):
        names = [f'{name}{i}' for i in range(len(pts))]
        for i, q in enumerate(pts): s.bones[names[i]] = V(*q); s.par[names[i]] = names[i - 1] if i else parent
        s.chains.append(names); return names

    def near(s, v, names, idx, bones):
        W = np.zeros((len(v), len(names)))
        for b in bones:
            a, e = s.bones[b], END.get(b, s.bones[b]); d = np.maximum(cone(v, a, e, 0, 0), .004) if np.linalg.norm(e - a) > 1e-6 else np.linalg.norm(v - a, axis=1)
            if b[-1] in 'LR' and len(b) == 3: d = d + np.maximum(0, -v[:, 0] * (1 if b[-1] == 'L' else -1)) * 2.5
            W[:, idx[b]] = 1 / d ** 5
        return W
    def build(s):
        names = list(s.bones); idx = {n: i for i, n in enumerate(names)}; out = dict(p=[], n=[], s=[], a=[], uv=[], bi=[], bw=[], f=[]); base = 0
        made = {}; own = {'head'} | {n for c in s.chains if s.par[c[0]] == 'head' for n in c}; heads = []  # which stretches of points and triangles are the head and hair
        for at, part in enumerate(s.parts):
            if part[0] == 'ink':
                _, on, f, pts, w, bones, use, lift = part; r = pen(f, *made[on], pts, w, lift=lift)
                if r is None: print(s.name, 'line missed', np.round(pts[0], 2)); continue
                v, t, n = r; slot, shade = use, 0. if use == 'sole' else 1.; W = s.near(v, names, idx, bones)
            elif part[0] == 'sdf':
                _, slot, f, lo, hi, tris, bones, res, shade = part; v, t, n = polygonise(f, lo, hi, res, tris); made[at] = (v, t); W = s.near(v, names, idx, bones)
            else:
                _, slot, (v, t, n, ts), bone, shade = part; W = np.zeros((len(v), len(names)))
                if isinstance(bone, str): W[:, idx[bone]] = 1
                else:  # follows a chain of bones
                    x = ts * len(bone); i = np.minimum(x.astype(int), len(bone) - 1); k = x - i
                    for j in range(len(v)): W[j, idx[bone[i[j]]]] += 1 - k[j] * .5; W[j, idx[bone[min(i[j] + 1, len(bone) - 1)]]] += k[j] * .5
            if s.loose or ({bone} <= own if part[0] == 'loft' and isinstance(bone, str) else set(bone if part[0] == 'loft' else bones) <= own):
                r = [base, base + len(v), sum(map(len, out['f'])), sum(map(len, out['f'])) + len(t)]
                if heads and heads[-1][1] == r[0]: heads[-1][1], heads[-1][3] = r[1], r[3]
                else: heads.append(r)
            ao = np.ones(len(v))  # crease shading: how close is the rest of the body along the normal
            for h, g in ((.02, .5), (.045, .25)):
                near = np.min([q(v + n * h) for q in s.solid], 0); ao -= g * np.clip(1 - near / h, 0, 1)
            if s.name[:7] == 'starter' and slot == 'skin': ao = np.maximum(ao, np.interp(v[:, 1], [1.38, 1.39, 1.45, 1.61], [0, .95, .95, .66]) * (np.abs(v[:, 0]) < .08))  # a bare neck is not in the dark
            uv = np.zeros((len(v), 2))
            if slot == 'face':  # lit as one smooth form, as a cartoon face is
                q = hp(v); ao = np.where(q[:, 2] > .0, np.maximum(ao, .92), ao); sm = np.column_stack([q[:, 0] * 1.15, (q[:, 1] - 1.625) * .55, q[:, 2] + .035]); sm /= np.linalg.norm(sm, axis=1, keepdims=True); k = np.clip((q[:, 2] + .025) / .05, 0, 1)[:, None] * np.clip((n[:, 1:2] + .98) / .35, 0, 1) * .86; n = n * (1 - k) + sm * k; n /= np.linalg.norm(n, axis=1, keepdims=True); uv = np.clip(np.column_stack([(q[:, 0] + .09) / .18, (q[:, 1] - 1.53) / .18]), .004, 1)
            o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w = w / w.sum(1, keepdims=True); w[w < .02] = 0; w /= w.sum(1, keepdims=True)
            wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1)
            out['p'].append(v); out['n'].append(n); out['s'].append(np.full(len(v), SLOT['skin' if slot == 'face' else slot])); out['a'].append(np.clip(ao * shade, 0, 1)); out['uv'].append(np.clip(uv, 0, 1)); out['bi'].append(o); out['bw'].append(wi); out['f'].append(t + base); base += len(v)
        c = {k: np.concatenate(q) for k, q in out.items()}; b64 = lambda a, ty: base64.b64encode(np.ascontiguousarray(a).astype(ty).tobytes()).decode()
        print(f"{s.name}: {len(c['p'])} points, {len(c['f'])} triangles", flush=True); assert len(c['p']) < 65536
        return s.name, dict(bones=[[n, s.par[n], *np.round(s.bones[n], 4).tolist()] for n in names], chains=s.chains, points=len(c['p']), head=heads,
            p=b64(np.round(c['p'] * 12000), '<i2'), n=b64(np.round(c['n'] * 127), 'i1'), sa=b64(np.column_stack([c['s'], np.round(c['a'] * 255)]), 'u1'), uv=b64(np.round(c['uv'] * 255), 'u1'), bi=b64(c['bi'], 'u1'), bw=b64(c['bw'], 'u1'), f=b64(c['f'], '<u2'))

LEG = ['hips', 'thL', 'shL', 'thR', 'shR']; TOR = ['hips', 'spine', 'chest']; ARM = ['chest', 'uaL', 'faL', 'uaR', 'faR']
LO, HI = (-.30, .84, -.20), (.30, 1.56, .22)

def pens(h, arms=None, vestf=None):  # the lines inside the figure: folds, seams, fingers, ears
    F = h.fem; I = h.ink; L = lambda p: smax(leg(p), p[:, 1] - 1.0, .01); H = lambda p: head(p, F); w = .0042
    for q in ([(.040, .575, .12), (.085, .553, .12), (.120, .562, .12)], [(.170, .540, .11), (.135, .520, .12), (.100, .522, .12)], [(.030, .895, .12), (.070, .868, .12), (.125, .872, .11)], [(.165, .800, .08), (.150, .700, .09), (.155, .620, .08)], [(.215, .90, .0), (.215, .75, .0), (.215, .58, .0), (.225, .42, .0)], [(.09, .350, .10), (.13, .335, .12), (.17, .345, .10)], [(.10, .305, .10), (.14, .292, .12), (.18, .305, .09)], [(.08, .55, -.1), (.12, .53, -.1), (.16, .545, -.1)], [(.05, .86, -.12), (.09, .845, -.12), (.14, .87, -.1)]):
        if not ((h.name[:7] == 'marshal' or h.name[:4] == 'gold') and min(a[1] for a in q) < .5): I('cloth', L, q, w, LEG)
    I('cloth', L, [(0, .975, .12), (.004, .93, .12), (0, .885, .11)], w, ['hips'], False)
    n, t = V(.714, .70, 0), V(0, 0, 1); X = lambda a, b, c: WR + 1.22 * (a * D + b * t + c * n)
    for z in (-.0195, 0, .0195): I('leather', hand, [X(.052, z, .036), X(.078, z, .030), X(.092, z, .008), X(.092, z, -.018)], .0034, ['haL', 'haR'])
    U = lambda x, y, z: (V(x, y, z) - HC) * HS + HC
    if any(q[1] == 'face' for q in h.parts): I('face', H, [U(.098, 1.652, -.010), U(.100, 1.640, -.018), U(.098, 1.622, -.012)], .0022, ['head']); I('face', H, [U(.090, 1.656, .006), U(.094, 1.640, .006), U(.090, 1.618, .004)], .0020, ['head'])

def arm_pens(h, slot, f, bare):  # a: along the arm from the shoulder, b: forward, c: up and out
    P = lambda a, b, c: SH + a * D + b * V(0, 0, 1) + c * V(.714, .70, 0); I = lambda *q: h.ink(slot, f, [P(*x) for x in q], .0036, ARM)
    if bare: I((.085, .06, .035), (.120, .06, .005), (.115, .055, -.03)); I((.275, .05, .03), (.288, .06, .0), (.280, .05, -.03)); I((.12, -.06, .02), (.19, -.06, .0), (.25, -.05, .01))
    else: I((.09, .07, .03), (.125, .08, .0), (.12, .07, -.03)); I((.19, .07, .035), (.21, .08, .005), (.20, .07, -.02)); I((.16, .06, -.05), (.18, .07, -.02), (.175, .08, .0)); I((.15, -.07, .03), (.17, -.08, .0), (.16, -.07, -.03))
def body_pens(h, slot, f, w=.0042, low=True):  # side seams, the pull of cloth at the waist and under the chest
    I = lambda q, both=True: h.ink(slot, f, q, w, TOR, both)
    I([(.175, 1.335, .07), (.140, 1.285, .11), (.095, 1.262, .13)], False); I([(-.170, 1.310, .07), (-.130, 1.250, .11), (-.075, 1.235, .13)], False)  # never mirrored: matching folds look stamped on
    if low: I([(-.165, 1.150, .04), (-.120, 1.095, .10), (-.050, 1.070, .12)], False); I([(.160, 1.085, .05), (.120, 1.045, .10), (.065, 1.035, .12)], False); I([(-.155, 1.060, .05), (-.120, 1.038, .09), (-.085, 1.034, .11)], False)
    I([(.13, 1.36, -.12), (.10, 1.27, -.13), (.055, 1.20, -.12)]); I([(.0, 1.38, -.13), (.002, 1.25, -.13), (0, 1.12, -.11)], False)

def common(h, face=True):
    F = h.fem
    if not face: h.solid.append(lambda p: head(p, F))
    else: h.add('face', lambda p: head(p, F), (-.14, 1.5, -.16), (.14, 1.86, .17), 3000, ['head'], .0036)
    h.add('skin', lambda p: neck(p, F), (-.08, 1.39, -.1), (.08, 1.64, .07), 160, ['neck', 'head', 'chest'], .007)
    knee = .45 if h.name[:7] == 'marshal' or h.name[:4] == 'gold' else 0  # tucked into riding boots
    h.add('cloth', lambda p: smax(smax(leg(p), p[:, 1] - 1.0, .01), knee - p[:, 1], .01) if knee else smax(leg(p), p[:, 1] - 1.0, .01), (-.28, .14, -.15), (.28, 1.04, .15), 1700, LEG, .007)
    h.add('leather', boot, (-.24, -.02, -.13), (.24, .36, .23), 800, ['shL', 'ftL', 'shR', 'ftR'], .006)
    h.add('sole', lambda p: np.maximum(boot(p, .009), p[:, 1] - .026), (-.24, -.02, -.14), (.24, .05, .24), 260, ['ftL', 'ftR'], .006)
    h.add('leather', hand, (-.72, .82, -.09), (.72, 1.1, .09), 1500, ['haL', 'haR'], .0045); pens(h)
def vest(h, slot='c1', cut=.178, tris=1300, low=.955):
    F = h.fem
    def f(p): q = mir(p); d = torso(p, F, .007); d = smax(d, -cone(q, SH + V(.012, .0, 0), SH + V(.06, -.02, 0), .070 if F else .078, .085), .012); return smax(smax(d, low - p[:, 1], .01), p[:, 1] - 1.475, .012)
    h.add(slot, f, LO, HI, tris, TOR + ['neck'], .0065); return f
def belt(h, y=1.0, w=.022, slot='strap', tilt=(0, 1, 0), e=.017, tris=260):
    h.add(slot, lambda p: smax(np.minimum(torso(p, h.fem, e), smax(leg(p, e - .006, 0), p[:, 1] - 1.02, .01)), slab(p, V(0, y, 0), V(*tilt), w), .008), (-.22, y - .12, -.16), (.22, y + .12, .17), tris, ['hips', 'spine'], .006)
def strap(h, c, n, w=.02, slot='strap', e=.016, tris=380):
    F = h.fem; h.add(slot, lambda p: smax(smax(torso(p, F, e), slab(p, V(*c), V(*n), w), .006), 1.0 - p[:, 1], .01), LO, HI, tris, TOR, .006)
def bracer(h, a, b, slot='leather', e=.012, tris=420, sides=(1, -1)):  # a..b along the forearm, 0 elbow to 1 wrist
    F = h.fem
    def f(p): q = mir(p); t = ((q - EL) @ D) / .255; d = smax(arm(p, F, e + .004), np.maximum(a - t, t - b) * .255, .006); return d if len(sides) == 2 else np.maximum(d, -p[:, 0] * sides[0] + .1)
    h.add(slot, f, (-.62, .9, -.1), (.62, 1.3, .1), tris, ['faL', 'faR'], .006)
def armband(h, a, b, slot, e=.01, tris=200, side=0):
    F = h.fem
    def f(p): q = mir(p); t = ((q - SH) @ D) / .285; d = smax(arm(p, F, e), np.maximum(a - t, t - b) * .285, .005); return d if not side else np.maximum(d, -p[:, 0] * side + .1)
    h.add(slot, f, (-.48, 1.1, -.12), (.48, 1.52, .12), tris, ['uaL', 'uaR'], .006)
def bootband(h, y, w, slot, e=.01, tris=200): h.add(slot, lambda p: smax(boot(p, e), slab(p, V(.14, y, 0), V(0, 1, -.12), w), .005), (-.24, y - .06, -.12), (.24, y + .06, .12), tris, ['shL', 'shR'], .006)
def cap(h, lift=.013, line=1.70, back=1.60, slot='hair', tris=700):
    F = h.fem
    def f(p): q = hp(p); d = ell(q, V(0, 1.676, -.014), (.089 + lift, .100 + lift, .103 + lift)) * HS; lim = np.interp(q[:, 2], [-.1, -.01, .03, .1], [back, back + .02, line - .015, line + .012]); return smax(d, (lim - q[:, 1]), .012)
    h.add(slot, f, (-.17, 1.5, -.19), (.17, 1.88, .17), tris, ['head'], .006)

# ---------- outfits sold in the shop: a body for any hero. The game puts the hero's own head and hair on it [owner, Dec 28: any outfit fits any hero] ----------
def zat(f, x, y, z0=.3, sign=1):  # where a solid's surface is, straight in from the front (or the back)
    z = np.linspace(z0, 0, 400) * sign; return z[np.argmax(f(np.column_stack([np.full(400, x), np.full(400, y), z])) < 0)]
def sleeves(h, slot, e, a, tris, flare=0., **k):  # a: where they stop, from 0 at the elbow to 1 at the wrist
    F = h.fem; f = lambda p: smax(smax(arm(p, F, e + .003 * np.sin(((mir(p) - SH) @ D) * 130) + flare * np.clip((mir(p) - SH) @ D - .1, 0, 1)), ((mir(p) - EL) @ D) - a * .255, .006), .150 - np.abs(p[:, 0]), .01)
    h.add(slot, f, (-.64, .95, -.16), (.64, 1.53, .16), tris, ARM, .006); return f
def bare(h, a=-.06, tris=600):
    h.add('skin', lambda p: smax(arm(p, h.fem), a - ((mir(p) - EL) @ D), .01), (-.62, .97, -.1), (.62, 1.34, .1), tris, ['uaL', 'uaR', 'faL', 'faR'], .006)
def tail(h, name, x, z, o, w, drop, slot='c1', hem='c2', top=1.0):
    dx, dz = o[0] * .06, o[2] * .06; k = [0, .32, .66, .98]; ch = h.chain(name, 'hips', [(x + dx * q * 1.3, top - .02 - drop * q, z + dz * q * 1.3) for q in k]); cr = [(x + dx * q * 1.5, top - drop * q * 1.05, z + dz * q * 1.5) for q in k]
    h.lock(slot, ch, cr, w, .010, ('v', *o), 9, 6, lambda t: (.92 + .34 * t) * (1 if t < .96 else .92), raw=True)
    e = np.array(cr[-1]); h.lock(hem, ch[-1], [tuple(e + V(0, .055, 0)), tuple(e + V(0, .028, 0)), tuple(e + V(0, .004, 0))], w * 1.27, .014, ('v', *o), 2, 6, lambda t: 1, raw=True)

def marshal(h):  # Sky Marshal: a buttoned parade coat, gold shoulders, wide sash
    F = h.fem; J_ = lambda p: smax(smax(torso(p, F, .024), .90 - p[:, 1], .01), p[:, 1] - 1.470, .012); h.add('c1', J_, LO, HI, 1300, TOR + ['neck'], .0065); body_pens(h, 'c1', J_, low=False)
    s = sleeves(h, 'c1', .017, .97, 1100); arm_pens(h, 'c1', s, False)
    front = lambda p: np.maximum(smax(torso(p, F, .033), np.abs(p[:, 0]) - .050 - np.clip(p[:, 1] - 1.05, 0, 1) * .19, .006), np.maximum(np.maximum(1.05 - p[:, 1], p[:, 1] - 1.435), .02 - p[:, 2])); h.add('c2', front, LO, HI, 520, TOR, .006)
    for y in (1.13, 1.23, 1.33):
        x = .036 + (y - 1.05) * .15; z = zat(front, x, y); h.add('gold', lambda p, x=x, y=y, z=z: ell(mir(p), V(x, y, z), (.0135, .0135, .009)), (-.12, y - .03, z - .03), (.12, y + .03, z + .03), 110, TOR, .0045, False)
    U = V(.42, .908, 0); X_ = V(.908, -.42, 0); C_ = SH + .030 * X_ + .058 * U; R = np.array([X_, U, V(0, 0, 1)]).T
    h.add('gold', lambda p: smax(ell((mir(p) - C_) @ R, V(0, 0, 0), (.092, .034, .080)), -((mir(p) - C_) @ U) - .008, .006), (-.38, 1.34, -.11), (.38, 1.54, .10), 420, ['uaL', 'uaR', 'chest'], .0055)
    h.add('c2', lambda p: smax(ell((mir(p) - C_ - .012 * U) @ R, V(0, 0, 0), (.066, .034, .054)), -((mir(p) - C_) @ U) + .004, .006), (-.38, 1.34, -.11), (.38, 1.55, .10), 240, ['uaL', 'uaR', 'chest'], .0055)
    bracer(h, .66, .99, 'c2', .026, 420); bracer(h, .62, .69, 'gold', .033, 220)
    def collar(p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2] + .012); return smax(smax(np.abs(r - .080 - (p[:, 1] - 1.44) * .16) - .009, np.maximum(1.43 - p[:, 1], p[:, 1] - 1.525 - .02 * (1 - np.cos(a))), .006), .30 - np.abs(a), .02)
    h.add('c1', collar, (-.14, 1.41, -.14), (.14, 1.60, .12), 500, ['chest', 'neck'], .0055)
    belt(h, 1.005, .042, 'c2', e=.036, tris=420); belt(h, 1.005, .010, 'gold', e=.043, tris=300); z = zat(lambda p: torso(p, F, .04), 0, 1.005); h.add('gold', lambda p, z=z: box(p, V(0, 1.005, z), (.036, .034, .012), .008), (-.06, .95, z - .03), (.06, 1.06, z + .03), 100, ['hips'], .005)
    for i, (x, z, o, w, d) in enumerate([(.085, -.115, (.3, 0, -1), .098, .60), (-.085, -.115, (-.3, 0, -1), .098, .60), (.155, .0, (1, 0, .15), .085, .42), (-.155, .0, (-1, 0, .15), .085, .42)]): tail(h, 'ct%d' % i, x, z, o, w, d)
    tall = lambda p, e=0: path(mir(p), [((.142, .12, -.02), .064), ((.138, .27, -.014), .078), ((.132, .40, -.004), .104), ((.126, .515, .012), .110)], .03) - e  # riding boots to the knee
    h.add('c1dark', lambda p: smax(tall(p), np.maximum(.13 - p[:, 1], p[:, 1] - .50 - .5 * np.clip(p[:, 2], -.05, .09)), .008), (-.27, .10, -.14), (.27, .58, .15), 800, ['shL', 'shR', 'ftL', 'ftR'], .0065); h.add('gold', lambda p: smax(tall(p, .009), slab(p, V(.12, .495, .0), V(0, 1, -.5), .012), .005), (-.27, .42, -.15), (.27, .58, .16), 320, ['shL', 'shR'], .006)

def guard(h):  # a royal guard: a long red coat with gold buttons and shoulders, a white belt, and the tall black fur hat [England's rivals wear it]
    F = h.fem; J_ = lambda p: smax(smax(torso(p, F, .024), .90 - p[:, 1], .01), p[:, 1] - 1.470, .012); h.add('c1', J_, LO, HI, 1300, TOR + ['neck'], .0065); body_pens(h, 'c1', J_, low=False)
    s = sleeves(h, 'c1', .017, .97, 1100); arm_pens(h, 'c1', s, False)
    U = V(.42, .908, 0); X_ = V(.908, -.42, 0); C_ = SH + .030 * X_ + .058 * U; R = np.array([X_, U, V(0, 0, 1)]).T
    h.add('gold', lambda p: smax(ell((mir(p) - C_) @ R, V(0, 0, 0), (.092, .034, .080)), -((mir(p) - C_) @ U) - .008, .006), (-.38, 1.34, -.11), (.38, 1.54, .10), 420, ['uaL', 'uaR', 'chest'], .0055)
    h.add('c2', lambda p: smax(ell((mir(p) - C_ - .012 * U) @ R, V(0, 0, 0), (.066, .034, .054)), -((mir(p) - C_) @ U) + .004, .006), (-.38, 1.34, -.11), (.38, 1.55, .10), 240, ['uaL', 'uaR', 'chest'], .0055)
    def collar(p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2] + .012); return smax(smax(np.abs(r - .080 - (p[:, 1] - 1.44) * .16) - .009, np.maximum(1.43 - p[:, 1], p[:, 1] - 1.525 - .02 * (1 - np.cos(a))), .006), .30 - np.abs(a), .02)
    h.add('c1', collar, (-.14, 1.41, -.14), (.14, 1.60, .12), 500, ['chest', 'neck'], .0055)
    for i, (x, z, o, w, d) in enumerate([(.085, -.115, (.3, 0, -1), .098, .60), (-.085, -.115, (-.3, 0, -1), .098, .60), (.155, .0, (1, 0, .15), .085, .42), (-.155, .0, (-1, 0, .15), .085, .42)]): tail(h, 'ct%d' % i, x, z, o, w, d)
    bracer(h, .72, .97, 'c2', .026, 420); bracer(h, .69, .74, 'cream', .032, 220)
    for y in (1.09, 1.16, 1.23, 1.30, 1.37):
        z = zat(lambda p: torso(p, F, .024), .0, y); h.add('gold', lambda p, y=y, z=z: ell(p, V(0, y, z), (.0150, .0150, .010)), (-.04, y - .03, z - .03), (.04, y + .03, z + .03), 80, TOR, .0045, False)
    h.add('cream', lambda p: np.maximum(smax(torso(p, F, .030), np.abs(p[:, 0]) - .007, .003), np.maximum(np.maximum(1.04 - p[:, 1], p[:, 1] - 1.42), .02 - p[:, 2])), LO, HI, 160, TOR, .005)
    belt(h, 1.005, .034, 'cream', e=.036, tris=460); z = zat(lambda p: torso(p, F, .036), 0, 1.005); h.add('gold', lambda p, z=z: box(p, V(0, 1.005, z), (.036, .032, .012), .008), (-.06, .95, z - .03), (.06, 1.06, z + .03), 100, ['hips'], .005)
    h.add('c1', lambda p: np.maximum(smax(leg(p, .006), np.abs(np.abs(p[:, 0]) - .235 + (.95 - p[:, 1]) * .02) - .030, .004), np.maximum(p[:, 1] - .92, .30 - p[:, 1])), (-.29, .28, -.1), (.29, .95, .1), 240, LEG, .006)
    fur = lambda p: smax(ell(p, V(0, 1.865, -.022), (.168, .250, .182)) + .0045 * np.sin(p[:, 1] * 70 + 3 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 7)) * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 15 + p[:, 1] * 22), 1.690 - .26 * np.clip(-p[:, 2] + .02, 0, .3) - p[:, 1], .014)
    h.add('strap', fur, (-.22, 1.58, -.25), (.22, 2.16, .20), 2200, ['head'], .0065)
    for a in np.linspace(-2.6, 2.6, 9): h.ink('strap', fur, [(np.sin(a) * .15, 1.98, np.cos(a) * .16 - .02), (np.sin(a + .1) * .17, 1.90, np.cos(a + .1) * .18 - .02), (np.sin(a) * .17, 1.82, np.cos(a) * .18 - .02)], .0036, ['head'], False)
    h.add('gold', lambda p: smax(smax(head(p, F) - .012, -(head(p, F) - .001), .003), np.abs(p[:, 2] - .035 - (1.70 - p[:, 1]) * .16) - .0085, .003), (-.16, 1.42, -.03), (.16, 1.70, .14), 420, ['head'], .0045)

def silk(h):  # Silk Storm: a crossed wrap, wide sleeves, a big sash tied behind
    F = h.fem; w_ = lambda p: smax(smax(torso(p, F, .015), .93 - p[:, 1], .01), np.maximum(p[:, 1] - 1.478, -(np.abs(p[:, 0]) - (p[:, 1] - 1.375) * .55) * (p[:, 2] > 0) - 9 * (p[:, 2] <= 0)), .008); h.add('c1', w_, LO, HI, 1200, TOR + ['neck'], .0065); body_pens(h, 'c1', w_, low=False)
    h.add('skin', lambda p: smax(torso(p, F), 1.34 - p[:, 1], .01), (-.12, 1.32, -.02), (.12, 1.5, .14), 160, ['chest', 'neck'], .007)
    for s in (1, -1): h.add('c2', lambda p, s=s: np.maximum(smax(torso(p, F, .025 if s > 0 else .021), np.abs(s * p[:, 0] - (p[:, 1] - 1.375) * .55 - .012) - .017, .005), np.maximum(np.maximum(1.09 - p[:, 1], p[:, 1] - 1.485), -p[:, 2])), LO, HI, 260, TOR + ['neck'], .0055)
    bell = lambda p: smax(smax(np.minimum(cone(mir(p), SH - .01 * D, SH + .12 * D, .076, .066), cone(mir(p), SH + .10 * D, EL + .10 * D, .062, .112)), ((mir(p) - EL) @ D) - .095, .004), .145 - np.abs(p[:, 0]), .01); h.add('c1', bell, (-.62, 1.02, -.16), (.62, 1.54, .16), 1100, ARM, .0065); arm_pens(h, 'c1', bell, False)
    h.add('c2', lambda p: np.maximum(cone(mir(p), SH + .10 * D, EL + .10 * D, .067, .119), slab(mir(p), EL + .083 * D, D, .016)), (-.62, 1.0, -.17), (.62, 1.32, .17), 420, ['uaL', 'uaR', 'faL', 'faR'], .006)
    bare(h, .05, 420); bracer(h, .52, .97, 'leather'); bracer(h, .50, .57, 'c2', .02, 220)
    belt(h, 1.055, .062, 'c2', e=.027, tris=620); belt(h, 1.055, .010, 'gold', e=.036, tris=300)
    for s in (1, -1):
        h.lock('c2', 'spine', [(s * .01, 1.06, -.130), (s * .10, 1.14, -.175), (s * .195, 1.10, -.170), (s * .11, 1.03, -.150), (s * .01, 1.05, -.132)], .042, .012, ('v', 0, .2, -1), 10, 6, lambda t: .7 + .5 * np.sin(np.pi * t), raw=True)
        ch = h.chain('sa%d' % (s > 0), 'spine', [(s * .03, 1.04, -.135), (s * .06, .86, -.185), (s * .08, .66, -.20)]); h.lock('c2', ch, [(s * .02, 1.05, -.13), (s * .05, .90, -.185), (s * .085, .56, -.205)], .040, .008, ('v', 0, .1, -1), 8, 6, lambda t: (.8 + .4 * t) * (1 if t < .94 else .6), raw=True)
    h.add('gold', lambda p: ell(p, V(0, 1.06, -.145), (.032, .036, .022)), (-.05, 1.01, -.18), (.05, 1.11, -.11), 100, ['spine'], .005)
    for i, (x, z, o, w, d) in enumerate([(0, .108, (0, 0, 1), .078, .46), (.145, .02, (1, 0, .1), .098, .40), (-.145, .02, (-1, 0, .1), .098, .40), (.07, -.112, (.25, 0, -1), .078, .44), (-.07, -.112, (-.25, 0, -1), .078, .44)]): tail(h, 'st%d' % i, x, z, o, w, d, 'c1' if i else 'c2', 'c2' if i else 'gold', 1.0)
    bootband(h, .245, .016, 'gold'); h.add('c2', lambda p: smax(leg(p, .008, .3), np.maximum(slab(p, V(.12, .40, .02), V(0, 1, -.35), .012), -9 * np.ones(len(p))), .005), (-.27, .32, -.14), (.27, .48, .15), 260, ['shL', 'shR'], .006)

def iron(h):  # Iron Fang: plate armour over the hood and scarf
    F = h.fem; f = vest(h, 'c1dark', low=.95); body_pens(h, 'c1dark', f, low=False); s = sleeves(h, 'c1dark', .010, .5, 900); arm_pens(h, 'c1dark', s, False); bare(h, .06, 240)
    pl = lambda p: smax(torso(p, F, .024) - .010 * np.exp(-(p[:, 0] / .03) ** 2), np.maximum(np.maximum(1.15 - p[:, 1] + np.abs(p[:, 0]) * .30, p[:, 1] - 1.415 + np.abs(p[:, 0]) * .12), np.abs(p[:, 0]) - .158), .010); h.add('metal', pl, LO, HI, 900, TOR, .006)
    h.add('c1', lambda p: np.maximum(smax(torso(p, F, .034), np.abs(np.abs(p[:, 0]) - .088 - (p[:, 1] - 1.2) * .22) - .017, .006), np.maximum(1.20 - p[:, 1], p[:, 1] - 1.40)), LO, HI, 420, TOR, .006)
    for y in (1.125, 1.075): belt(h, y, .021, 'c1' if y > 1.1 else 'metal', e=.022, tris=300)
    def guard(p, grow=0., lo=0):
        q = (mir(p) - SH - V(.03, .03, 0)) @ rot(0, 0, -.62); d = None
        for i in range(lo, 3): o = ell(q, V(.014 + i * .026, -.016 - i * .043, 0), (.112 - i * .010, .076, .118 - i * .010)); s = np.maximum(np.abs(o + .005 - grow) - .007, -.018 - i * .043 - q[:, 1] - .012 - grow * .6); d = s if d is None else np.minimum(d, s)
        return d
    h.add('c1', guard, (-.40, 1.24, -.15), (.40, 1.57, .15), 1300, ['uaL', 'uaR', 'chest'], .006, True)
    def rim(p): q = (mir(p) - SH - V(.03, .03, 0)) @ rot(0, 0, -.62); return np.maximum(np.maximum(np.abs(ell(q, V(.014 + .052, -.016 - .086, 0), (.092, .076, .098)) + .001) - .009, slab(q, V(0, -.114, 0), V(0, 1, 0), .011)), .17 - np.abs(p[:, 0]))
    h.add('metal', rim, (-.42, 1.20, -.15), (.42, 1.52, .15), 420, ['uaL', 'uaR'], .006, False)
    for s in (1, -1): h.add('metal', lambda p, s=s: np.maximum(cone(p, SH * V(s, 1, 1) + V(s * .085, .085, 0), SH * V(s, 1, 1) + V(s * .150, .175, 0), .026, .004), -9), (min(s * .25, s * .38), 1.45, -.05), (max(s * .25, s * .38), 1.62, .05), 90, ['uaL' if s > 0 else 'uaR', 'chest'], .005, False)
    bracer(h, .34, .97, 'metal', .018, 620); bracer(h, .44, .52, 'c1', .026, 240); bracer(h, .78, .86, 'c1', .025, 220)
    belt(h, 1.0, .028, 'strap', e=.022); h.add('metal', lambda p: ell(p, V(0, 1.0, .122), (.042, .040, .020)), (-.06, .94, .09), (.06, 1.06, .16), 120, ['hips'], .005)
    for i, (x, z, o, w) in enumerate([(.075, .105, (.25, 0, 1), .056), (-.075, .105, (-.25, 0, 1), .056), (.155, .0, (1, 0, 0), .070), (-.155, .0, (-1, 0, 0), .070), (.07, -.112, (.25, 0, -1), .066), (-.07, -.112, (-.25, 0, -1), .066)]): tail(h, 'st%d' % i, x, z, o, w, .27, 'c1', 'metal', .985)
    h.add('metal', lambda p: np.maximum(smax(leg(p, .013, .3) - .012 * np.exp(-((p[:, 1] - .52) / .03) ** 2), slab(p, V(.12, .52, .02), V(0, 1, 0), .062), .012), .030 - p[:, 2]), (-.28, .42, .0), (.28, .62, .17), 420, ['thL', 'shL', 'thR', 'shR'], .006)
    h.add('metal', lambda p: np.maximum(smax(boot(p, .010), np.maximum(.10 - p[:, 1], p[:, 1] - .275), .008), -.02 - p[:, 2]), (-.25, .08, -.04), (.25, .30, .16), 420, ['shL', 'shR'], .006)
    def scarf(p):
        a = np.arctan2(p[:, 0], p[:, 2]); q = p.copy(); q[:, 1] -= 1.475 + .016 * np.cos(a); r = np.hypot(q[:, 0], (q[:, 2] + .008) * 1.08) - .083; return np.hypot(r, q[:, 1] * .82) - .037 - .0055 * np.sin(q[:, 1] * 140 + a * 2.0 + np.sin(a * 3))
    h.add('c2', scarf, (-.16, 1.41, -.16), (.16, 1.55, .15), 800, ['chest', 'neck'], .006)
    for q in ([(-.11, 1.495, .03), (-.03, 1.475, .12), (.05, 1.462, .11), (.10, 1.470, .05)], [(.11, 1.50, .02), (.05, 1.495, .10), (-.02, 1.505, .11)]): h.ink('c2', scarf, q, .0036, ['chest', 'neck'], False)
    for i, x in enumerate((-.055, .05)):
        ch = h.chain('sc%d' % i, 'chest', [(x, 1.48, -.115), (x * 1.3, 1.33, -.19), (x * 1.7, 1.16, -.215), (x * 2, .98, -.22), (x * 2.2, .80 + i * .08, -.22)]); h.lock('c2', ch, [(x, 1.49, -.10), (x * 1.2, 1.36, -.21), (x * 1.8, 1.10, -.215), (x * 2.2, .74 + i * .08, -.22)], .052, .009, ('v', 0, .1, -1), 12, 6, lambda t: (.55 + .6 * t) * (1 if t < .95 else .8), raw=True)

def ring(h):  # Ring Champ: an open jacket, the title belt, wrapped fists
    F = h.fem; h.add('cream', lambda p: smax(smax(torso(p, F, .006), .97 - p[:, 1], .01), p[:, 1] - 1.43, .01), LO, HI, 700, TOR + ['neck'], .0065)
    def coat(p): op = .040 + np.clip(p[:, 1] - 1.12, 0, 1) * .10; d = smax(torso(p, F, .024), np.where(p[:, 2] > 0, op - np.abs(p[:, 0]), -1), .010); return smax(smax(d, 1.135 - p[:, 1], .01), p[:, 1] - 1.470, .012)
    h.add('c1', coat, LO, HI, 1100, TOR + ['neck'], .0065); body_pens(h, 'c1', coat, low=False); h.add('c2', lambda p: smax(coat(p) - .008, slab(p, V(0, 1.152, 0), V(0, 1, 0), .020), .006), LO, HI, 420, TOR, .006)
    sl = sleeves(h, 'c1', .019, .30, 1100); arm_pens(h, 'c1', sl, False); h.add('gold', lambda p: np.maximum(np.maximum(sl(p) - .006, np.abs(p[:, 2] - SH[2]) - .012), ((mir(p) - SH) @ V(-.714, -.70, 0))), (-.62, 1.05, -.06), (.62, 1.54, .06), 420, ARM, .006)
    h.add('c2', lambda p: smax(arm(p, F, .027), slab(mir(p), EL + .066 * D, D, .015), .006), (-.60, 1.05, -.12), (.60, 1.32, .12), 260, ['faL', 'faR'], .006)
    def collar(p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2] + .012); return smax(smax(np.abs(r - .076 - (p[:, 1] - 1.44) * .45) - .010, np.maximum(1.425 - p[:, 1], p[:, 1] - 1.500 - .045 * (1 - np.cos(a)) * .5), .006), .75 - np.abs(a), .02)
    h.add('c2', collar, (-.16, 1.40, -.17), (.16, 1.60, .13), 520, ['chest', 'neck'], .0055)
    bare(h, .02, 480); bracer(h, .42, .99, 'c2', .013, 480); bracer(h, .52, .58, 'cream', .019, 200); bracer(h, .72, .78, 'cream', .018, 200); h.add('c2', lambda p: smax(hand(p) - .007, ((mir(p) - WR) @ D) - .062, .006), (-.72, .82, -.1), (.72, 1.12, .1), 700, ['haL', 'haR'], .005)
    belt(h, 1.005, .044, 'strap', e=.018, tris=420); z = zat(lambda p: torso(p, F, .02), 0, 1.005)
    disc = lambda c, r, t: (lambda p: np.maximum(np.hypot(p[:, 0] - c[0], p[:, 1] - c[1]) - r, np.abs(p[:, 2] - c[2]) - t))
    h.add('gold', disc((0, 1.008, z), .080, .011), (-.1, .9, z - .03), (.1, 1.11, z + .03), 300, ['hips'], .0045); h.add('c2', disc((0, 1.008, z + .008), .056, .010), (-.1, .9, z - .03), (.1, 1.11, z + .04), 220, ['hips'], .0045)
    def star(p): a = np.arctan2(p[:, 0], p[:, 1] - 1.008); r = np.hypot(p[:, 0], p[:, 1] - 1.008); k = np.abs(((a / (2 * np.pi) * 5) % 1) - .5) * 2; return np.maximum(r - (.018 + .026 * k ** 1.4), np.abs(p[:, 2] - z - .016) - .008)
    h.add('gold', star, (-.06, .95, z - .01), (.06, 1.07, z + .04), 200, ['hips'], .0035, False)
    for s in (1, -1): x = s * .108; q = zat(lambda p: torso(p, F, .02), x, 1.005); h.add('gold', lambda p, x=x, q=q: ell(p, V(x, 1.005, q - .004), (.034, .038, .022)), (x - .05, .95, q - .04), (x + .05, 1.06, q + .04), 120, ['hips'], .005)
    sh_ = lambda p: smax(smax(leg(p, .018, 1.3), .615 - p[:, 1], .008), p[:, 1] - .985, .01); h.add('c1', sh_, (-.30, .58, -.17), (.30, 1.02, .17), 1000, ['hips', 'thL', 'thR'], .0065); h.add('c2', lambda p: smax(leg(p, .026, 1.3), slab(p, V(0, .632, 0), V(0, 1, 0), .017), .006), (-.31, .59, -.17), (.31, .68, .17), 420, ['thL', 'thR', 'shL', 'shR'], .006)
    bootband(h, .245, .018, 'c2'); bootband(h, .16, .012, 'gold')

def ninja(h):  # Night Blade: black wraps, a half mask and headband, trimmed in the country's colours. The sword on the back is added by the game
    F = h.fem; w_ = lambda p: smax(smax(torso(p, F, .014), .93 - p[:, 1], .01), np.maximum(p[:, 1] - 1.480, -(np.abs(p[:, 0]) - (p[:, 1] - 1.40) * .50) * (p[:, 2] > 0) - 9 * (p[:, 2] <= 0)), .008); h.add('c1', w_, LO, HI, 1200, TOR + ['neck'], .0065); body_pens(h, 'c1', w_)
    h.add('cloth', lambda p: smax(torso(p, F, .004), 1.34 - p[:, 1], .01), (-.12, 1.32, -.02), (.12, 1.5, .14), 160, ['chest', 'neck'], .007); h.add('cloth', lambda p: smax(cone(p, V(0, 1.43, -.020), V(0, 1.55, -.010), .062, .058), np.maximum(1.440 - p[:, 1], p[:, 1] - 1.535), .008), (-.1, 1.42, -.11), (.1, 1.56, .08), 220, ['neck', 'chest'], .006)
    for s in (1, -1): h.add('c2', lambda p, s=s: np.maximum(smax(torso(p, F, .022 if s > 0 else .018), np.abs(s * p[:, 0] - (p[:, 1] - 1.40) * .50 - .008) - .010, .005), np.maximum(np.maximum(1.06 - p[:, 1], p[:, 1] - 1.485), -p[:, 2])), LO, HI, 260, TOR + ['neck'], .0055)
    sl = sleeves(h, 'c1', .012, .42, 900); arm_pens(h, 'c1', sl, False); bare(h, .09, 240); bracer(h, .36, .99, 'leather', .013, 620)
    for a in (.44, .60, .76, .92): bracer(h, a, a + .045, 'cloth' if a != .92 else 'c2', .019, 200)
    belt(h, 1.03, .036, 'c2', e=.024, tris=440); belt(h, 1.03, .009, 'cream', e=.031, tris=280)
    for s in (1, -1): ch = h.chain('sa%d' % (s > 0), 'spine', [(s * .10, 1.03, -.112), (s * .13, .86, -.150), (s * .14, .68, -.165)]); h.lock('c2', ch, [(s * .09, 1.04, -.108), (s * .125, .90, -.155), (s * .15, .58, -.170)], .034, .008, ('v', s * .5, 0, -1), 8, 6, lambda t: (.8 + .4 * t) * (1 if t < .94 else .6), raw=True)
    strap(h, (0, 1.25, 0), (-.66, .75, 0), .016, 'strap', e=.024)
    for i, (x, z, o, w, d) in enumerate([(.06, .104, (.2, 0, 1), .052, .34), (-.06, .104, (-.2, 0, 1), .052, .34), (.07, -.112, (.25, 0, -1), .070, .36), (-.07, -.112, (-.25, 0, -1), .070, .36)]): tail(h, 'st%d' % i, x, z, o, w, d, 'c1', 'c1dark', 1.0)
    shin = lambda p, e=0: smax(leg(p, .008 + e, .25), np.maximum(.22 - p[:, 1], p[:, 1] - .43), .008); h.add('leather', shin, (-.27, .20, -.14), (.27, .46, .15), 700, ['shL', 'shR'], .0065)
    for y in (.27, .33, .39): h.add('cloth' if y < .39 else 'c2', lambda p, y=y: smax(shin(p, .006), slab(p, V(.12, y, 0), V(0, 1, -.25 if y != .33 else .25), .010), .004), (-.27, y - .08, -.15), (.27, y + .08, .16), 260, ['shL', 'shR'], .006)
    mask = lambda p: smax(head(p, F) - .011, np.maximum(hp(p)[:, 1] - 1.626 + .10 * np.abs(p[:, 0]), 1.548 - p[:, 1]), .006); h.add('cloth', mask, (-.14, 1.5, -.16), (.14, 1.7, .18), 560, ['head', 'neck'], .0055)
    for q in ([(.052, 1.612, .10), (.034, 1.594, .11), (.024, 1.572, .11)], [(-.058, 1.590, .08), (-.042, 1.572, .10), (-.016, 1.560, .11)]): h.ink('cloth', mask, q, .0028, ['head'], False)
    def band(p): q = hp(p); return np.maximum(ell(q, V(0, 1.676, -.014), (.108, .119, .122)) * HS, slab(q, V(0, 1.708, 0), V(0, 1, .16), .0135) * HS)
    h.add('c2', band, (-.17, 1.62, -.19), (.17, 1.84, .18), 420, ['head'], .0055)
    for s in (1, -1): ch = h.chain('hb%d' % (s > 0), 'head', [(s * .012, 1.755, -.155), (s * .05, 1.68, -.235), (s * .075, 1.57, -.275)]); h.lock('c2', ch, [(s * .01, 1.755, -.150), (s * .04, 1.72, -.24), (s * .085, 1.50, -.285)], .020, .006, ('v', s * .4, 0, -1), 8, 5, lambda t: (.8 + .4 * t) * (1 if t < .94 else .5), raw=True)

def gi(h):  # a karate uniform: crossed jacket, wide trousers, a knotted belt, bare hands and feet. White, with the belt in the country's colour [owner, Dec 28, 2026: Japan's rivals wear it]
    F = h.fem; n = V(.714, .70, 0)
    trouser = lambda p: smax(smax(su(.05, np.minimum(path(mir(p), [((.080, .93, -.004), .106), ((.110, .72, .002), .100), ((.124, .50, .006), .099), ((.134, .32, -.006), .103), ((.138, .15, -.012), .108)], .05), 9) + .0055 * np.sin(np.arctan2(mir(p)[:, 0] - .125, mir(p)[:, 2]) * 5 + p[:, 1] * 9) * np.clip((.85 - p[:, 1]) * 3, 0, 1) + .004 * np.sin(p[:, 1] * 95 + mir(p)[:, 0] * 30) * np.exp(-((p[:, 1] - .52) / .10) ** 2), ell(p, V(0, .955, -.002), (.146, .085, .106))), p[:, 1] - 1.0, .01), .150 - p[:, 1], .008)
    h.add('cloth', trouser, (-.29, .12, -.17), (.29, 1.04, .17), 1900, LEG, .007)
    for q in ([(.040, .585, .12), (.085, .560, .12), (.125, .572, .12)], [(.175, .545, .11), (.135, .520, .12), (.095, .525, .12)], [(.030, .885, .12), (.070, .855, .12), (.125, .862, .11)], [(.150, .47, .10), (.138, .36, .12), (.150, .24, .12)], [(.085, .42, .10), (.090, .32, .11), (.080, .22, .11)], [(.08, .55, -.1), (.12, .53, -.1), (.16, .545, -.1)], [(.05, .86, -.12), (.09, .845, -.12), (.14, .87, -.1)], [(.12, .42, -.12), (.13, .30, -.13), (.12, .20, -.13)]): h.ink('cloth', trouser, q, .0040, LEG)
    foot = lambda p: boot(p, -.004); h.add('skin', foot, (-.24, -.02, -.13), (.24, .36, .23), 1000, ['shL', 'ftL', 'shR', 'ftR'], .006)
    for x in (.112, .138, .163, .185): h.ink('skin', foot, [(x, .060, .172), (x + .004, .040, .20), (x + .005, .024, .215)], .0032, ['ftL', 'ftR'])
    h.add('skin', hand, (-.72, .82, -.09), (.72, 1.1, .09), 1500, ['haL', 'haR'], .0045); X = lambda a, b, c: WR + 1.22 * (a * D + b * V(0, 0, 1) + c * n)
    for z in (-.0195, 0, .0195): h.ink('skin', hand, [X(.052, z, .036), X(.078, z, .030), X(.092, z, .008), X(.092, z, -.018)], .0034, ['haL', 'haR'])
    h.add('skin', lambda p: neck(p, F), (-.08, 1.39, -.1), (.08, 1.64, .07), 160, ['neck', 'head', 'chest'], .007); h.solid.append(lambda p: head(p, F))
    w_ = lambda p: smax(smax(torso(p, F, .017), .93 - p[:, 1], .01), np.maximum(p[:, 1] - 1.480, -(np.abs(p[:, 0]) - (p[:, 1] - 1.335) * .46) * (p[:, 2] > 0) - 9 * (p[:, 2] <= 0)), .008); h.add('c1', w_, LO, HI, 1300, TOR + ['neck'], .0065); body_pens(h, 'c1', w_)
    h.add('cream' if F else 'skin', lambda p: smax(torso(p, F, .001), 1.27 - p[:, 1], .01), (-.13, 1.25, -.02), (.13, 1.5, .15), 200, ['chest', 'neck'], .007)
    for s in (1, -1): h.add('c1', lambda p, s=s: np.maximum(smax(torso(p, F, .030 if s > 0 else .025), np.abs(s * p[:, 0] - (p[:, 1] - 1.335) * .46 - .012) - .021, .005), np.maximum(np.maximum(1.05 - p[:, 1], p[:, 1] - 1.488), -p[:, 2])), LO, HI, 320, TOR + ['neck'], .0055)
    h.add('c1', lambda p: smax(cone(p, V(0, 1.44, -.018), V(0, 1.500, -.010), .068, .064), np.maximum(np.maximum(1.448 - p[:, 1], p[:, 1] - 1.496), p[:, 2] + .012), .006), (-.1, 1.42, -.11), (.1, 1.53, .08), 200, ['neck', 'chest'], .006)
    bell = lambda p: smax(smax(np.minimum(cone(mir(p), SH - .01 * D, SH + .12 * D, .078, .070), cone(mir(p), SH + .10 * D, EL + .15 * D, .066, .082)) + .003 * np.sin(((mir(p) - SH) @ D) * 85), ((mir(p) - EL) @ D) - .130, .004), .145 - np.abs(p[:, 0]), .01); h.add('c1', bell, (-.64, .98, -.16), (.64, 1.54, .16), 1100, ARM, .0065); arm_pens(h, 'c1', bell, False)
    h.add('c1dark', lambda p: np.maximum(cone(mir(p), SH + .10 * D, EL + .15 * D, .070, .087), slab(mir(p), EL + .122 * D, D, .010)), (-.64, .98, -.17), (.64, 1.30, .17), 320, ['faL', 'faR'], .006)
    bare(h, .08, 420); bracer(h, .86, .99, 'cream', .010, 220)
    belt(h, 1.030, .026, 'c2', e=.034, tris=480); h.add('c2', lambda p: box(p, V(.004, 1.028, .148), (.030, .020, .014), .012, rot(0, 0, .25)), (-.05, .98, .11), (.06, 1.08, .19), 120, ['spine'], .005)
    for s in (1, -1): ch = h.chain('kb%d' % (s > 0), 'spine', [(s * .012, 1.02, .150), (s * .040, .92, .175), (s * .062, .80, .185)]); h.lock('c2', ch, [(s * .010, 1.03, .152), (s * .036, .93, .180), (s * .068, .76 + .03 * s, .190)], .024, .009, ('v', 0, 0, 1), 7, 6, lambda t: .95, raw=True)
    for i, (x, z, o, w, d) in enumerate([(.066, .110, (.2, 0, 1), .070, .20), (-.066, .110, (-.2, 0, 1), .070, .20), (.150, .0, (1, 0, 0), .084, .20), (-.150, .0, (-1, 0, 0), .084, .20), (.066, -.114, (.25, 0, -1), .076, .21), (-.066, -.114, (-.25, 0, -1), .076, .21)]): tail(h, 'st%d' % i, x, z, o, w, d, 'c1', 'c1dark', 1.0)

def wool(h):  # a thick wool jumper with a patterned yoke, a bobble hat, mittens and fur boots [Iceland's rivals wear it]
    F = h.fem; knit = lambda p, k=1.: .0026 * k * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 34) * np.sin(p[:, 1] * 150)
    J_ = lambda p: smax(smax(torso(p, F, .030) - knit(p), .905 - p[:, 1], .012), p[:, 1] - 1.470, .012); h.add('c1', J_, LO, HI, 1500, TOR + ['neck'], .0065); body_pens(h, 'c1', J_, low=False)
    h.add('c2', lambda p: smax(smax(torso(p, F, .037), np.abs(p[:, 1] - .925) - .026, .008), -9 * np.ones(len(p)), .001) - .0022 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 44), LO, HI, 520, ['hips'], .006)
    s = sleeves(h, 'c1', .024, .90, 1200); arm_pens(h, 'c1', s, False); bracer(h, .80, .93, 'c2', .032, 300)
    tri = lambda a: np.abs(((a / np.pi) % 1) * 2 - 1); an = lambda p: np.arctan2(p[:, 0], p[:, 2] + .01) * 8
    for y0, amp, w in ((1.300, .034, .0085), (1.268, .034, .0075)): h.add('cream', lambda p, y0=y0, amp=amp, w=w: smax(torso(p, F, .0365), np.abs(p[:, 1] - y0 - amp * tri(an(p))) - w, .003), LO, HI, 760, TOR, .0052, False)
    for y0, w, c in ((1.372, .0075, 'gold'), (1.232, .0065, 'gold'), (1.398, .0085, 'cream'), (1.100, .008, 'cream'), (1.075, .005, 'gold')): h.add(c, lambda p, y0=y0, w=w: smax(torso(p, F, .0365), np.abs(p[:, 1] - y0) - w, .003), LO, HI, 420, TOR, .0055, False)
    h.add('cream', lambda p: np.minimum(cone(mir(p), SH + .055 * D, SH + .056 * D, .099, .099), 9) * 0 + np.maximum(cone(mir(p), SH - .02 * D, SH + .20 * D, .088, .079), slab(mir(p), SH + .075 * D, D, .0085)), (-.44, 1.22, -.13), (.44, 1.56, .13), 420, ['uaL', 'uaR'], .0055, False)
    def collar(p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], (p[:, 2] + .010) * 1.02); return np.hypot((r - .088) * .95, (p[:, 1] - 1.486 - .010 * np.cos(a)) * .78) - .029 - .0035 * np.sin(a * 26)
    h.add('c2', collar, (-.16, 1.42, -.16), (.16, 1.56, .15), 620, ['chest', 'neck'], .0055)
    fur = lambda p, c, r: ell(mir(p), c, r) + .0040 * np.sin(p[:, 1] * 90 + 3 * np.sin(np.arctan2(mir(p)[:, 0] - .13, p[:, 2]) * 5)) * np.sin(np.arctan2(mir(p)[:, 0] - .13, p[:, 2]) * 13)
    h.add('cream', lambda p: fur(p, V(.131, .415, -.004), (.100, .052, .104)), (-.27, .33, -.14), (.27, .50, .14), 760, ['shL', 'shR'], .006); h.add('leather', lambda p: smax(path(mir(p), [((.142, .12, -.02), .068), ((.138, .27, -.014), .080), ((.132, .40, -.004), .088)], .03), np.maximum(.13 - p[:, 1], p[:, 1] - .41), .008), (-.27, .10, -.14), (.27, .44, .13), 560, ['shL', 'shR', 'ftL', 'ftR'], .0065)
    low = lambda p: 1.700 - .30 * np.clip(-hp(p)[:, 2] + .03, 0, .3) - hp(p)[:, 1]
    cap_ = lambda p: smax(ell(hp(p), V(0, 1.752, -.020), (.134, .150, .146)) - .0030 * np.sin(np.arctan2(p[:, 0], hp(p)[:, 2] + .02) * 30), low(p), .012) * HS; h.add('c2', cap_, (-.20, 1.56, -.24), (.20, 2.02, .18), 1700, ['head'], .0058)
    h.add('cream', lambda p: smax(ell(hp(p), V(0, 1.748, -.020), (.145, .158, .157)) - .0042 * np.sin(np.arctan2(p[:, 0], hp(p)[:, 2] + .02) * 28), np.abs(low(p) + .030) - .032, .012) * HS, (-.21, 1.54, -.25), (.21, 1.86, .19), 1100, ['head'], .006)
    h.add('c1', lambda p: smax(ell(hp(p), V(0, 1.752, -.020), (.138, .154, .150)), np.abs(hp(p)[:, 1] - 1.825) - .008, .003) * HS, (-.20, 1.70, -.24), (.20, 1.98, .18), 420, ['head'], .0055, False)
    pom = lambda p: ell(p, V(0, 1.985, -.030), (.064, .060, .064)) + .0065 * np.sin(p[:, 0] * 120 + 1) * np.sin(p[:, 1] * 120) * np.sin(p[:, 2] * 120); h.add('cream', pom, (-.09, 1.90, -.12), (.09, 2.08, .06), 560, ['head'], .0055)

def flight(h):  # an orange launch suit: neck ring, harness, chest pack, backpack, white helmet with its gold visor up, gloves and boots [the USA's rivals wear it]
    F = h.fem; J_ = lambda p: smax(smax(torso(p, F, .026) - .0022 * np.sin(p[:, 1] * 120) * (np.abs(p[:, 1] - 1.09) < .09), .905 - p[:, 1], .012), p[:, 1] - 1.470, .012); h.add('c1', J_, LO, HI, 1400, TOR + ['neck'], .0065); body_pens(h, 'c1', J_, low=False)
    s = sleeves(h, 'c1', .021, .84, 1150); arm_pens(h, 'c1', s, False); bracer(h, .74, .84, 'leather', .032, 240); bracer(h, .86, 1.02, 'cream', .020, 300); belt(h, .985, .024, 'leather', e=.036, tris=420); h.add('gold', lambda p: box(p, V(0, .985, .142), (.030, .022, .012), .006), (-.06, .94, .10), (.06, 1.03, .17), 80, ['hips'], .005)
    h.ink('c1', J_, [(.004, 1.46, .10), (.004, 1.36, .13), (.004, 1.12, .12), (.004, 1.02, .13)], .0036, TOR, False)
    for m in (1, -1): h.add('leather', lambda p, m=m: smax(smax(torso(p, F, .033), np.abs(m * p[:, 0] - .078 - (p[:, 1] - 1.2) * .06) - .013, .004), 1.0 - p[:, 1], .01), (-.20, .98, -.20), (.20, 1.50, .20), 420, TOR, .0055)
    h.add('leather', lambda p: smax(torso(p, F, .034), np.abs(p[:, 1] - 1.325) - .011, .004), LO, HI, 380, TOR, .0055)
    h.add('cream', lambda p: box(p, V(0, 1.205, .146), (.068, .050, .026), .012), (-.10, 1.13, .09), (.10, 1.28, .20), 240, ['chest', 'spine'], .005)
    for x, c in ((-.036, 'gold'), (0, 'c2'), (.036, 'gold')): h.add(c, lambda p, x=x: np.maximum(np.hypot(p[:, 0] - x, p[:, 1] - 1.222) - .011, np.abs(p[:, 2] - .172) - .009), (x - .02, 1.20, .15), (x + .02, 1.245, .19), 60, ['chest', 'spine'], .004)
    h.add('cream', lambda p: box(p, V(0, 1.275, -.168), (.118, .150, .062), .030), (-.16, 1.09, -.26), (.16, 1.46, -.08), 520, ['chest', 'spine'], .007); h.add('c2', lambda p: box(p, V(0, 1.335, -.226), (.090, .020, .012), .006), (-.12, 1.30, -.25), (.12, 1.37, -.20), 90, ['chest', 'spine'], .005)
    for m in (1, -1): h.add('c2', lambda p, m=m: cone(p, V(m * .072, 1.150, -.235), V(m * .072, 1.370, -.235), .026, .026), (m * .072 - .04, 1.10, -.28), (m * .072 + .04, 1.42, -.19), 140, ['chest', 'spine'], .006)
    h.add('cream', lambda p: np.maximum(cone(mir(p), SH + .02 * D, SH + .20 * D, .086, .078), slab(mir(p), SH + .105 * D, D, .024)), (-.46, 1.20, -.13), (.46, 1.54, .13), 460, ['uaL', 'uaR'], .0055, False); h.add('c2', lambda p: np.maximum(cone(mir(p), SH + .02 * D, SH + .20 * D, .089, .081), slab(mir(p), SH + .105 * D, D, .009)), (-.46, 1.20, -.13), (.46, 1.54, .13), 320, ['uaL', 'uaR'], .0055, False)
    def ring(p):
        r = np.hypot(p[:, 0], (p[:, 2] + .010) * 1.0); return np.hypot((r - .108), (p[:, 1] - 1.496 - .010 * (p[:, 2] < 0)) * .9) - .022
    h.add('cream', ring, (-.17, 1.44, -.17), (.17, 1.55, .16), 560, ['chest', 'neck'], .0055); h.add('gold', lambda p: np.hypot(np.hypot(p[:, 0], p[:, 2] + .010) - .130, p[:, 1] - 1.496) - .008, (-.17, 1.47, -.17), (.17, 1.52, .16), 260, ['chest', 'neck'], .0045, False)
    h.add('leather', lambda p: smax(path(mir(p), [((.142, .12, -.02), .068), ((.138, .27, -.014), .079), ((.133, .40, -.004), .086)], .03), np.maximum(.13 - p[:, 1], p[:, 1] - .42), .008), (-.27, .10, -.14), (.27, .45, .13), 560, ['shL', 'shR', 'ftL', 'ftR'], .0065); h.add('cream', lambda p: np.maximum(cone(mir(p), V(.133, .38, -.004), V(.131, .46, -.004), .093, .093), np.abs(p[:, 1] - .415) - .016), (-.27, .38, -.14), (.27, .45, .14), 300, ['shL', 'shR'], .006)
    O_, R_ = V(0, 1.712, -.018), V(.152, .166, .164); shell = lambda p, e=0.: ell(hp(p), O_, R_ + e); hole = lambda p: ell(hp(p), V(0, 1.662, .150), V(.112, .108, .150)); base = lambda p: 1.572 - hp(p)[:, 1]
    h.add('cream', lambda p: smax(smax(shell(p), -hole(p), .010), base(p), .012) * HS, (-.22, 1.52, -.25), (.22, 1.96, .20), 1700, ['head'], .0058)
    h.add('leather', lambda p: smax(np.abs(hole(p) - .006) - .008, np.abs(shell(p, .003)) - .008, .004) * HS, (-.18, 1.52, -.05), (.18, 1.84, .22), 620, ['head'], .0052)
    h.add('gold', lambda p: smax(smax(shell(p, .012), np.abs(hp(p)[:, 1] - 1.822 - .02 * (hp(p)[:, 2] - .1)) - .036, .008), .020 - hp(p)[:, 2], .008) * HS, (-.21, 1.80, -.04), (.21, 1.95, .22), 620, ['head'], .0055)
    h.add('c1', lambda p: smax(smax(shell(p, .005), np.abs(p[:, 0]) - .018, .003), np.minimum(hp(p)[:, 2] - .03, 9), .003) * HS, (-.05, 1.60, -.26), (.05, 1.97, .08), 320, ['head'], .0055, False)
    h.add('c2', lambda p: np.maximum(np.hypot(hp(p)[:, 1] - 1.700, hp(p)[:, 2] + .012) - .036, np.abs(np.abs(p[:, 0]) - .163) - .016), (-.20, 1.64, -.07), (.20, 1.78, .05), 200, ['head'], .005)

def gold(h):  # the prize for all 24 treasures: a champion's golden armour. A sun on the chest set with eight stones (the game adds them), winged shoulders, a laurel crown, long tails in the country's colour
    F = h.fem; X = V(.908, -.42, 0); f = vest(h, 'c1dark', low=.95); s = sleeves(h, 'c1dark', .010, .5, 800); arm_pens(h, 'c1dark', s, False); bare(h, .06, 200); L_ = V(0, 1, 1)
    ax = lambda p: np.abs(p[:, 0]); keel = lambda p: .008 * np.exp(-(p[:, 0] / .022) ** 2) * (p[:, 2] > 0)
    plate = lambda p, e=.026: smax(torso(p, F, e) - keel(p), np.maximum(np.maximum(1.165 - p[:, 1] + ax(p) * .34, p[:, 1] - 1.425 + ax(p) * .10), ax(p) - .160), .010); h.add('gold', plate, LO, HI, 1200, TOR, .0055)
    h.add('metal', lambda p: smax(torso(p, F, .034), np.maximum(np.abs(p[:, 1] - 1.176 - ax(p) * .34) - .010, ax(p) - .165), .005), LO, HI, 420, TOR, .0055)  # its lower rim
    for m in (1, -1): h.add('metal', lambda p, m=m: np.maximum(smax(torso(p, F, .033), np.abs(m * p[:, 0] - .112 - (p[:, 1] - 1.2) * .16) - .0065, .004), np.maximum(1.21 - p[:, 1], p[:, 1] - 1.405)), LO, HI, 260, TOR, .005)
    for y, e in ((1.142, .023), (1.100, .025), (1.060, .027)): h.add('gold', lambda p, y=y, e=e: smax(torso(p, F, e) + .10 * (p[:, 1] - y), np.abs(p[:, 1] - y - ax(p) * .20 * (y > 1.12)) - .0185, .006), LO, HI, 420, TOR, .0055)  # three overlapping bands at the waist
    zc = zat(lambda p: torso(p, F, .030), 0, 1.300); print('chest', h.name, round(zc, 4)); C = V(0, 1.300, zc)
    def sun(p):  # a disc with sixteen rays, bent to the chest
        q = p - C; r = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 0], q[:, 1]); t = np.abs(((a / (2 * np.pi) * 16) % 1) - .5) * 2; R = .076 + .032 * t ** 1.3; return np.maximum((r - R) * .7, np.abs(q[:, 2] + r * r * .9 - .007) - .014)
    h.add('metal', sun, (-.125, 1.175, zc - .07), (.125, 1.425, zc + .04), 760, ['chest', 'spine'], .0042, False)
    h.add('c1dark', lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1] - 1.300) - .068, np.abs(p[:, 2] - zc + ((p - C)[:, 0] ** 2 + (p - C)[:, 1] ** 2) * .9 - .007) - .0165), (-.09, 1.21, zc - .05), (.09, 1.39, zc + .04), 300, ['chest', 'spine'], .0045, False)
    def cap_(p, grow=0.):  # shoulders: a dome and two lames below it
        q = (mir(p) - SH - V(.03, .03, 0)) @ rot(0, 0, -.62); d = None
        for i in range(3): o = ell(q, V(.012 + i * .025, -.014 - i * .042, 0), (.108 - i * .009, .078, .114 - i * .009)); s_ = np.maximum(np.abs(o + .005 - grow) - .0075, -.018 - i * .042 - q[:, 1] - .012 - grow * .6); d = s_ if d is None else np.minimum(d, s_)
        return d
    h.add('gold', cap_, (-.40, 1.24, -.15), (.40, 1.57, .15), 1300, ['uaL', 'uaR', 'chest'], .006)
    def rim(p): q = (mir(p) - SH - V(.03, .03, 0)) @ rot(0, 0, -.62); return np.maximum(np.maximum(np.abs(ell(q, V(.062, -.098, 0), (.090, .078, .096)) + .001) - .009, slab(q, V(0, -.110, 0), V(0, 1, 0), .010)), .17 - np.abs(p[:, 0]))
    h.add('metal', rim, (-.42, 1.20, -.15), (.42, 1.52, .15), 380, ['uaL', 'uaR'], .006, False)
    for m, b in ((1, 'uaL'), (-1, 'uaR')):  # three golden feathers sweep up and back from each shoulder
        for i, (up, back, w) in enumerate(((.165, -.060, .034), (.125, -.115, .031), (.075, -.150, .027))):
            a = V(.205 + .012 * i, 1.462 - .010 * i, -.012 - .034 * i); e = a + V(.090 + .012 * i, up, back); k = a + V(.075, up * .34, back * .42)
            h.lock('gold' if i % 2 == 0 else 'metal', b, [tuple(q * V(m, 1, 1)) for q in (a, k, (k + e) / 2 + V(.020, 0, 0), e)], w, .011, ('v', m * .8, .1, .5), 9, 6, lambda t: (.72 + .5 * np.sin(np.pi * min(1, t * 1.15))) * (1 - .88 * max(0, t - .55) / .45), raw=True)
    def collar(p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2] + .012); return smax(smax(np.abs(r - .084 - (p[:, 1] - 1.44) * .30) - .009, np.maximum(1.425 - p[:, 1], p[:, 1] - 1.505 - .030 * (1 - np.cos(a))), .006), .42 - np.abs(a), .02)
    h.add('gold', collar, (-.16, 1.40, -.17), (.16, 1.60, .13), 620, ['chest', 'neck'], .0055)
    bracer(h, .30, .97, 'gold', .019, 620); bracer(h, .28, .36, 'metal', .028, 260); bracer(h, .88, .97, 'metal', .026, 240)
    for m, b in ((1, 'faL'), (-1, 'faR')):
        o = V(.714, .70, 0); q0 = EL + .20 * D + .036 * o; h.lock('metal', b, [tuple(q * V(m, 1, 1)) for q in (q0, EL + .10 * D + .062 * o, EL - .01 * D + .088 * o, EL - .075 * D + .098 * o)], .026, .011, ('v', 0, 0, 1), 8, 6, lambda t: (.55 + .6 * np.sin(np.pi * min(1, t * 1.2))) * (1 - .86 * max(0, t - .5) / .5), raw=True)  # a fin along the forearm
    belt(h, 1.005, .030, 'c1', e=.034, tris=440); belt(h, 1.028, .006, 'metal', e=.040, tris=280); belt(h, .982, .006, 'metal', e=.040, tris=280)
    z = zat(lambda p: torso(p, F, .034), 0, 1.005); h.add('gold', lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1] - 1.005) - .044, np.abs(p[:, 2] - z) - .014) - .003, (-.07, .94, z - .04), (.07, 1.07, z + .04), 220, ['hips'], .0045); h.add('metal', lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1] - 1.005) - .036, p[:, 2] - z - .015) - .005, (-.06, .95, z - .02), (.06, 1.06, z + .04), 200, ['hips'], .004, False)
    for i, (x, z_, o, w, d) in enumerate([(.080, -.115, (.3, 0, -1), .100, .62), (-.080, -.115, (-.3, 0, -1), .100, .62), (.158, -.02, (1, 0, -.1), .080, .50), (-.158, -.02, (-1, 0, -.1), .080, .50)]): tail(h, 'ct%d' % i, x, z_, o, w, d, 'c1', 'gold', .985)
    for i, (x, z_, o, w) in enumerate([(.082, .108, (.3, 0, 1), .058), (-.082, .108, (-.3, 0, 1), .058), (.165, .035, (1, 0, .3), .060), (-.165, .035, (-1, 0, .3), .060)]): tail(h, 'st%d' % i, x, z_, o, w, .20, 'gold', 'metal', .980)
    knee = lambda p: np.maximum(smax(leg(p, .015, .3) - .012 * np.exp(-((p[:, 1] - .52) / .03) ** 2), slab(p, V(.12, .52, .02), V(0, 1, 0), .058), .012), np.maximum(.010 - p[:, 2], .036 - np.abs(p[:, 0]))); h.add('metal', knee, (-.28, .42, .0), (.28, .62, .17), 420, ['thL', 'shL', 'thR', 'shR'], .006)
    tall = lambda p, e=0: path(mir(p), [((.142, .12, -.02), .066), ((.138, .27, -.014), .080), ((.133, .40, -.004), .092), ((.130, .46, .004), .092)], .03) - .012 * np.exp(-((mir(p)[:, 0] - .137) / .014) ** 2) * (p[:, 2] > 0) - e
    h.add('gold', lambda p: smax(tall(p), np.maximum(.13 - p[:, 1], p[:, 1] - .44 - .5 * np.clip(p[:, 2], -.05, .09)), .008), (-.27, .10, -.14), (.27, .54, .15), 900, ['shL', 'shR', 'ftL', 'ftR'], .0062); h.add('metal', lambda p: smax(tall(p, .008), slab(p, V(.12, .435, .0), V(0, 1, -.5), .010), .005), (-.27, .36, -.15), (.27, .54, .16), 320, ['shL', 'shR'], .006)
    h.add('gold', lambda p: smax(boot(p, .010), np.maximum(.028 - p[:, 1], .035 - p[:, 2]), .008), (-.25, .02, -.02), (.25, .20, .24), 380, ['ftL', 'ftR'], .006)
    def band(p): q = hp(p); return np.maximum(ell(q, V(0, 1.676, -.014), (.107, .118, .121)) * HS, slab(q, V(0, 1.712, 0), V(0, 1, .16), .0065) * HS)
    h.add('gold', band, (-.17, 1.62, -.19), (.17, 1.82, .16), 420, ['head'], .0052, False)
    P = lambda a, o, y: V(np.sin(a) * (.106 + o), 1.712 - .16 * np.cos(a) * .118 + y, -.014 + np.cos(a) * (.119 + o))
    for m in (1, -1):
        for i in range(9):  # the laurel: leaves lie forward along the band, in pairs
            a = .52 + i * .285
            for u in (1, -1): h.lock('gold' if (i + (u > 0)) % 2 else 'metal', 'head', [tuple(P(b, o, y * u) * V(m, 1, 1)) for b, o, y in ((a, .001, .001), (a - .14, .010, .013), (a - .30, .016, .024))], .0145, .0045, ('p', 0, 1.70, -.014), 5, 4, lambda t: (.45 + .75 * np.sin(np.pi * min(1, t * 1.1))) * (1 - .8 * max(0, t - .7) / .3))
    h.add('metal', lambda p: ell(hp(p), P(0, .006, .004), (.015, .020, .008)) * HS, (-.04, 1.66, .06), (.04, 1.80, .18), 90, ['head'], .0045, False)

def suit(h):  # a plain dark suit: jacket over a white shirt and a tie, long trousers over dress shoes, bare hands, dark glasses [the USA's agents wear it. No badge and no agency]
    F = h.fem; h.parts = [q if not (q[0] == 'sdf' and q[2] is hand) else q[:1] + ('skin',) + q[2:] for q in h.parts]
    open_ = lambda p: np.where(p[:, 2] > 0, .008 + np.clip(p[:, 1] - 1.155, 0, 1) * .255 + np.clip(1.07 - p[:, 1], 0, 1) * .42, -1) - np.abs(p[:, 0])
    flare = lambda p: .024 + .030 * np.clip(1.00 - p[:, 1], 0, .2) / .14
    def coat(p): d = np.minimum(torso(p, F, .024), smax(leg(p, .020, .2), p[:, 1] - 1.0, .02)); return smax(smax(smax(d - np.clip(1.0 - p[:, 1], 0, .2) * .10, .815 - p[:, 1], .008), open_(p), .006), p[:, 1] - 1.474, .012)
    h.add('cream', lambda p: smax(smax(torso(p, F, .012), .95 - p[:, 1], .01), np.maximum(p[:, 1] - 1.478, .0 - p[:, 2]), .010), LO, HI, 620, TOR + ['neck'], .0065)
    h.add('c1', coat, (-.30, .78, -.20), (.30, 1.56, .22), 1900, TOR + ['neck', 'thL', 'thR'], .0062); body_pens(h, 'c1', coat, low=False); s = sleeves(h, 'c1', .016, .93, 1100); arm_pens(h, 'c1', s, False); bracer(h, .93, .985, 'cream', .009, 200)
    lap = lambda p: smax(torso(p, F, .032), np.maximum(np.abs(np.abs(p[:, 0]) - .034 - np.clip(p[:, 1] - 1.155, 0, 1) * .285) - .006 - np.clip(p[:, 1] - 1.155, 0, .17) * .17, np.maximum(np.maximum(1.165 - p[:, 1], p[:, 1] - 1.445), .015 - p[:, 2])), .004); h.add('c1dark', lap, LO, HI, 560, TOR, .0052)
    h.add('c1dark', lambda p: smax(cone(p, V(0, 1.43, -.020), V(0, 1.500, -.016), .080, .070), np.maximum(np.maximum(1.440 - p[:, 1], p[:, 1] - 1.500), p[:, 2] - .012), .006), (-.12, 1.41, -.12), (.12, 1.53, .06), 260, ['neck', 'chest'], .0055)
    h.add('cream', lambda p: smax(cone(p, V(0, 1.44, -.018), V(0, 1.515, -.012), .068, .060), np.maximum(1.445 - p[:, 1], p[:, 1] - 1.512 - .05 * np.clip(-p[:, 2], 0, .1)), .005), (-.1, 1.42, -.11), (.1, 1.54, .09), 300, ['neck', 'chest'], .0052)
    tie = lambda p: np.maximum(smax(torso(p, F, .021), np.abs(p[:, 0]) - np.interp(p[:, 1], [1.10, 1.16, 1.42, 1.44], [.019, .025, .012, .012]), .004), np.maximum(np.maximum(1.10 - p[:, 1], p[:, 1] - 1.452), .01 - p[:, 2])); h.add('c2', tie, LO, HI, 260, TOR, .005)
    z = zat(lambda p: torso(p, F, .018), 0, 1.44); h.add('c2', lambda p, z=z: ell(p, V(0, 1.452, z + .002), (.019, .020, .013)), (-.04, 1.42, z - .04), (.04, 1.49, z + .04), 90, ['chest', 'neck'], .0045, False)
    for y in (1.128, 1.045): z = zat(coat, .018, y); h.add('sole', lambda p, y=y, z=z: ell(p, V(.018, y, z), (.0105, .0105, .006)), (-.01, y - .02, z - .02), (.045, y + .02, z + .02), 60, TOR, .004, False)
    z = zat(lambda p: torso(p, F, .024), .088, 1.345); h.add('cream', lambda p, z=z: box(p, V(.090, 1.345, z - .002), (.024, .009, .010), .003, rot(0, .35, .08)), (.05, 1.32, z - .05), (.13, 1.37, z + .04), 60, ['chest'], .004, False)
    low = lambda p: path(mir(p), [((.124, .52, .012), .090), ((.134, .30, -.006), .083), ((.142, .10, -.014), .077)], .05); h.add('cloth', lambda p: smax(low(p) - .003 * np.sin(p[:, 1] * 60), np.maximum(.070 + .10 * np.clip(-p[:, 2], -.1, .05) - p[:, 1], p[:, 1] - .50), .008), (-.27, .03, -.14), (.27, .55, .14), 900, ['shL', 'shR', 'ftL', 'ftR'], .0065)
    for m in (1, -1): h.ink('cloth', low, [(m * .136, .46, .13), (m * .138, .30, .13), (m * .144, .12, .13)], .0034, ['shL', 'shR'], False)
    E = lambda p: np.abs(p[:, 0]); eye = lambda p: np.maximum(np.maximum(np.abs(E(p) - .040 * HS) - .033 * HS, np.abs(hp(p)[:, 1] - 1.655) - .0165 + .09 * np.clip(E(p) - .05, 0, 1)), .03 - p[:, 2])
    h.add('sole', lambda p: smax(smax(head(p, F) - .013, -(head(p, F) - .001), .003), np.minimum(eye(p), np.maximum(np.abs(hp(p)[:, 1] - 1.664) - .0045, .0 - p[:, 2])), .004), (-.15, 1.60, -.02), (.15, 1.75, .18), 700, ['head'], .0042)

def army(h):  # a soldier: a camouflage jacket and trousers, a vest with pouches, knee pads, high boots and a round helmet [the USA's. No flag and no unit]
    F = h.fem; n = lambda p: np.sin(p[:, 0] * 31 + 2.1 * np.sin(p[:, 1] * 19 + 1)) + np.sin(p[:, 1] * 37 + 1.9 * np.sin(p[:, 2] * 27 + p[:, 0] * 13)) + .8 * np.sin(p[:, 2] * 33 + p[:, 1] * 15 + 2)
    def camo(slot, f, lo, hi, tris, bones, up):  # patches lying on the cloth
        h.add(slot, lambda p: np.maximum(f(p) - .0028, (up - n(p)) * .012), lo, hi, tris, bones, .0068, False)
        h.add('c1dark', lambda p: np.maximum(f(p) - .0028, (up + n(p + .3)) * .012), lo, hi, tris, bones, .0068, False)
    J_ = lambda p: smax(smax(torso(p, F, .024), .895 - p[:, 1], .012), p[:, 1] - 1.470, .012); h.add('c1', J_, LO, HI, 1000, TOR + ['neck'], .0068); s = sleeves(h, 'c1', .020, .90, 1000); arm_pens(h, 'c1', s, False); camo('c2', s, (-.64, .95, -.16), (.64, 1.53, .16), 420, ARM, 1.15); bracer(h, .84, .92, 'c1dark', .027, 220)
    L = lambda p: smax(smax(leg(p, .007), p[:, 1] - .92, .01), .36 - p[:, 1], .01); camo('c2', L, (-.29, .30, -.16), (.29, 1.0, .16), 420, LEG, 1.15)
    v = lambda p: smax(smax(smax(torso(p, F, .040), -cone(mir(p), SH + V(.012, 0, 0), SH + V(.06, -.02, 0), .078, .085), .012), 1.045 - p[:, 1], .010), np.maximum(p[:, 1] - 1.452, 1.452 - .30 * np.clip(.115 - np.abs(p[:, 0]), 0, .1) * 3 - 9), .010); neckhole = lambda p: smax(v(p), .088 - np.hypot(p[:, 0], (p[:, 1] - 1.485) * .9), .008); h.add('strap', neckhole, LO, HI, 1000, TOR, .0065)
    for y in (1.335, 1.285): h.add('leather', lambda p, y=y: smax(torso(p, F, .0445), np.abs(p[:, 1] - y) - .0075, .003), LO, HI, 260, TOR, .0055, False)
    for x in (-.092, 0, .092):
        z = zat(neckhole, x, 1.16); h.add('strap', lambda p, x=x, z=z: box(p, V(x, 1.145, z + .010), (.039, .058, .024), .010, rot(0, x * 4.2, 0)), (x - .07, 1.07, z - .06), (x + .07, 1.23, z + .06), 150, ['chest', 'spine'], .0055); h.add('leather', lambda p, x=x, z=z: box(p, V(x, 1.183, z + .012), (.041, .020, .026), .008, rot(0, x * 4.2, 0)), (x - .07, 1.14, z - .06), (x + .07, 1.23, z + .06), 110, ['chest', 'spine'], .0055)
    h.add('strap', lambda p: box(p, V(0, 1.290, -.165), (.112, .135, .050), .026), (-.15, 1.12, -.25), (.15, 1.46, -.08), 360, ['chest', 'spine'], .007); belt(h, .985, .024, 'leather', e=.038, tris=360); h.add('metal', lambda p: box(p, V(0, .985, .144), (.028, .020, .010), .005), (-.06, .94, .10), (.06, 1.03, .17), 70, ['hips'], .005)
    h.add('c1', lambda p: np.hypot(np.hypot(p[:, 0], p[:, 2] + .012) - .078, (p[:, 1] - 1.484) * .8) - .017, (-.13, 1.44, -.14), (.13, 1.53, .11), 320, ['chest', 'neck'], .0055)
    h.add('strap', lambda p: smax(ell(mir(p), V(.124, .520, .075), (.064, .072, .046)), .045 - p[:, 2], .01), (-.22, .42, .02), (.22, .62, .15), 300, ['shL', 'shR', 'thL', 'thR'], .006); h.add('leather', lambda p: smax(leg(p, .011, .5), np.abs(p[:, 1] - .520) - .010, .004), (-.26, .49, -.14), (.26, .55, .15), 260, ['shL', 'shR'], .006)
    hi = lambda p: path(mir(p), [((.142, .12, -.02), .066), ((.138, .27, -.014), .077), ((.132, .40, -.004), .090)], .03); h.add('leather', lambda p: smax(hi(p), np.maximum(.13 - p[:, 1], p[:, 1] - .395), .008), (-.27, .10, -.14), (.27, .42, .13), 520, ['shL', 'shR', 'ftL', 'ftR'], .0065)
    for y in (.17, .22, .27, .32): h.ink('leather', hi, [(.105, y, .12), (.140, y + .008, .12), (.175, y, .11)], .0036, ['shL', 'shR', 'ftL', 'ftR'])
    O_, R_ = V(0, 1.716, -.016), V(.143, .140, .158); rim = lambda p: 1.712 - .16 * np.clip(.02 - hp(p)[:, 2], 0, .3) - .035 * np.clip(np.abs(hp(p)[:, 0]) - .09, 0, 1) - hp(p)[:, 1]; shell = lambda p, e=0.: smax(ell(hp(p), O_, R_ + e), rim(p), .010) * HS
    h.add('c1', shell, (-.20, 1.56, -.24), (.20, 1.96, .20), 1300, ['head'], .006); camo('c2', shell, (-.21, 1.56, -.25), (.21, 1.97, .21), 300, ['head'], 1.0)
    h.add('strap', lambda p: smax(ell(hp(p), O_, R_ + .008), np.abs(rim(p) + .016) - .012, .006) * HS, (-.22, 1.58, -.26), (.22, 1.84, .22), 520, ['head'], .0058); h.add('strap', lambda p: smax(smax(head(p, F) - .010, -(head(p, F) - .001), .003), np.abs(p[:, 2] - .030 - (1.70 - p[:, 1]) * .14) - .0085, .003), (-.16, 1.42, -.03), (.16, 1.72, .14), 380, ['head'], .0045)

FITS = dict(suit=suit, army=army, gold=gold, flight=flight, wool=wool, gi=gi, guard=guard, marshal=marshal, silk=silk, iron=iron, ring=ring, ninja=ninja)
def fit(name):  # name: marshal_m or marshal_f
    n, s = name.split('_'); h = Hero(name, s == 'f'); n == 'gi' or common(h, face=False); FITS[n](h); return h

def sable():  # fast striker: high collar, split sash, long braid
    h = Hero('sable', True); common(h); f = vest(h); F = True
    h.add('skin', lambda p: smax(arm(p, F), .150 - np.abs(p[:, 0]), .01), (-.62, .97, -.1), (.62, 1.52, .1), 1000, ARM, .006); arm_pens(h, 'skin', lambda p: arm(p, F), True); body_pens(h, 'c1', f)
    h.add('c2', lambda p: smax(cone(p, V(0, 1.44, -.018), V(0, 1.525, -.008), .062, .066), np.maximum(1.452 - p[:, 1], p[:, 1] - 1.508 - .20 * (-p[:, 2])), .008), (-.1, 1.42, -.11), (.1, 1.56, .08), 240, ['neck', 'chest'], .006)
    belt(h, 1.012, .040, 'c2', e=.016, tris=380); belt(h, 1.012, .011, 'strap', e=.023); h.add('gold', lambda p: box(p, V(0, 1.012, .112), (.026, .024, .010), .006), (-.05, .97, .08), (.05, 1.06, .14), 80, ['hips'], .005)
    h.add('c2', lambda p: smax(torso(p, F, .014), np.abs(p[:, 0] - (p[:, 1] - 1.05) * .32) - .013, .005), (-.1, 1.05, .0), (.2, 1.47, .17), 260, TOR, .006)
    bracer(h, .30, .97, 'leather'); bracer(h, .22, .34, 'c2', .02, 220); bracer(h, .80, .90, 'c2', .02, 220); armband(h, .60, .72, 'c2', side=1); bootband(h, .245, .016, 'c2'); bootband(h, .15, .012, 'c2')
    for i, (x, z, w) in enumerate([(.095, .085, .05), (-.095, .085, .05), (.075, -.105, .06), (-.075, -.105, .06)]):
        s = 1 if z > 0 else -1; ch = h.chain('st%d' % i, 'hips', [(x, 1.0, z), (x * 1.25, .84, z + s * .035), (x * 1.4, .68, z + s * .04)])
        h.lock('c1' if i < 2 else 'c1dark', ch, [(x, 1.02, z), (x * 1.2, .88, z + s * .045), (x * 1.5, .60, z + s * .05)], w, .008, ('v', x * 2, 0, s), 7, 6, lambda t: (.8 + .45 * t) * (1 if t < .93 else .55), raw=True)
    cap(h, .012, 1.712, 1.60)
    fr = [(-.062, 1.752, .062, -.078, 1.70, .100, -.082, 1.645, .088, .024), (-.034, 1.765, .066, -.052, 1.725, .116, -.060, 1.668, .112, .024), (-.008, 1.772, .066, -.018, 1.735, .124, -.034, 1.684, .118, .022), (.016, 1.772, .066, .022, 1.735, .124, .010, 1.676, .120, .022), (.042, 1.765, .062, .060, 1.72, .114, .058, 1.655, .110, .025), (.066, 1.752, .056, .086, 1.70, .092, .086, 1.60, .082, .024)]
    for a in fr: h.lock('hair', 'head', [a[0:3], a[3:6], a[6:9]], a[9], .011)
    for s in (1, -1): h.lock('hair', 'head', [(s * .080, 1.73, .035), (s * .108, 1.66, .062), (s * .092, 1.545, .066)], .019, .010); h.lock('hair', 'head', [(s * .05, 1.775, -.02), (s * .10, 1.76, -.07), (s * .055, 1.70, -.135)], .045, .018)
    h.lock('hair', 'head', [(0, 1.785, .02), (0, 1.80, -.08), (0, 1.735, -.135)], .055, .020)
    pts = [(0, 1.735, -.135), (0, 1.60, -.215), (0, 1.43, -.235), (0, 1.26, -.225), (0, 1.09, -.21)]; ch = h.chain('br', 'head', pts)
    h.add('gold', lambda p: cone(p, V(0, 1.752, -.135), V(0, 1.742, -.168), .032, .034), (-.06, 1.68, -.22), (.06, 1.8, -.08), 120, ['head'], .006, False)
    def braid(p):
        d = None
        for i in range(12):
            t = i / 11; c = V(0, 1.70 - t * .60, np.interp(t, [0, .25, .5, 1], [-.175, -.222, -.235, -.208])); r = .041 * (1 - .38 * t)
            for s in (1, -1): q = ell((p - c - V(s * r * .42, -s * .012, 0)) @ rot(0, 0, s * .75), V(0, 0, 0), (r * .92, r * .62, r * .74)); d = q if d is None else smin(d, q, .004)
        return d
    h.add('hair', braid, (-.07, 1.05, -.30), (.07, 1.76, -.13), 1300, ch, .005, False); h.lock('c2', ch[3:], [(0, 1.11, -.21), (0, 1.09, -.21), (0, 1.065, -.208)], .030, .030, ('v', 0, 0, -1), 3, 8, lambda t: 1, raw=True)
    h.lock('hair', ch[-1], [(0, 1.08, -.21), (0, 1.02, -.22), (0, .93, -.20)], .034, .026, ('v', 0, 0, -1), 5, 6, raw=True); return h

def rook():  # masked: smooth hood, wrapped scarf with two long tails
    h = Hero('rook', False); common(h); body_pens(h, 'c1', vest(h, 'c1')); F = False
    h.add('c1dark', lambda p: smax(arm(p, F, .009 + .003 * np.sin(((mir(p) - SH) @ D) * 150)), np.maximum(.155 - np.abs(p[:, 0]), ((mir(p) - EL) @ D) - .09), .01), (-.60, 1.0, -.12), (.60, 1.52, .12), 900, ARM, .006); arm_pens(h, 'c1dark', lambda p: arm(p, F, .009), False)
    h.add('skin', lambda p: smax(arm(p, F), .06 - ((mir(p) - EL) @ D), .01), (-.62, .97, -.1), (.62, 1.3, .1), 240, ['faL', 'faR'], .006)
    bracer(h, .42, .97, 'leather', .014); bracer(h, .50, .58, 'metal', .021, 200); bracer(h, .78, .86, 'metal', .021, 200)
    belt(h, 1.0, .024, 'strap'); belt(h, .955, .013, 'strap', (.30, 1, 0), .022); h.add('metal', lambda p: box(p, V(0, 1.0, .120), (.028, .022, .009), .007), (-.05, .96, .09), (.05, 1.04, .15), 80, ['hips'], .005)
    h.add('strap', lambda p: np.minimum(box(p, V(-.150, .915, .02), (.026, .042, .040), .012, rot(0, 0, -.12)), box(p, V(.150, .945, -.02), (.024, .032, .038), .012, rot(0, 0, .1))), (-.21, .85, -.09), (.21, 1.0, .09), 240, ['hips'], .006)
    h.add('c1dark', lambda p: smax(torso(p, F, .016), np.maximum(np.maximum(1.20 - p[:, 1] + np.abs(p[:, 0]) * .35, p[:, 1] - 1.40), np.abs(p[:, 0]) - .125), .012), LO, HI, 420, TOR, .006); strap(h, (0, 1.24, 0), (.62, .78, 0), .017, 'strap', .022)
    def hood(p):
        q = hp(p); o = ell(q, V(0, 1.668, -.022), (.112, .128, .124)); o = su(.05, o, cone(q, V(0, 1.72, -.085), V(0, 1.695, -.150), .058, .020), ell(q, V(0, 1.56, -.03), (.098, .055, .092))); i = ell(q, V(0, 1.665, -.02), (.100, .114, .112))
        d = smax(o, -i, .006); face = ell(q, V(0, 1.640, .115), (.078, .100, .110)); return smax(smax(d, -face, .010), 1.505 - q[:, 1], .01) * HS
    h.add('c1', hood, (-.17, 1.47, -.24), (.17, 1.88, .15), 1300, ['head'], .0055); h.ink('c1', hood, [(0, 1.80, .11), (0, 1.86, .02), (0, 1.80, -.14), (0, 1.68, -.17), (0, 1.55, -.14)], .004, ['head'], False); h.ink('c1', hood, [(.12, 1.76, .04), (.135, 1.66, .01), (.115, 1.55, .0)], .004, ['head']); cap(h, .006, 1.722, 1.62, tris=300)
    h.add('cloth', lambda p: smax(head(p, F) - .008, hp(p)[:, 1] - 1.632 + .10 * np.abs(p[:, 0]), .006), (-.13, 1.5, -.15), (.13, 1.7, .17), 500, ['head'], .0055)
    for q in ([(.052, 1.612, .10), (.034, 1.594, .11), (.024, 1.572, .11)], [(-.058, 1.590, .08), (-.042, 1.572, .10), (-.016, 1.560, .11)]): h.ink('cloth', lambda p: head(p, F) - .008, q, .0028, ['head'], False)
    for a in [(-.05, 1.755, .062, -.066, 1.72, .108, -.066, 1.672, .106, .022), (-.02, 1.765, .068, -.035, 1.735, .122, -.046, 1.680, .118, .023), (.012, 1.765, .068, .02, 1.735, .122, .004, 1.690, .121, .022), (.042, 1.757, .062, .058, 1.72, .112, .050, 1.676, .112, .022)]: h.lock('hair', 'head', [a[0:3], a[3:6], a[6:9]], a[9], .010)
    def scarf(p):
        a = np.arctan2(p[:, 0], p[:, 2]); q = p.copy(); q[:, 1] -= 1.475 + .016 * np.cos(a); r = np.hypot(q[:, 0], (q[:, 2] + .008) * 1.08) - .083; return np.hypot(r, q[:, 1] * .82) - .037 - .0055 * np.sin(q[:, 1] * 140 + a * 2.0 + np.sin(a * 3))
    h.add('c2', scarf, (-.16, 1.41, -.16), (.16, 1.55, .15), 800, ['chest', 'neck'], .006)
    for q in ([(-.11, 1.495, .03), (-.03, 1.475, .12), (.05, 1.462, .11), (.10, 1.470, .05)], [(.11, 1.50, .02), (.05, 1.495, .10), (-.02, 1.505, .11)]): h.ink('c2', scarf, q, .0036, ['chest', 'neck'], False)
    for i, x in enumerate((-.055, .05)):
        ch = h.chain('sc%d' % i, 'chest', [(x, 1.48, -.115), (x * 1.3, 1.33, -.19), (x * 1.7, 1.16, -.215), (x * 2, .98, -.22), (x * 2.2, .80 + i * .08, -.22)]); h.lock('c2', ch, [(x, 1.49, -.10), (x * 1.2, 1.36, -.21), (x * 1.8, 1.10, -.215), (x * 2.2, .74 + i * .08, -.22)], .052, .009, ('v', 0, .1, -1), 12, 6, lambda t: (.55 + .6 * t) * (1 if t < .95 else .8), raw=True)
    bootband(h, .24, .014, 'strap'); bootband(h, .19, .012, 'strap'); bootband(h, .14, .012, 'strap'); return h

def juno():  # brawler: one big shoulder guard, crossed strap, locs tied high
    h = Hero('juno', True); common(h); vf = vest(h, 'c1', low=1.0); F = True
    h.add('skin', lambda p: smax(arm(p, F, .002), .150 - np.abs(p[:, 0]), .01), (-.62, .97, -.1), (.62, 1.52, .1), 1000, ARM, .006); arm_pens(h, 'skin', lambda p: arm(p, F, .002), True); body_pens(h, 'c1', vf, low=False)
    h.add('cream', lambda p: smax(torso(p, F, .010), np.maximum(p[:, 1] - 1.16 - .25 * np.abs(p[:, 0]), 1.0 - p[:, 1]), .008), LO, HI, 420, TOR, .0065)
    belt(h, .995, .026, 'strap'); h.add('gold', lambda p: smax(np.linalg.norm((p - V(0, .995, .112)) * V(1, 1, 1.6), axis=1) - .030, .1 - p[:, 2], .004), (-.05, .95, .09), (.05, 1.04, .15), 100, ['hips'], .005)
    strap(h, (0, 1.25, 0), (.70, .72, 0), .021, 'strap', .018); 
    def guard(p):
        c = SH + V(.03, .03, 0); R = rot(0, 0, -.62); q = (p - c) @ R; d = None
        for i in range(3): o = ell(q, V(.012 + i * .022, -.018 - i * .040, 0), (.108 - i * .010, .072, .112 - i * .010)); s = np.maximum(np.abs(o + .005) - .007, -.018 - i * .040 - q[:, 1] - .012); d = s if d is None else np.minimum(d, s)
        return d
    h.add('c2', guard, (.10, 1.28, -.14), (.38, 1.56, .14), 800, ['uaL', 'chest'], .006, True); h.add('gold', lambda p: np.linalg.norm(p - SH - V(.095, .075, 0), axis=1) - .022, (.2, 1.4, -.06), (.36, 1.56, .06), 90, ['uaL', 'chest'], .006, False)
    bracer(h, .40, .97, 'leather', .012); bracer(h, .34, .46, 'gold', .019, 220); bracer(h, .84, .92, 'gold', .019, 200); armband(h, .55, .66, 'gold', side=-1); armband(h, .72, .78, 'gold', side=-1)
    h.add('c2', lambda p: np.maximum(smax(leg(p, .010, .6), slab(p, V(.12, .52, .02), V(0, 1, 0), .058), .012), .035 - p[:, 2]), (-.28, .42, .0), (.28, .62, .14), 420, ['thL', 'shL', 'thR', 'shR'], .006)
    bootband(h, .245, .018, 'gold'); ch = h.chain('sa', 'hips', [(-.10, 1.0, -.10), (-.125, .82, -.15), (-.14, .64, -.16)]); h.lock('c2', ch, [(-.09, 1.02, -.10), (-.12, .86, -.16), (-.15, .56, -.165)], .075, .009, ('v', -.3, 0, -1), 8, 6, lambda t: (.7 + .5 * t) * (1 if t < .94 else .7), raw=True)
    cap(h, .009, 1.722, 1.60); 
    for i in range(11): a = (i - 5) / 5 * 1.9; x, z = np.sin(a), np.cos(a); h.lock('hair', 'head', [(x * .090, 1.725 - .055 * (z < 0) + .012 * z, z * .098 - .008), (x * .072, 1.795, z * .070 - .02), (x * .022, 1.795, -.055 + z * .022)], .0185, .012, sides=6, seg=6, prof=lambda t: min(1, .25 + 3 * t))
    h.add('gold', lambda p: (lambda q: np.hypot(np.hypot(q[:, 0], q[:, 2]) - .034, q[:, 1]) - .012)((p - (V(0, 1.803, -.062) - HC) * HS - HC) @ rot(-.5)), (-.08, 1.78, -.15), (.08, 1.90, .02), 200, ['head'], .006, False)
    c1 = h.chain('lo', 'head', [(0, 1.86, -.075), (0, 1.88, -.20), (0, 1.74, -.28), (0, 1.60, -.30)]); rng = np.random.default_rng(5)
    for i in range(20):
        a = i * 2.4; r = np.sqrt((i + .5) / 20); x, z = np.sin(a) * r, np.cos(a) * r; L = .23 + .10 * rng.random(); front = z > .55
        if front: h.lock('hair', 'head', [(x * .022, 1.84, -.07), (x * .10, 1.965, -.02 + z * .04), (x * .17, 1.90, .06 + z * .05), (x * .19, 1.80, .075 + z * .03)], .0165, .0165, seg=7, prof=lambda t: 1 - .35 * t, raw=True)
        else: h.lock('hair' if i % 6 else 'c2', c1, [(x * .024, 1.845, -.07), (x * .10, 1.955 + z * .02, -.13), (x * .17, 1.86, -.24 + z * .05), (x * .18, 1.84 - L, -.27 + z * .06)], .0175, .0175, seg=9, prof=lambda t: 1 - .35 * t, raw=True)
    return h

def tarn():  # swordsman build: long coat, raised collar, big wind-swept hair
    h = Hero('tarn', False); common(h); F = False; h.add('cloth', lambda p: np.maximum(np.maximum(torso(p, F, .008), np.abs(p[:, 0]) - .115), np.maximum(-p[:, 2], np.maximum(.96 - p[:, 1], p[:, 1] - 1.46))), LO, HI, 500, TOR, .0065)
    def coat(p):
        q = mir(p); d = torso(p, F, .019); d = smin(d, smax(arm(p, F, .016 + .003 * np.sin(((q - SH) @ D) * 120)), ((q - EL) @ D) + .03, .01), .02); y = p[:, 1]
        op = .030 + np.clip(y - 1.05, 0, 1) * .16; d = smax(d, np.where(p[:, 2] > 0, op - q[:, 0], -1), .012); return smax(smax(d, .96 - y, .01), y - 1.462, .012)
    h.add('c1', coat, (-.46, .9, -.20), (.46, 1.52, .22), 1900, ['hips', 'spine', 'chest', 'uaL', 'uaR', 'faL', 'faR'], .0065); arm_pens(h, 'c1', coat, False); body_pens(h, 'c1', coat); h.ink('c1', coat, [(.165, 1.455, .03), (.150, 1.38, .10), (.175, 1.30, .08)], .004, ['chest', 'uaL', 'uaR'])
    h.add('c2', lambda p: smax(arm(p, F, .024), slab(mir(p), SH + .235 * D, D, .013), .006), (-.48, 1.12, -.12), (.48, 1.32, .12), 260, ['uaL', 'uaR', 'faL', 'faR'], .006)
    h.add('skin', lambda p: smax(arm(p, F), -.06 - ((mir(p) - EL) @ D), .01), (-.62, .97, -.1), (.62, 1.34, .1), 600, ['uaL', 'uaR', 'faL', 'faR'], .006); bracer(h, .55, .97, 'leather', .012); bracer(h, .60, .68, 'gold', .019, 200)
    def collar(p):
        a = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2] + .012); R = .078 + (p[:, 1] - 1.44) * .38; d = np.abs(r - R) - .0085; top = 1.505 + .075 * np.clip(.5 - .5 * np.cos(a), 0, 1) + .02 * np.abs(np.sin(a)); return smax(smax(d, np.maximum(1.425 - p[:, 1], p[:, 1] - top), .006), .62 - np.abs(a), .02)
    h.add('c1', collar, (-.16, 1.40, -.17), (.16, 1.62, .13), 700, ['chest', 'neck'], .0055); h.add('c2', lambda p: np.maximum(collar(p) - .003, 1.405 + .10 - p[:, 1] + 0 * p[:, 0]) if False else np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2] + .012) - .076) - .014, np.maximum(slab(p, V(0, 1.437, 0), V(0, 1, 0), .009), .55 - np.abs(np.arctan2(p[:, 0], p[:, 2])))), (-.12, 1.41, -.12), (.12, 1.46, .1), 200, ['chest'], .006)
    belt(h, .995, .024, 'strap', e=.027); h.add('gold', lambda p: box(p, V(0, .995, .128), (.030, .024, .010), .006), (-.05, .95, .1), (.05, 1.04, .16), 80, ['hips'], .005); strap(h, (0, 1.24, 0), (-.62, .78, 0), .019, 'strap', .028)
    for i, (x, z, w, o) in enumerate([(.145, .055, .066, (1, 0, .6)), (-.145, .055, .066, (-1, 0, .6)), (.085, -.112, .088, (.35, 0, -1)), (-.085, -.112, .088, (-.35, 0, -1))]):
        dx, dz = o[0] * .06, o[2] * .06; ch = h.chain('ct%d' % i, 'hips', [(x, .98, z), (x + dx * .7, .80, z + dz * .7), (x + dx * 1.1, .61, z + dz * 1.1), (x + dx * 1.3, .42, z + dz * 1.3)]); cr = [(x, 1.0, z), (x + dx * .6, .84, z + dz * .6), (x + dx * 1.3, .60, z + dz * 1.3), (x + dx * 1.5, .36, z + dz * 1.5)]
        h.lock('c1', ch, cr, w, .010, ('v', *o), 10, 6, lambda t: (.92 + .42 * t) * (1 if t < .96 else .9), raw=True); e = [tuple(np.array(c) + V(*o) * .0065) for c in cr]; h.lock('c2', ch, [tuple(np.array(c) + V(-o[2], 0, o[0]) * w * -.0) for c in [(q[0], q[1] - .0, q[2]) for q in [tuple(np.array(cr[-1]) + V(0, .045, 0)), tuple(np.array(cr[-1]) + V(0, .02, 0)), tuple(np.array(cr[-1]) + V(0, .004, 0))]]], w * 1.32, .014, ('v', *o), 2, 6, lambda t: 1, raw=True)
        h.parts[-1] = (h.parts[-1][0], h.parts[-1][1], h.parts[-1][2], ch[-1], h.parts[-1][4])
    cap(h, .014, 1.715, 1.605); L = lambda a, b, c, w, t=None, sg=7: h.lock('hair', 'head', [a, b, c], w * 1.32, (t or w * .55) * 1.1, seg=sg, prof=lambda q: min(1, .75 + 1.5 * q) * (1 - q ** 1.7))
    # sweep: everything blows up and back to the character's right
    L((.060, 1.750, .055), (.03, 1.835, .125), (-.085, 1.750, .150), .040, .017); L((.030, 1.765, .060), (-.02, 1.840, .130), (-.125, 1.700, .120), .038, .016); L((-.005, 1.768, .058), (-.06, 1.81, .115), (-.118, 1.635, .098), .034, .015); L((.068, 1.745, .050), (.085, 1.775, .115), (.030, 1.680, .124), .026, .012); L((.078, 1.735, .040), (.112, 1.72, .080), (.088, 1.625, .086), .022, .011)
    for a, b, c, w in [((.05, 1.775, .03), (.05, 1.90, .03), (-.05, 1.945, -.03), .040), ((.0, 1.785, .02), (-.03, 1.91, .02), (-.150, 1.900, -.04), .042), ((-.05, 1.77, .02), (-.11, 1.87, .02), (-.205, 1.810, -.03), .040), ((.075, 1.755, .0), (.12, 1.86, -.02), (.080, 1.925, -.10), .038), ((.03, 1.785, -.03), (.04, 1.92, -.07), (-.02, 1.940, -.17), .042), ((-.04, 1.78, -.03), (-.07, 1.90, -.08), (-.155, 1.865, -.17), .042), ((-.08, 1.745, -.01), (-.15, 1.80, -.03), (-.215, 1.710, -.08), .036), ((.085, 1.73, -.04), (.155, 1.78, -.09), (.150, 1.805, -.18), .036), ((.05, 1.76, -.07), (.09, 1.83, -.15), (.055, 1.840, -.245), .040), ((-.02, 1.765, -.08), (-.03, 1.84, -.16), (-.075, 1.800, -.260), .042), ((-.075, 1.735, -.06), (-.13, 1.78, -.13), (-.170, 1.735, -.215), .038), ((.06, 1.71, -.09), (.10, 1.73, -.17), (.095, 1.690, -.245), .036), ((0, 1.70, -.105), (0, 1.72, -.18), (-.01, 1.665, -.250), .040), ((-.06, 1.70, -.09), (-.10, 1.71, -.16), (-.115, 1.640, -.215), .036), ((.05, 1.65, -.09), (.07, 1.64, -.14), (.055, 1.560, -.165), .032), ((0, 1.64, -.10), (0, 1.63, -.15), (0, 1.535, -.170), .034), ((-.05, 1.65, -.09), (-.07, 1.63, -.14), (-.06, 1.55, -.160), .032), ((-.085, 1.70, .02), (-.125, 1.68, .02), (-.110, 1.585, .035), .026), ((.088, 1.70, .01), (.120, 1.68, .0), (.105, 1.60, .02), .022)]: L(a, b, c, w)
    bootband(h, .245, .017, 'strap'); bootband(h, .16, .012, 'gold'); h.coat = coat; h.collar = collar; return h

def tarnhd():  # the higher-detail trial: the same Tarn on the same bones, with the things a tailor would add [preview only]
    h = tarn(); h.name = 'tarnhd'; F = False; coat = h.coat; T = lambda pts, w=.010, slot='c1', use='gold', f=coat, bones=TOR, both=True, lift=.0030: h.ink(slot, f, pts, w, bones, both, use, lift)
    edge = lambda y, d=0: .030 + max(y - 1.05, 0) * .16 + d; ys = [1.44, 1.38, 1.30, 1.22, 1.14, 1.06, .99]
    at = [i for i, q in enumerate(h.parts) if q[0] == 'sdf' and q[1] == 'c1'][0]
    def on(*a, **k):  # lines belong to the coat, not the collar, which is the last piece in the same colour
        n = len(h.parts); T(*a, **k)
        for i in range(n, len(h.parts)): h.parts[i] = (h.parts[i][0], at, *h.parts[i][2:])
    front = lambda d: [(edge(y, d), y, .16) for y in ys]
    on(front(.017), .011); on(front(.030), .0022, use='sole', lift=.0026)
    for y in np.arange(1.40, 1.0, -.0135): on([(edge(y, .037), y, .16), (edge(y - .004, .037), y - .004, .16), (edge(y - .008, .037), y - .008, .16)], .0022, use='cream')  # stitches
    on([(.0, 1.42, -.2), (.0, 1.30, -.2), (.0, 1.15, -.2), (.0, 1.0, -.2)], .0030, use='sole', both=False)
    on([(.19, 1.40, -.12), (.12, 1.352, -.2), (.05, 1.335, -.2), (.0, 1.332, -.2)], .010); on([(.19, 1.388, -.12), (.12, 1.339, -.2), (.05, 1.322, -.2), (.0, 1.319, -.2)], .0026, use='sole')  # a yoke across the shoulders
    for x in np.arange(.012, .17, .0135): on([(x, 1.309 + (x / .19) ** 2 * .05, -.2), (x + .004, 1.309 + (x / .19) ** 2 * .05, -.2), (x + .008, 1.309 + (x / .19) ** 2 * .05, -.2)], .0022, use='cream')
    on([(.085, 1.03, -.2), (.080, 1.12, -.2), (.085, 1.22, -.2), (.105, 1.315, -.2)], .0030, use='sole')
    for y in (1.36, 1.265, 1.17, 1.075):  # buttons, with a loop of cord
        x = edge(y, .050); z = zat(coat, x, y); h.add('gold', lambda p, x=x, y=y, z=z: ell(mir(p), V(x, y, z + .002), (.0105, .0105, .0065)), (-x - .03, y - .03, z - .03), (x + .03, y + .03, z + .03), 260, TOR, .0025, False)
    P = lambda a, b, c: tuple(SH + a * D + b * V(0, 0, 1) + c * V(.714, .70, 0))
    h.add('c2', lambda p: smax(smax(arm(p, F, .030), np.abs((mir(p) - SH) @ V(0, 0, 1)) - .021, .004), np.maximum(-.035 - (mir(p) - SH) @ D, (mir(p) - SH) @ D - .085), .004), (-.36, 1.30, -.06), (.36, 1.54, .06), 700, ['chest', 'uaL', 'uaR'], .004, False)  # shoulder straps
    h.add('gold', lambda p: ell(mir(p), SH + .062 * D + .078 * V(.714, .70, 0), (.0115, .0115, .0115)), (-.36, 1.38, -.04), (.36, 1.48, .03), 260, ['uaL', 'uaR'], .003, False)
    for a in (.222, .248): on([P(a, .07, .03), P(a, .075, .0), P(a, .05, -.04)], .0026, bones=ARM, use='sole')
    # belt: a real buckle, holes, a pouch
    h.add('strap', lambda p: np.maximum(box(p, V(0, .995, .136), (.018, .013, .02), .003), -1), (-.03, .97, .1), (.03, 1.02, .17), 120, ['hips'], .003, False); h.add('gold', lambda p: box(p, V(.004, .995, .141), (.017, .0028, .004), .002), (-.03, .985, .12), (.03, 1.005, .16), 80, ['hips'], .0022, False)
    for m in (1, -1):
        x0 = .118 * m; c = V(x0, .955, .085); R = rot(0, m * .85, 0); h.add('leather', lambda p, c=c, R=R: box(p, c, (.034, .036, .020), .010, R), tuple(c - .07), tuple(c + .07), 700, ['hips'], .0035, False); h.add('strap', lambda p, c=c, R=R: np.maximum(box(p, c, (.037, .039, .023), .010, R), (c[1] + .006 - .004 * np.cos(((p - c) @ R)[:, 0] * 60)) - p[:, 1]), tuple(c - .07), tuple(c + .07), 700, ['hips'], .0035, False)
        g = c + R @ V(0, .006, .024); h.add('gold', lambda p, g=g: ell(p, g, (.0065, .0065, .0055)), tuple(g - .015), tuple(g + .015), 160, ['hips'], .002, False)
    # knuckle plates, boot straps with buckles, toe caps
    n, t = V(.714, .70, 0), V(0, 0, 1); X = lambda a, b, c: WR + 1.22 * (a * D + b * t + c * n)
    h.add('metal', lambda p: smax(hand(p, 1) - .0045, box((mir(p) - X(.052, 0, .030)) @ np.column_stack([D, t, n]), V(0, 0, 0), (.021, .036, .030), .008), .003), (-.62, .88, -.07), (.62, 1.06, .07), 900, ['haL', 'haR'], .0035, False)
    h.add('leather', lambda p: smax(boot(p, .006), np.maximum(.095 - p[:, 2], p[:, 1] - .092), .004), (-.24, .0, .08), (.24, .12, .23), 700, ['ftL', 'ftR'], .004, False)
    for y in (.205, .275): h.add('leather', lambda p, y=y: smax(boot(p, .008), slab(p, V(.14, y, 0), V(0, 1, -.12), .0075), .003), (-.24, y - .04, -.12), (.24, y + .05, .12), 420, ['shL', 'shR'], .004, False); z = zat(boot, .139, y); h.add('metal', lambda p, y=y, z=z: smax(box(mir(p), V(.139, y, z + .008), (.014, .013, .005), .003), -box(mir(p), V(.139, y, z + .010), (.008, .007, .02), .002), .002), (-.18, y - .03, z - .02), (.18, y + .03, z + .03), 260, ['shL', 'shR'], .0024, False)
    # thin loose strands between the big locks
    rng = np.random.default_rng(7); locks = [q for q in h.parts if q[0] == 'loft' and q[1] == 'hair']
    for q in list(locks)[:24]:
        v, _, _, ts = q[2]; sides = int((ts == ts[0]).sum()); rows = v.reshape(-1, sides, 3).mean(1)
        for j in range(2):
            o = rng.normal(0, .011, 3); k = rng.uniform(.10, .34); c = [rows[int(len(rows) * k)] + o * .4, rows[int(len(rows) * .72)] + o * 1.5, rows[-1] + o * 2.2 + (rows[-1] - rows[-4]) * rng.uniform(.0, .30)]
            h.lock('hair', 'head', c, .0075, .0055, seg=6, raw=True, prof=lambda t: (1 - t ** 1.6))
    return h

# ---------- the character a player makes: bare heads, hair and beards, each a separate piece the game puts together [owner, Dec 28] ----------
def starter(h):  # the outfit everyone has: a team shirt in the country's colours
    F = h.fem; tee = lambda p: smax(smax(torso(p, F, .014), .93 - p[:, 1], .01), np.maximum(p[:, 1] - 1.470, -(np.hypot(p[:, 0], (p[:, 1] - 1.475) * 1.1) - .070) * (p[:, 2] > 0) - 9 * (p[:, 2] <= 0)), .008)
    def shirt(p): a = (mir(p) - SH) @ D; return smin(tee(p), smax(smax(arm(p, F, .009 + .035 * np.clip(a - .06, 0, 1)), a - .185, .006), .10 - np.abs(p[:, 0]), .01), .035)
    h.add('c1', shirt, (-.46, .9, -.20), (.46, 1.53, .22), 2000, TOR + ['neck', 'uaL', 'uaR'], .0065); body_pens(h, 'c1', shirt); arm_pens(h, 'c1', shirt, False); bare(h, -.12, 760)
    h.add('c2', lambda p: smax(smax(arm(p, F, .0165), np.abs((mir(p) - SH) @ D - .180) - .011, .005), .150 - np.abs(p[:, 0]), .01), (-.50, 1.1, -.16), (.50, 1.45, .16), 260, ARM, .006)
    h.add('c2', lambda p: np.maximum(np.abs(torso(p, F, .017)) - .0045, np.maximum(np.abs(np.hypot(p[:, 0], (p[:, 1] - 1.475) * 1.1) - .076) - .009, np.maximum(-p[:, 2], p[:, 1] - 1.475))), (-.12, 1.36, 0), (.12, 1.5, .16), 260, ['chest', 'neck'], .005)
    h.add('c2', lambda p: smax(cone(p, V(0, 1.44, -.018), V(0, 1.488, -.010), .064, .061), np.maximum(np.maximum(1.448 - p[:, 1], p[:, 1] - 1.482), p[:, 2] + .022), .006), (-.1, 1.42, -.11), (.1, 1.52, .08), 200, ['neck', 'chest'], .006)
    for y0, w, sl in ((1.255, .021, 'c2'), (1.205, .007, 'cream')): h.add(sl, lambda p, y0=y0, w=w: smax(torso(p, F, .0195), np.maximum(np.abs(p[:, 1] - y0 - np.abs(p[:, 0]) * .55) - w, .02 - p[:, 2]), .004), (-.24, 1.15, -.18), (.24, 1.42, .2), 420, TOR, .0055)  # one bold V round the chest
    belt(h, .985, .021, 'strap', e=.024); h.add('gold', lambda p: box(p, V(0, .985, .124), (.026, .021, .009), .006), (-.05, .94, .09), (.05, 1.03, .16), 80, ['hips'], .005)
    bracer(h, .50, .98, 'cream', .009, 460); bracer(h, .56, .62, 'c1', .013, 200); bracer(h, .72, .78, 'c1', .013, 200)
    h.add('c2', lambda p: np.maximum(smax(leg(p, .010, .6), slab(p, V(.12, .52, .02), V(0, 1, 0), .050), .012), .035 - p[:, 2]), (-.28, .42, .0), (.28, .62, .14), 400, ['thL', 'shL', 'thR', 'shR'], .006); bootband(h, .245, .016, 'c1'); bootband(h, .15, .012, 'strap')
FITS['starter'] = starter

def plain_head(F):
    def make(h):
        H = lambda p: head(p, F); h.add('face', H, (-.14, 1.5, -.16), (.14, 1.86, .17), 3000, ['head'], .0036); U = lambda x, y, z: (V(x, y, z) - HC) * HS + HC
        h.ink('face', H, [U(.098, 1.652, -.010), U(.100, 1.640, -.018), U(.098, 1.622, -.012)], .0022, ['head']); h.ink('face', H, [U(.090, 1.656, .006), U(.094, 1.640, .006), U(.090, 1.618, .004)], .0020, ['head'])
    return make
def beard(F):
    def make(h):
        def f(p): q = hp(p); x = np.abs(q[:, 0]); lip = np.hypot(q[:, 0] / 1.9, q[:, 1] - 1.572) - .0125; up = q[:, 1] - np.interp(x, [0, .030, .052, .075, .090], [1.600, 1.594, 1.584, 1.618, 1.665]); return smax(smax(smax(head(p, F) - .009 - .0016 * np.sin(q[:, 0] * 230 + 2 * np.sin(q[:, 1] * 90)), up * HS, .008), np.where(q[:, 2] > .03, -lip, -1) * HS, .005), (.002 - q[:, 2]) * HS, .01)
        h.add('hair', f, (-.13, 1.49, -.05), (.13, 1.72, .17), 760, ['head'], .005)
        h.lock('hair', 'head', [(0, 1.550, .070), (0, 1.530, .078), (0, 1.512, .068)], .026, .017, ('p', 0, 1.55, 0), seg=5, prof=lambda t: 1 - .8 * t)
    return make
SK = V(0, 1.672, -.012)
def line(q, front=1.722, back=1.600, side=1.665):  # how low the hair comes: a squared hairline, down in front of the ear, round to the nape
    x = np.abs(q[:, 0]); f = np.interp(x, [0, .052, .066, .078], [front, front - .004, front - .022, side]); b = np.interp(q[:, 2], [-.10, -.03, .012, .034], [back, back + .010, side - .012, side]); return np.where(q[:, 2] > .034, f, b)
def scalp(h, lift, front=1.722, back=1.600, side=1.650, tris=700, slot='hair', ridge=None):
    def f(p): q = hp(p); d = ell(q, V(0, 1.676, -.014), (.089 + lift, .100 + lift, .103 + lift)); d = d - (ridge(q) if ridge else 0); return smax(d, line(q, front, back, side) - q[:, 1], .006) * HS
    h.add(slot, f, (-.17, 1.5, -.19), (.17, 1.90, .17), tris, ['head'], .0048 if ridge else .0055); return f
def crown(h, up=.150, wide=.106):  # rounds off the top of long hair
    h.add('hair', lambda p: smax(ell(hp(p), V(0, 1.690, -.022), (wide, up - .008, .114)), 1.735 - .30 * np.clip(-hp(p)[:, 2], 0, 1) - hp(p)[:, 1], .02) * HS, (-.17, 1.62, -.20), (.17, 1.95, .16), 520, ['head'], .0055)
def rows(h, f, angles, w=.0036):  # lines from the forehead to the nape, following the scalp
    for a in angles: h.ink('hair', f, [(np.sin(a) * np.cos(b) * .13, 1.66 + (np.cos(a) * np.cos(b)) * .15, np.sin(b) * .14 - .012) for b in np.linspace(.80, -.95, 9)], w, ['head'], False)
def drop(h, ends, bone, w, th, prof, seg=9, slot='hair', bead=None):  # hanging strands: root, bulge, end
    for i, (a, b, c, d) in enumerate(ends):
        h.lock(slot, bone, [a, b, c, d], w, th, ('p', 0, 1.60, -.02), seg=seg, prof=prof)
        if bead: e = V(*d); k = (e - V(*c)) / np.linalg.norm(e - V(*c)); h.lock(bead, bone if isinstance(bone, str) else bone[-1], [tuple(e - k * .022), tuple(e - k * .008), tuple(e + k * .004)], w * 1.35, th * 1.35, ('p', 0, 1.60, -.02), seg=2, sides=6, prof=lambda t: 1)

def h_fade(h):  # tight at the sides, flat on top
    def f(p):
        q = hp(p); n = .0022 * np.sin(q[:, 0] * 170 + 1) * np.sin(q[:, 2] * 170) * np.sin(q[:, 1] * 170 + 2); side = ell(q, V(0, 1.676, -.014), (.0925, .1035, .1065)); up = smax(ell(V(1, 1, 1) * q, V(0, 1.735, -.012), (.096, .130, .112)), q[:, 1] - 1.812 - .16 * (q[:, 2] + .02), .014) + n
        return smax(smin(side, smax(up, 1.715 - q[:, 1], .02), .030), line(q, 1.724, 1.606, 1.655) - q[:, 1], .005) * HS
    h.add('hair', f, (-.16, 1.52, -.18), (.16, 1.95, .17), 1700, ['head'], .0048); h.ink('hair', f, [(.112, 1.742, .045), (.118, 1.738, -.02), (.098, 1.735, -.10)], .0034, ['head'])
def h_coils(h):  # short springy coils
    scalp(h, .010, 1.722, 1.600, 1.655, 420); n = 96; g = np.pi * (3 - 5 ** .5); C = []
    rng = np.random.default_rng(3)
    for i in range(n):
        y = 1 - i / n * 1.35; r = np.sqrt(max(0, 1 - y * y)); d = V(np.sin(i * g) * r, y, np.cos(i * g) * r); c = SK + d * V(.100, .112, .114) * (1 + .05 * rng.random())
        if c[1] > (1.716 if c[2] > .035 else 1.625): C.append((c, .0225 + .005 * rng.random()))
    def f(p):
        q = hp(p); d = ell(q, SK + V(0, .006, -.002), (.100, .108, .112)); d = np.maximum(d, (1.722 if True else 0) - q[:, 1] - .10 * (q[:, 2] < .03))
        for c, r in C: d = smin(d, np.linalg.norm(q - c, axis=1) - r, .006)
        return d * HS
    h.add('hair', f, (-.19, 1.56, -.21), (.19, 1.96, .20), 2600, ['head'], .005)
def h_afro(h):  # big and round
    def f(p):
        q = hp(p); d = ell(q, V(0, 1.735, -.030), (.168, .152, .158)); n = .0045 * (np.sin(q[:, 0] * 95 + 1.3 * np.sin(q[:, 1] * 60)) * np.sin(q[:, 1] * 95 + 1) * np.sin(q[:, 2] * 95 + 2)) + .0025 * np.sin(q[:, 0] * 190) * np.sin(q[:, 1] * 180) * np.sin(q[:, 2] * 190)
        face = ell(q, V(0, 1.600, .150), (.098, .132, .165)); return smax(smax(d + n, -face, .012), 1.600 - q[:, 1], .02) * HS
    h.add('hair', f, (-.24, 1.55, -.26), (.24, 2.0, .20), 2400, ['head'], .0065); scalp(h, .008, 1.718, 1.61, 1.655, 260)
def h_locs(h):  # to the shoulder
    scalp(h, .010, 1.720, 1.600, 1.655, 420); crown(h, .140); rng = np.random.default_rng(8); P = lambda t: (1 - .30 * t) * (.88 + .12 * np.sin(t * 26))
    bk = h.chain('lb', 'head', [(0, 1.74, -.12), (0, 1.60, -.165), (0, 1.45, -.175), (0, 1.32, -.165)]); E = []; S = {1: [], -1: []}
    for i in range(17): a = np.pi + (i - 8) / 8 * 1.25; x, z = np.sin(a), np.cos(a); L = 1.345 + .06 * rng.random(); E.append(((x * .052, 1.775, z * .045 - .02), (x * .135, 1.775, z * .135 - .012), (x * .135, 1.58, z * .140 - .015), (x * .118, L, z * .135 - .012)))
    drop(h, E, bk, .0165, .0165, P, bead=None)
    for s in (1, -1):
        for i in range(6): a = s * (.72 + i * .20); x, z = np.sin(a), np.cos(a); L = 1.44 + .05 * rng.random() - .012 * i; h.lock('hair', 'head', [(x * .040, 1.785, z * .040 - .01), (x * .128, 1.800, z * .128 - .005), (x * .132, 1.62, z * .125 - .005), (x * .112, L, z * .105 + .005)], .0165, .0165, ('p', 0, 1.60, -.02), seg=9, prof=P)
    for i, (x, z, x2, z2, y2) in enumerate([(-.03, .05, -.075, .118, 1.655), (.02, .055, .086, .108, 1.640), (.0, .05, .052, .128, 1.690), (-.05, .04, -.096, .095, 1.600)]): h.lock('hair', 'head', [(x, 1.782, z - .02), (x * 1.4, 1.842, z + .055), (x2, y2 + .07, z2 + .02), (x2, y2, z2)], .0165, .0165, ('p', 0, 1.62, -.02), seg=9, prof=P)
def h_braids(h):  # rows across the head, then long braids tipped with gold
    ridge = lambda q: .0062 * np.abs(np.cos(np.arctan2(q[:, 0], q[:, 1] - 1.630) * 5.5)) ** .8 * (.72 + .28 * np.abs(np.sin(q[:, 2] * 105 + 3 * np.abs(np.cos(np.arctan2(q[:, 0], q[:, 1] - 1.63) * 5.5)))))
    f = scalp(h, .005, 1.728, 1.612, 1.668, 2600, ridge=ridge); rows(h, f, [(i - 2.5) * .5712 for i in range(6)], .0046); ch = h.chain('lb', 'head', [(0, 1.67, -.125), (0, 1.52, -.175), (0, 1.36, -.185), (0, 1.20, -.175)]); P = lambda t: (1 - .28 * t) * (.74 + .26 * np.abs(np.sin(t * 27))); E = []
    for i in range(8): x = (i - 3.5) / 3.5; E.append(((x * .078, 1.665 + .012 * (1 - x * x), -.100 + .035 * abs(x)), (x * .115, 1.60, -.185 + .05 * abs(x)), (x * .125, 1.42, -.180 + .03 * abs(x)), (x * .115, 1.175 + .05 * abs(x), -.170 + .02 * abs(x))))
    drop(h, E, ch, .0165, .0150, P, seg=20, bead='gold')
def h_spikes(h):  # short and swept up
    scalp(h, .012, 1.716, 1.605, 1.655, 420); L = lambda a, b, c, w: h.lock('hair', 'head', [a, b, c], w * 1.25, w * .68, seg=6, prof=lambda q: min(1, .8 + 1.2 * q) * (1 - q ** 1.8))
    for i, x in enumerate((-.066, -.038, -.010, .018, .046, .070)): L((x * .9, 1.755 - abs(x) * .25, .055), (x * 1.25, 1.812, .104), (x * 1.5 + .022, 1.850 + (i % 2) * .018, .092), .027)
    for r, (y, z, n, up) in enumerate([(1.775, .015, 6, .098), (1.770, -.045, 6, .092), (1.735, -.090, 6, .070), (1.690, -.100, 4, .020)]):
        for i in range(n): a = (i / (n - 1) - .5) * 2; x = a * .074; k = .010 * (i % 2); L((x, y - .035 * a * a, z), (x * 1.55, y + up * .62 - .03 * a * a, z - .028 - .022 * r), (x * 1.75 + .010, y + up + k - .06 * a * a, z - .048 - .036 * r), .030)
    for s in (1, -1): L((s * .082, 1.72, .030), (s * .106, 1.690, .050), (s * .090, 1.628, .056), .016)
def h_waves(h):  # loose waves past the shoulder, parted in the middle
    scalp(h, .012, 1.722, 1.600, 1.655, 420); crown(h, .130, .112); bk = h.chain('lb', 'head', [(0, 1.74, -.12), (0, 1.60, -.17), (0, 1.45, -.18), (0, 1.32, -.17)]); P = lambda t: min(1, .62 + 2 * t) * (1 - t ** 4)
    def W(bone, a, r0, r1, y0, y1, w, th=.017, ph=0., n=7, amp=.021):  # a: which way round the head it hangs
        o = V(np.sin(a), 0, np.cos(a)); side = V(np.cos(a), 0, -np.sin(a)); pts = [tuple(V(0, 1.800, -.015) + o * .030), tuple(V(0, 1.792, -.014) + o * (r0 * .72))]
        for i in range(n): t = i / (n - 1); r = r0 + (r1 - r0) * t; s_ = np.sin(ph + i * 1.57) * amp * (.5 + .7 * t); pts.append(tuple(V(0, y0 + (y1 - y0) * t, -.014) + o * (r + .55 * s_) + side * s_ * .9))
        h.lock('hair', bone, pts, w, th, ('p', 0, 1.60, -.02), seg=16, prof=P, thru=True)
    for i in range(9): W(bk, np.pi + (i - 4) / 4 * 1.32, .124, .140, 1.735, 1.345 + .02 * (i % 2), .044, ph=i * 1.1)
    for s in (1, -1): W('head', s * 1.52, .122, .118, 1.735, 1.415, .036, ph=s, amp=.018); W('head', s * 1.12, .124, .112, 1.728, 1.460, .034, .015, ph=1 + s, amp=.017); W('head', s * .80, .134, .118, 1.735, 1.520, .026, .013, ph=2.2, amp=.015, n=6)
def h_straight(h):  # long and sleek with a fringe
    scalp(h, .012, 1.722, 1.600, 1.655, 420); crown(h, .130, .112); bk = h.chain('lb', 'head', [(0, 1.74, -.12), (0, 1.58, -.165), (0, 1.40, -.180), (0, 1.22, -.175)]); P = lambda t: min(1, .70 + 1.8 * t) * (1 if t < .90 else 1 - (t - .90) * 5)
    for i in range(9): a = np.pi + (i - 4) / 4 * 1.18; x, z = np.sin(a), np.cos(a); L = 1.235 + .018 * (i % 3); h.lock('hair', bk, [(x * .040, 1.788, z * .040 - .02), (x * .140, 1.812, z * .145 - .01), (x * .122, 1.62, z * .138 - .012), (x * .118, 1.42, z * .145 - .012), (x * .110, L, z * .145 - .010)], .040, .015, ('p', 0, 1.62, -.02), seg=11, prof=P)
    for s in (1, -1): h.lock('hair', 'head', [(s * .035, 1.785, .010), (s * .112, 1.808, .040), (s * .112, 1.66, .050), (s * .100, 1.50, .048)], .034, .012, ('p', 0, 1.62, -.02), seg=9, prof=P); h.lock('hair', 'head', [(s * .035, 1.788, -.02), (s * .124, 1.808, -.01), (s * .118, 1.64, .000), (s * .108, 1.44, .002)], .038, .013, ('p', 0, 1.62, -.02), seg=9, prof=P)
    for i in range(7): x = (i - 3) / 3; h.lock('hair', 'head', [(x * .030, 1.788, .020), (x * .058, 1.835, .090), (x * .070, 1.745, .122 - .030 * x * x), (x * .075, 1.686 - .006 * (i % 2), .112 - .034 * x * x)], .0185, .010, ('p', 0, 1.66, -.02), seg=7, prof=P)
def h_bun(h):  # pulled back into a high bun, two loose strands
    f = scalp(h, .011, 1.726, 1.602, 1.662, 900)
    for x in (.030, .058): h.ink('hair', f, [(x, 1.755, .09), (x * .95, 1.80, .045), (x * .6, 1.825, -.01)], .0032, ['head'])
    for x, y in ((.115, 1.70), (.108, 1.65), (.075, 1.61)): h.ink('hair', f, [(x, y, -.03 if y > 1.62 else -.08), (x * .9, y + .06, -.075), (x * .5, 1.80, -.10)], .0032, ['head'])
    B = V(0, 1.822, -.075)
    def bun(p): q = hp(p) - B; q = q @ rot(-.55); a = np.arctan2(q[:, 0], q[:, 2]); r = np.linalg.norm(q / V(1, .82, 1), axis=1); return (r - .062 - .0042 * np.sin(a * 3 + q[:, 1] * 70)) * .9 * HS
    h.add('hair', bun, (-.10, 1.76, -.20), (.10, 1.98, .02), 700, ['head'], .005); h.add('c2', lambda p: (np.hypot(np.hypot((hp(p) @ rot(-.55) - V(0, 1.780, -.055) @ rot(-.55))[:, 0], (hp(p) @ rot(-.55) - V(0, 1.780, -.055) @ rot(-.55))[:, 2]) - .042, (hp(p) @ rot(-.55) - V(0, 1.780, -.055) @ rot(-.55))[:, 1]) - .012) * HS, (-.09, 1.74, -.17), (.09, 1.92, .04), 260, ['head'], .005)
    for s in (1, -1): h.lock('hair', 'head', [(s * .056, 1.752, .050), (s * .086, 1.752, .094), (s * .088, 1.665, .092), (s * .082, 1.578, .070)], .0125, .007, seg=8)
def h_scarf(h):  # a headscarf, wrapped under the chin
    def hood(p):
        q = hp(p); a = np.arctan2(q[:, 0], q[:, 1] - 1.64); o = su(.05, ell(q, V(0, 1.678, -.024), (.107, .120, .122)), ell(q, V(0, 1.585, -.012), (.094, .070, .098))); o = o - .0022 * np.sin(a * 5 + q[:, 2] * 60); i = ell(q, V(0, 1.665, -.02), (.092, .106, .104))
        face = ell(q, V(0, 1.636, .110), (.074, .094, .105)); return smax(smax(smax(o, -i, .006), -face, .012), 1.500 - q[:, 1], .01) * HS
    h.add('c2', hood, (-.17, 1.46, -.20), (.17, 1.88, .15), 1700, ['head'], .0052)
    for q in ([(.068, 1.80, .10), (.125, 1.72, .05), (.130, 1.60, .0), (.08, 1.52, -.09)], [(-.03, 1.84, .09), (-.105, 1.79, .03), (-.135, 1.66, -.03), (-.09, 1.55, -.10)]): h.ink('c2', hood, q, .0036, ['head'], False)
    def wrap(p):
        a = np.arctan2(p[:, 0], p[:, 2]); q = p.copy(); q[:, 1] -= 1.492 + .010 * np.cos(a); r = np.hypot(q[:, 0], (q[:, 2] + .006) * 1.05) - .086; return np.hypot(r, q[:, 1] * .78) - .036 - .0050 * np.sin(q[:, 1] * 130 + a * 2.0 + np.sin(a * 3))
    h.add('c2', wrap, (-.17, 1.42, -.17), (.17, 1.57, .16), 760, ['chest', 'neck'], .006); h.ink('c2', wrap, [(-.11, 1.51, .03), (-.03, 1.49, .12), (.05, 1.478, .11), (.10, 1.486, .05)], .0036, ['chest', 'neck'], False)
    h.add('cream', lambda p: smax(smax(ell(hp(p), V(0, 1.676, -.014), (.0935, .1045, .1075)), 1.708 - hp(p)[:, 1], .005), -hp(p)[:, 2], .01) * HS, (-.13, 1.68, -.02), (.13, 1.85, .14), 240, ['head'], .0055)
def h_turban(h):  # wound cloth, crossing at the front
    def f(p):
        q = hp(p); s = np.where(q[:, 0] >= 0, 1, -1); x = np.abs(q[:, 0]); low = np.interp(q[:, 2], [-.12, 0, .06, .11], [1.640, 1.690, 1.716, 1.732 ]) - .0 * x; d = ell(q, V(0, 1.752, -.022), (.128, .098, .138)); y = q[:, 1] - x * .62 * (q[:, 2] > -.02) - .0 ; y = q[:, 1] - .62 * x * np.clip((q[:, 2] + .06) / .08, 0, 1)
        d = d - .0085 * np.abs(np.sin(y * 78 + .3)) ** .6 + .004; return smax(d, low - q[:, 1], .014) * HS
    h.add('c2', f, (-.20, 1.58, -.23), (.20, 1.94, .17), 2400, ['head'], .0052); scalp(h, .004, 1.740, 1.602, 1.655, 260)
    for k in range(4): h.ink('c2', f, [(.004, 1.752 + k * .026, .13), (.055, 1.772 + k * .028, .11), (.120, 1.790 + k * .026, .02), (.120, 1.775 + k * .022, -.05)], .0040, ['head'])
    for y in (1.70, 1.74, 1.78): h.ink('c2', f, [(.12, y + .03, -.07), (.06, y, -.16), (-.06, y, -.16), (-.12, y + .03, -.07)], .0036, ['head'], False)
HAIR = {k[2:]: v for k, v in list(globals().items()) if k.startswith('h_')}
def bit(n):  # head-m, hair-afro, beard-f
    k, v = n.split('-'); F = v == 'f'; h = Hero(n, F); h.loose = True; h.solid += [lambda p: head(p, F)] * (k != 'head'); (plain_head(F) if k == 'head' else beard(F) if k == 'beard' else HAIR[v])(h); return h
MAKER = ['head-m', 'head-f', 'beard-m', 'beard-f'] + ['hair-' + k for k in HAIR]
def file_of(n): return 'parts/' + (n.replace('beard', 'head') if '-' in n else 'fit-' + n.replace('_', '-') if '_' in n else 'hero-' + n) + '.js'

def one(n):
    global DETAIL, FINE
    if n == 'tarnhd': DETAIL, FINE = 2.4, .62; k, d = tarnhd().build(); DETAIL, FINE = .56, 1.; return k, d  # the trial has one level only
    make = (lambda: bit(n)) if '-' in n else (lambda: fit(n)) if '_' in n else globals()[n]
    k, d = make().build(); DETAIL = .09; low = make().build()[1]; DETAIL = .24; mid = make().build()[1]; DETAIL = .56; d['mid'] = {q: mid[q] for q in ('p', 'n', 'sa', 'uv', 'f', 'bi', 'bw', 'head')}; d['low'] = {q: low[q] for q in ('p', 'f', 'bi', 'bw', 'head')}; return k, d  # mid: drawn when far from the camera. low: a rough body used only to cast the shadow
if __name__ == '__main__':  # every hero, head, hairstyle and outfit build has its own file, fetched only when someone on screen needs it
    names = sys.argv[1:] or ['sable', 'rook', 'juno', 'tarn'] + [n + q for n in FITS for q in ('_m', '_f')] + MAKER; site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site/')
    with ProcessPoolExecutor(4) as ex: made = dict(ex.map(one, names))
    for file in sorted({file_of(n) for n in made}):
        mine = {k: v for k, v in made.items() if file_of(k) == file}
        old = json.loads(open(site + file).read()[15:-2]) if os.path.exists(site + file) else {}
        old.update(mine); open(site + file, 'w').write('export default ' + json.dumps(old, separators=(',', ':')) + ';\n'); print('saved', file, os.path.getsize(site + file) // 1024, 'KB')
