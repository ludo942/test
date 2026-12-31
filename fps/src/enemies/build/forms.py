"""Parametric forms. Every form can be evaluated dense (hi) for baking and sparse (lo) for the game mesh."""
from common import *
from mathutils.bvhtree import BVHTree
def recalc(o, doubles=1e-5):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=doubles); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
def sharpen(o, deg=40):
    activate(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg)); return o
def grid(fn, nu, nv, cu=False, cv=False):
    u = np.linspace(0, 1, nu + 1)[:nu if cu else nu + 1]; v = np.linspace(0, 1, nv + 1)[:nv if cv else nv + 1]; U, V = np.meshgrid(u, v, indexing='ij'); P = fn(U.ravel(), V.ravel()); a, b = len(u), len(v); F = []
    for i in range(nu):
        for j in range(nv): i1, j1 = (i + 1) % a, (j + 1) % b; F.append((i * b + j, i1 * b + j, i1 * b + j1, i * b + j1))
    return P, F
def _ticks(h, r, n, k): e = [math.cos(math.pi / 2 * i / k) for i in range(k)] if k > 1 else [1]; return np.array([-(h - r + r * x) for x in e] + list(np.linspace(-(h - r), h - r, n + 1)) + [h - r + r * x for x in e[::-1]])
def softbox(size, r=.006, n=(1, 1, 1), k=1, deform=None, height=None, name='sb'):
    """Rounded box centred on the origin; deform(P)->P bends it, height(P,N)->mm displaces it."""
    H = np.array(size) / 2; r = min(r, H.min() * .98); t = [_ticks(H[a], r, n[a], k) for a in range(3)]; PP, FF, c = [], [], 0
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            B, D = np.meshgrid(t[b], t[d], indexing='ij'); P = np.zeros((B.size, 3)); P[:, a] = s * H[a]; P[:, b] = B.ravel(); P[:, d] = D.ravel(); q = np.clip(P, -(H - r), H - r); v = P - q; P = q + v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-12) * r
            nb, nd = len(t[b]), len(t[d]); PP.append(P); FF += [(c + i * nd + j, c + (i + 1) * nd + j, c + (i + 1) * nd + j + 1, c + i * nd + j + 1) for i in range(nb - 1) for j in range(nd - 1)]; c += len(P)
    o = recalc(obj(name, np.concatenate(PP), FF))
    P = co(o).astype(float)
    if height is not None: N = normals(o); P = P + N * np.asarray(height(P, N))[:, None]
    if deform is not None: P = deform(P)
    setco(o, P); return o
def extrude(pts, width, bevel=.0015, segs=3, name='ex', axis='x', taper=None):
    """Closed polygon in (y,z) extruded symmetrically along x."""
    bm = bmesh.new(); vs = [bm.verts.new((-width / 2, p[0], p[1])) for p in pts]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(width, 0, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if segs and bevel: mod(o, 'BEVEL', width=bevel, segments=segs, limit_method='ANGLE', angle_limit=math.radians(28)); freeze(o)
    me = o.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return sharpen(o)
def cut(o, cutters, op='DIFFERENCE'):
    for c in cutters: mod(o, 'BOOLEAN', operation=op, object=c, solver='EXACT')
    freeze(o)
    for c in cutters: bpy.data.objects.remove(c)
    return sharpen(o)
def box(size, loc=(0, 0, 0), bevel=.001, segs=2, rot=None, name='bx'):
    h = np.array(size) / 2; o = extrude([(-h[1], -h[2]), (h[1], -h[2]), (h[1], h[2]), (-h[1], h[2])], size[0], min(bevel, h.min() * .6), segs, name)
    return place(o, loc, rot)
def place(o, loc=(0, 0, 0), rot=None):
    P = co(o).astype(float)
    if rot is not None: P = P @ np.array(Euler([math.radians(a) for a in rot]).to_matrix()).T
    setco(o, P + np.array(loc)); return o
def lathe(prof, segs=24, loc=(0, 0, 0), axis='y', name='lt', sharp=40):
    """prof: (distance along axis, radius) pairs. Axis y points backwards along the weapon."""
    pr = np.array(prof, float); n = len(pr); a = np.arange(segs) / segs * 2 * np.pi; P = np.zeros((n * segs, 3))
    for i in range(n): P[i * segs:(i + 1) * segs] = np.stack([pr[i, 1] * np.cos(a), np.full(segs, pr[i, 0]), pr[i, 1] * np.sin(a)], 1)
    F = [(i * segs + j, i * segs + (j + 1) % segs, (i + 1) * segs + (j + 1) % segs, (i + 1) * segs + j) for i in range(n - 1) for j in range(segs)] + [tuple(range(segs)), tuple(range((n - 1) * segs, n * segs))]
    if axis == 'z': P = P[:, [0, 2, 1]]
    if axis == 'x': P = P[:, [1, 0, 2]]
    o = recalc(obj(name, P + np.array(loc), F)); return sharpen(o, sharp)
def spline(pts, n, closed=False):
    p = np.array(pts, float); m = len(p)
    if m == 2: return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n + 1)[:, None]
    g = lambda i: p[i % m] if closed else (2 * p[0] - p[1] if i < 0 else 2 * p[-1] - p[-2] if i >= m else p[i]); T = np.linspace(0, m if closed else m - 1, n + 1)[:n if closed else n + 1]; R = []
    for t in T:
        i = min(int(t), (m if closed else m - 1) - 1); f = t - i; a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); R.append(.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(R)
def tangents(p, closed): t = (np.roll(p, -1, 0) - np.roll(p, 1, 0)) if closed else np.gradient(p, axis=0); return t / (np.linalg.norm(t, axis=1, keepdims=True) + 1e-12)
def tube(pts, r, n=16, segs=8, closed=False, name='tb', radii=None):
    p = spline(pts, n, closed); t = tangents(p, closed); up = np.array([0, 0, 1.]) if abs(t[0][2]) < .9 else np.array([1., 0, 0]); x = np.cross(t[0], up); x /= np.linalg.norm(x); X = []
    for i in range(len(p)): x = x - t[i] * (x @ t[i]); x /= np.linalg.norm(x); X.append(x)
    X = np.array(X); Y = np.cross(t, X); a = np.arange(segs) / segs * 2 * np.pi; rr = np.full(len(p), r) if radii is None else np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(radii)), radii)
    P = (p[:, None] + (X[:, None] * np.cos(a)[None, :, None] + Y[:, None] * np.sin(a)[None, :, None]) * rr[:, None, None]).reshape(-1, 3); m = len(p); F = [(i * segs + j, i * segs + (j + 1) % segs, ((i + 1) % m) * segs + (j + 1) % segs, ((i + 1) % m) * segs + j) for i in range(m if closed else m - 1) for j in range(segs)]
    if not closed: F += [tuple(range(segs)), tuple(range((m - 1) * segs, m * segs))]
    return recalc(obj(name, P, F))
