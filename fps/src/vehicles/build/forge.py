"""Shared helpers: parts are built twice (dense and light), the dense ones are baked onto the light ones and one atlas is painted from the baked maps.
Game space throughout: Y up, front -Z, metres. Blender gets (-x, z, y)."""
import bpy, bmesh, gzip, json, math, os, struct, time
import numpy as np
WORK = os.environ.get('WORK_DIR', '/tmp/blacktide-forge'); os.makedirs(WORK, exist_ok=True); T0 = time.time()
def log(*a): print(f'[{time.time() - T0:6.1f}]', *a, flush=True)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = False; return s
B = lambda p: np.stack([-p[..., 0], p[..., 2], p[..., 1]], -1); G = lambda p: np.stack([-p[..., 0], p[..., 2], p[..., 1]], -1)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def noise3(p, f, seed=0):
    """Value noise, 0..1."""
    q = np.asarray(p, float) * f + seed * 17.13; i = np.floor(q).astype(np.int64); u = q - i; u = u * u * (3 - 2 * u); out = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); k = i + o; h = (k[..., 0] * 73856093) ^ (k[..., 1] * 19349663) ^ (k[..., 2] * 83492791); h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff
        w = np.prod(np.where(o, u, 1 - u), -1); out = out + w * ((h ^ (h >> 16)) % 65536 / 65535)
    return out
def fbm(p, f, n=4, seed=0): return sum(noise3(p, f * 2 ** k, seed + k) * .5 ** (k + 1) for k in range(n)) / (1 - .5 ** n)

class Mesh:
    """Triangles with optional corner uv."""
    def __init__(s, V, F, uv=None): s.V = np.asarray(V, float).reshape(-1, 3); s.F = np.asarray(F, int).reshape(-1, 3); s.uv = uv
    def __add__(a, b): return Mesh(np.concatenate([a.V, b.V]), np.concatenate([a.F, b.F + len(a.V)]), np.concatenate([a.uv, b.uv]) if a.uv is not None and b.uv is not None else None)
    def move(s, p=(0, 0, 0), r=(0, 0, 0), k=1): return Mesh(s.V * k @ rot(*r).T + np.asarray(p, float), s.F, s.uv)
    def flip(s): return Mesh(s.V, s.F[:, ::-1], None if s.uv is None else s.uv[:, ::-1])
    def mirror(s): return Mesh(s.V * (-1, 1, 1), s.F[:, ::-1], None if s.uv is None else s.uv[:, ::-1])
