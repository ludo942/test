"""Fit-out of the player's van: pressed panels, floor, wheel arches and everything hung or lashed inside. One mesh, one atlas. WORK_DIR=... SCAN_DIR=<folder with the scans named in CREDITS.md> python hold.py [fast]"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, f'{HERE}/../../vehicles/build')
import forge; from forge import *
from PIL import Image, ImageDraw, ImageFont
OUT = f'{HERE}/../assets'; SCAN = os.environ.get('SCAN_DIR', ''); FAST = 'fast' in sys.argv; TEX = 2048
X, Y0, TOP, Z0, Z1, RIB, H = .94, .76, 2.5, -.8, 2.93, .45, (.5, 1.6, 1.38, 2.02); ZR = H[1]; HP = math.pi / 2; S = (0, 0, -HP); FZ = (HP, 0, 0)          # as in cabin.js; ZR: from here to the doors is what the rider looks at
F = Forge(); rng = np.random.default_rng(4); R = .005 if not FAST else .012; k0 = Z0 + .25; RIBS = np.arange(k0, Z1, RIB); ARCH = (1.62, 2.30, .30, .27)           # wheel arch: along the hold, width, height
line = lambda a, b, x: np.minimum(x - a, b - x)
def rbox(z, y, z0, z1, y0, y1, r):
    """Signed distance into a rounded rectangle, positive inside."""
    dx, dy = np.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return r - np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - np.minimum(np.maximum(dx, dy), 0)
DENT = [(rng.uniform(1.6, 2.9), rng.uniform(.8, 2.3), rng.uniform(.05, .13), rng.uniform(-.007, .007), rng.choice([-1, 1])) for _ in range(30)]
dents = lambda q, z, y: sum((d * np.exp(-((z - a) ** 2 + ((y - b) * 1.3) ** 2) / r ** 2) for a, b, r, d, s in DENT if s == q), 0 * z)
def panel(q, z, y):
    """How far the pressed inner skin lies behind the plane of the wall, metres."""
    a = k0 + np.floor((z - k0) / RIB) * RIB; o = np.zeros_like(z)
    for y0, y1 in ((1.44, 1.80), (1.86, 2.08), (2.18, 2.42)): d = rbox(z, y, a + .052, a + RIB - .052, y0, y1, .035); o = np.maximum(o, .012 * smooth(0, .012, d)); o -= .006 * smooth(0, .006, d - .028) * smooth(.022, .014, d - .028)
    for y0 in (1.55, 1.62, 1.69): o -= .007 * smooth(.012, .002, np.abs(y - y0)) * smooth(0, .03, line(a + .10, a + RIB - .10, z))
    return o + .018 * smooth(-.002, .004, .016 - np.hypot((z - a - RIB / 2) % .11 - .055, y - 2.13)) * smooth(0, .01, line(a + .08, a + RIB - .08, z)) + dents(q, z, y)
def turned(m, axis, sign): n = normals(m).sum(0)[axis]; return m if n * sign > 0 else m.flip()
def out_of(m, c): return m if np.einsum('ij,ij->i', normals(m), m.V - np.asarray(c, float)).mean() > 0 else m.flip()
def face(mat, q, z0, z1, y0, y1, f, res=R, x=X, lo=(1, 1), dens=1):
    """Upright sheet facing the middle of the hold."""
    mk = lambda n, m, h: (lambda z, y: turned(grid(np.stack([q * (x + h(z, y)), y, z], -1)), 0, -q))(*np.meshgrid(np.linspace(z0, z1, n + 1), np.linspace(y0, y1, m + 1), indexing='ij')); return F.add(mat, mk(max(2, int((z1 - z0) / res)), max(2, int((y1 - y0) / res)), f), mk(*lo, lambda z, y: 0 * z), dens=dens)
def flat(mat, x0, x1, z0, z1, f, res=R, y=Y0, up=1, lo=(1, 1), dens=1):
    mk = lambda n, m, h: (lambda x, z: turned(grid(np.stack([x, y - up * h(x, z), z], -1)), 1, up))(*np.meshgrid(np.linspace(x0, x1, n + 1), np.linspace(z0, z1, m + 1), indexing='ij')); return F.add(mat, mk(max(2, int((x1 - x0) / res)), max(2, int((z1 - z0) / res)), f), mk(*lo, lambda x, z: 0 * x), dens=dens)
def bx(mat, s, p, r=(0, 0, 0), bevel=.004, **k): return F.add(mat, box(s, p, r, bevel, 4), box(s, p, r), **k)
def cy(mat, rad, h, p, r=(0, 0, 0), n=10, c=.002, **k): return F.add(mat, cyl(rad, h, 48, p, r, c=min(c, rad * .4, h * .4), k=2), cyl(rad, h, n, p, r), **k)
def tb(mat, pts, rad, n, k=5, **o): return F.add(mat, tube(pts, rad, n * 8, 16), tube(pts, rad, n, k), **o)
def join(L):
    r = L[0]
    for m in L[1:]: r = r + m
    return r
# ---- skin
for q in (-1, 1):
    skin = lambda z, y, q=q: panel(q, z, y); face('skin', q, ZR, Z1, 1.34, TOP, skin, lo=(3, 3))
    for z0, z1, y0, y1 in ((Z0, H[0], 1.34, TOP), (H[0], ZR, H[3], TOP), (H[0], ZR, 1.34, H[2])): face('skin', q, z0, z1, y0, y1, skin, .012, dens=.28)
    for z0, z1, d in ((Z0, .4, .28), (.4, ZR, .28), (ZR, Z1, 1)): face('ply', q, z0 + .003, z1 - .003, Y0, 1.34, lambda z, y: dents(q, z, y) * .4 + .004 * smooth(.006, 0, line(z0 + .003, z1 - .003, z)) + .0035 * smooth(.006, .004, np.hypot((z - .1) % .4 - .2, np.minimum(np.abs(y - 1.30), np.abs(y - .80)))), R if d == 1 else .02, dens=d)
    for z in RIBS:                                     # hat-section pillars with oval holes, rivets on their flanges
        cut = H[0] - .02 < z < H[1] + .02; a, b = (H[3] + .02 if cut else 1.40), TOP; n = int((b - a) / .003); w = np.array([-.052, -.050, -.027, -.022, -.0205, -.014, -.0125, 0, .0125, .014, .0205, .022, .027, .050, .052]); d = np.array([0, .003, .003, .024, .028, .030, .030, .030, .030, .030, .028, .024, .003, .003, 0]); W = spline(np.stack([w, d, w * 0], -1), 57); Y, i = np.meshgrid(np.linspace(a, b, n + 1), np.arange(57), indexing='ij'); u, v = W[i, 0], W[i, 1]; t = (Y - a) % .15 - .075
        v = v - .016 * smooth(-.002, .003, .0095 - np.hypot(u, np.maximum(np.abs(t) - .022, 0))) + .0028 * smooth(.0065, .003, np.hypot(np.abs(u) - .039, (Y - a) % .075 - .0375)); g, e = np.array([-.052, -.026, -.021, .021, .026, .052]), np.array([.001, .003, .030, .030, .003, .001])
        F.add('pillar', turned(grid(np.stack([q * (X - v), Y, z + u], -1)), 0, -q), turned(grid(np.stack([np.stack([q * (X - e), np.full(6, y), z + g], -1) for y in (a, b)])), 0, -q), dens=.85 if z > ZR - .05 else .25)
    # cargo rail along the wall, a second short one above it
    for z0, z1, y, h, d in ((ZR - .02, Z1 - .01, 1.36, .05, .9), (Z0, ZR - .02, 1.36, .05, .25), (ZR + .05, Z1 - .05, 2.13, .036, .8)):
        dep = .024; face('rail', q, z0, z1, y - h / 2, y + h / 2, lambda z, v: .012 * smooth(-.001, .002, np.maximum(.011 - np.hypot(z % .05 - .025, v - y), .0055 - np.abs(v - y))) + .006 * smooth(h / 2 - .005, h / 2, np.abs(v - y)), .0025 if d > .5 else .01, x=X - .031 - dep, dens=d)
        for e in (-1, 1): flat('rail', *sorted((q * (X - .031 - dep), q * (X - .002))), z0, z1, lambda x, z: 0 * x, .02, y=y + e * h / 2, up=e, dens=d * .5)
    # wheel arch with its flange, seam and bolts
    a0, a1, w, h = ARCH; c = .07; pro = np.array([(X, Y0 + h), (X - w + c, Y0 + h), (X - w + c * .3, Y0 + h - c * .3), (X - w, Y0 + h - c), (X - w, Y0)]); hp = spline(np.array([(X, Y0 + h), (X - w * .45, Y0 + h), (X - w + c, Y0 + h), (X - w + c * .3, Y0 + h - c * .3), (X - w, Y0 + h - c), (X - w, Y0 + h * .3), (X - w, Y0)]), 120); mid = (q * X, Y0, (a0 + a1) / 2)
    rows = [np.stack([q * (hp[:, 0] + .004 * smooth(0, .01, line(a0 + .10, a1 - .10, z)) * smooth(.004, .012, abs((z - a0 - .10) % .12 - .06) - .02)), hp[:, 1] + dents(1, np.full(120, z), hp[:, 1]) * .8, np.full(120, z)], -1) for z in np.linspace(a0, a1, 200)]; F.add('arch', out_of(grid(np.stack(rows)), mid), out_of(grid(np.stack([np.stack([q * pro[:, 0], pro[:, 1], np.full(5, z)], -1) for z in (a0, a1)])), mid), dens=.95)
    for z, s in ((a0, -1), (a1, 1)): m = turned(grid(np.stack([np.stack([q * pro[:, 0], pro[:, 1], np.full(5, z)], -1), np.stack([q * pro[:, 0], np.full(5, Y0), np.full(5, z)], -1)])), 2, s); F.add('arch', m, m, dens=.8)
    bx('arch', (.022, .006, a1 - a0 + .05), (q * (X - w - .010), Y0 + .003, (a0 + a1) / 2)); bz = np.arange(a0 + .06, a1, .14); F.add('bolt', join([cyl(.007, .005, 6, (q * (X - w - .010), Y0 + .008, z)) for z in bz]), join([box((.012, .004, .012), (q * (X - w - .010), Y0 + .008, z)) for z in bz]))
# ---- floor, tracks, roof
tread = lambda x, z: -.0016 * smooth(-.002, .001, .0045 - np.hypot(np.maximum(np.abs(((x + z) * .7071) % .036 - .018) - .009, 0), ((x - z) * .7071) % .036 - .018))
for a, b, d in ((Z0, ZR - .2, .2), (ZR - .2, Z1, .8)): flat('floor', -X, X, a, b, tread if d > .5 else (lambda x, z: 0 * x), .004 if d > .5 else .05, lo=(2, 2), dens=d)
for q in (-1, 1):
    flat('rail', *sorted((q * .395, q * .445)), .4, 2.86, lambda x, z: .010 * smooth(-.001, .002, np.maximum(.011 - np.hypot(z % .05 - .025, np.abs(x) - .42), .0055 - np.abs(np.abs(x) - .42))), .0025, y=Y0 + .012, dens=.75)
    for x in (.395, .445): bx('rail', (.004, .012, 2.46), (q * x, Y0 + .006, 1.63), dens=.4)
roof = lambda x, z: np.maximum.reduce([.012 * smooth(0, .014, rbox(z, x, a + .06, a + RIB * 2 - .06, x0, x1, .05)) for a in np.arange(k0, Z1, RIB * 2) for x0, x1 in ((-.86, -.32), (-.26, .26), (.32, .86))])
flat('skin', -X, X, ZR, Z1, roof, .007, y=TOP, up=-1, dens=.6); flat('skin', -X, X, Z0, ZR, roof, .02, y=TOP, up=-1, dens=.2)
for z in np.arange(k0, Z1, RIB * 2): bx('pillar', (1.88, .034, .05), (0, TOP - .016, z), dens=.6 if z > 1 else .2)
# ---- first-aid cabinet: folded steel, door with a lip, two hinges, turn latch, label
CAB = (1.95, 2.60, .115, .27, .25); y, z, D, HH, L = CAB; x = -X; bx('enamel', (D - .014, HH, L), (x + (D - .014) / 2, y, z), bevel=.006, dens=1.3); a, b = np.meshgrid(np.linspace(-1, 1, 90), np.linspace(-1, 1, 90), indexing='ij'); d = np.minimum(1 - np.abs(a), 1 - np.abs(b)) * .115
F.add('cabinet', box((.014, HH - .004, L - .004), (x + D - .006, y, z), (0, 0, 0), .005, 5) + turned(grid(np.stack([x + D + .001 - .003 * smooth(.012, .018, d) + .002 * smooth(.020, .026, d), y + b * (HH / 2 - .006), z + a * (L / 2 - .006)], -1)), 0, 1), box((.015, HH - .004, L - .004), (x + D - .006, y, z)), dens=1.7)
for e in (-1, 1): F.add('steel', join([cyl(.006, .014, 24, (x + D, y + e * .085 + j * .016, z - L / 2 - .003), c=.001) for j in (-1, 0, 1)]), cyl(.006, .046, 6, (x + D, y + e * .085, z - L / 2 - .003)), dens=1.3); bx('steel', (.003, .040, .024), (x + D + .002, y + e * .085, z - L / 2 + .012), bevel=.001, dens=1.3)
cy('steel', .015, .008, (x + D + .004, y, z + L / 2 - .030), S, 9, dens=1.5); bx('steel', (.008, .034, .009), (x + D + .011, y, z + L / 2 - .030), (.5, 0, 0), .002, dens=1.5); tb('steel', [(x + .02, y + HH / 2, z - .05), (x + .04, y + HH / 2 + .022, z - .045), (x + .04, y + HH / 2 + .022, z + .045), (x + .02, y + HH / 2, z + .05)], .004, 5, 4)
# ---- rope: three laid strands in a hank, wrapped at the neck, frayed end
def hose(P, rad, k):
    n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.array([1., .01, 0]); N = np.zeros_like(P)
    for i in range(n): u = u - T[i] * u.dot(T[i]); u /= np.linalg.norm(u); N[i] = u
    E = np.cross(T, N); a = np.linspace(0, 2 * np.pi, k + 1); Q = P[:, None] + rad * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * E[:, None]); l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); m = grid(Q, False, np.stack(np.broadcast_arrays(l[:, None], a[None] * rad), -1)); return (m if np.einsum('ij,ij->i', normals(m), (Q - P[:, None]).reshape(-1, 3)).mean() > 0 else m.flip()), N, E, l
def rope(P, rad, k, lay=.055, dens=1.5, step=.004):
    lo = hose(P, rad * .98, k)[0]; D = spline(P, max(12, int(np.linalg.norm(np.diff(P, axis=0), axis=1).sum() / step))); _, N, E, l = hose(D, rad, 3); hi = []
    for i in range(3):
        a = l / lay * 2 * np.pi + i * 2.0944; A = np.cos(a)[:, None] * N + np.sin(a)[:, None] * E; C = D + rad * .5 * A; T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); A = A - T * np.sum(A * T, 1, keepdims=True); A /= np.linalg.norm(A, axis=1, keepdims=True); G2 = np.cross(T, A); b = np.linspace(0, 2 * np.pi, 25); yarn = 1 + .07 * np.abs(np.sin(b[None] * 3.5 - l[:, None] / .02 * np.pi))
        Q = C[:, None] + rad * .53 * yarn[..., None] * (np.cos(b)[None, :, None] * A[:, None] + np.sin(b)[None, :, None] * G2[:, None]); m = grid(Q); hi.append(m if np.einsum('ij,ij->i', normals(m), (Q - C[:, None]).reshape(-1, 3)).mean() > 0 else m.flip())
    F.add('rope', join(hi), lo, dens=dens, sharp=70)
RP = (-.885, 1.70, 2.13)
for i in range(6):
    t = np.linspace(.12, 2 * np.pi - .12, 19); r0, r1 = .078 + .006 * math.sin(i * 2.4), .150 + .010 * math.sin(i * 1.7); rope(np.stack([RP[0] + [0, .019, .008, .030, .022, .040][i] + .006 * np.sin(t * 2 + i), RP[1] + .010 - .010 * (i % 3) + np.cos(t) * r1, RP[2] + np.sin(t) * r0 * (1 + .10 * np.sin(2 * t + i)) + .010 * math.sin(i * 3.1)], -1), .0105, 6)
t = np.linspace(0, 8 * np.pi, 41); rope(np.stack([RP[0] + .020 + np.cos(t) * .034, 1.82 - t / (2 * np.pi) * .021, RP[2] + np.sin(t) * .040], -1), .0105, 5)
tail = np.array([(RP[0] + .05, 1.74, RP[2] + .03), (RP[0] + .062, 1.66, RP[2] + .055), (RP[0] + .055, 1.56, RP[2] + .045), (RP[0] + .058, 1.47, RP[2] + .060), (RP[0] + .052, 1.42, RP[2] + .056)]); rope(spline(tail, 9), .0105, 6); e = tail[-1]
F.add('rope', join([(lambda a, s: tube([e + (0, .008, 0), e + (math.cos(a) * .010 * s, -.014, math.sin(a) * .010 * s), e + (math.cos(a) * .024 * s, -.044 * (.7 + .3 * s), math.sin(a) * .024 * s)], [.0035, .0010], 3, 3, False, False))(i * .698, 1 - .35 * (i % 3) / 2) for i in range(9)]), dens=1.2); cy('steel', .007, .09, (-.90, 1.862, RP[2]), S, 7); cy('steel', .015, .006, (-.852, 1.862, RP[2]), S, 8)
# ---- radio on its shelf, high on the wall, handset on a cord (its display and lamps are lit by the shader of the hold)
RAD = (2.235, 2.36); y, z = RAD; bx('radio', (.115, .15, .29), (-.875, y, z), bevel=.007, dens=1.3); face('radiof', -1, z - .135, z + .135, y - .066, y + .066, lambda a, b: .004 * smooth(0, .002, rbox(a, b, z - .105, z + .015, y + .010, y + .052, .006)) + .004 * smooth(-.0005, .001, .0022 - np.abs((b - y + .05) % .0085 - .00425)) * smooth(0, .001, rbox(a, b, z + .035, z + .122, y - .050, y + .052, .008)), .0012 if not FAST else .004, x=.8165, dens=1.9)
for d, r in ((-.095, .016), (-.045, .012), (-.008, .012)): F.add('knob', lathe([(0, -.012), (r, -.012), (r * .95, .010), (r * .80, .012), (0, .012)], 48, (-.806, y - .032, z + d), S) + join([box((.020, .003, .003), (-.806, y - .032 + math.cos(a) * r, z + d + math.sin(a) * r), (a, 0, 0)) for a in np.arange(12) * .5236]), cyl(r * 1.05, .024, 9, (-.806, y - .032, z + d), S), dens=1.6)
bx('steel', (.13, .005, .30), (-.875, y - .079, z)); bx('knob', (.045, .038, .165), (-.80, y - .115, z + .02), (0, .12, .06), .012, dens=1.4); tb('knob', [(-.80, y - .12, z - .06), (-.79, y - .22, z - .10), (-.83, y - .27, z - .12), (-.84, y - .16, z - .145), (-.85, y - .05, z - .14)], .006, 12, 5)
for d in (-.13, .13): tb('steel', [(-.935, y - .17, z + d), (-.82, y - .083, z + d)], .005, 2, 4)
# ---- clipboard, pouches
y, z = 1.60, 1.78; face('board', -1, z - .10, z + .10, y - .14, y + .14, lambda a, b: 0 * a, .02, x=.905); face('paper', -1, z - .085, z + .085, y - .125, y + .105, lambda a, b: .003 * np.sin(a * 23) * smooth(y, y - .12, b) - .002, .006, x=.900, dens=1.6); bx('steel', (.016, .026, .08), (-.895, y + .118, z), bevel=.003)
for i in range(3): r = (0, .03 * (i - 1), 0); z = 1.90 + i * .092; bx('canvas', (.055, .16, .078), (-.885, 1.235, z), r, .016, dens=1.1); bx('canvas', (.062, .055, .082), (-.882, 1.305, z), r, .012, dens=1.1); bx('strap', (.004, .07, .022), (-.849, 1.275, z), r, .001, dens=1.2)
# ---- crates: pressed ribs, latches, rope handles; the upper one stands open
def crate(p, s, ry, open_=False):
    w, h, l = s; M3 = rot(0, ry, 0).T; at = lambda *v: tuple(np.array(p) + np.array(v) @ M3); f = lambda m: m.move(p, (0, ry, 0))
    for e, nx, half, ln in ((0, 1, w / 2, l), (0, -1, w / 2, l), (2, 1, l / 2, w), (2, -1, l / 2, w)):
        mk = lambda a, b, o: turned(grid(np.stack([nx * (half - o), b, a] if e == 0 else [a, b, nx * (half - o)], -1)), e, nx); a, b = np.meshgrid(np.linspace(-ln / 2, ln / 2, int(ln / .004)), np.linspace(0, h, int(h / .004)), indexing='ij'); F.add('crate', f(mk(a, b, .005 * smooth(0, .006, rbox(a, b, -ln / 2 + .03, ln / 2 - .03, .035, h - .045, .012)) - .005 * smooth(.012, .005, np.abs(np.abs(a) - ln * .25)) * smooth(0, .01, line(.03, h - .04, b)))), f(mk(*(lambda a, b: (a, b, 0 * a))(*np.meshgrid([-ln / 2, ln / 2], [0, h], indexing='ij')))), dens=1.1)
        for yy in (h - .012, .012): bx('crate', (.010, .024, l + .014) if e == 0 else (w + .014, .024, .010), at(nx * (half + .002) if e == 0 else 0, yy, 0 if e == 0 else nx * (half + .002)), (0, ry, 0), .003, dens=.8)
    if open_: F.add('dark', f(Mesh([[-w / 2, h * .55, -l / 2], [w / 2, h * .55, -l / 2], [w / 2, h * .55, l / 2], [-w / 2, h * .55, l / 2]], [(0, 2, 1), (0, 3, 2)])), dens=.6)
    else: bx('crate', (w + .016, .014, l + .016), at(0, h + .007, 0), (0, ry, 0))
    for d in (-1, 1): bx('steel', (.010, .050, .030), at(w / 2 + .008, h * .82, d * l * .28), (0, ry, 0), .003, dens=1.3); bx('steel', (.014, .012, .020), at(w / 2 + .012, h * .74, d * l * .28), (0, ry, 0), .003, dens=1.3); rope(spline(np.array([at(-w * .22, h * .62, d * (l / 2 + .006)), at(-w * .18, h * .52, d * (l / 2 + .030)), at(w * .18, h * .52, d * (l / 2 + .030)), at(w * .22, h * .62, d * (l / 2 + .006))]), 7), .007, 5, .04, 1.2)
C1, C2 = (-.76, Y0, 2.55), (-.785, Y0 + .264, 2.50); crate(C1, (.30, .25, .44), .05); crate(C2, (.24, .17, .34), -.16, True); bx('crate', (.014, .17, .35), (-.915, Y0 + .53, 2.49), (0, -.16, .22))
for i in range(5): bx('mag', (.13, .05, .026), (-.772 + (i % 2) * .02, Y0 + .425, 2.38 + i * .056), (0, -.16, .09 * (i * 3 % 4 - 1.5)), .006, dens=1.1)
# ---- kit bag on the right-hand arch: slack cloth, webbing round it
BY = Y0 + ARCH[3] + .072; BC = (-.772, BY, 1.965)
def bag(u, a, f): r = .115 * (1 - np.abs(u) ** 7) ** .5 * (1 + f * (.05 * np.sin(u * 19 + 2 * np.sin(a * 2)) * np.sin(a * 3 + u * 5) + .035 * np.sin(u * 41 + a * 4))); s = np.sin(a); return grid(np.stack([BC[0] + np.cos(a) * r * 1.12, BY + np.where(s > 0, s, s * .62) * r + .012 * np.cos(u * 3), BC[2] + u * .275], -1))
F.add('canvas', out_of(bag(*np.meshgrid(np.linspace(-1, 1, 160), np.linspace(0, 2 * np.pi, 160), indexing='ij'), 1), BC), out_of(bag(*np.meshgrid(np.sin(np.linspace(-1, 1, 9) * HP), np.linspace(0, 2 * np.pi, 15), indexing='ij'), 0), BC), dens=1.1, sharp=75)
for d in (-.11, .11): band = lambda t: out_of(grid(np.stack([np.stack([BC[0] + np.cos(t) * .134, BY + np.sin(t) * .120 + .011, np.full_like(t, BC[2] + d + e)], -1) for e in (-.019, .019)], 1)), BC); t = np.linspace(-.3, np.pi + .3, 64); F.add('strap', band(t), band(t[::7]), dens=1.2)
tb('strap', [(-.66, BY + .10, 1.855), (-.58, BY + .16, 1.90), (-.57, BY + .16, 2.03), (-.66, BY + .10, 2.075)], .010, 7, 4)
# ---- left-hand wall: fire extinguisher in its bracket, breakdown bar, seat belt on its reel
EX = (.815, 1.40, 2.55); x, y, z = EX; r = .056; prof = lambda n: [(0, 0)] + [(r * math.sin(t), .020 - .020 * math.cos(t)) for t in np.linspace(0, HP, n)[1:]] + [(r, .30)] + [(.018 + (r - .018) * math.cos(t), .30 + .045 * math.sin(t)) for t in np.linspace(0, HP, n)[1:]] + [(.018, .362), (0, .362)]
F.add('red', lathe(prof(12), 72, EX), lathe(prof(4), 14, EX), dens=1.5); cy('brass', .016, .026, (x, y + .372, z), n=8, dens=1.5); bx('steel', (.030, .032, .038), (x, y + .396, z), bevel=.005, dens=1.4)
for h, r0, l in ((.436, .22, .120), (.410, -.12, .105)): bx('dark', (.018, .007, l), (x, y + h, z - .040), (r0, 0, 0), .003, dens=1.4)
cy('gauge', .014, .010, (x - .020, y + .392, z), S, 9, dens=2.2); tor = lambda n, m: lathe([(.010 + .0015 * math.cos(t), .0015 * math.sin(t)) for t in np.linspace(0, 6.2832, m + 1)], n, (x - .010, y + .425, z + .026), (0, 0, .4)); F.add('steel', tor(30, 8), tor(9, 3))
tb('dark', [(x, y + .395, z + .018), (x - .02, y + .40, z + .055), (x - .03, y + .32, z + .078), (x - .025, y + .20, z + .072), (x - .02, y + .09, z + .066)], .0085, 10, 6, dens=1.2); F.add('dark', lathe([(0, 0), (.017, 0), (.010, .07), (.010, .09), (0, .09)], 32, (x - .02, y + .02, z + .066)), lathe([(.017, 0), (.010, .07), (.010, .09)], 8, (x - .02, y + .02, z + .066)))
for h in (.07, .24): F.add('steel', lathe([(r + .0005, 0), (r + .003, .001), (r + .003, .021), (r + .0005, .022)], 60, (x, y + h, z)), lathe([(r + .003, 0), (r + .003, .022)], 14, (x, y + h, z)), dens=1.2); bx('steel', (.012, .018, .030), (x - r - .004, y + h + .011, z), bevel=.003); bx('steel', (X - x - r - .01, .03, .05), ((X + x + r) / 2, y + h + .01, z))
bx('steel', (.006, .38, .06), (x + r + .008, y + .18, z), bevel=.002); tb('redbar', [(.868, 1.12, 1.80), (.868, 1.12, 2.22), (.868, 1.115, 2.34), (.848, 1.09, 2.385)], .011, 7, 6)
for z in (1.92, 2.24): bx('dark', (.05, .045, .022), (.892, 1.12, z), bevel=.005)
z = 1.80; cy('dark', .038, .05, (.900, 2.30, z), FZ, 12, .005); bx('dark', (.05, .07, .06), (.915, 2.30, z), bevel=.006); web = lambda k: turned(grid(np.stack([spline(np.array([(.862, 2.30, z), (.866, 2.10, z), (.868, 1.85, z), (.858, 1.62, z), (.845, 1.47, z)]), k) + (0, 0, e) for e in (-.023, .023)], 1)), 0, -1); F.add('strap', web(56), web(7), dens=1.2); bx('steel', (.006, .055, .050), (.843, 1.455, z), (0, 0, -.1), .002, dens=1.4); bx('redbar', (.016, .030, .028), (.838, 1.475, z), (0, 0, -.1), dens=1.4)
# ---- paint
LOOK = {'skin': (0x5d6656, .5, .05), 'pillar': (0x4c5450, .48, .05), 'ply': (0x6d5a42, .72, 0), 'rail': (0x7b8084, .42, .75), 'arch': (0x454d49, .5, .05), 'bolt': (0x80837f, .4, .8), 'floor': (0x1c1e20, .7, 0), 'enamel': (0xb9b7a8, .42, 0), 'cabinet': (0xb9b7a8, .42, 0), 'steel': (0x868b8e, .38, .8), 'rope': (0x8a744f, .95, 0), 'radio': (0x323829, .5, 0), 'radiof': (0x1b1d1f, .5, 0), 'knob': (0x101112, .6, 0), 'board': (0x5a4327, .7, 0), 'paper': (0xb4ae9b, .9, 0), 'canvas': (0x61573f, .95, 0), 'strap': (0x2b2c2b, .9, 0), 'crate': (0x4d553a, .55, .03), 'dark': (0x141516, .6, 0), 'mag': (0x1a1b1d, .5, 0), 'red': (0x9a1c14, .28, 0), 'redbar': (0x7e1b14, .45, 0), 'brass': (0x9a7a3a, .35, .8), 'gauge': (0xd0cfc4, .3, 0)}
def scan(name, p, n, size):
    """Brightness of a scan laid on along the main axes, 1 on average."""
    if not SCAN: return np.ones(p.shape[:2], np.float32)
    a = np.asarray(Image.open(f'{SCAN}/{name}_diff_1k.jpg').convert('L').resize((1024, 1024)), np.float32) / 255; a /= a.mean(); s = lambda u, v: a[(v / size * 1024).astype(int) % 1024, (u / size * 1024).astype(int) % 1024]; return np.choose(np.abs(n).argmax(-1), [s(p[..., 2], p[..., 1]), s(p[..., 2], p[..., 0]), s(p[..., 0], p[..., 1])])
def paint():
    pos, part, cav, ao = F.maps(); col, rough, met, _ = wear(F, LOOK, (), 1.0, 0); g = np.clip((cav - .5) / .45, 0, 1); x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; f1, f2 = fbm(pos, 3.1, 4, 8), fbm(pos, 24, 3, 9); M = F.mask; n = np.abs(np.cross(np.gradient(pos, axis=0), np.gradient(pos, axis=1)))
    def mix(c, h, k): k = np.asarray(k, np.float32); return c * (1 - k[..., None]) + srgb(h) * k[..., None]
    f4 = fbm(pos, 70, 3, 40); chips = f4 * .62 + f2 * .22 + f1 * .16 + .03 * smooth(.92, 1, cav)
    # plywood: scanned grain, dark film worn off, black scuffs at boot height
    m = M('ply'); s = scan('plywood', pos, n, .9); col = np.where(m[..., None], col * s[..., None] ** 1.6, col); film = m * smooth(.62, .40, f1 + .45 * smooth(1.0, 1.3, y)) * .75; col = mix(col, 0x2a251e, film); rough = np.where(m, .85 - .3 * film, rough); col = mix(col, 0x141311, m * smooth(1.18, .85, y) * smooth(.52, .66, fbm(pos * (1, 2.6, .7), 9, 3, 21)) * .8)
    # sheet metal: rust running from the rivets, chips down to metal, scratches, hand grease, soot under the roof
    m = M('skin', 'pillar', 'arch', 'crate'); col = np.where(m[..., None], col * np.clip(.55 + .45 * scan('metal_plate_02', pos, n, 1.3), .5, 1.5)[..., None], col); rib = np.abs((z - k0 + RIB / 2) % RIB - RIB / 2); run = m * (np.abs(x) > .85) * np.exp(-((rib - .039) / .011) ** 2) * smooth(.45, .75, fbm(pos * (1, .22, 1), 34, 3, 5)); col = mix(col, 0x5a2f17, np.clip(run * 1.1, 0, .8)); rough = rough + .3 * run * (1 - rough)
    chip = m * smooth(.685, .70, chips); edge = m * smooth(.655, .68, chips) * (1 - chip); col = mix(mix(col, 0x4b2a17, edge * .7), 0x6d7173, chip * .9); met = np.maximum(met, chip * .8); rough = np.where(chip > .5, .4, rough); col = mix(col, 0x7b7f7c, m * smooth(.80, .86, noise3(pos * (1, 26, 1.4), 11, 31) * .6 + noise3(pos * (1, 90, 3), 9, 32) * .4) * .5); col = mix(col, 0x231f19, m * smooth(1.75, 1.40, y) * f1 * .55); col = mix(col, 0x14130f, m * smooth(2.25, 2.5, y) * (np.abs(x) > .85) * .45)
    # floor: grey where boots go, dried mud, bare ridges
    m = M('floor'); walk = np.exp(-(x / .36) ** 2) * (.4 + .6 * f1); col = mix(col, 0x3b3a36, m * walk * .55); col = mix(col, 0x4d4231, m * smooth(.52, .72, fbm(pos, 6, 4, 12)) * .5); ridge = m * smooth(.0008, .0014, y - Y0) * (.3 + .7 * walk); col = mix(col, 0x74777a, ridge * .8); met = np.maximum(met, ridge * .6); rough = rough - .25 * ridge
    # rope and canvas: dirt between the strands, the weave
    m = M('rope'); col = np.where(m[..., None], col * ((.45 + .75 * g) * (.8 + .4 * f2))[..., None], col); m = M('canvas', 'strap'); col = np.where(m[..., None], col * (np.clip(scan('hessian_230', pos, n, .16), .4, 1.6) * (.75 + .5 * f1))[..., None], col)
    def decal(col, mask, u, v, w, h, draw):
        """u, v: metres from the lower left corner of a sign of w by h."""
        im = Image.new('RGBA', (int(w * 4000), int(h * 4000)), (0, 0, 0, 0)); draw(ImageDraw.Draw(im), im.size); a = np.asarray(im, np.float32) / 255; i, j = np.floor((1 - v / h) * a.shape[0]).astype(int), np.floor(u / w * a.shape[1]).astype(int); ok = mask & (i >= 0) & (j >= 0) & (i < a.shape[0]) & (j < a.shape[1]); s = np.zeros(pos.shape[:2] + (4,), np.float32); s[ok] = a[i[ok], j[ok]]; k = s[..., 3] * (1 - .85 * smooth(.56, .66, f2 * .6 + f1 * .4)); return col * (1 - k[..., None]) + s[..., :3] * k[..., None]
    FONT = next(p for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(p)); font = lambda s: ImageFont.truetype(FONT, int(s))
    def words(*L): return lambda d, s: [d.text((s[0] / 2, s[1] * (i + .5) / len(L)), t, font=font(min(s[1] / len(L) * .8, s[0] / len(t) * 1.45)), fill=c, anchor='mm') for i, (t, c) in enumerate(L)]
    # cabinet: green sign with a white cross, two lines of text, teal stripe; seen from inside z grows to the left
    def sign(d, s): W, h = s; c, t, r = W / 2, W * .11, W * .34; d.rounded_rectangle((0, 0, W - 1, h - 1), W * .06, fill=(22, 104, 72, 255)); d.rectangle((c - t, h / 2 - r, c + t, h / 2 + r), fill=(225, 226, 215, 255)); d.rectangle((c - r, h / 2 - t, c + r, h / 2 + t), fill=(225, 226, 215, 255))
    cy0, cz = CAB[:2]; m = M('cabinet') & (x > -X + .105); ink = (28, 36, 34, 255); col = mix(col, 0x1b5f58, m & (np.abs(y - cy0 + .098) < .010)); col = decal(col, m, cz + .055 - z, y - cy0 - .005, .10, .10, sign); col = decal(col, m, cz + .085 - z, y - cy0 + .070, .17, .050, words(('FIRST AID', ink), ('KIT 2  CHECKED 11', ink)))
    m = M('cabinet', 'enamel'); col = mix(col, 0x3a2a20, m * smooth(.60, .63, f4 * .6 + f2 * .25 + .16 * smooth(.030, .0, np.minimum(CAB[3] / 2 - np.abs(y - cy0), CAB[4] / 2 - np.abs(z - cz)))) * .85); col = mix(col, 0x6a5a44, m * np.clip((1 - g) * .8 + .5 * smooth(.45, .75, fbm(pos * (1, .3, 1), 16, 3, 13)), 0, .55) * .7)
    # extinguisher: cream label with pictures under a yellow band, green and red on the gauge
    ex, ey, ez = EX; m = M('red'); arc = np.arctan2(-(z - ez), -(x - ex)) * .056
    def label(d, s):
        W, h = s; d.rectangle((0, 0, W, h), fill=(206, 201, 184, 255)); d.rectangle((0, 0, W, h * .20), fill=(196, 150, 30, 255)); d.text((W / 2, h * .10), 'FOAM 2 L', font=font(h * .11), fill=(20, 20, 20, 255), anchor='mm')
        for i in range(3): d.rectangle((W * (.08 + .31 * i), h * .28, W * (.31 + .31 * i), h * .52), fill=(40, 42, 44, 255))
        for i in range(5): d.rectangle((W * .08, h * (.60 + .07 * i), W * (.92 - .13 * (i * 5 % 4)), h * (.625 + .07 * i)), fill=(70, 66, 60, 255))
    col = decal(col, m, .050 - arc, y - ey - .105, .10, .125, label); col = mix(col, 0x2a1512, m * smooth(.60, .66, f2 * .6 + f1 * .3) * .8); m = M('gauge') & (x < ex - .024); a, r = np.arctan2(y - ey - .392, z - ez), np.hypot(y - ey - .392, z - ez); ring = m & (r > .007) & (r < .011); col = mix(col, 0x2c7a3a, ring & (a > .5) & (a < 2.2)); col = mix(col, 0x9a1f17, ring & (a <= .5) & (a > -.6)); col = mix(col, 0x101010, m & (np.abs((z - ez) * .9 - (y - ey - .392) * .35) < .0011) & (y > ey + .390))
    # stencils on the crates, writing on the paper, marks round the knobs
    def local(c, ry): return (x - c[0]) * math.cos(ry) - (z - c[2]) * math.sin(ry), (x - c[0]) * math.sin(ry) + (z - c[2]) * math.cos(ry)
    pale = (170, 158, 112, 235); lx, lz = local(C1, .05); col = decal(col, M('crate') & (lx > .135) & (y < C1[1] + .25), .19 - lz, y - C1[1] - .045, .38, .13, words(('BT  C-07', pale), ('30 KG   KEEP DRY', pale))); lx, lz = local(C2, -.16); col = decal(col, M('crate') & (lx > .10) & (y > C2[1]) & (y < C2[1] + .17), .12 - lz, y - C2[1] - .05, .24, .07, words(('LOT 114', pale)))
    m = M('paper'); a, b = y - 1.60, z - 1.78; row = np.floor((a + .125) / .017); col = mix(col, 0x3a3936, (m & ((a + .125) % .017 < .0026) & (np.abs(b) < .070 - .03 * noise3(np.stack([row] * 3, -1), 1.7, 3)) & (a < .06)) * .75); col = mix(col, 0x1c4a5a, (m & (np.abs(a - .082) < .006) & (np.abs(b) < .05)) * .8)
    m = M('radiof'); a, b = y - RAD[0], z - RAD[1]; col = mix(col, 0x8a8c84, (m & (np.abs(a + .056) < .0012) & (b < .02) & (np.abs(b * 40 % 1 - .5) < .3)) * .8); col = mix(col, 0x9a9c94, (m & (np.abs(np.hypot(a + .032, b + .095) - .021) < .0008)) * .7)
    # dust lies on what faces up
    up = (n[..., 1] / (np.linalg.norm(n, axis=-1) + 1e-12)) ** 2; d = M('crate', 'canvas', 'arch', 'radio', 'cabinet', 'enamel', 'steel', 'mag', 'rail') * up * (.25 + .5 * f1) * .6; col = mix(col, 0x6b6252, d); rough = rough * (1 - d) + .95 * d; met = met * (1 - d); return np.clip(col, 0, 1), np.clip(rough, .15, 1), np.clip(met, 0, 1)
if __name__ == '__main__':
    F.bake(TEX, 1, .35, 16 if FAST else 48, margin=.0018); print('covered', F.cover); col, rough, met = paint(); orm = np.stack([np.clip(.10 + F.maps()[3] * 1.15, .04, 1), rough, met], -1); save(f'{OUT}/hold_c.webp', col, TEX, 78); save(f'{OUT}/hold_m.webp', orm, TEX // 2, 76); save(f'{OUT}/hold_n.webp', F.R['nrm'], TEX, 74); M = F.mesh(); write(f'{OUT}/hold.bin', {'hold': M}); mp = (np.concatenate([col, np.zeros(col.shape[:2] + (1,))], -1), orm, F.R['nrm'])
    for k, eye, at, lens in (('a', (-.18, 1.9, 1.05), (0, 1.70, 2.93), 24), ('b', (.35, 1.85, 1.9), (-.95, 1.72, 2.36), 28), ('c', (-.3, 1.7, 1.75), (.9, 1.55, 2.4), 28)): preview(f'{WORK}/hold_{k}.png', M, mp, eye, at, res=(1100, 700), lens=lens)
