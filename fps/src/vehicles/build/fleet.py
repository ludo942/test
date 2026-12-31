"""Step 2 of the parked fleet: turns the source cars (3D models made by the owner of the game, see fleet.mjs) into the format of the game.
python fleet.py GEO TEX [preview only names...]   GEO: JSON of fleet.mjs, TEX: name_c.png, _n.png, _m.png at 1024. Writes fleet_a and fleet_b: one binary and three maps for four vehicles each, plus half-size maps (_s_) for phones."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import *
from PIL import Image
from scipy import ndimage as nd
GEO, TEX = sys.argv[1:3]; ONLY = sys.argv[3:]; OUT = os.environ.get('OUT_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')); T = 1024
# nose: axis the source car faces. len: metres. paint: how the bodywork is told from the rest: 'blue', 'green', 'red', 'pale' or None. blank: boxes [distance from the middle from, to, y from, y to, z from, z to, colour] where lettering and badges are painted over; colour None takes the paint around it.
CARS = {
    'berline': dict(nose='-z', len=4.72, paint='black'), 'suv': dict(nose='-z', len=4.38, paint='blue'), 'citadine': dict(nose='+z', len=3.62, paint='red'), 'camionnette': dict(nose='-z', len=5.1, squash=(.86, .84, 1), paint='pale'),
    'break': dict(nose='-x', len=4.74, paint='green'), 'monospace': dict(nose='+x', len=4.52, paint='pale'), 'scooter': dict(nose='+z', len=1.88, paint=None), 'velo': dict(nose='+z', len=1.78, paint=None),
}
BLANK = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fleet_blank.json')))
SCREEN = {'suv': (.80, 1.27, 1.80, -1.25, -.25), 'monospace': (.86, 1.14, 1.62, -1.35, -.3)}
SHEETS = {'fleet_a': ['berline', 'suv', 'citadine', 'camionnette'], 'fleet_b': ['break', 'monospace', 'scooter', 'velo']}
TURN = {'-z': lambda p: p, '+z': lambda p: p * (-1, 1, -1), '-x': lambda p: np.stack([-p[:, 2], p[:, 1], p[:, 0]], -1), '+x': lambda p: np.stack([p[:, 2], p[:, 1], -p[:, 0]], -1)}

def level(d, c, fit=None):
    M = np.array(d['m'], float).reshape(4, 4).T; p = np.array(d['pos'], float).reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; n = np.array(d['nrm'], float).reshape(-1, 3) @ M[:3, :3].T; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; p, n = TURN[c['nose']](p), TURN[c['nose']](n)
    if fit is None: lo, hi = p.min(0), p.max(0); fit = (c['len'] / (hi[2] - lo[2]) * np.array(c.get('squash', (1, 1, 1))), np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]))
    uv = np.array(d['uv'], float).reshape(-1, 2); return dict(pos=(p - fit[1]) * fit[0], nrm=n, uv=np.clip(uv, 0, 1), idx=np.array(d['idx'], int)), fit
def raster(m):
    """Position of the surface under every texel, and which texels are used."""
    P = np.zeros((T, T, 3), np.float32); U = np.zeros((T, T), bool); F = m['idx'].reshape(-1, 3); uv = m['uv'] * T - .5
    for a, b, c in F:
        A, Bb, C = uv[a], uv[b], uv[c]; x0, y0 = np.floor(np.minimum(np.minimum(A, Bb), C)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(A, Bb), C)).astype(int); x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, T - 1), min(y1, T - 1)
        dn = (Bb[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Bb[1] - A[1])
        if abs(dn) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); v = ((X - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Y - A[1])) / dn; w = ((Bb[0] - A[0]) * (Y - A[1]) - (X - A[0]) * (Bb[1] - A[1])) / dn; e = .6 / max(1, abs(dn) ** .5); q = (v > -e) & (w > -e) & (v + w < 1 + e); u = 1 - v - w
        P[Y[q], X[q]] = u[q][:, None] * m['pos'][a] + v[q][:, None] * m['pos'][b] + w[q][:, None] * m['pos'][c]; U[Y[q], X[q]] = True
    i = nd.distance_transform_edt(~U, return_distances=False, return_indices=True); return P[i[0], i[1]], U
def occlusion(m, name):
    reset(); s = bpy.context.scene; me = bpy.data.meshes.new(name); me.from_pydata(B(m['pos']).tolist(), [], m['idx'].reshape(-1, 3)[:, ::-1].tolist()); L = me.uv_layers.new(); k = np.array([l.vertex_index for l in me.loops]); L.data.foreach_set('uv', (m['uv'][k] * (1, -1) + (0, 1)).ravel()); o = bpy.data.objects.new(name, me); s.collection.objects.link(o); me.update()
    bpy.ops.mesh.primitive_plane_add(size=14); g = bpy.context.object; im = bpy.data.images.new('ao', 512, 512, float_buffer=True); mt = bpy.data.materials.new('m'); mt.use_nodes = True; n = mt.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; mt.node_tree.nodes.active = n; me.materials.append(mt); w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = .9; s.cycles.samples = 24; s.render.bake.margin = 6; s.render.bake.use_clear = True
    activate(o); bpy.ops.object.bake(type='AO'); a = np.empty(512 * 512 * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(512, 512, 4)[::-1, :, 0]; a = nd.gaussian_filter(a, .7); return np.asarray(Image.fromarray(a).resize((T, T), Image.BILINEAR))
def hsv(c): mx, mn = c.max(-1), c.min(-1); return mx, (mx - mn) / np.maximum(mx, 1e-3)
def build(name):
    c = CARS[name]; d = json.load(open(f'{GEO}/{name}.json')); near, fit = level(d['near'], c); far, _ = level(d['far'], c, fit); size = near['pos'].max(0) - near['pos'].min(0); log(name, 'L W H', size[[2, 0, 1]].round(2))
    im = lambda k: np.asarray(Image.open(f'{TEX}/{name}_{k}.png').convert('RGB'), np.float32) / 255 if os.path.exists(f'{TEX}/{name}_{k}.png') else None
    col, nrm, mr = im('c'), im('n'), im('m'); pos, used = raster(near); x, y, z = np.abs(pos[..., 0]), pos[..., 1], pos[..., 2]; v, s = hsv(col); r, g, b = col[..., 0], col[..., 1], col[..., 2]; car = c['paint'] is not None; H = size[1]; ao = occlusion(near, name)
    # wheels: the points that touch the road give both axles
    wheel = np.zeros((T, T), bool)
    if car:
        p = near['pos']; q = p[p[:, 1] < .035]; ax = [np.median(q[q[:, 2] < 0][:, 2]), np.median(q[q[:, 2] > 0][:, 2])]; R = .315 if c['len'] < 4 else .345; log('  axles', np.round(ax, 2)); 
        for a in ax: wheel |= (np.hypot(z - a, y - R) < R * 1.03) & (x > size[0] * .27)
    k = {'blue': (b > r * 3) & (b > g * 1.25) & (v > .16), 'green': (g > r * 1.6) & (g > b * 1.12) & (v > .12), 'red': (r > g * 2.4) & (r > b * 2.2) & (v > .25), 'pale': (s < .2) & (y > .3) & (v > (.78 if name == 'camionnette' else .5)), }.get(c['paint'], np.zeros((T, T), bool)) & ~wheel
    if c['paint'] == 'red': k &= ~((z > near['pos'][:, 2].max() - .32) & (y > .55) & (y < .8) & (x > .5))
    # headlamps some of the models wear in red
    if car: q = ~k & (z < near['pos'][:, 2].min() + .95) & (r > g * 1.35) & (r > .2) & (y > .25); col[q] = (v[q] * .75)[:, None] * np.array((.95, .97, 1)); v, s = hsv(col)
    # windscreens that came out in the colour of the body: a box between the pillars, only where the surface leans like glass
    if name in SCREEN: X, Y0, Y1, Z0, Z1 = SCREEN[name]; q = (x < X - .22 * (y - Y0)) & (y > Y0) & (y < Y1) & (z > Z0) & (z < Z1); k &= ~q; col[q] = srgb(0x15191d) * .8 + col[q] * .1; v, s = hsv(col); scr = q
    else: scr = np.zeros((T, T), bool)
    k = nd.binary_opening(k, iterations=1); ref = np.percentile(v[k & used], 80) if k.any() else 1; shade = np.clip(v / ref, .25, 1.0); shade = .35 * nd.gaussian_filter(shade, 1) + .65 * np.maximum(shade, .7)
    # lettering, badges and made-up number plates are painted over
    for W0, X0, Y0, Y1, Z0, Z1, hexa in BLANK.get(name, []):
        q = (x >= W0) & (x < X0) & (y > Y0) & (y < Y1) & (z > Z0) & (z < Z1) & used
        if hexa is None: k |= q; shade[q] = .97
        else: col[q] = srgb(int(hexa, 16)); k &= ~q
        if nrm is not None: nrm[q] = (.5, .5, 1)
        if mr is not None: mr[q, 1] = .3 if hexa is None else .5; mr[q, 2] = 0
    paint = nd.gaussian_filter(k.astype(np.float32), .6) * shade
    if mr is not None: rough, met = mr[..., 1].copy(), mr[..., 2].copy()
    else:
        rough = np.where(k, .27, .62).astype(np.float32); met = np.zeros((T, T), np.float32)
        if car: glass = (v < .42) & (s < .25) & (y > H * .56) & ~k; rough[glass] = .1; rim = wheel & (v > .45); rough[rim] = .35; met[rim] = .7; lamp = (r > g * 2) & (v > .3) & ~k; rough[lamp] = .15; tr = (v > .7) & (s < .15) & ~k & ~wheel; rough[tr] = .3
        else: rough[(v > .5) & (s < .2)] = .35; rough[(v < .3)] = .5
    rough = np.where(scr, .09, rough); met = np.where(scr, 0, met); rough = np.where(k, np.clip(rough, .2, .3), np.clip(rough, .07, 1)); met = np.where(k, 0, met); col = np.where(met[..., None] > .5, np.maximum(col, .12), col)
    # weeks at the kerb: dust from the road creeping up, a film on flat tops, streaks
    f1, f2 = fbm(pos, 3.1, 4, 3), fbm(pos, 19, 3, 9); st = noise3(pos * (1, .1, 1), 26, 5); low = 1 - smooth(0, .42 if car else .3, y + .2 * (f1 - .5)); dust = np.clip(low * (.2 + .7 * f1), 0, 1) * .55 + .05 * f2 + (car * .07) * smooth(.55, .8, st) * (y < H * .6); dust = np.clip(dust, 0, .8)
    base = np.where(k[..., None], 0, col ** 1.0); base = base * (1 - dust[..., None]) + srgb(0x4a4238) * dust[..., None] * .8; paint = paint * (1 - dust) * (1 - .06 * f1); rough = np.clip(rough + dust * .6, .05, 1); a = np.clip(.1 + 1.05 * ao, .08, 1); base *= (.55 + .45 * a)[..., None]; paint *= .6 + .4 * a
    if name == 'citadine': q = (x < .62) & (y > .45) & (y < 1.3) & (z > -.75) & (z < 1.45); base[q] *= .3; q = (y > .9) & (y < 1.36) & (s < .22) & (v > .22) & ~k; base[q] *= .14; rough[q] = .1       # seats seen through open windows, side panes
    if name == 'berline': base = np.where((v < .2)[..., None] & (y > .28)[..., None], base * 1.7 + .012, base)
    if nrm is None: nrm = np.full((T, T, 3), (.5, .5, 1), np.float32)
    else: nrm = nrm * (1, 1, 1)
    return dict(near=near, far=far, col=np.clip(base, 0, 1), alpha=np.clip(paint, 0, 1), orm=np.stack([a, rough, met], -1).astype(np.float32), nrm=nrm, size=size)
def shots(name, r):
    import bpy
    mp = (np.concatenate([r['col'], r['alpha'][..., None]], -1), r['orm'], r['nrm']); m = r['near']; L, W, H = r['size'][[2, 0, 1]]; tint = (.10, .16, .20)
    for tag, e, a, lens in (('f', (.35 * L, H * .8, -L * 1.15), (0, H * .42, -L * .25), 50), ('r', (-.35 * L, H * .9, L * 1.15), (0, H * .42, L * .25), 50)): preview(f'{WORK}/{name}_{tag}.png', m, mp, e, a, res=(900, 620), lens=lens, tint=tint)
if ONLY:
    for n in ONLY: r = build(n); shots(n, r)
    sys.exit()
for sheet_, names in SHEETS.items():
    C, A, O, N = np.zeros((T * 2, T * 2, 3), np.float32), np.zeros((T * 2, T * 2), np.float32), np.zeros((T * 2, T * 2, 3), np.float32), np.zeros((T * 2, T * 2, 3), np.float32); M, SZ = {}, {}
    for i, n in enumerate(names):
        r = build(n); u, w = i % 2, i // 2; q = np.s_[w * T:(w + 1) * T, u * T:(u + 1) * T]; C[q], A[q], O[q], N[q] = r['col'], r['alpha'], r['orm'], r['nrm']; SZ[n] = [round(float(e), 3) for e in r['size'][[2, 0, 1]]]
        for l, t in (('near', n), ('far', n + '_far')): m = r[l]; m['uv'] = np.clip(m['uv'], .001, .999) * .5 + np.array([u, w]) * .5; M[t] = m
    write(f'{OUT}/{sheet_}.bin', M, {'size': SZ})
    for t, k in (('', 1), ('_s', 2)): save(f'{OUT}/{sheet_}{t}_c.webp', C, 2048 // k, 80, A); save(f'{OUT}/{sheet_}{t}_n.webp', N, 1024 // k, 78); save(f'{OUT}/{sheet_}{t}_m.webp', O, 1024 // k, 78)