def rot(x, y, z):
    c, s = np.cos, np.sin; X = np.array([[1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)]]); Y = np.array([[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]); Z = np.array([[c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]]); return Y @ X @ Z
def grid(P, wrap=False, uv=None):
    """P[i, j, 3] to triangles; outward side follows i x j."""
    n, m = P.shape[:2]; i, j = np.meshgrid(np.arange(n if wrap else n - 1), np.arange(m - 1), indexing='ij'); a = i * m + j; b = (i + 1) % n * m + j; F = np.concatenate([np.stack([a, b, b + 1], -1).reshape(-1, 3), np.stack([a, b + 1, a + 1], -1).reshape(-1, 3)]); return Mesh(P.reshape(-1, 3), F, None if uv is None else uv.reshape(-1, 2)[F])
def box(size, p=(0, 0, 0), r=(0, 0, 0), bevel=.004, seg=0, taper=None):
    """Centre p. seg 0: sharp and light; more: rounded."""
    w, h, d = np.asarray(size, float) / 2
    if not seg:
        V = np.array([[x, y, z] for x in (-w, w) for y in (-h, h) for z in (-d, d)]); Q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        V8 = np.concatenate([V[list(q)] for q in Q]); F = np.concatenate([[(k * 4, k * 4 + 1, k * 4 + 2), (k * 4, k * 4 + 2, k * 4 + 3)] for k in range(6)]); m = Mesh(V8, F)
    else:
        c = min(bevel, w * .95, h * .95, d * .95); n = seg * 2 + 2; parts = []; tt = np.linspace(-1, 1, 2 * (seg + 1) + 1); core = np.array([w - c, h - c, d - c]); s = np.unique(np.concatenate([-1 + (np.arange(seg + 1)) / (seg + 1) * .5, [-.5, .5], .5 + (np.arange(seg + 1) + 1) / (seg + 1) * .5]))
        for ax in range(3):
            for sg in (-1, 1):
                u, v = np.meshgrid(s, s, indexing='ij'); q = np.zeros(u.shape + (3,)); e = np.zeros_like(q); a, b = (ax + 1) % 3, (ax + 2) % 3
                for k, t in ((a, u), (b, v)): q[..., k] = np.clip(t * 2, -1, 1) * core[k]; e[..., k] = np.sign(t) * np.maximum(0, np.abs(t) - .5) * 2
                q[..., ax] = sg * core[ax]; e[..., ax] = sg; e /= np.linalg.norm(e, axis=-1, keepdims=True); g = grid(q + e * c); parts.append(g if sg > 0 else g.flip())
        m = parts[0]
        for g in parts[1:]: m = m + g
    if taper is not None: t = (m.V[:, 1] / h + 1) / 2; m.V[:, 0] *= 1 + (taper[0] - 1) * t; m.V[:, 2] *= 1 + (taper[1] - 1) * t
    return m.move(p, r)
def lathe(prof, n=24, p=(0, 0, 0), r=(0, 0, 0), sweep=2 * np.pi, start=0):
    """Profile of (radius, y) from bottom to top on the outside."""
    a = start + np.linspace(0, sweep, n + 1); a = a[:-1] if sweep > 6.28 else a; q = np.asarray(prof, float); P = np.stack([np.cos(a)[:, None] * q[:, 0], np.broadcast_to(q[:, 1], (len(a), len(q))), -np.sin(a)[:, None] * q[:, 0]], -1); return grid(P, sweep > 6.28).move(p, r)
def cyl(rad, h, n=16, p=(0, 0, 0), r=(0, 0, 0), r2=None, c=0, k=1):
    r2 = rad if r2 is None else r2
    if c: A = [(0, -h / 2), (rad - c, -h / 2)] + [(rad - c + c * math.sin(t), -h / 2 + c - c * math.cos(t)) for t in np.linspace(0, 1.5708, k + 2)[1:]] + [(r2 - c + c * math.cos(t), h / 2 - c + c * math.sin(t)) for t in np.linspace(0, 1.5708, k + 2)] + [(0, h / 2)]
    else: A = [(0, -h / 2), (rad, -h / 2), (rad, -h / 2), (r2, h / 2), (r2, h / 2), (0, h / 2)]
    return lathe(A, n, p, r)
def spline(pts, n):
    p = np.asarray(pts, float); t = np.linspace(0, len(p) - 1, n); i = np.clip(t.astype(int), 0, len(p) - 2); u = (t - i)[:, None]; g = lambda k: p[np.clip(i + k, 0, len(p) - 1)]; a, b, c, d = g(-1), g(0), g(1), g(2); return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
def tube(pts, rad, n=24, k=8, curve=True, caps=True, flat=1, up=None):
    """Swept circle; rad may vary along the way; flat squashes it across `up`."""
    P = spline(pts, n) if curve else np.asarray(pts, float); n = len(P); R = np.broadcast_to(np.asarray(rad, float) if np.ndim(rad) == 0 else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(rad)), rad), (n,)); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    N = np.zeros_like(P); u = np.asarray(up if up is not None else ((0, 1, 0) if abs(T[0][1]) < .9 else (1, 0, 0)), float)
    for i in range(n): u = u - T[i] * u.dot(T[i]); u /= np.linalg.norm(u) + 1e-12; N[i] = u
    X = np.cross(T, N); a = np.arange(k) / k * 2 * np.pi; Q = P[None] + (np.cos(a)[:, None, None] * X[None] + np.sin(a)[:, None, None] * N[None] * flat) * R[None, :, None]; m = grid(Q, True).flip()
    if caps:
        for e, s in ((0, 1), (n - 1, -1)): c = len(m.V); V = np.concatenate([m.V, P[e][None]]); r = np.arange(k); F = np.stack([np.full(k, c), r * n + e, (r + 1) % k * n + e], -1); m = Mesh(V, np.concatenate([m.F, F[:, ::s]]))
    return m
