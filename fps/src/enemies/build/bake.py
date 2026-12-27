"""Bakes one soldier: skin weights, hidden-face removal, UV atlas, high-to-low maps, LODs. -> work/<kind>.pkl for paint.py and pack.py"""
from kit import *
from scipy.spatial import cKDTree

MATS = ['camo', 'camo2', 'plain', 'cordura', 'webbing', 'knit', 'leather', 'rubber', 'glove', 'packcloth', 'skin', 'lens', 'shell', 'velcro', 'patch', 'gun', 'poly', 'polyt', 'polymag', 'steel', 'glass', 'brass', 'olive', 'chem', 'elastic', 'lace', 'foam', 'bungee', 'plastic', 'eye', 'denim', 'accent', 'solew']
DENS = {'gun': 1.25, 'gunmag': .9, 'helmet': 1.25, 'goggles': 1.5, 'mask': 1.4, 'visor': 1.4, 'glasses': 1.5, 'cap': 1.3, 'balaclava': 1.3, 'face': 2.2, 'eyes': 2.4, 'gaiter': 1.1, 'platefront': 1.05, 'admin': 1.3, 'plateback': .8, 'pants': .82, 'shirt': .92, 'pack': .75, 'LeftSole': .7, 'RightSole': .7, 'packfront': .85}
def weights(p):
    o, w = p['lo'], p['w']; a = co(o); n = len(a); M = np.zeros((n, len(ALL)), np.float32)
    if isinstance(w, dict):
        for b, x in w.items(): M[:, ALL.index(b)] = x
    elif w.startswith('boot'):
        s = w[4:]; ty = J[s + 'ToeBase']['head'][1]; t = ss(ty + .02, ty - .03, a[:, 1]); M[:, ALL.index(s + 'ToeBase')] = t; M[:, ALL.index(s + 'Foot')] = 1 - t
    else:
        t = cKDTree(V[BODY]); d, i = t.query(a, k=8); q = 1 / (d + .004) ** 2; q /= q.sum(1, keepdims=True); M[:, :len(NAMES)] = (W[BODY][i] * q[..., None]).sum(1)
        if w == 'head': M[:] = 0; h = ss(1.585, 1.63, a[:, 2]); M[:, ALL.index('Head')] = h; M[:, ALL.index('Neck')] = 1 - h
        if p['name'] == 'pants':                      # keep the seat on the pelvis, free of the spine
            sp = [ALL.index(x) for x in ('Spine', 'Spine1', 'Spine2')]; M[:, ALL.index('Hips')] += M[:, sp].sum(1); M[:, sp] = 0
        if p['name'].startswith('cargo'): M[:] = M.mean(0)
        if p['name'] == 'shirt': hb = [i for i, x in enumerate(ALL) if 'Hand' in x]; s = 'Left', 'Right'; [M.__setitem__((slice(None), ALL.index(q + 'ForeArm')), M[:, ALL.index(q + 'ForeArm')] + M[:, [i for i in hb if ALL[i].startswith(q)]].sum(1)) for q in s]; M[:, hb] = 0
    if p['name'] in ('pants', 'shirt', 'cargo1', 'cargo-1') and w == 'body':   # soften the hand-over between bones, most of all in the crotch, so deep bends do not shear
        me = o.data; E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); dg = np.bincount(E.ravel(), minlength=n)[:, None] + 1e-6; hip = np.exp(-((a[:, 2] - J['LeftUpLeg']['head'][2] + .03) / .09) ** 2) * ss(.13, .05, np.abs(a[:, 0])) if p['name'] == 'pants' else np.zeros(n)
        for it in range(14):
            Q = np.zeros_like(M); np.add.at(Q, E[:, 0], M[E[:, 1]]); np.add.at(Q, E[:, 1], M[E[:, 0]]); f = .5 if it < 4 else .6 * hip[:, None]; M = M * (1 - f) + Q / dg * f
    e = np.argsort(-M, 1)[:, 4:]; np.put_along_axis(M, e, 0, 1); M /= M.sum(1, keepdims=True); return M
