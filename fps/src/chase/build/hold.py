"""Fit-out of the player's van: pressed panels, floor, wheel arches and everything hung or lashed inside. One mesh, one atlas. WORK_DIR=... SCAN_DIR=<folder with the scans named in CREDITS.md> python hold.py [fast]"""
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, f'{HERE}/../../vehicles/build')
import forge; from forge import *
from PIL import Image, ImageDraw, ImageFont
OUT = f'{HERE}/../assets'; SCAN = os.environ.get('SCAN_DIR', ''); FAST = 'fast' in sys.argv; TEX = 2048
X, Y0, TOP, Z0, Z1, RIB, H = .94, .76, 2.5, -.8, 2.93, .45, (.5, 1.6, 1.38, 2.02); ZR = 1.5; HP = math.pi / 2          # as in cabin.js; ZR: from here to the doors is what the rider looks at
F = Forge(); rng = np.random.default_rng(4)
def line(a, b, x): return np.minimum(x - a, b - x)
def rbox(z, y, z0, z1, y0, y1, r):
    """Signed distance into a rounded rectangle, positive inside."""
    cx, cy = (z0 + z1) / 2, (y0 + y1) / 2; dx, dy = np.abs(z - cx) - (z1 - z0) / 2 + r, np.abs(y - cy) - (y1 - y0) / 2 + r; return r - np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - np.minimum(np.maximum(dx, dy), 0)
DENT = [(rng.uniform(1.6, 2.9), rng.uniform(1.0, 2.3), rng.uniform(.05, .13), rng.uniform(-.006, .006), rng.choice([-1, 1])) for _ in range(26)]
def dents(q, z, y): return sum(d * np.exp(-((z - a) ** 2 + ((y - b) * 1.3) ** 2) / r ** 2) for a, b, r, d, s in DENT if s == q)
def bays(z): return (z - (Z0 + .25)) % RIB                                                          # 0 on a rib
def panel(q, z, y):
    """Depth of the pressed inner skin behind the plane of the wall, metres (positive goes outwards)."""
    k = np.floor((z - (Z0 + .25)) / RIB); a = Z0 + .25 + k * RIB; o = np.zeros_like(z)
    for y0, y1 in ((1.44, 1.80), (1.86, 2.10), (2.17, 2.42)): d = rbox(z, y, a + .052, a + RIB - .052, y0, y1, .035); o = np.maximum(o, .011 * smooth(0, .012, d)); o -= .005 * smooth(0, .006, d - .028) * smooth(.022, .014, d - .028)
    for y0 in (1.55, 1.62, 1.69): o -= .006 * smooth(.012, .002, np.abs(y - y0)) * smooth(0, .03, line(a + .10, a + RIB - .10, z))
    o += .016 * smooth(-.002, .004, .017 - np.hypot(((z - a - RIB / 2) + .055) % .11 - .055, y - 2.135)) * smooth(0, .01, line(a + .06, a + RIB - .06, z)); return o + dents(q, z, y)
def wall(mat, q, z0, z1, y0, y1, f, res, lo=(1, 1), dens=1, x=X):
    n, m = max(2, int((z1 - z0) / res)), max(2, int((y1 - y0) / res)); mk = lambda n, m, h: (lambda z, y: grid(np.stack([q * (x + h(z, y)), y, z], -1)))(*np.meshgrid(np.linspace(z0, z1, n + 1), np.linspace(y0, y1, m + 1), indexing='ij')); hi, l = mk(n, m, f), mk(*lo, lambda z, y: 0 * z)
    if normals(l)[0][0] * q > 0: hi, l = hi.flip(), l.flip()
    F.add(mat, hi, l, dens=dens)
R = .005 if not FAST else .012
for q in (-1, 1):
    wall('skin', q, ZR, Z1, 1.34, TOP, lambda z, y: panel(q, z, y), R, dens=1); wall('skin', q, H[1], ZR, 1.34, TOP, lambda z, y: panel(q, z, y), .01, dens=.6) if H[1] < ZR else None
    # around the side hatch and beyond it: seen in passing only
    for z0, z1, y0, y1 in ((Z0, H[0], 1.34, TOP), (H[0], H[1] if H[1] < ZR else ZR, H[3], TOP), (H[0], H[1] if H[1] < ZR else ZR, 1.34, H[2])): wall('skin', q, z0, z1, y0, y1, lambda z, y: panel(q, z, y), .012, dens=.3)