def slab(poly, h, p=(0, 0, 0), r=(0, 0, 0)):
    """Closed outline in x, z (counter-clockwise seen from above) raised along y."""
    q = np.asarray(poly, float); n = len(q); me = bmesh.new(); vs = [me.verts.new((x, z, 0)) for x, z in q]; f = me.faces.new(vs); bmesh.ops.triangulate(me, faces=[f]); me.verts.index_update(); T = np.array([[v.index for v in f.verts] for f in me.faces]); me.free()
    a = np.cross(np.append(q[T[0][1]] - q[T[0][0]], 0), np.append(q[T[0][2]] - q[T[0][0]], 0))[2]; T = T if a < 0 else T[:, ::-1]; X = lambda y: np.stack([q[:, 0], np.full(n, y), q[:, 1]], -1); i = np.arange(n); j = (i + 1) % n
    area = np.sum(q[:, 0] * q[j, 1] - q[j, 0] * q[:, 1]); S = np.concatenate([np.stack([i, j, j + n], -1), np.stack([i, j + n, i + n], -1)]); S = S if area < 0 else S[:, ::-1]
    return Mesh(np.concatenate([X(h), X(0), X(0), X(h)]), np.concatenate([T, T[:, ::-1] + n, S + 2 * n])).move(p, r)
def clip(m, f, keep_uv=True):
    """Cuts away where the vertex value f is negative, along the exact zero line. Returns the mesh and its new border edges."""
    V, F, uv = m.V, m.F, m.uv; s = f >= 0; k = s[F].sum(1); out = [F[k == 3]]; ouv = [uv[k == 3]] if uv is not None else None; new = []; cache = {}; Vn = []; edge = []
    def cross(a, b):
        key = (min(a, b), max(a, b))
        if key not in cache: t = f[a] / (f[a] - f[b]); cache[key] = len(V) + len(Vn); Vn.append(V[a] + (V[b] - V[a]) * t)
        return cache[key]
    fs, us = [], []
    for t in np.nonzero((k == 1) | (k == 2))[0]:
        T = list(F[t]); U = uv[t] if uv is not None else np.zeros((3, 2)); one = k[t] == 1; i = next(i for i in range(3) if s[T[i]] == one); a, b, c = T[i], T[(i + 1) % 3], T[(i + 2) % 3]; ua, ub, uc = U[i], U[(i + 1) % 3], U[(i + 2) % 3]
        p, q = cross(a, b), cross(a, c); up = ua + (ub - ua) * f[a] / (f[a] - f[b]); uq = ua + (uc - ua) * f[a] / (f[a] - f[c])
        if one: fs.append((a, p, q)); us.append((ua, up, uq)); edge.append((p, q))
        else: fs += [(p, b, c), (p, c, q)]; us += [(up, ub, uc), (up, uc, uq)]; edge.append((q, p))
    V2 = np.concatenate([V, np.array(Vn).reshape(-1, 3)]); F2 = np.concatenate([out[0], np.array(fs, int).reshape(-1, 3)]); r = Mesh(V2, F2, np.concatenate([ouv[0], np.array(us).reshape(-1, 3, 2)]) if uv is not None else None); return r, np.array(edge, int).reshape(-1, 2)
def tidy(m):
    used = np.unique(m.F); r = np.full(len(m.V), -1); r[used] = np.arange(len(used)); return Mesh(m.V[used], r[m.F], m.uv)