ALL = NAMES + ['weapon', 'mag']
# cloth around joints stays even when kit covers it at rest: bending slides the kit aside
GUARD = [(np.array(J[a + b]['head']), r) for a in ('Left', 'Right') for b, r in (('Leg', .15), ('ForeArm', .12), ('Arm', .17), ('UpLeg', .19), ('Hand', .07), ('Foot', .11))] + [(np.array(J['Spine']['head']), .22), (np.array(J['Neck']['head']), .1)]
def cull(pieces):
    P, Fc, c = [], [], 0
    for p in pieces: a = co(p['lo']); P += [Vector(map(float, x)) for x in a]; Fc += [[c + v for v in f.vertices] for f in p['lo'].data.polygons]; c += len(a)
    T = BVHTree.FromPolygons(P, Fc); rng = np.random.default_rng(1); D = rng.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); n0 = n1 = 0
    for p in pieces:
        me = p['lo'].data; bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); dead = []; far = .055 if p['cull'] else .03
        for f in bm.faces:
            if p['cull'] and any(np.linalg.norm(np.array(f.calc_center_median()) - c) < r for c, r in GUARD): n0 += 1; continue
            pts = [f.calc_center_median()] + [v.co * .85 + f.calc_center_median() * .15 for v in f.verts]; vis = False
            for q in pts:
                s = q + f.normal * .0008
                for d in D:
                    d = Vector(d); d = d if d.dot(f.normal) > 0 else -d
                    if d.dot(f.normal) < .12: continue
                    if T.ray_cast(s, d, far)[0] is None: vis = True; break
                if vis: break
            n0 += 1
            if not vis: dead.append(f); n1 += 1
        if len(dead) < len(bm.faces): bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(me)
        else: p['gone'] = True
        bm.free()
    print('culled', n1, 'of', n0); return [p for p in pieces if not p.get('gone')]
def uvs(pieces):
    for p in pieces:
        o = p['lo']; me = o.data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        me.uv_layers.new(name='uv'); activate(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70 if p['name'] in ('pants', 'shirt', 'balaclava', 'mask') or 'Glove' in p['name'] or 'Boot' in p['name'] else 60), island_margin=.0, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
        n = len(me.loops); uv = np.empty(n * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); A2 = A3 = 0
        for f in me.polygons: q = uv[list(f.loop_indices)]; A2 += abs(sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))) / 2; A3 += f.area
        k = math.sqrt(A3 / max(A2, 1e-9)) * DENS.get(p['name'], 1.); me.uv_layers[0].data.foreach_set('uv', (uv * k * .2).ravel()); p['area'] = A3