def ribbon(p, nrm, width, thick, closed=False, name='rb', k=1, ridges=0):
    """Webbing strap: path p (N,3), outward normals nrm. The cross-section is a rounded rectangle."""
    p, nrm = np.array(p, float), np.array(nrm, float); t = tangents(p, closed); s = np.cross(nrm, t); s /= np.linalg.norm(s, axis=1, keepdims=True); nn = np.cross(t, s); w, h = width / 2, thick
    prof = [(-w, 0), (-w, h * .7), (-w + h * .4, h), *[(x * w, h * (1 + .22 * (i % 2))) for i, x in enumerate(np.linspace(-.8, .8, ridges))], (w - h * .4, h), (w, h * .7), (w, 0)] if k > 1 else [(-w, 0), (-w, h), (w, h), (w, 0)]
    m = len(prof); P = np.concatenate([p + s * a + nn * b for a, b in prof]).reshape(m, len(p), 3).transpose(1, 0, 2).reshape(-1, 3); L = len(p)
    F = [(i * m + j, i * m + (j + 1) % m, ((i + 1) % L) * m + (j + 1) % m, ((i + 1) % L) * m + j) for i in range(L if closed else L - 1) for j in range(m)]
    if not closed: F += [tuple(range(m)), tuple(range((L - 1) * m, L * m))]
    o = recalc(obj(name, P, F)); return sharpen(o, 50)
class Surf:
    """Snaps points onto a set of objects."""
    def __init__(s, objs):
        P, F, c = [], [], 0
        for o in objs: a = co(o); P += [Vector(map(float, x)) for x in a]; F += [[c + v for v in p.vertices] for p in o.data.polygons]; c += len(a)
        s.t = BVHTree.FromPolygons(P, F)
    def ray(s, o, d, far=1.): h = s.t.ray_cast(Vector(o), Vector(d).normalized(), far); return (np.array(h[0]), np.array(h[1])) if h[0] is not None else (None, None)
    def near(s, p): h = s.t.find_nearest(Vector(p)); return np.array(h[0]), np.array(h[1])
    def loop(s, c, axis, R=.2, n=48, smooth=2, off=.001, hull=True, ref=None):
        """Closed path round a limb: rays cast inwards from a circle, then a taut upper envelope so straps bridge folds."""
        c = np.array(c, float); ax = np.array(axis, float); ax /= np.linalg.norm(ax); x = np.cross(ax, [0, 1, 0] if ref is None else ref); x /= np.linalg.norm(x); y = np.cross(ax, x); r = []; dirs = []
        for i in range(n):
            a = 2 * math.pi * i / n; d = x * math.cos(a) + y * math.sin(a); h, _ = s.ray(c + d * R, -d, R); r.append(np.linalg.norm(h - c) if h is not None else np.nan); dirs.append(d)
        r = np.array(r); ok = ~np.isnan(r); r = np.interp(np.arange(n), np.arange(n)[ok], r[ok]); dirs = np.array(dirs)
        if hull:
            P = np.stack([r * np.cos(2 * np.pi * np.arange(n) / n), r * np.sin(2 * np.pi * np.arange(n) / n)], 1); from scipy.spatial import ConvexHull; hv = P[ConvexHull(P).vertices]
            e = np.roll(hv, -1, 0) - hv; cr = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
            for i in range(n):
                d = np.array([math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)]); D = cr(d, e); D = np.where(abs(D) < 1e-9, 1e-9, D); t = cr(hv, e) / D; u = cr(hv, d) / D; m = (t > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
                if m.any(): r[i] = t[m].max()
        for _ in range(smooth): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
        return c + dirs * (r + off)[:, None], dirs
def fbm(P, s, oct=4, seed=0): return np.array([noise.fractal(Vector(p * s) + Vector((seed * 7.3, seed * 3.1, seed)), 1, 2.0, oct) for p in P])