def normals(m):
    n = np.cross(m.V[m.F[:, 1]] - m.V[m.F[:, 0]], m.V[m.F[:, 2]] - m.V[m.F[:, 0]]); N = np.zeros_like(m.V)
    for i in range(3): np.add.at(N, m.F[:, i], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def flange(m, edges, depth, way=None):
    """Turns the sheet metal in along a cut."""
    N = normals(m) if way is None else np.broadcast_to(np.asarray(way, float), m.V.shape); a, b = edges[:, 0], edges[:, 1]; n = len(a); V = np.concatenate([m.V[a], m.V[b], m.V[a] - N[a] * depth, m.V[b] - N[b] * depth]); i = np.arange(n); return Mesh(V, np.concatenate([np.stack([i + n, i, i + 2 * n], -1), np.stack([i + n, i + 2 * n, i + 3 * n], -1)]))

# ---- Blender side
def obj(name, m, sharp=40, weld=True):
    me = bpy.data.meshes.new(name); me.from_pydata(B(m.V).tolist(), [], m.F[:, ::1].tolist()); me.update()
    if m.uv is not None: l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', m.uv.reshape(-1).astype(np.float32))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(me)
    if weld: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(sharp): e.smooth = False
    bm.to_mesh(me); bm.free(); return o
def activate(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def freeze(o): dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def reduce(o, n):
    k = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if k > n: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n / k; m.use_collapse_triangulate = True; freeze(o)
    return o
def resharp(o, sharp=40):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(sharp))
    bm.to_mesh(o.data); bm.free()

class Forge:
    """Collects parts, bakes, paints, writes."""
    def __init__(s): reset(); s.parts = []; s.mats = []; s.tag = 0
    # hi, lo: Mesh. mat: name. mirror: the same part on the other side shares its texels. dens: share of texels. n: triangles of the light one. near: left out of the far level.
    def add(s, mat, hi, lo=None, mirror=False, dens=1, n=None, near=False, sharp=40):
        if mat not in s.mats: s.mats.append(mat)
        lo = lo if lo is not None else hi; s.parts.append(dict(mat=mat, hi=tidy(hi), lo=tidy(lo), mirror=mirror, dens=dens, n=n, near=near, tag=s.tag, sharp=sharp)); return s.parts[-1]
    def bake(s, tex=1024, ss=2, ao=.6, samples=48, margin=.0035, angle=60):
        sc = bpy.context.scene; los, his, pid = [], [], []
        for i, p in enumerate(s.parts):
            o = obj(f'lo{i}', p['lo'], p['sharp']); 
            if p['n']: reduce(o, p['n']); resharp(o, p['sharp'])
            given = len(o.data.uv_layers) > 0
            if not given: o.data.uv_layers.new(name='uv'); activate(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
            # texel density: uv area made proportional to the real one
            me = o.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); a3 = sum(f.area for f in me.polygons); a2 = 0
            for f in me.polygons: q = uv[f.loop_start:f.loop_start + f.loop_total]; r = np.roll(q, -1, 0); a2 += abs(np.sum(q[:, 0] * r[:, 1] - r[:, 0] * q[:, 1])) / 2
            uv *= math.sqrt(a3 / max(a2, 1e-12)) * p['dens']; me.uv_layers[0].data.foreach_set('uv', uv.ravel()); los.append(o); h = obj(f'hi{i}', p['hi'], p['sharp']); his.append(h)
        s.asm = []                                       # assembled copy for occlusion, both sides present
        for p, o, h in zip(s.parts, los, his):
            for src, extra in ((o, False), (h, True)): pass
        hold = []
        for p, h in zip(s.parts, his):
            c = h.copy(); c.data = h.data.copy(); sc.collection.objects.link(c); hold.append(c)
            if p['mirror']: c = h.copy(); c.data = h.data.copy(); c.scale = (-1, 1, 1); sc.collection.objects.link(c); hold.append(c)
        for i, (p, o, h) in enumerate(zip(s.parts, los, his)):
            d = np.array([(i % 12) * 7., (i // 12) * 9., 0], np.float32)
            for x in (o, h):
                n = len(x.data.vertices); co = np.empty(n * 3, np.float32); x.data.vertices.foreach_get('co', co); a = x.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', co); a = x.data.attributes.new('part', 'INT', 'POINT'); a.data.foreach_set('value', np.full(n, i, np.int32)); x.data.vertices.foreach_set('co', (co.reshape(-1, 3) + d).ravel()); x.data.update()
        def join(L, name):
            bpy.ops.object.select_all(action='DESELECT')
            for o in L: o.select_set(True)
            bpy.context.view_layer.objects.active = L[0]
            if len(L) > 1: bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active; o.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
        lo = join(los, 'light'); hi = join(his, 'dense'); hold = join(hold, 'whole'); log('parts', len(s.parts), 'light', sum(len(f.vertices) - 2 for f in lo.data.polygons), 'dense', len(hi.data.polygons))
        activate(lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB' if len(s.parts) > 400 else 'CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
        mt = bpy.data.materials.new('dense'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'rest'; pa = nt.nodes.new('ShaderNodeAttribute'); pa.attribute_name = 'part'; nt.links.new(em.outputs[0], out.inputs[0])
        for o in (hi, hold): o.data.materials.clear(); o.data.materials.append(mt)
        lm = bpy.data.materials.new('light'); lm.use_nodes = True; tn = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = tn; lo.data.materials.clear(); lo.data.materials.append(lm); sc.render.bake.margin_type = 'EXTEND'; sc.world = sc.world or bpy.data.worlds.new('w'); R = {}; hold.hide_render = True
        def run(name, type, size, spp, src=None, sel=True):
            im = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; tn.image = im; sc.cycles.samples = spp; sc.render.bake.margin = 10 * size // tex
            if src: nt.links.new(src, em.inputs['Color'])
            bpy.ops.object.select_all(action='DESELECT')
            if sel: hi.select_set(True)
            lo.select_set(True); bpy.context.view_layer.objects.active = lo; bpy.ops.object.bake(type=type, use_selected_to_active=sel, cage_extrusion=.02, max_ray_distance=.05, normal_space='TANGENT', target='IMAGE_TEXTURES'); a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); log('baked', name); return a.reshape(size, size, 4)[..., :3].copy()
        S = tex * ss; s.tex, s.ss = tex, ss; R['pos'] = G(run('pos', 'EMIT', S, 1, at.outputs['Vector'])); R['part'] = np.round(run('part', 'EMIT', S, 1, pa.outputs['Fac'])[..., 0]).astype(int); R['nrm'] = run('nrm', 'NORMAL', S, 1)
        sc.world.light_settings.distance = .03; R['cav'] = run('cav', 'AO', tex, 24)[..., 0]
        # occlusion on the assembled thing: the light mesh is put back together, hidden shell removed
        n = len(lo.data.vertices); r = np.empty(n * 3, np.float32); lo.data.attributes['rest'].data.foreach_get('vector', r); off = np.empty(n * 3, np.float32); lo.data.vertices.foreach_get('co', off); lo.data.vertices.foreach_set('co', r); lo.data.update(); hi.hide_render = True; hold.hide_render = False; sc.world.light_settings.distance = ao
        bpy.ops.object.select_all(action='DESELECT'); hi_keep = hi; hi = hold; R['ao'] = run('ao', 'AO', tex, samples)[..., 0]; hold.hide_render = True
        s.lo, s.R = lo, R; s.cover = float((R['part'] >= 0).mean()); return s
    def maps(s):
        """Full-size arrays for painting: position, part number, material name mask, cavity, occlusion."""
        up = lambda a: np.kron(a, np.ones((s.ss, s.ss), np.float32)); return s.R['pos'], s.R['part'], up(s.R['cav']), up(s.R['ao'])
    def mask(s, *names): return np.isin(s.R['part'], [i for i, p in enumerate(s.parts) if p['mat'] in names])
    def mesh(s, ratio=1, skip=False, tag=None):
        """Vertex-split arrays in game space, mirrored parts doubled."""
        o = s.lo.copy(); o.data = s.lo.data.copy(); bpy.context.scene.collection.objects.link(o)
        if skip or tag is not None: q = np.empty(len(o.data.vertices), np.int32); o.data.attributes['part'].data.foreach_get('value', q); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(np.isin(q, [i for i, p in enumerate(s.parts) if skip and p['near'] or tag is not None and p['tag'] != tag]))[0]], context='VERTS'); bm.to_mesh(o.data); bm.free()
        if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; freeze(o); resharp(o, 50)
        o.modifiers.new('t', 'TRIANGULATE'); freeze(o); me = o.data; n = len(me.loops); g = lambda c, k, at, t=np.float32: (lambda a: (c.foreach_get(at, a), a.reshape(-1, k) if k > 1 else a)[1])(np.empty(n * k, t)); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); part = np.empty(len(me.vertices), np.int32); me.attributes['part'].data.foreach_get('value', part)
        vi = g(me.loops, 1, 'vertex_index', np.int32); nn = np.empty(n * 3, np.float32); me.corner_normals.foreach_get('vector', nn); P = G(co.reshape(-1, 3))[vi]; N = G(nn.reshape(-1, 3)); U = g(me.uv_layers[0].data, 2, 'uv'); part = part[vi]; bpy.data.objects.remove(o)
        mir = np.isin(part, [i for i, p in enumerate(s.parts) if p['mirror']]).reshape(-1, 3)[:, 0]; f = np.repeat(mir, 3); k = np.arange(n).reshape(-1, 3)[mir][:, ::-1].ravel(); P = np.concatenate([P, P[k] * (-1, 1, 1)]); N = np.concatenate([N, N[k] * (-1, 1, 1)]); U = np.concatenate([U, U[k]]); part = np.concatenate([part, part[k]])
        key = np.concatenate([np.round(P * 20000), np.round(N * 60), np.round(U * 16384), part[:, None]], 1).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return dict(pos=P[first], nrm=N[first], uv=U[first], part=part[first], idx=inv.ravel())
def pad(b): return b + b'\0' * (-len(b) % 4)
def write(path, meshes, meta=None):
    """One binary, gzipped: header length, JSON header, then per mesh u16 positions in its box, i8 normals, u16 uv, u16 indices."""
    H, D = {'meshes': {}, **(meta or {})}, b''
    for k, m in meshes.items():
        p = m['pos']; lo, hi = p.min(0), p.max(0); e = {'v': len(p), 'i': len(m['idx']), 'lo': lo.round(5).tolist(), 'hi': hi.round(5).tolist(), 'o': len(D)}
        D += pad(((p - lo) / np.maximum(hi - lo, 1e-9) * 65535).round().astype('<u2').tobytes()) + pad(np.column_stack([np.clip(m['nrm'] * 127, -127, 127).round(), np.zeros(len(p))]).astype('i1').tobytes()) + pad(np.clip(np.asarray(m['uv']) * 65535, 0, 65535).round().astype('<u2').tobytes()) + pad(m['idx'].astype('<u2').tobytes())
        if 'col' in m: e['c'] = 1; D += pad(np.column_stack([np.clip(m['col'], 0, 1) * 255, np.full(len(p), 255)]).round().astype('u1').tobytes())
        H['meshes'][k] = e
    h = json.dumps(H).encode(); h = h + b' ' * (-len(h) % 4); open(path, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + D, 9, mtime=0)); log(path.split('/')[-1], (len(D) + len(h)) // 1024, 'KB', {k: len(m['idx']) // 3 for k, m in meshes.items()})
def save(path, a, size, q=82, alpha=None):
    from PIL import Image
    a = np.clip(a, 0, 1); k = a.shape[0] // size; a = a.reshape(size, k, size, k, -1).mean((1, 3)) if k > 1 else a
    if alpha is not None: al = alpha.reshape(size, k, size, k).mean((1, 3)) if k > 1 else alpha; a = np.concatenate([a, al[..., None]], -1)
    im = Image.fromarray((a[::1] * 255).round().astype('u1')); im.save(path, 'WEBP', quality=q, method=6, exact=True, alpha_quality=80); log(path.split('/')[-1], os.path.getsize(path) // 1024, 'KB')
def srgb(h): c = np.array([(h >> 16 & 255), (h >> 8 & 255), h & 255]) / 255; return c
def preview(path, m, maps, eye, at, res=(1100, 620), lens=50, tint=(.5, .06, .05), extra=(), night=False):
    """Renders the light mesh with its maps, to judge it before it goes near the game."""
    sc = bpy.context.scene
    for o in list(sc.collection.objects): o.hide_render = True
    me = bpy.data.meshes.new('pv'); P = B(m['pos']); F = m['idx'].reshape(-1, 3); me.from_pydata(P.tolist(), [], F.tolist()); me.update(); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', m['uv'][m['idx']].astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set_from_vertices(B(m['nrm']).tolist()); o = bpy.data.objects.new('pv', me); sc.collection.objects.link(o)
    mt = bpy.data.materials.new('pv'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; col, orm, nrm = maps
    def im(a, name, cs): i = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=True, float_buffer=False); i.colorspace_settings.name = cs; x = np.ones(a.shape[:2] + (4,), np.float32); x[..., :a.shape[2]] = a; i.pixels.foreach_set(x.ravel()); n = nt.nodes.new('ShaderNodeTexImage'); n.image = i; return n
    c = im(col[..., :3], 'c', 'sRGB'); pm = im(np.repeat(col[..., 3:], 3, 2), 'pm', 'Non-Color'); r = im(orm, 'r', 'Non-Color'); n = im(nrm, 'n', 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], bs.inputs['Normal']); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(r.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], bs.inputs['Roughness']); nt.links.new(sp.outputs[2], bs.inputs['Metallic'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'ADD'; nt.links.new(pm.outputs[0], mx.inputs[0]); nt.links.new(c.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; nt.links.new(mx.outputs[2], m2.inputs[6]); nt.links.new(sp.outputs[0], m2.inputs[7]); nt.links.new(m2.outputs[2], bs.inputs['Base Color']); o.data.materials.append(mt); objs = [o]
    for em, col3, alpha in extra:
        x = obj('x', em); q = bpy.data.materials.new('x'); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col3, 1); b.inputs['Alpha'].default_value = alpha; b.inputs['Roughness'].default_value = .08; x.data.materials.append(q); objs.append(x)
    f = bpy.data.meshes.new('fl'); f.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); fo = bpy.data.objects.new('fl', f); sc.collection.objects.link(fo); objs.append(fo)
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); cd.lens = lens; from mathutils import Vector
    e, t = Vector(B(np.array(eye, float))), Vector(B(np.array(at, float))); cam.location = e; cam.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam; objs.append(cam)
    sc.world.use_nodes = True; bg = sc.world.node_tree.nodes.get('Background') or sc.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.55, .65, .8, 1); bg.inputs[1].default_value = .1 if night else .55
    for a, en, c3 in (((50, 0, -40), 3.2, (1, .95, .88)), ((65, 0, 120), 1.0, (.7, .8, 1))): ld = bpy.data.lights.new('s', 'SUN'); ld.energy = en * (.5 if night else 1); ld.angle = .15; ld.color = (1, .55, .2) if night and en > 2 else c3; lo = bpy.data.objects.new('s', ld); lo.rotation_euler = [math.radians(v) for v in a]; sc.collection.objects.link(lo); objs.append(lo)
    sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = path; sc.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True); sc.cycles.use_denoising = False
    for x in objs: bpy.data.objects.remove(x)

