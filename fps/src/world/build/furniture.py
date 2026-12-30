"""Street furniture and houses made by the owner of the game (3D models), turned into the format of the game.
Step 1 is vehicles/build/fleet.mjs:  node fleet.mjs GEO lamp=5000:900=lamp.glb kiosk=7000:1200=kiosk.glb block=6000:1500=block.glb corner=9000:2500=corner.glb
Step 2: python furniture.py GEO TEX [preview names...]   TEX: name_c.png, _n.png, _m.png, 2048 for the kiosk, 1024 for the rest.
Writes furniture.bin and two sheets of three maps (kiosk alone; lamp, corner, block), plus half size (_s_) for phones. The alpha of a colour map says how much a texel shines."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'vehicles', 'build'))
from forge import *
from PIL import Image
from scipy import ndimage as nd
GEO, TEX = sys.argv[1:3]; ONLY = sys.argv[3:]; OUT = os.environ.get('OUT_DIR', os.path.join(HERE, '..', 'assets'))
# turn: degrees about the vertical that bring the front to +Z. h: height in metres. front: the origin lies on the foremost point instead of the middle
KIND = {'lamp': dict(turn=0, h=5.6, T=1024), 'kiosk': dict(turn=-90, h=3.9, T=2048), 'corner': dict(turn=-45, h=24.5, T=1024, front=True, eyes=(40, 130)), 'block': dict(turn=-90, h=21.5, T=1024, front=True, eyes=(36, 130))}
# windows with somebody at home, in heights of the model from the middle of its box: which wall, columns, half width, rows, half height, every which one
HOME = {'block': [('+x', (-.329, -.2, -.068, .058, .184, .317), .026, (.178, -.008, -.157), .05), ('+x', (-.238, -.107, .019, .156), .017, (.32,), .03)],
        'corner': [('+z', (-.364, -.233, -.098, .035, .156), .026, (.107, -.006, -.132, -.267), .042), ('+x', (-.12, 0, .096, .2, .3), .026, (.107, -.006, -.132, -.267), .042)]}
def level(d, c, fit=None):
    M = np.array(d['m'], float).reshape(4, 4).T; raw = np.array(d['pos'], float).reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; n = np.array(d['nrm'], float).reshape(-1, 3) @ M[:3, :3].T; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    a = np.radians(c['turn']); R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); p, n = raw @ R.T, n @ R.T
    if fit is None:
        lo, hi = p.min(0), p.max(0); mid = (lo + hi) / 2; o = np.array([mid[0], lo[1], mid[2]])
        if c.get('front'): o[2] = hi[2]; o[0] = p[p[:, 2] > hi[2] - .01, 0].mean() if c['turn'] == -45 else mid[0]
        rl, rh = raw.min(0), raw.max(0); fit = (c['h'] / (hi[1] - lo[1]), o, (rl + rh) / 2, rh[1] - rl[1])
    return dict(pos=(p - fit[1]) * fit[0], nrm=n, uv=np.clip(np.array(d['uv'], float).reshape(-1, 2), 0, 1), idx=np.array(d['idx'], int), raw=(raw - fit[2]) / fit[3]), fit
def raster(m, T, key):
    """Value of a vertex quantity under every texel, and which texels are used."""
    P = np.zeros((T, T, 3), np.float32); U = np.zeros((T, T), bool); uv = m['uv'] * T - .5; V = m[key]
    for a, b, c in m['idx'].reshape(-1, 3):
        A, Q, C = uv[a], uv[b], uv[c]; x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(A, Q), C)).astype(int), 0); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(A, Q), C)).astype(int), T - 1); dn = (Q[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Q[1] - A[1])
        if abs(dn) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); v = ((X - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Y - A[1])) / dn; w = ((Q[0] - A[0]) * (Y - A[1]) - (X - A[0]) * (Q[1] - A[1])) / dn; e = .6 / max(1, abs(dn) ** .5); q = (v > -e) & (w > -e) & (v + w < 1 + e); u = 1 - v - w
        P[Y[q], X[q]] = u[q][:, None] * V[a] + v[q][:, None] * V[b] + w[q][:, None] * V[c]; U[Y[q], X[q]] = True
    i = nd.distance_transform_edt(~U, return_distances=False, return_indices=True); return P[i[0], i[1]], U
def occlusion(m, name, T, ground):
    reset(); s = bpy.context.scene; me = bpy.data.meshes.new(name); me.from_pydata(B(m['pos']).tolist(), [], m['idx'].reshape(-1, 3).tolist()); L = me.uv_layers.new(); k = np.array([l.vertex_index for l in me.loops]); L.data.foreach_set('uv', (m['uv'][k] * (1, -1) + (0, 1)).astype(np.float32).ravel()); o = bpy.data.objects.new(name, me); s.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=ground); im = bpy.data.images.new('ao', 512, 512, float_buffer=True); mt = bpy.data.materials.new('m'); mt.use_nodes = True; n = mt.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; mt.node_tree.nodes.active = n; me.materials.append(mt); s.cycles.samples = 24; s.render.bake.margin = 6; w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = ground * .12
    activate(o); bpy.ops.object.bake(type='AO'); a = np.empty(512 * 512 * 4, np.float32); im.pixels.foreach_get(a); a = nd.gaussian_filter(a.reshape(512, 512, 4)[::-1, :, 0], .7); return np.asarray(Image.fromarray(a).resize((T, T), Image.BILINEAR))
def seen(m, eyes):
    """Houses only close a view: faces that look away from every place one can stand go."""
    F = m['idx'].reshape(-1, 3); a, b, c = (m['pos'][F[:, i]] for i in range(3)); n = np.cross(b - a, c - a); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; g = (a + b + c) / 3; keep = np.zeros(len(F), bool)
    for x in (-8, 8):
        for y in (1, 9):
            for z in eyes: d = np.array((x, y, z)) - g; keep |= (n * d).sum(1) > -.03 * np.linalg.norm(d, axis=1)
    u, inv = np.unique(F[keep], return_inverse=True); return dict(pos=m['pos'][u], nrm=m['nrm'][u], uv=m['uv'][u], idx=inv.ravel())
def distant(m, lit, n):
    """Lamp seen from afar: plain balls for the globes, the ironwork thinned as one skin in one dark colour."""
    p, F = m['pos'], m['idx'].reshape(-1, 3); T = len(lit); at = np.clip((m['uv'] * T).astype(int), 0, T - 1); on = lit[at[:, 1], at[:, 0]]; g = on[F].sum(1) >= 2; q = p[np.unique(F[g])]; C = []
    while len(q) > 12:
        k = q[np.linalg.norm(q - q[np.argmax(q[:, 1])], axis=1) < .56]
        for _ in range(4): X = np.linalg.lstsq(np.column_stack([2 * k, np.ones(len(k))]), (k ** 2).sum(1), rcond=None)[0]; c = X[:3]; R = np.sqrt(max(X[3] + c @ c, 1e-6)); k = q[np.linalg.norm(q - c, axis=1) < .34]; k = k if len(k) > 5 else q[:6]
        if .18 < R < .33 and len(k) > 15: C.append((c, R)); q = q[np.linalg.norm(q - c, axis=1) > R + .1]
        else: q = np.delete(q, np.argmax(q[:, 1]), 0)
    log('  globes', len(C), [round(float(r), 2) for _, r in C]); pale = m['uv'][np.argmax(on * (nd.uniform_filter(lit.astype(np.float32), 9)[at[:, 1], at[:, 0]]))]
    def balls(k, lat, P, Q, U, J, b):
        a = np.linspace(0, 2 * np.pi, k + 1)[:-1]; L = len(lat) + 2; rows = [(0, -1)] + [(np.cos(t), np.sin(t)) for t in lat] + [(0, 1)]; s = np.array([(c * np.cos(t), y, c * np.sin(t)) for c, y in rows for t in a])
        f = [q for i in range(L - 1) for j in range(k) for q in ((i * k + j, (i + 1) * k + j, (i + 1) * k + (j + 1) % k), (i * k + j, (i + 1) * k + (j + 1) % k, i * k + (j + 1) % k))]; f = np.array([t for t in f if len({tuple(s[i].round(4)) for i in t}) == 3])
        for c, r_ in C: P.append(c + s * r_ * 1.02); Q.append(s); U.append(np.tile(pale, (len(s), 1))); J.append(f + b); b += len(s)
        return dict(pos=np.concatenate(P), nrm=np.concatenate(Q), uv=np.concatenate(U), idx=np.concatenate(J).ravel())
    iron = F[~(on[F].sum(1) >= 2)]; u, inv = np.unique(iron, return_inverse=True); close = balls(16, (-1.2, -.8, -.4, 0, .4, .8, 1.2), [p[u]], [m['nrm'][u]], [m['uv'][u]], [inv.reshape(-1, 3)], len(u)); reset(); bpy.context.scene.world = bpy.data.worlds.new('w'); top = ~g & (p[F][:, :, 1].min(1) > 3.0); me = bpy.data.meshes.new('d'); me.from_pydata(p.tolist(), [], F[top].tolist()); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); activate(o); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .012; k = o.modifiers.new('k', 'DECIMATE'); k.ratio = n / top.sum()
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.array([v.co for v in e.vertices]); N = np.array([v.normal for v in e.vertices]); I = np.array([t.vertices for t in e.loop_triangles]); dark = m['uv'][np.argmin(np.where(on, 9, np.abs(p[:, 1] - 2.2)))]; P, Q, U, J = [V], [N], [np.tile(dark, (len(V), 1))], [I]; b = len(V)
    # the standard itself: rings that follow the outline
    y_ = np.array([0, .12, .3, .75, 1.0, 1.2, 1.45, 1.75, 2.3, 2.45, 2.7, 3.15, 3.45]); rad = [min(np.percentile(np.hypot(p[k, 0], p[k, 2]), 70), .1 if h > 2.6 else 9) if (k := np.abs(p[:, 1] - h) < .09).sum() > 4 else .1 for h in y_]; t_ = np.linspace(0, 2 * np.pi, 9)[:-1]; ring = np.array([(R * np.cos(t), h, R * np.sin(t)) for h, R in zip(y_, rad) for t in t_]); f = np.array([q for i in range(len(y_) - 1) for j in range(8) for q in ((i * 8 + j, (i + 1) * 8 + j, (i + 1) * 8 + (j + 1) % 8), (i * 8 + j, (i + 1) * 8 + (j + 1) % 8, i * 8 + (j + 1) % 8))]); P.append(ring); Q.append(np.array([(np.cos(t), .15, np.sin(t)) for _ in y_ for t in t_])); U.append(np.tile(dark, (len(ring), 1))); J.append(f + b); b += len(ring)
    return close, balls(7, (-.75, 0, .75), P, Q, U, J, b)
def square(m, name):
    """Walls take the direction of their facade, read from where they stand, so moonlight does not ripple over them."""
    n, x = m['nrm'].copy(), m['pos'][:, 0]; q = n[:, 1] < .72; a = np.clip(x[q] / 3.2, -1, 1) * np.pi / 4 if name == 'corner' else np.zeros(q.sum()); n[q] = np.stack([np.sin(a), np.zeros(q.sum()), np.cos(a)], -1); return {**m, 'nrm': n}
def build(name):
    c = KIND[name]; T = c['T']; d = json.load(open(f'{GEO}/{name}.json')); near, fit = level(d['near'], c); far, _ = level(d['far'], c, fit); size = near['pos'].max(0) - near['pos'].min(0); log(name, 'W H D', size.round(2))
    im = lambda k: np.asarray(Image.open(f'{TEX}/{name}_{k}.png').convert('RGB'), np.float32) / 255
    col, nrm, mr = im('c').copy(), im('n').copy(), im('m'); pos, used = raster(near, T, 'pos'); x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; r, g, b = (col[..., i].copy() for i in range(3)); v = col.max(-1); s = (v - col.min(-1)) / np.maximum(v, 1e-3); rough, met = mr[..., 1].copy(), mr[..., 2].copy(); glow = np.zeros((T, T), np.float32)
    ao = occlusion(near, name, T, 120 if c.get('front') else 14); base = col.copy(); f1, f2 = fbm(pos, 2.3, 4, 3), fbm(pos, 21, 3, 9)
    if name == 'lamp':
        q = nd.binary_opening((v > .55) & (s < .34) & (y > 3.2), iterations=2); q = nd.binary_dilation(q, iterations=2); base = np.where(q[..., None], 0, base * (.62, .74, .66)); glow = nd.gaussian_filter(q.astype(np.float32), .7)
        rim = np.clip(.82 + .3 * (f1 - .5), 0, 1); base = np.where(q[..., None], srgb(0xffd9a6) * rim[..., None], base); rough = np.where(q, .3, np.clip(rough + .12, .32, .9)); met = np.where(q, 0, met * .6)
    if name == 'kiosk':
        x, y, z = (q * 4.3 / c['h'] for q in (x, y, z))                  # the rules below were read off at 4.3 m
        rad = np.hypot(x, z); rack = (y > .75) & (y < 2.52) & (rad < 1.36) & ~((g > r * 1.12) & (v < .42) & (s > .2)); paper = rack & (v > .13)
        # covers that look like well-known magazines: yellow frames turn blue green, one masthead is painted over
        yel = rack & (r > .5) & (g > r * .62) & (b < g * .55); base[yel] = np.stack([b[yel] * .9 + .05, g[yel] * .72, r[yel] * .62], -1)
        q = rack & (np.abs(z) > .9) & (np.sign(z) * x > -.02) & (np.sign(z) * x < .32) & (y > 2.2) & (y < 2.36); base[q] = srgb(0xd9cdb4); nrm[q] = (.5, .5, 1)
        base[paper] = nd.gaussian_filter(base, (1.1, 1.1, 0))[paper]; glow = nd.gaussian_filter(np.where(paper, .13 + .15 * smooth(1.2, 2.4, y), .0).astype(np.float32), 1); oval = (y > 2.95) & (y < 3.5) & (v > .74) & (s < .12); glow[oval] = .5; base[oval] = srgb(0xffd9a6) * .8
        grn = (g >= r) & (s > .15) & ~rack; base[grn] = base[grn] * (.62, .78, .7); rough = np.clip(rough, .34, .92); met *= .7
    if c.get('front'):
        raw, _ = raster(near, T, 'raw')
        roof = (b > r * 1.12) & (y > c['h'] * .55); lum = (r * .3 + g * .5 + b * .2)[..., None]; base = np.where(roof[..., None], lum * (.62, .68, .76), base * (.72, .60, .46)); wall = {'+x': (raw[..., 0], -raw[..., 2]), '+z': (raw[..., 2], raw[..., 0])}
        rnd = np.random.default_rng(7 if name == 'block' else 12)
        for side, cs, hw, rs, hh in HOME[name]:
            dep, along = wall[side]
            for cu in cs:
                for rv in rs:
                    on = rnd.random() < .42; tone = (srgb(0xffb668), srgb(0xffcf92), srgb(0xff9a4a))[rnd.integers(3)]; q = (np.abs(along - cu) < hw) & (np.abs(raw[..., 1] - rv) < hh) & used & (dep > .1)
                    if q.sum() < 6: continue
                    skin = np.percentile(dep[q], 50 if name == 'block' else 78); q &= (dep < skin + .012) & (v < (.68 if name == 'block' else .8))
                    if on: base[q] = tone * (.5 + .5 * np.clip(1 - v[q] * 1.1, 0, 1))[:, None]; glow[q] = .30
        shop = (y < c['h'] * .19) & (r > b * 1.7) & (r > .18) & (g > r * .28) & (s > .4); base[shop] = np.clip((base[shop] * .7 + lum[shop] * srgb(0xffc080) * .5) * 1.6, 0, 1); glow[shop] = .13; log('  lit texels', int((glow > 0).sum()))
        rough = np.clip(rough, .55, 1); met *= 0; nrm[:] = (.5, .5, 1)
    base *= (1 - .16 * f1 - .05 * f2)[..., None] if not c.get('front') else (1 - .22 * smooth(.45, .8, noise3(pos * (1, .12, 1), 1.3, 5)))[..., None]
    dust = np.clip(1 - y / .5, 0, 1) * (.35 + .6 * f1) * .6 * (not c.get('front')); base = base * (1 - dust[..., None]) + srgb(0x3d382f) * dust[..., None]; rough = np.clip(rough + dust * .4, .05, 1); base *= np.where(glow > .05, 1, np.clip(.35 + .75 * ao, 0, 1))[..., None]
    if c.get('front'): near, far = square(seen(near, c['eyes']), name), square(seen(far, c['eyes']), name); log('  faces kept', len(near['idx']) // 3, len(far['idx']) // 3)
    if name == 'lamp': near, far = distant(near, glow > .5, 460); log('  far', len(far['idx']) // 3)
    return dict(near=near, far=far, col=np.clip(base, 0, 1), alpha=np.clip(glow, 0, 1), orm=np.stack([np.clip(.1 + ao, .1, 1), rough, met], -1).astype(np.float32), nrm=nrm, size=size)
def shots(name, r):
    W, H, D = r['size']; mp = (np.clip(np.concatenate([r['col'] * (1 + 2 * r['alpha'][..., None]), np.zeros_like(r['alpha'])[..., None]], -1), 0, 1), r['orm'], r['nrm'])
    if KIND[name].get('front'): V = [('a', (0, 1.7, 45), (0, H * .5, 0), 45)]
    else: V = [('a', (.3, 1.7, H * 1.25), (0, H * .5, 0), 35), ('b', (H * .9, 1.7, -H * .8), (0, H * .5, 0), 35)]
    for t, e, a, l in V: preview(f'{WORK}/{name}_{t}.png', r['near' if t == 'a' else 'far'], mp, e, a, res=(800, 900), lens=l)
if ONLY:
    for n in ONLY: r = build(n); shots(n, r)
    sys.exit()
M, SZ = {}, {}
for sheet_, names, K in (('kiosk', ['kiosk'], 1), ('street', ['lamp', 'corner', 'block'], 2)):
    N = 2048; C, A, O, Q = np.zeros((N, N, 3), np.float32), np.zeros((N, N), np.float32), np.zeros((N, N, 3), np.float32), np.full((N, N, 3), (.5, .5, 1), np.float32); T = N // K
    for i, n in enumerate(names):
        r = build(n); u, w = i % K, i // K; q = np.s_[w * T:(w + 1) * T, u * T:(u + 1) * T]; C[q], A[q], O[q], Q[q] = r['col'], r['alpha'], r['orm'], r['nrm']; SZ[n] = [round(float(e), 3) for e in r['size']]
        for l, t in ((('far', n),) if n in ('block', 'corner') else (('near', n), ('far', n + '_far'))): m = r[l]; m['uv'] = (np.clip(m['uv'], .001, .999) + (u, w)) / K; M[t] = m
    for t, k in (('', 1), ('_s', 2)): save(f'{OUT}/{sheet_}{t}_c.webp', C, 2048 // k, 80, A); save(f'{OUT}/{sheet_}{t}_n.webp', Q, 1024 // k, 78); save(f'{OUT}/{sheet_}{t}_m.webp', O, 1024 // k, 78)
write(f'{OUT}/furniture.bin', M, {'size': SZ})
