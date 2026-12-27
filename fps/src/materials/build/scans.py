# Composes the Paris surface sets from CC0 scans (asset names in CREDITS.md).
#   python3 -I scans.py <folder with NAME_{Diffuse,nor_gl,Rough,AO,Displacement}.jpg> <out folder> [set...]
# Each set is two files: NAME_c.webp (colour) and NAME_d.webp, a grey sheet with slope x | slope y on top and roughness | occlusion | height | - at half size below.
import sys, os
import numpy as np
from PIL import Image
src, out, only = sys.argv[1], sys.argv[2], set(sys.argv[3:])

def img(n, m, size=None, grey=False):
    im = Image.open(f'{src}/{n}_{m}.jpg').convert('L' if grey else 'RGB')
    if size: im = im.resize((size, size), Image.LANCZOS if im.size[0] < size else Image.BOX)
    return np.asarray(im, np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
hexl = lambda h: lin(np.array([h >> 16 & 255, h >> 8 & 255, h & 255], np.float32) / 255)
def load(n, size):
    s = dict(c=lin(img(n, 'Diffuse', size)), r=img(n, 'Rough', size, True), o=img(n, 'AO', size, True), h=img(n, 'Displacement', size, True)); k = img(n, 'nor_gl', size) * 2 - 1
    s['x'] = -k[..., 0] / np.maximum(k[..., 2], .2); s['y'] = k[..., 1] / np.maximum(k[..., 2], .2)   # height slopes, x right, y down
    return s
def blur(a, sig):
    f = np.fft.rfft2(a, axes=(0, 1)); y = np.fft.fftfreq(a.shape[0])[:, None]; x = np.fft.rfftfreq(a.shape[1])[None]; g = np.exp(-2 * (np.pi * sig) ** 2 * (x * x + y * y)); g = g[..., None] if a.ndim == 3 else g
    return np.fft.irfft2(f * g, s=a.shape[:2], axes=(0, 1)).astype(np.float32)
def noise(n, sig, seed):
    a = blur(np.random.default_rng(seed).standard_normal((n, n)).astype(np.float32), sig); return a / a.std()
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def tone(c, target, sat=1., local=0, sig=60):
    # recolour to a target mean, optionally flattening slow drift so the tile does not show
    l = c.mean(-1, keepdims=True); c = l + (c - l) * sat
    if local: m = blur(c, sig); c = c * (1 - local + local * m.mean((0, 1)) / np.maximum(m, 1e-3))
    return c * (hexl(target) / c.mean((0, 1)))
def grad(h, m):  # height in metres, texel size in metres
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * m), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * m)
def save(name, s, n, qc=80, qd=78):
    Image.fromarray((np.clip(srgb(np.clip(s['c'], 0, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{name}_c.webp', quality=qc, method=6)
    z = 1 / np.sqrt(1 + s['x'] ** 2 + s['y'] ** 2); D = np.full((n * 3 // 2, n * 2), .5, np.float32); D[:n, :n] = -s['x'] * z * .5 + .5; D[:n, n:] = s['y'] * z * .5 + .5
    h = s['h']; h = np.clip((h - np.percentile(h, .5)) / (np.percentile(h, 99.5) - np.percentile(h, .5)), 0, 1); half = lambda a: a.reshape(n // 2, 2, n // 2, 2).mean((1, 3))
    for i, a in enumerate((s['r'], s['o'], h)): D[n:, i * n // 2:(i + 1) * n // 2] = half(a)
    Image.fromarray((np.clip(D, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{name}_d.webp', quality=qd, method=6)
    print(name, n, 'mean', [round(float(v), 3) for v in s['c'].mean((0, 1))], 'rough', round(float(s['r'].mean()), 2), 'slope', round(float(np.abs(s['x']).mean()), 3), 'kB', [os.path.getsize(f'{out}/{name}_{k}.webp') // 1024 for k in 'cd'])
want = lambda n: not only or n in only

def heal(s, bands, n):
    for a, b, d in bands:
        x = np.arange(n) / n; w = (ss(a - .05, a, x) * (1 - ss(b, b + .05, x)))[None, :]; w = np.repeat(w, n, 0); w = np.clip(w + .25 * noise(n, 14, int(a * 100)) * (w > 0) * (w < 1), 0, 1)
        for k, v in s.items(): q = w[..., None] if v.ndim == 3 else w; s[k] = v * (1 - q) + np.roll(v, int(d * n), 1) * q
    return s

def road(n=1024):  # 3 m: worn surface dressing, cracks taken out (those are decals), patches of polish
    s = heal(load('asphalt_02', n), [(.07, .20, -.27), (.52, .74, .30), (.70, .92, .48)], n); c = tone(s['c'], 0x3d3d3e, .5, .75, 50); l = c.mean(-1); mid = blur(l, 3) / blur(l, 40) - 1; c = c * ((np.clip(l / l.mean(), .2, 6) ** .55) * (1 + 2.6 * mid) * (1 + .10 * noise(n, 9, 6)))[..., None]; s['c'] = c * (hexl(0x3d3d3e) / c.mean((0, 1))); p = noise(n, 60, 3); po = ss(-.2, 1.4, p)
    s['c'] *= (1 + .07 * noise(n, 90, 4))[..., None]; k = 1.25 - .5 * po; s['x'] *= k; s['y'] *= k; s['r'] = np.clip(.80 + (s['r'] - s['r'].mean()) * .9 - .14 * po, .3, 1); save('road', s, n)

def setts(n=1024):  # 2 m: one metre of granite setts, laid in arcs and mirrored
    m = n; s = load('cobblestone_square', m); l = s['c'].mean(-1, keepdims=True); green = np.clip((s['c'][..., 1:2] - s['c'][..., :1]) / np.maximum(l, .01) * 3, 0, 1); s['c'] = s['c'] * (1 - .55 * green * (l < .12)); s['c'] = tone(s['c'], 0x5a5856, .55)
    joint = 1 - ss(.35, .6, s['h'] / np.percentile(s['h'], 98)); s['c'] *= (1 - .45 * joint)[..., None]; s['r'] = np.clip(.62 + (s['r'] - s['r'].mean()) * .8 + .22 * joint, .3, 1); s['y'], s['x'] = s['y'] * .85, s['x'] * .85
    fx = (np.arange(m) + .5) / m - .5; A = .17 * m; sh = A * (1 - 4 * fx * fx); ds = -8 * A * fx / m; rows = np.arange(m)[:, None] + sh[None]; i0 = np.floor(rows).astype(int); f = (rows - i0).astype(np.float32); c = np.arange(m)[None]
    t = {k: (v[i0 % m, c] * (1 - (f if v.ndim == 2 else f[..., None])) + v[(i0 + 1) % m, c] * (f if v.ndim == 2 else f[..., None])) for k, v in s.items()}; t['x'] = t['x'] + t['y'] * ds[None]
    r = {}
    for k, v in t.items():
        g = -v[:, ::-1] if k == 'x' else v[:, ::-1]; w = np.concatenate([v, g], 1); w = np.concatenate([w, w], 0); r[k] = w.reshape(n, 2, n, 2, *w.shape[2:]).mean((1, 3))
    r['c'] *= (1 + .13 * noise(n, 45, 7) + .10 * noise(n, 120, 8))[..., None]; save('setts', r, n)

def lay(n, metres, cols, rows, shift, joint, bevel, seed, wob=.0016):
    # running bond: block index, edge distance (m), in-block coordinates (m)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n; wx, wy = noise(n, 9, seed) * wob / 2, noise(n, 9, seed + 1) * wob / 2; bh, bw = metres / rows, metres / cols; row = np.floor(y * rows).astype(int); gx = x * cols + shift(row); col = np.floor(gx).astype(int) % cols
    fx, fy = (gx % 1) * bw, (y * rows % 1) * bh; d = np.minimum(np.minimum(fx + wx, bw - fx - wx), np.minimum(fy + wy, bh - fy - wy)); return row, col, fx, fy, d - joint / 2, bw, bh

def ashlar(n=1536):  # 4 m, courses of 0.5 m: every block is cut from weathered cut stone
    m = 4 / n; F = load('sandstone_blocks_04', 2048); G = load('large_sandstone_blocks_01', 1024); pm = 2048 / 3; F['x'] = F['x'] - blur(F['x'], 50); F['y'] = F['y'] - blur(F['y'], 50); row, col, fx, fy, d, bw, bh = lay(n, 4, 4, 8, lambda r: .5 * (r % 2), .010, .004, 11, .005); R = np.random.default_rng(5)
    spots = [(.70, 1.12), (.70, 1.75), (.70, 2.05), (1.245, .16), (1.245, 1.27), (1.245, 2.42), (1.80, 0.0), (1.80, .98), (2.02, 1.55), (1.98, 2.05), (2.58, .25), (2.58, 1.12), (2.60, 2.0), (.10, .3), (.13, 1.9)]; pick = {}
    for r in range(8):
        for c in range(4): s = spots[R.integers(len(spots))]; pick[r, c] = (s[0], s[1], R.random() < .5, R.normal(0, .07), R.random())
    P = np.array([[pick[r, c] for c in range(4)] for r in range(8)], np.float32)[row, col]; fl = P[..., 2] > .5; X = np.where(fl, bw - fx, fx) + P[..., 1]; Y = fy + P[..., 0]; ix = (X * pm).astype(int) % 2048; iy = (Y * pm).astype(int) % 2048
    s = {k: v[iy, ix] for k, v in F.items()}; s['x'] = np.where(fl, -s['x'], s['x']); c = s['c']; mean = F['c'].mean((0, 1)); c = c / mean; l = c.mean(-1, keepdims=True); c = l + (c - l) * .75; c = c * hexl(0xb3a487) * (1 + P[..., 3:4])
    cool = (P[..., 4] > .72)[..., None]; c = np.where(cool, c * np.array([.93, .97, 1.06]), c); jx = (fx * 1024 / 3 * 1.1 + P[..., 1] * 300).astype(int) % 1024; jy = (fy * 1024 / 3 * 1.1 + P[..., 0] * 300).astype(int) % 1024; g = G['c'][jy, jx]; g = g / G['c'].mean((0, 1)); li = ss(.62, .92, P[..., 4] * .6 + .4 * ss(-1, 1, noise(n, 60, 9)))[..., None]; c = c * (1 - .55 * li) + c * g * .55 * li
    # lime mortar with a width of its own: flush here, washed out there, smeared over the arris where it was repointed; the stone above throws a soft shadow on it
    near = 1 - ss(.0, .030, d); chip = ss(.95, 1.9, noise(n, 6, 21) + .8 * near) * (d < .045) * ss(-.5, .7, noise(n, 60, 22)); smear = ss(.55, 1.5, noise(n, 5, 41)) * ss(-.9, .8, noise(n, 34, 42)); hollow = ss(.35, 1.25, noise(n, 9, 43))
    de = d - .011 * chip; br = ss(-.0035, .0065, de); mo = np.clip(1 - ss(-.001, .0035, d - .012 * smear), 0, 1); up = np.where(fy < bh / 2, fy, fy - bh); shade = np.exp(-((up + .001) / .0065) ** 2); lip = np.exp(-((up - .011) / .005) ** 2) * (1 - hollow * .5)
    h = -.0042 * (1 - br) * (1 - .55 * smear) - .003 * chip - .003 * mo * hollow; gx, gy = grad(blur(h, .9), m); fine = noise(n, 230, 44); grain = noise(n, 90, 45)
    c = c * (1 + .16 * chip * (1 - mo))[..., None]; dirt = np.exp(-np.maximum(d, 0) / .030) * (.5 + .5 * ss(-.8, .9, noise(n, 11, 46))); c = c * (1 - .20 * dirt)[..., None] * (1 + .10 * lip)[..., None]
    lime = c.mean((0, 1)) * np.array([.80, .80, .79]) * (1 + .07 * fine + .07 * grain + .16 * smear)[..., None] * (1 - .42 * hollow)[..., None]; c = c * (1 - mo)[..., None] + lime * mo[..., None]; c = c * (1 - (.14 + .16 * hollow) * shade)[..., None]
    s['c'] = c; s['x'] = s['x'] * .9 * (1 - .6 * mo) + gx; s['y'] = s['y'] * .9 * (1 - .6 * mo) + gy; s['r'] = np.clip(.84 + (s['r'] - s['r'].mean()) * .6 + .09 * mo, .5, 1); s['o'] = np.clip(s['o'] / np.percentile(s['o'], 90), 0, 1) * (1 - (.18 + .25 * hollow) * mo) * (1 - .14 * dirt) * (1 - .15 * shade); s['h'] = np.clip(.65 + .3 * (s['h'] - .5), 0, 1) * (1 - .15 * mo); save('ashlar', s, n, 78, 74)

def slab(n=1024):  # 3 m, granite slabs 1.0 x 0.5: bush-hammered faces, worn and dirty joints
    m = 3 / n; F = load('concrete_floor_worn_02', 1024); G = load('concrete_floor_02', 1024); row, col, fx, fy, d, bw, bh = lay(n, 3, 3, 6, lambda r: .37 * r, .006, .006, 31, .002); R = np.random.default_rng(8); P = R.random((6, 3, 5)).astype(np.float32)[row, col]
    q = lambda k: (((fx + k[..., 0] * 2) * 512).astype(int) % 1024, ((fy + k[..., 1] * 2) * 512).astype(int) % 1024); ix, iy = q(P); jx, jy = q(P[..., 2:]); s = {k: v[iy, ix] for k, v in F.items()}
    f = s['c'].mean(-1) / F['c'].mean(); g = blur(G['c'].mean(-1), .8)[jy, jx] / G['c'].mean(); v = f ** 1.25 * (1 + .30 * (g - 1)); warm = (P[..., 4:5] - .5) * .10; c = v[..., None] * hexl(0x74716b) * (1 + .30 * (P[..., 3:4] - .5)) * (1 + warm * np.array([1, .2, -.9]))
    chip = ss(1.1, 1.9, noise(n, 4, 41) + (1 - ss(0, .02, d))) * (d < .03); de = d - .008 * chip; br = ss(-.001, .005, de); h = -.008 * (1 - br) - .002 * chip + .0010 * blur(noise(n, 1.1, 42), .4) * .25; gx, gy = grad(blur(h, .7), m); tilt = (P[..., 0] - .5) * .012, (P[..., 1] - .5) * .012
    dirt = np.exp(-np.maximum(d, 0) / .018); c = c * (1 - .38 * dirt * ss(-1, .6, noise(n, 30, 43)))[..., None]; c = c * br[..., None] + hexl(0x1d1b19) * (1 - br)[..., None]; gum = ss(3.05, 3.2, noise(n, 3.4, 44)) * br; c = c * (1 - .5 * gum)[..., None]; tread = ss(-.5, 1.5, noise(n, 55, 45))
    s = dict(c=c, x=s['x'] * .8 * br + gx + tilt[0] * br, y=s['y'] * .8 * br + gy + tilt[1] * br, r=np.clip(.74 - .13 * tread + .5 * (F['r'][iy, ix] - F['r'].mean()) + .18 * (1 - br) - .2 * gum, .3, 1), o=(1 - .5 * (1 - br)) * (1 - .15 * dirt), h=(.7 + .15 * (P[..., 2] - .5) + .1 * (f - 1)) * br); save('slab', s, n)

def bark(n=1024):  # 1.5 m across, London plane: pale cream and olive plates where the old bark has fallen
    s = load('bark_platanus', n); l = s['c'].mean(-1); l = l / l.mean(); hh = s['h'] - blur(s['h'], 60); hh = hh / hh.std(); sh = ss(-.25, .35, noise(n, 34, 51) * .8 + noise(n, 14, 52) * .5 + .25 * hh)[..., None]; pal = ss(-.4, .9, noise(n, 24, 53) + .4 * hh)[..., None]
    old = hexl(0x655b4c) * l[..., None] ** 1.1; new = (hexl(0x86806c) * (1 - pal) + hexl(0xa39b86) * pal) * (l[..., None] ** .55); s['c'] = old * (1 - sh) + new * sh; e = blur(sh[..., 0], 1.2) * .004; gx, gy = grad(-e, 1.5 / n); k = 1 - .45 * sh[..., 0]; s['x'] = s['x'] * k + gx; s['y'] = s['y'] * k + gy
    s['r'] = np.clip(.86 - .10 * sh[..., 0] + .4 * (s['r'] - s['r'].mean()), .4, 1); save('bark', s, n)

def cast(n=1024):  # 2 m: shuttered concrete with tie holes, rust runs and honeycombing
    s = load('concrete_wall_006', n); c = tone(s['c'], 0x928e85, .62, .45, 90); l = c.mean(-1, keepdims=True); s['c'] = c * (l / l.mean()) ** .35; s['c'] *= (hexl(0x928e85) / s['c'].mean((0, 1))); s['r'] = np.clip(.86 + .5 * (s['r'] - s['r'].mean()), .5, 1); save('cast', s, n, 78, 72)

def burlap(n=512):  # 0.27 m
    s = load('hessian_230', n); s['c'] = tone(s['c'], 0x877c68, .62, .6, 40); s['c'] *= (1 + .16 * noise(n, 40, 61) + .06 * noise(n, 9, 62))[..., None]; s['r'] = np.clip(.9 + .4 * (s['r'] - s['r'].mean()), .6, 1); save('burlap', s, n)

for f in (road, setts, ashlar, slab, bark, cast, burlap):
    if want(f.__name__): f()
