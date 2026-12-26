"""The motorcycle: python bike.py [fast]. An invented machine, no real maker's shapes."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from forge import *
OUT = os.path.dirname(os.path.abspath(__file__)) + '/../assets'; HP = math.pi / 2; F = Forge(); f, r, R = -.7, .68, .31; K = 'black'
def add(mat, fn, hi, lo, **k): F.add(mat, fn(*hi), fn(*lo), **k)
bx = lambda mat, size, p, r=(0, 0, 0), bev=.005, **k: F.add(mat, box(size, p, r, bev, 3), box(size, p, r), **k)
cy = lambda mat, rad, h, p, rt=(0, 0, 0), n=10, c=.003, **k: F.add(mat, cyl(rad, h, 40, p, rt, c=min(c, rad * .4, h * .4), k=2), cyl(rad, h, n, p, rt), **k)
tb = lambda mat, pts, rad, n=8, k=6, **q: F.add(mat, tube(pts, rad, 56, 16), tube(pts, rad, n, k), **q)
lf = lambda mat, st, n, k, e=.8, **q: F.add(mat, loft(fine(st, 70), 64, e), loft(fine(st, k), n, e), **q)
S = (0, 0, HP)                                                      # axis along x
# tank with knee dents, filler, seat in two steps, tail
lf('body', [(-.46, .03, .78, .88), (-.42, .10, .74, .97), (-.32, .155, .72, 1.035), (-.18, .168, .72, 1.05), (-.02, .13, .74, 1.0), (.10, .085, .76, .90), (.17, .03, .78, .85)], 16, 9, .82, dens=1.3); cy('metal', .034, .012, (0, 1.048, -.24), (-.08, 0, 0), 10)
lf('seat', [(.04, .03, .79, .85), (.09, .085, .77, .865), (.2, .125, .77, .865), (.33, .145, .785, .87), (.40, .13, .80, .90), (.52, .115, .83, .945), (.70, .09, .885, .975), (.77, .03, .91, .955)], 14, 10, .7)
lf('body', [(.28, .03, .74, .80), (.36, .10, .71, .82), (.55, .098, .77, .885), (.74, .07, .85, .945), (.88, .02, .905, .94)], 12, 6, .7); 
# nose fairing, cheeks, belly
lf('body', [(-.87, .05, .84, .90), (-.85, .115, .80, .94), (-.76, .150, .775, .995), (-.64, .165, .785, 1.05), (-.55, .15, .84, 1.065), (-.50, .10, .92, 1.04)], 16, 8, .62, dens=1.3)
cheek = lambda n, m: (lambda u, v: sheet(np.stack([.158 + .062 * np.sin(np.pi * np.clip(u * 1.05, 0, 1)) * (1 - .5 * v) + .012 * smooth(.35, .5, v) * smooth(.8, .6, v), (.90 - .16 * u) * (1 - v) + (.60 - .16 * np.sin(np.pi * u) ** 1.5) * v, -.68 + .44 * u + .10 * v * (1 - .6 * u)], -1), .012))(*np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')); add('body', cheek, (40, 40), (6, 5), mirror=True, dens=1.2)
lf(K, [(-.34, .05, .30, .44), (-.28, .13, .22, .40), (-.05, .15, .19, .33), (.18, .11, .20, .30), (.26, .04, .22, .28)], 10, 5, .7); bx(K, (.02, .10, .26), (.19, .76, -.32), (0, .1, .1), .008, mirror=True, near=True)
# lamp cave, screen base, dash
bx(K, (.215, .062, .05), (0, .875, -.852), (.3, 0, 0), .02, dens=1.3); scr = lambda n, m: (lambda u, v: sheet(np.stack([(u * 2 - 1) * (.135 - .05 * v ** 2), 1.0 + .20 * v, -.715 + .11 * v + .07 * (u * 2 - 1) ** 2], -1), .005).flip())(*np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')); add('gloss', scr, (30, 20), (6, 4)); add('chrome', lambda n, m: lathe([(.008, .022), (.02, .012), (.032, .0), (.036, -.003)][::m], n, (.055, .875, -.874), (-HP, 0, 0)), (30, 1), (10, 1), mirror=True); bx('dash', (.17, .095, .02), (0, 1.115, -.50), (-.7, 0, 0), .008); bx('gloss', (.14, .065, .004), (0, 1.122, -.492), (-.7, 0, 0))
# frame, forks, yokes, bars
tb('frame', [(.05, .93, -.47), (.13, .84, -.34), (.155, .70, -.10), (.13, .52, .16), (.12, .38, .22)], .026, 8, 6, mirror=True); tb('frame', [(.05, .84, -.44), (.11, .56, -.34), (.11, .32, -.20), (.10, .28, .10)], .018, 6, 5, mirror=True); tb('frame', [(.10, .78, .12), (.09, .84, .45), (.06, .90, .78)], .015, 4, 5, mirror=True, near=True)
fork = lambda n, c: lathe([(0, 0), (.032, 0), (.034, .05), (.028, .09), (.028, .30), (.020, .305), (.020, .44), (.029, .445), (.029, .74), (0, .74)], n); a = math.atan2(.2, .67); F.add('gold', fork(28, 1).move((.105, R - .02, f), (a, 0, 0)), fork(7, 1).move((.105, R - .02, f), (a, 0, 0)), mirror=True)
for y, z in ((.86, -.545), (1.0, -.505)): bx(K, (.29, .035, .075), (0, y, z), (a, 0, 0), .01)
tb('metal', [(.09, 1.0, -.50), (.19, 1.055, -.47), (.29, 1.055, -.42), (.40, 1.035, -.35)], .0125, 6, 6, mirror=True); cy('rubber', .020, .13, (.345, 1.045, -.385), (0, .52, HP + .15), 8, mirror=True); tb('metal', [(.25, 1.05, -.47), (.34, 1.035, -.455), (.42, 1.02, -.40)], .006, 4, 4, mirror=True, near=True); bx(K, (.05, .04, .035), (.255, 1.06, -.435), (0, .5, 0), mirror=True, near=True); cy(K, .022, .035, (.17, 1.095, -.52), (0, 0, 0), 7, near=True)
tb(K, [(.17, 1.09, -.60), (.25, 1.19, -.60), (.30, 1.225, -.585)], .008, 4, 4, mirror=True); m_ = lambda k, j: (lambda th, ph: grid(np.stack([np.sign(np.cos(th)) * np.abs(np.cos(th)) ** .7 * np.cos(ph) ** .6 * .078, np.sign(np.sin(th)) * np.abs(np.sin(th)) ** .7 * np.cos(ph) ** .6 * .042, -np.sin(ph) * .045 + 0 * th], -1), True).flip())(np.linspace(0, 2 * np.pi, k, endpoint=False)[:, None], np.linspace(0, HP * .98, j)[None]); add(K, lambda k, j: m_(k, j).move((.33, 1.235, -.585), (0, -.1, .1)), (40, 10), (10, 3), mirror=True); bx('mirror', (.135, .07, .005), (.33, 1.235, -.582), (0, -.1, .1), mirror=True, near=True)
# engine: cases, barrels with fins, covers with bolts, radiator, pipes
lf('engine', [(-.27, .06, .34, .46), (-.24, .12, .28, .52), (-.05, .145, .25, .52), (.14, .135, .27, .54), (.22, .07, .34, .50)], 12, 5, .6); 
def barrel(fins): 
    m = box((.25, .26, .17), (0, 0, 0), (0, 0, 0), .012, 3) if fins else box((.265, .26, .185))
    for i in range(fins): m = m + box((.27, .008, .195), (0, -.115 + i * .023, 0), (0, 0, 0), .003, 1)
    return m.move((0, .60, -.15), (-.32, 0, 0))
F.add('engine', barrel(11), barrel(0), dens=1.3); bx('metal', (.235, .06, .17), (0, .755, -.10), (-.32, 0, 0), .02)
for q, z, rad in ((1, -.10, .092), (1, .09, .07), (-1, -.09, .085), (-1, .10, .062)):
    hi = lathe([(0, .05), (rad * .55, .05), (rad * .6, .043), (rad * .85, .036), (rad * .9, .02), (rad, .018), (rad, -.02)], 48)
    for t in np.linspace(0, 6.283, 7)[:-1]: hi = hi + cyl(.006, .012, 8, (rad * .94 * math.cos(t), .022, rad * .94 * math.sin(t)))
    F.add('metal', hi.move((q * .14, .40, z), (0, 0, -q * HP)), lathe([(0, .05), (rad * .6, .046), (rad * .9, .02), (rad, -.02)], 10, (q * .14, .40, z), (0, 0, -q * HP)))
def rad_(k):
    m = box((.30, .22, .035), (0, 0, 0), (0, 0, 0), .006, 2) if k else box((.30, .22, .04))
    for i in range(k): m = m + box((.27, .004, .042), (0, -.09 + i * .0095, 0))
    return m.move((0, .60, -.375), (.18, 0, 0))
F.add(K, rad_(20), rad_(0))
tb('chrome', [(.05, .53, -.26), (.07, .42, -.36), (.09, .27, -.28), (.12, .20, .0), (.15, .24, .24), (.17, .37, .40)], .023, 10, 6); tb('chrome', [(-.05, .53, -.26), (-.06, .40, -.35), (-.02, .24, -.24), (.09, .195, -.02)], .021, 7, 6, near=True); F.add('exhaust', lathe([(0, 0), (.03, 0), (.058, .06), (.062, .09), (.062, .40), (.050, .455), (.03, .455), (.026, .40), (0, .40)], 40, (.185, .37, .38), (HP - .38, 0, 0)), lathe([(.03, 0), (.062, .08), (.062, .40), (.045, .455), (0, .43)], 10, (.185, .37, .38), (HP - .38, 0, 0))); bx(K, (.012, .07, .19), (.252, .47, .60), (-.38, 0, 0), .005, near=True)
# back end: swing arm, chain, spring, hugger, pegs, plate, stand
tb('frame', [(.115, .40, .20), (.12, .37, .42), (.115, R, r)], [.036, .034, .024], 4, 6, mirror=True); cy('metal', .03, .30, (0, R, r), S, 8); bx(K, (.035, .055, .07), (.11, R, r + .045), (0, 0, 0), .006, mirror=True, near=True)
ch = lambda n, w: sheet(np.stack([np.stack([np.full(n, x), y, z], -1) for x in (-.105 - w, -.105 + w) for y, z in [(np.linspace(.455, .40, n), np.linspace(.12, r, n))]], 0), .012); F.add('rust', ch(8, .009), ch(2, .009)); F.add('rust', ch(8, .009).move((0, -.13, 0)), ch(2, .009).move((0, -.13, 0))); add('metal', lambda n, c: lathe([(0, .004), (.105, .004), (.11, 0), (.105, -.004), (0, -.004)], n, (-.105, R, r), (0, 0, HP)), (44, 1), (14, 1))
spring = lambda n: tube([(.042 * math.cos(t * 1.0), t * .0062, .042 * math.sin(t)) for t in np.linspace(0, 37.7, n)], .008, n * 2, 8, False) if n else cyl(.05, .235, 8, (0, .117, 0)); F.add('red', spring(160).move((0, .50, .27), (-.45, 0, 0)), spring(0).move((0, .50, .27), (-.45, 0, 0)))
hug = lambda R0, w, a0, a1, zc, n, k: (lambda t, u: sheet(np.stack([u * w, R + np.sin(t) * R0 * (1 - .06 * u * u), zc - np.cos(t) * R0 * (1 - .06 * u * u)], -1), .008))(*np.meshgrid(np.linspace(a0, a1, n), np.linspace(1, -1, k), indexing='ij')); F.add('body', hug(.345, .085, .55, 2.35, f, 40, 24), hug(.345, .085, .55, 2.35, f, 8, 4)); F.add(K, hug(.345, .09, 1.1, 2.2, r, 40, 20), hug(.345, .09, 1.1, 2.2, r, 6, 4))
for z, y in ((.17, .40), (.42, .47)): cy('metal', .012, .10, (.24, y, z), S, 6, mirror=True, near=True); tb('frame', [(.13, y + .10, z - .03), (.17, y + .02, z)], .011, 2, 5, mirror=True, near=True)
bx(K, (.15, .02, .24), (0, .76, .90), (-.95, 0, 0), .006); bx('white', (.17, .11, .006), (0, .70, .985), (-.30, 0, 0)); tb('metal', [(-.13, .30, .10), (-.20, .16, .26)], .010, 2, 5, near=True); cy('amber', .018, .05, (.17, .84, .80), S, 7, mirror=True, near=True); cy('amber', .018, .05, (.215, .92, -.66), S, 7, mirror=True, near=True)
for pts in ([(.10, 1.0, -.48), (.06, .90, -.40), (.08, .72, -.30)], [(-.25, 1.05, -.44), (-.16, .95, -.48), (-.12, .60, -.60), (-.11, .38, -.68)], [(.25, 1.05, -.44), (.16, .95, -.48), (.12, .60, -.60), (.11, .38, -.68)]): tb('rubber', pts, .006, 6, 3, near=True)
for q in (1,): F.add('metal', lathe([(.09, .003), (.155, .003), (.155, -.003), (.09, -.003)], 60, (.075, R, f), S), lathe([(.09, .003), (.155, .003), (.155, -.003)], 14, (.075, R, f), S), mirror=True); bx('gold', (.045, .11, .06), (.085, R + .09, f + .115), (.5, 0, 0), .012, mirror=True)

LOOK = {'black': (0x17181a, .6, 0), 'gloss': (0x090a0c, .12, 0), 'metal': (0x8d9194, .36, .8), 'chrome': (0x9a9088, .28, .9), 'exhaust': (0x55585b, .42, .7), 'gold': (0x7a6434, .34, .7), 'frame': (0x1c1e21, .45, .3), 'engine': (0x4a4d50, .5, .6), 'seat': (0x131315, .82, 0), 'dash': (0x101113, .6, 0), 'rubber': (0x0e0e0f, .9, 0), 'red': (0x7a1512, .4, .1), 'white': (0xcfcdc4, .5, 0), 'mirror': (0x9aa4ac, .08, 1), 'rust': (0x4b3a2c, .7, .4), 'amber': (0x8a3f08, .3, 0)}
lamps = [(lathe([(0, .02), (.022, .012), (.03, 0)], 10, (q * .055, .875, -.868), (-HP, 0, 0)), (.82, .9, 1)) for q in (-1, 1)] + [(box((.13, .008, .006), (0, .915, -.866), (.35, 0, 0)), (.55, .62, .7)), (box((.12, .028, .012), (0, .918, .885)), (.5, .01, .006))]
if __name__ == '__main__':
    fast = 'fast' in sys.argv; F.bake(1024, 1 if fast else 2, .35, 16 if fast else 64); col, rough, met, paint = wear(F, LOOK, ('body',), .35, .4); mp = finish(F, 'moto', OUT, col, rough, met, paint, 1024); full = F.mesh(); far = F.mesh(.3, True); P, N, C, I, k = [], [], [], [], 0
    for m, c in lamps: P.append(m.V); N.append(normals(m)); C.append(np.broadcast_to(c, m.V.shape)); I.append(m.F.ravel() + k); k += len(m.V)
    lm = dict(pos=np.concatenate(P), nrm=np.concatenate(N), col=np.concatenate(C), uv=np.zeros((k, 2)), idx=np.concatenate(I)); write(f'{OUT}/moto.bin', dict(near=full, far=far, lamps=lm)); ex = [(m, c, 1) for m, c in lamps] + [(cyl(R, .13, 40, (0, R, z), S), (.02, .02, .02), 1) for z in (f, r)]
    preview(f'{WORK}/moto_a.png', full, mp, (1.5, 1.15, -2.0), (0, .62, -.05), extra=ex); preview(f'{WORK}/moto_b.png', full, mp, (-1.7, 1.1, 1.7), (0, .6, .05), extra=ex)