def bake(kind, TEX=2048, SS=2):
    t0 = time.time(); k, pts = build(kind); log = lambda *a: print(f'[{kind} {time.time() - t0:.0f}s]', *a, flush=True); log('built'); P = cull(k.p); uvs(P); log('uv')
    s = bpy.context.scene
    for p in P:
        M = weights(p); o = p['lo']; o.vertex_groups.clear()
        for j in np.nonzero(M.max(0) > 0)[0]:
            g = o.vertex_groups.new(name=ALL[j])
            for v in np.nonzero(M[:, j])[0]: g.add([int(v)], float(M[v, j]), 'REPLACE')
        h = p['hi']; a = h.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); q = co(h); fo = h.data.attributes.get('fold')
        if fo: z = np.empty(len(q), np.float32); fo.data.foreach_get('value', z); q = q + np.outer(z, (0, 0, 1.1))   # print slips where the cloth is gathered
        a.data.foreach_set('vector', q.ravel()); b_ = h.data.attributes.new('tagv', 'FLOAT', 'POINT'); pn = h.data.attributes.get('panel')
        if pn: y = np.empty(len(q), np.float32); pn.data.foreach_get('value', y); b_.data.foreach_set('value', y + np.clip(z / .02 + .5, 0, 1) * .9)
    ao = [dup(p['lo']) for p in P]; aoj = join(ao, 'assembled')
    for i, p in enumerate(P):
        for o in (p['lo'], p['hi']): setco(o, co(o) + [(i % 10) * 4., (i // 10) * 4., 0]); a = o.data.attributes.new('pid', 'INT', 'POINT'); a.data.foreach_set('value', np.full(len(o.data.vertices), i, np.int32))
    lo = join([p['lo'] for p in P], 'soldier'); hi = join([p['hi'] for p in P], 'dense'); off = np.empty(len(lo.data.vertices), np.int32); lo.data.attributes['pid'].data.foreach_get('value', off)
    activate(lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0011, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); uv = np.empty(len(lo.data.loops) * 2); lo.data.uv_layers[0].data.foreach_get('uv', uv); aoj.data.uv_layers[0].data.foreach_set('uv', uv); uvv = uv.reshape(-1, 2)
    A2 = A3 = 0.
    for f in lo.data.polygons: q = uvv[list(f.loop_indices)]; A2 += abs(sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q)))) / 2; A3 += f.area
    log('packed: use', round(A2, 3), 'area', round(A3, 2), 'px/m', round(math.sqrt(A2 / A3) * TEX)); dens = math.sqrt(A2 / A3)
    for m in bpy.data.materials:
        if m.name not in MATS: print('unknown material', m.name)
        nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); at_ = nt.nodes.new('ShaderNodeAttribute'); at_.attribute_name = 'rest'; geo = nt.nodes.new('ShaderNodeNewGeometry'); cb = nt.nodes.new('ShaderNodeCombineXYZ'); cb.inputs[0].default_value = MATS.index(m.name) / 64 if m.name in MATS else 0; nt.links.new(geo.outputs['Pointiness'], cb.inputs[1]); tg = nt.nodes.new('ShaderNodeAttribute'); tg.attribute_name = 'tagv'; nt.links.new(tg.outputs['Fac'], cb.inputs[2]); em.name = 'em'; at_.name = 'at'; cb.name = 'cb'; nt.links.new(em.outputs[0], out.inputs[0])
    lm = bpy.data.materials.new('target'); nt = lm.node_tree; tn = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tn
    for o in (lo, aoj): o.data.materials.clear(); o.data.materials.append(lm)
    s.cycles.use_denoising = False; s.render.bake.margin = 12 * SS; s.render.bake.margin_type = 'EXTEND'; aoj.hide_render = True; R = {}
    def run(name, type, size, samples, sel, link=None):
        im = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; tn.image = im; s.cycles.samples = samples; bpy.ops.object.select_all(action='DESELECT')
        if link:
            for m in bpy.data.materials:
                if m is not lm and m.node_tree and 'em' in m.node_tree.nodes: n = m.node_tree; n.links.new(n.nodes[link].outputs['Vector'], n.nodes['em'].inputs['Color'])
        tgt = lo if sel else aoj; lo.hide_render = not sel; hi.hide_render = not sel; aoj.hide_render = sel
        if sel: hi.select_set(True)
        tgt.select_set(True); bpy.context.view_layer.objects.active = tgt
        bpy.ops.object.bake(type=type, use_selected_to_active=sel, cage_extrusion=.012, max_ray_distance=.035, normal_space='TANGENT', target='IMAGE_TEXTURES')
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[..., :3].copy(); bpy.data.images.remove(im); log('baked', name); return a
    B = TEX * SS
    R['pos'] = run('pos', 'EMIT', B, 1, True, 'at').astype(np.float32); R['id'] = run('id', 'EMIT', B, 1, True, 'cb').astype(np.float16); R['nrm'] = run('nrm', 'NORMAL', B, 1, True).astype(np.float16)
    s.world = s.world or bpy.data.worlds.new('w'); s.world.light_settings.distance = .06; R['cav'] = run('cav', 'AO', TEX, 24, True)[..., 0].astype(np.float16); s.world.light_settings.distance = .5; R['ao'] = run('ao', 'AO', TEX, 40, False)[..., 0].astype(np.float16)
    setco(lo, co(aoj))
    lods = [mesh(lo)]
    n0 = len(lods[0]['idx']) // 3
    for r in LODS: o = dup(lo); mod(o, 'DECIMATE', ratio=r / n0, use_collapse_triangulate=True); freeze(o); lods.append(mesh(o)); bpy.data.objects.remove(o)
    lods[-1] = painted(lo, lods[0], [i for i, p in enumerate(P) if p['name'] in ('gun', 'gunmag')])
    lods.append(proxy(lo, lods[0], [i for i, p in enumerate(P) if p['name'] in ('gun', 'gunmag')]))
    log('lods', [len(l['idx']) // 3 for l in lods], [len(l['pos']) for l in lods]); pickle.dump({'maps': R, 'lods': lods, 'points': {a: (np.array(b) + GUNREST).tolist() for a, b in pts.items()}, 'gunrest': GUNREST, 'dens': dens, 'mats': MATS, 'eyes': EYES.tolist()}, open(f'{WORK}/{kind}.pkl', 'wb')); log('done')
LODS = (16000, 9200, 4400, 2600)                          # the last entry of the file is a closed low shadow hull
def painted(lo, full, guns, body=1900, gun=620):
    """Far level: body and kit fused into one skin, the gun kept apart. Every corner remembers a few spots of the atlas, from which pack.py takes its colour."""
    r, g = dup(lo), dup(lo); q = np.empty(len(lo.data.vertices), np.int32); lo.data.attributes['pid'].data.foreach_get('value', q); gw = np.isin(full['j'][:, 0], [ALL.index(x) for x in ('weapon', 'mag')]); out = {k: [] for k in ('pos', 'nrm', 'suv', 'w', 'j', 'idx')}; off = 0; I = full['idx'].reshape(-1, 3); rng = np.random.default_rng(3)
    for o, keep, n, isgun in ((r, ~np.isin(q, guns), body, False), (g, np.isin(q, guns), gun, True)):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(~keep)[0]], context='VERTS')
        if isgun: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.to_mesh(o.data); bm.free()
        if not isgun: mod(o, 'REMESH', mode='VOXEL', voxel_size=.011); freeze(o); smooth(o, 3, .5)
        freeze(o); mod(o, 'DECIMATE', ratio=min(1, n / max(1, sum(len(p.vertices) - 2 for p in o.data.polygons))), use_collapse_triangulate=True); mod(o, 'TRIANGULATE'); freeze(o); f = np.array([list(p.vertices) for p in o.data.polygons], np.int32); a, nn = co(o), normals(o); fn = np.cross(a[f[:, 1]] - a[f[:, 0]], a[f[:, 2]] - a[f[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
        T = I[(gw[I[:, 0]] == isgun)]; ar = np.linalg.norm(np.cross(full['pos'][T[:, 1]] - full['pos'][T[:, 0]], full['pos'][T[:, 2]] - full['pos'][T[:, 0]]), axis=1); pick = rng.choice(len(T), 160000, p=ar / ar.sum()); b = rng.random((160000, 2)); b[b.sum(1) > 1] = 1 - b[b.sum(1) > 1]; b = np.column_stack([1 - b.sum(1), b]); mixv = lambda x: (x[T[pick]] * b[..., None]).sum(1)
        sp, sn, su = mixv(full['pos']), mixv(full['nrm']), mixv(full['uv']); tree = cKDTree(sp); cor = a[f] * .7 + a[f].mean(1, keepdims=True) * .3; cn = np.repeat(fn[:, None], 3, 1) if isgun else nn[f]; d, i = tree.query(cor.reshape(-1, 3), k=40); fit = d + .05 * (1 - np.einsum('ijk,ik->ij', sn[i], cn.reshape(-1, 3))); best = np.take_along_axis(i, np.argsort(fit, 1)[:, :8], 1); vi = np.nonzero(gw == isgun)[0]; _, near = cKDTree(full['pos'][vi]).query(a); near = vi[near]
        c = f.ravel(); out['pos'].append(a[c]); out['nrm'].append(cn.reshape(-1, 3)); out['suv'].append(su[best]); out['w'].append(full['w'][near][c]); out['j'].append(full['j'][near][c]); out['idx'].append(np.arange(len(c)) + off); off += len(c); bpy.data.objects.remove(o)
    z = {k: np.concatenate(v) for k, v in out.items()}; n = len(z['pos']); return {**z, 'idx': z['idx'].astype(np.int32), 'tan': np.tile([1., 0, 0, 1], (n, 1)), 'uv': np.zeros((n, 2)), 'bones': ALL}
def proxy(lo, full, guns):
    r = dup(lo); q = np.empty(len(r.data.vertices), np.int32); r.data.attributes['pid'].data.foreach_get('value', q); g = dup(lo); parts = []
    for o, keep, n in ((r, ~np.isin(q, guns), 760), (g, np.isin(q, guns), 130)):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(~keep)[0]], context='VERTS'); bm.to_mesh(o.data); bm.free()
        if o is r: mod(o, 'REMESH', mode='VOXEL', voxel_size=.014)
        freeze(o); mod(o, 'DECIMATE', ratio=min(1, n / max(1, sum(len(p.vertices) - 2 for p in o.data.polygons))), use_collapse_triangulate=True); mod(o, 'TRIANGULATE'); freeze(o); f = np.array([list(p.vertices) for p in o.data.polygons], np.int32); parts.append((co(o) - (normals(o) * .012 if o is r else 0), f, o is g))   # pulled in so it never shades the body it stands for
    P_, Fs, W_, J_, off = [], [], [], [], 0; gw = np.isin(full['j'][:, 0], [ALL.index(x) for x in ('weapon', 'mag')])
    for a, f, gun in parts:
        ix = np.nonzero(gw if gun else ~gw)[0]; _, i = cKDTree(full['pos'][ix]).query(a); i = ix[i]; P_.append(a); W_.append(full['w'][i]); J_.append(full['j'][i]); Fs.append(f + off); off += len(a)
    bpy.data.objects.remove(r); bpy.data.objects.remove(g); a = np.concatenate(P_); z = np.zeros((len(a), 4), np.float32); z[:, 0] = 1; return {'pos': a, 'nrm': z[:, :3] * 1, 'tan': z, 'uv': z[:, :2] * 0, 'w': np.concatenate(W_), 'j': np.concatenate(J_), 'idx': np.concatenate(Fs).ravel(), 'bones': ALL}
def mesh(o):
    """Triangulated, vertex-split arrays with MikkTSpace tangents."""
    mod(o, 'TRIANGULATE'); freeze(o); me = o.data; me.calc_tangents(uvmap='uv'); n = len(me.loops); g = lambda src, at, c, t=np.float32: (lambda a: (src.foreach_get(at, a), a.reshape(-1, c) if c > 1 else a)[1])(np.empty(n * c, t)); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); nn, tt, bs, uv = g(me.loops, 'normal', 3), g(me.loops, 'tangent', 3), g(me.loops, 'bitangent_sign', 1), g(me.uv_layers[0].data, 'uv', 2); P = co(o)[vi]; pid = np.empty(len(me.vertices), np.int32); me.attributes['pid'].data.foreach_get('value', pid)
    W4, I4 = np.zeros((len(me.vertices), 4), np.float32), np.zeros((len(me.vertices), 4), np.int32); nm = [ALL.index(x.name) for x in o.vertex_groups]
    for v in me.vertices:
        e = sorted(((x.weight, nm[x.group]) for x in v.groups), reverse=True)[:4]
        for i, (w, b) in enumerate(e): W4[v.index, i] = w; I4[v.index, i] = b
    W4 /= np.maximum(W4.sum(1, keepdims=True), 1e-6); key = np.concatenate([np.round(P * 20000), np.round(nn * 100), np.round(tt * 50), bs[:, None], np.round(uv * 16384)], 1).astype(np.int32); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return {'pos': P[first], 'nrm': nn[first], 'tan': np.column_stack([tt[first], bs[first]]), 'uv': uv[first], 'w': W4[vi][first], 'j': I4[vi][first], 'idx': inv.astype(np.int32).ravel(), 'bones': ALL}
if __name__ == '__main__':
    for kd in sys.argv[1:]: bake(kd, int(os.environ.get('TEX', 2048)), int(os.environ.get('SS', 2)))