def loft(st, n=24, e=.8, cap=True, side=1):
    """Body through stations (z, half width, bottom, top[, centre x]) with rounded square sections."""
    q = np.asarray([tuple(s) + (0,) * (5 - len(s)) for s in st], float); a = np.arange(n) / n * 2 * np.pi; c, s = np.cos(a), np.sin(a); X = np.sign(c) * np.abs(c) ** e; Y = np.sign(s) * np.abs(s) ** e
    P = np.stack([X[:, None] * q[:, 1] + q[:, 4], (q[:, 2] + q[:, 3]) / 2 + (q[:, 3] - q[:, 2]) / 2 * Y[:, None], np.broadcast_to(q[:, 0], (n, len(q)))], -1); m = grid(P, True)
    if cap:
        for k, f in ((0, -1), (len(q) - 1, 1)): o = len(m.V); i = np.arange(n); L = len(q); F = np.stack([np.full(n, o), i * L + k, (i + 1) % n * L + k], -1); m = Mesh(np.concatenate([m.V, P[:, k].mean(0)[None]]), np.concatenate([m.F, F[:, ::f]]))
    v = np.einsum('ij,ij->i', m.V[m.F[:, 0]], np.cross(m.V[m.F[:, 1]], m.V[m.F[:, 2]])).sum(); return m if v > 0 else m.flip()
