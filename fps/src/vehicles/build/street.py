"""One atlas for what stands and rolls in the street: a panel van, a moped and the car wheel. python street.py [fast]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from forge import *; import car
OUT = os.path.dirname(os.path.abspath(__file__)) + '/../assets'; HP = math.pi / 2; F = Forge(); F.tag = 1; van, _ = car.build('van', F)
S = (0, 0, -HP); K = 'mblack'
bx = lambda mat, size, p, r=(0, 0, 0), bev=.005, **k: F.add(mat, box(size, p, r, bev, 3), box(size, p, r), **k)
cy = lambda mat, rad, h, p, rt=(0, 0, 0), n=10, c=.003, **k: F.add(mat, cyl(rad, h, 40, p, rt, c=min(c, rad * .4, h * .4), k=2), cyl(rad, h, n, p, rt), **k)
tb = lambda mat, pts, rad, n=8, k=6, **q: F.add(mat, tube(pts, rad, 56, 16), tube(pts, rad, n, k), **q)
lf = lambda mat, st, n, k, e=.8, **q: F.add(mat, loft(fine(st, 70), 64, e), loft(fine(st, k), n, e), **q)
def tyre(R, W, n, tread):
    e = R * .70; m = lathe([(e, -W * .44), (R * .84, -W * .5), (R * .95, -W * .47), (R, -W * .36), (R, W * .36), (R * .95, W * .47), (R * .84, W * .5), (R * .80, W * .505), (e, W * .44)] if tread else [(e, -W * .46), (R * .95, -W * .48), (R, -W * .3), (R, W * .36), (R * .95, W * .48), (R * .8, W * .5), (e, W * .45)], n, (0, 0, 0), S)
    if tread:
        for x in (-.2, 0, .2): m = m + lathe([(R + .0025, (x - .075) * W), (R + .0025, (x + .075) * W)], n, (0, 0, 0), S)
        for i in range(n // 2): a = i * 4 * math.pi / n; m = m + box((W * .10, .006, .012), (W * .4, R * math.cos(a) * .985, R * math.sin(a) * .985), (a, 0, 0)) + box((W * .10, .006, .012), (-W * .4, R * math.cos(a) * .985, R * math.sin(a) * .985), (a, 0, 0))
    return m
def wheel(R, W):
    e = R * .70; o = W * .5; F.add('tyre', tyre(R, W, 96, True), tyre(R, W, 20, False), dens=.8); rim = lambda n: lathe([(e * .86, -o * .8), (e * .90, o * .55), (e * .95, o * .80), (e, o * .86), (e * 1.012, o * .80)], n, (0, 0, 0), S); F.add('rim', rim(80), rim(20), dens=1.2)
    disc = lambda n: lathe([(e * .3, .008), (e * .78, .008), (e * .78, -.008), (0, -.008)], n, (-W * .02, 0, 0), S); hi = disc(80); F.add('disc', hi, disc(14)); bx('red', (.05, e * .5, e * .28), (W * .01, e * .12, -e * .66), (0, 0, 0), .012)
    def spoke(seg, a, k):
        q = lambda t, w: np.array([o * (.62 - .30 * (1 - t) ** 1.5 + .06 * t), math.cos(a + k * (.20 + .06 * t)) * e * (.16 + .80 * t), math.sin(a + k * (.20 + .06 * t)) * e * (.16 + .80 * t)]); return tube([q(t, 0) for t in np.linspace(0, 1, seg)], [.026, .017, .020], seg * 6 if seg > 3 else 3, 12 if seg > 3 else 4, flat=1.0)
    hi = lo = None
    for i in range(5):
        for k in (-1, 1): a = i * 2 * math.pi / 5; h, l = spoke(6, a, k), spoke(3, a, k); hi = h if hi is None else hi + h; lo = l if lo is None else lo + l
    F.add('rim', hi, lo, dens=1.2); hub = lambda n: lathe([(e * .30, -.02), (e * .28, .012), (e * .13, .020), (e * .12, .030), (0, .032)], n, (o * .36, 0, 0), S); h = hub(48)
    for i in range(5): a = (i + .5) * 2 * math.pi / 5; h = h + cyl(.012, .02, 6, (o * .36 + .014, math.cos(a) * e * .21, math.sin(a) * e * .21), S)
    F.add('rim', h, hub(10), dens=1.4); F.add('rubber', cyl(e * .86, .004, 40, (-W * .30, 0, 0), S), cyl(e * .86, .004, 12, (-W * .30, 0, 0), S), dens=.3)
F.tag = 2; wheel(.35, .24)
# ---- moped: step-through, small wheels, delivery box
F.tag = 3; f, r, R = -.62, .60, .235
apron = lambda n, m: (lambda u, v: sheet(np.stack([(-1 + 2 * u) * (.20 - .055 * v ** 2 + .02 * np.sin(np.pi * v)), .34 + .56 * v, -.40 - .20 * (1 - v) * .2 - .10 * (1 - (2 * u - 1) ** 2) * (1 - .3 * v) - .07 * v], -1), .015))(*np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')); F.add('mbody', apron(40, 40), apron(7, 6), dens=1.3); F.add(K, apron(30, 30).move((0, .01, .035), k=.97), apron(4, 4).move((0, .01, .035), k=.97))
lf('mbody', [(-.52, .02, .92, .97), (-.50, .10, .90, 1.04), (-.40, .125, .90, 1.07), (-.28, .10, .92, 1.05), (-.25, .02, .96, 1.0)], 12, 6, .75); F.add('chrome', lathe([(0, .012), (.045, .006), (.062, -.004), (.068, -.02)], 40, (0, .965, -.522), (-HP, 0, 0)), lathe([(0, .012), (.062, -.004), (.068, -.02)], 12, (0, .965, -.522), (-HP, 0, 0)))
lf(K, [(-.42, .13, .25, .33), (-.38, .16, .23, .33), (.0, .165, .22, .325), (.12, .14, .24, .35)], 10, 4, .5); lf('mbody', [(.02, .06, .30, .60), (.07, .13, .28, .70), (.25, .165, .30, .73), (.55, .155, .40, .75), (.78, .10, .54, .76), (.86, .02, .64, .74)], 14, 8, .7, dens=1.2)
lf('mseat', [(.04, .03, .71, .76), (.08, .115, .70, .785), (.30, .145, .715, .79), (.45, .14, .73, .80), (.52, .13, .74, .84), (.74, .115, .76, .85), (.80, .03, .79, .82)], 14, 8, .65); tb('metal', [(.13, .78, .62), (.135, .84, .80), (.07, .86, .92), (0, .86, .94)], .011, 6, 5, mirror=True)
bx('box', (.40, .38, .38), (0, 1.07, .72), (0, 0, 0), .03, dens=1.2); bx(K, (.415, .02, .395), (0, 1.17, .72), (0, 0, 0), .006); bx('metal', (.06, .05, .012), (0, 1.16, .525), (0, 0, 0), .004)
tb(K, [(.03, 1.02, -.38), (.14, 1.06, -.36), (.27, 1.05, -.29)], .013, 5, 5, mirror=True); cy('rubber', .019, .11, (.29, 1.047, -.28), (0, .5, HP), 8, mirror=True); tb('metal', [(.15, 1.05, -.39), (.29, 1.03, -.36)], .005, 2, 4, mirror=True, near=True); tb(K, [(.13, 1.06, -.37), (.19, 1.20, -.38)], .006, 2, 4, mirror=True); F.add('mirror', cyl(.052, .012, 30, (.20, 1.24, -.375), (HP, 0, 0), c=.004), cyl(.052, .012, 10, (.20, 1.24, -.375), (HP, 0, 0)), mirror=True)
tb('metal', [(.085, .62, -.46), (.09, .44, -.53), (.09, R, f)], .017, 4, 6, mirror=True); hug = lambda R0, w, a0, a1, zc, n, k: (lambda t, u: sheet(np.stack([u * w, R + np.sin(t) * R0 * (1 - .08 * u * u), zc - np.cos(t) * R0 * (1 - .08 * u * u)], -1), .008))(*np.meshgrid(np.linspace(a0, a1, n), np.linspace(1, -1, k), indexing='ij')); F.add('mbody', hug(.275, .075, .3, 2.6, f, 40, 24), hug(.275, .075, .3, 2.6, f, 8, 4)); F.add(K, hug(.28, .075, .9, 2.7, r, 40, 20), hug(.28, .075, .9, 2.7, r, 7, 4))
lf('engine', [(.14, .05, .22, .34), (.18, .10, .18, .38), (.42, .10, .17, .36), (.64, .07, .17, .31), (.70, .02, .20, .27)], 10, 5, .6); F.add('chrome', lathe([(0, 0), (.03, 0), (.052, .04), (.052, .32), (.03, .36), (0, .35)], 32, (.15, .22, .36), (HP - .16, 0, 0)), lathe([(.02, 0), (.052, .04), (.052, .32), (0, .36)], 9, (.15, .22, .36), (HP - .16, 0, 0))); tb('metal', [(-.12, .62, .46), (-.115, .30, .60)], .024, 2, 7); tb('metal', [(-.10, .22, .05), (-.17, .03, .16), (-.17, .02, .24)], .010, 3, 5)
bx('red', (.16, .05, .03), (0, .70, .85), (.2, 0, 0), .012); bx('white', (.17, .10, .006), (0, .57, .90), (-.35, 0, 0)); bx(K, (.14, .16, .016), (0, .55, .885), (-.35, 0, 0)); cy('amber', .02, .04, (.13, .72, .80), S, 7, mirror=True); cy('amber', .02, .03, (.13, .97, -.47), S, 7, mirror=True)
for z in (f, r):
    n0 = len(F.parts); w = .105; F.add('tyre', tyre(R, w, 64, True).move((0, 0, 0)), tyre(R, w, 16, False), dens=.7); F.add('rim', lathe([(R * .62, -w * .3), (R * .71, -w * .42), (R * .71, w * .42), (R * .62, w * .3)], 48, (0, 0, 0), S), lathe([(R * .62, -w * .3), (R * .71, w * .42), (R * .62, w * .3)], 14, (0, 0, 0), S)); st = None
    for d in (True, False):
        m = cyl(.035, .13, 24 if d else 7, (0, 0, 0), S)
        for i in range(5): a = i * 1.2566; m = m + (tube([(0, .02 * math.cos(a), .02 * math.sin(a)), (0, R * .66 * math.cos(a), R * .66 * math.sin(a))], [.02, .015], 8, 12) if d else tube([(0, .02 * math.cos(a), .02 * math.sin(a)), (0, R * .66 * math.cos(a), R * .66 * math.sin(a))], [.02, .015], 2, 4, False, False))
        if d: st = m
    F.add('rim', st, m)
    for p in F.parts[n0:]: p['hi'], p['lo'] = p['hi'].move((0, R, z)), p['lo'].move((0, R, z))

LOOK = {'mblack': (0x17181a, .6, 0), 'metal': (0x8d9194, .36, .8), 'chrome': (0xa7abad, .24, .9), 'mseat': (0x131315, .8, 0), 'engine': (0x4a4d50, .5, .6), 'rubber': (0x0e0e0f, .9, 0), 'red': (0x7a1512, .25, 0), 'white': (0xcfcdc4, .5, 0), 'mirror': (0x9aa4ac, .08, 1), 'amber': (0x8a3f08, .3, 0), 'box': (0x1d3b3a, .5, 0), 'tyre': (0x131314, .88, 0), 'rim': (0x8a8f93, .32, .8), 'disc': (0x66686a, .34, .9)}
if __name__ == '__main__':
    fast = 'fast' in sys.argv; F.bake(1024, 1 if fast else 2, .4, 16 if fast else 64); A = car.paint(van, F); col, rough, met, paint = wear(F, LOOK, ('mbody',), .3, .4); q = np.isin(F.R['part'], [i for i, p in enumerate(F.parts) if p['tag'] == 1]); col = np.where(q[..., None], A[0], col); paint = np.where(q, A[2], paint); rough = np.where(q, A[1][..., 1], rough); met = np.where(q, A[1][..., 2], met)
    mp = finish(F, 'street', OUT, col, rough, met, paint, 1024); M = {k: F.mesh(1, k == 'van', t) for k, t in (('van', 1), ('wheel', 2), ('moped', 3))}; M['wheel_far'] = F.mesh(.45, True, 2); g = car.glass(van); M['van_glass'] = g; write(f'{OUT}/street.bin', M, {'plate': van.plate}); gl = [(Mesh(g['pos'], g['idx']), (.02, .03, .035), .6)]
    preview(f'{WORK}/street_van.png', M['van'], mp, (3.2, 1.7, -5.4), (0, .95, -.3), extra=gl, tint=(.55, .56, .55)); preview(f'{WORK}/street_moped.png', M['moped'], mp, (1.4, 1.1, -1.7), (0, .6, 0), tint=(.05, .2, .3)); preview(f'{WORK}/street_wheel.png', M['wheel'], mp, (1.0, .25, -.45), (0, .0, 0), res=(600, 500))