def fine(st, k): return spline([tuple(s) + (0,) * (5 - len(s)) for s in st], k)
def sheet(P, th):
    """Thin shell from a point grid."""
    g = grid(P); N = normals(g); n, m = P.shape[:2]; Q = P - N.reshape(n, m, 3) * th; b = grid(Q).flip(); r = [np.stack([P[0], Q[0]], 1), np.stack([Q[-1], P[-1]], 1), np.stack([Q[:, 0], P[:, 0]], 1), np.stack([P[:, -1], Q[:, -1]], 1)]; out = g + b
    for e in r: out = out + grid(e)
    return out
def wear(F, LOOK, body=(), low=.3, dusty=.5, seed=3):
    """Material colours with crevice dirt, dust from below, edge wear, rust and fine variation. LOOK: name -> (colour, roughness, metal). body: names that take the instance colour. Returns colour, occlusion/roughness/metal and paint."""
    pos, part, cav, ao = F.maps(); n = pos.shape[0]; col = np.zeros((n, n, 3), np.float32); rough = np.full((n, n), .7, np.float32); met = np.zeros((n, n), np.float32)
    for i, p in enumerate(F.parts):
        if p['mat'] in LOOK: q = part == i; h, r, m = LOOK[p['mat']]; col[q] = srgb(h); rough[q] = r; met[q] = m
    f1, f2, f3 = fbm(pos, 4, 4, seed), fbm(pos, 26, 3, seed + 6), noise3(pos * (1, 1, .15), 90, seed + 2); g = np.clip((cav - .5) / .45, 0, 1); paint = F.mask(*body) * (.25 + .75 * g) * (1 - .06 * f1); y = pos[..., 1]; rough[F.mask(*body)] = .34
    col = col * (.35 + .65 * g)[..., None] * (1 + .18 * (f1 - .5) + .10 * (f3 - .5))[..., None]; dust = np.clip((1 - smooth(0, low, y + .2 * (f1 - .5))) * (.25 + .7 * f1) + .25 * (1 - g) * f1, 0, 1) * dusty; k = dust[..., None]; col = col * (1 - k) + srgb(0x4a4034) * k; paint = paint * (1 - dust); rough = rough * (1 - dust) + .9 * dust
    e = smooth(.55, .8, f2) * smooth(.9, 1, cav) * (rough > .4); col = col + (e * .035)[..., None]; ru = (met > .4) * smooth(.58, .68, f1 * .6 + f2 * .4) * .75; k = ru[..., None]; col = col * (1 - k) + (col * .45 + srgb(0x4a2a18) * .45) * k; met = met * (1 - ru * .8); rough = rough * (1 - ru) + .85 * ru; return col, rough, met, paint
def finish(F, name, out, col, rough, met, paint, tex=1024, floor=.06):
    _, _, cav, ao = F.maps(); a = np.clip(ao * 1.12, floor, 1); orm = np.stack([a, np.clip(rough, .05, 1), np.clip(met, 0, 1)], -1); col = np.clip(col, 0, 1); save(f'{out}/{name}_c.webp', col, tex, 80, paint); save(f'{out}/{name}_m.webp', orm, tex // 2, 80); save(f'{out}/{name}_n.webp', F.R['nrm'], tex, 78); return np.concatenate([col, paint[..., None]], -1), orm, F.R['nrm']
def merge(ms):
    k = np.cumsum([0] + [len(m['pos']) for m in ms]); r = {a: np.concatenate([m[a] for m in ms]) for a in ('pos', 'nrm', 'uv')}; r['idx'] = np.concatenate([m['idx'] + o for m, o in zip(ms, k)]); return r
