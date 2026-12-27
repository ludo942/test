"""Assembles the three soldiers from body, cloth and hand-built kit. Each piece has a dense and a game version plus skin weights."""
from forms import *
import guns, pickle, time, folds
V, F, G, J, NAMES, W = pickle.load(open(f'{WORK}/body.pkl', 'rb'))
BODY = np.array(sorted({v for i, x in enumerate(G) if x == 'body' for v in F[i]}))
VEST = {'Spine2': .7, 'Spine1': .3}
GUNREST = np.array([-.62, -.55, 1.1])
def bodypart(name, keep):
    f = [x for i, x in enumerate(F) if G[i] == 'body' and all(keep(v) for v in x)]; o = obj(name, V, f); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def smooth(o, it, fac=.5, keep_boundary=True):
    bm = bmesh.new(); bm.from_mesh(o.data); vs = [v for v in bm.verts if not (keep_boundary and v.is_boundary)]
    for _ in range(it): bmesh.ops.smooth_vert(bm, verts=vs, factor=fac, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data); bm.free(); return o
def loadcloth(n): v, f = pickle.load(open(f'{WORK}/cloth_{n}.pkl', 'rb')); return obj(n, folds.slim(n, v, f), f)
def cutz(o, lo=-9, hi=9):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for z, n in ((lo, -1), (hi, 1)):
        if abs(z) < 5: bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, 0, z), plane_no=(0, 0, n), clear_outer=True)
    bm.to_mesh(o.data); bm.free(); return o
class Kit:
    def __init__(s): s.p = []
    def add(s, name, w, hi, lo=None, cull=False):
        """hi: [(material, object)] or callable(hi)->that; lo: None builds the sparse version, a number is a decimation triangle target."""
        make = hi if callable(hi) else None; h = make(True) if make else hi; h = [x for x in h if x[1]]
        if lo is None: l = make(False)
        else:
            l = [(m, dup(o)) for m, o in h]; tot = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for _, o in l)
            for _, o in l: mod(o, 'DECIMATE', ratio=min(1, lo / tot), use_collapse_triangulate=True); freeze(o)
        hh = []
        for m, o in h:
            o.data.materials.clear() if m else None
            if m: o.data.materials.append(mat(m))
            hh.append(o)
        for m, o in l: o.data.materials.clear()
        H, L = join(hh, name + '_hi'), join([o for _, o in l], name)
        s.p.append({'name': name, 'hi': H, 'lo': L, 'w': w, 'cull': cull}); return H
def mat(n): m = bpy.data.materials.get(n) or bpy.data.materials.new(n); return m
def two(o, main, other, mask):
    """Two materials on one form, split by mask(face centres, normals)."""
    o.data.materials.clear(); o.data.materials.append(mat(main)); o.data.materials.append(mat(other)); n = len(o.data.polygons); c = np.empty(n * 3); o.data.polygons.foreach_get('center', c); nn = np.empty(n * 3); o.data.polygons.foreach_get('normal', nn); o.data.polygons.foreach_set('material_index', np.asarray(mask(c.reshape(-1, 3), nn.reshape(-1, 3)), np.int32)); return (None, o)
ss = smoothstep
def assign(o, name, mask):                              # paints an extra material onto the masked faces
    me = o.data; q = np.empty(len(me.polygons) * 3); me.polygons.foreach_get('center', q); q = q.reshape(-1, 3); mi = np.empty(len(q), np.int32); me.polygons.foreach_get('material_index', mi); me.materials.append(mat(name)); mi[mask(q)] = len(me.materials) - 1; me.polygons.foreach_set('material_index', mi); return o
def molle(P, z0, z1, pitch=.038, h=.025, up=.0030, tack=.038):
    z = P[:, 2]; f = ((z - z0) / pitch) % 1 * pitch; on = ss(0, .0012, f) * (1 - ss(h - .0012, h, f)) * (z > z0) * (z < z1); t = np.abs(((P[:, 0] / tack) % 1) - .5) * 2; return on * up * (1 + .9 * (1 - t ** 6) * .8), on > .5
def seam(P, H, inset=.007, depth=.0022, w=.0021, axes=(0, 2)):
    d = np.minimum(H[axes[0]] - np.abs(P[:, axes[0]]), H[axes[1]] - np.abs(P[:, axes[1]])); return -depth * np.exp(-((d - inset) / w) ** 2) + depth * .5 * np.exp(-((d - inset * .45) / (inset * .4)) ** 2)
def pouch(size, puff=.006, mats=('cordura', 'webbing'), flap=.0, webs=0, wr=.0016, seed=0, r=.007, taper=0, n=2):
    """Sewn pouch: front is -Y, back flat at y=+d/2."""
    H = np.array(size) / 2
    def f(hi):
        def d(P):
            k = (1 - (P[:, 0] / H[0]).clip(-1, 1) ** 2) * (1 - (P[:, 2] / H[2]).clip(-1, 1) ** 2); P = P.copy(); P[:, 1] -= puff * k * (P[:, 1] < 0); P[:, 0] *= 1 + puff / H[0] * .5 * (1 - (P[:, 2] / H[2]).clip(-1, 1) ** 2); P[:, 0] *= 1 - taper * (P[:, 2] - H[2]) / (-2 * H[2]); return P
        def h(P, N):
            o = fbm(P, 38, 3, seed) * wr + fbm(P * [1, 1, 2.2], 14, 2, seed + 5) * wr * 1.4; fr = (N[:, 1] < -.5); o += seam(P, H) * fr + seam(P, H, axes=(1, 2)) * (np.abs(N[:, 0]) > .5)
            if flap: z = H[2] - flap; o += fr * (.0022 * ss(z, z + .0015, P[:, 2]) - .0008 * np.exp(-((P[:, 2] - z) / .0018) ** 2))
            if webs: a, _ = molle(P, -H[2] * .78, -H[2] * .78 + webs * .038, up=.0026); o += fr * a
            return o
        o = softbox(size, r, tuple(max(4, int(x / .0032)) for x in size) if hi else (n, 1, n), 4 if hi else 1, d, h if hi else None)
        return o, H
    def make(hi):
        o, H = f(hi)
        if hi and webs: return [two(o, *mats, lambda c, nn: (nn[:, 1] < -.4) & molle(c, -H[2] * .78, -H[2] * .78 + webs * .038)[1])]
        return [(mats[0], o)]
    return make
def buckle(hi, w=.026):                               # side-release buckle, front -Y
    o = [('plastic', box((w, .007, .02), (0, -.003, .0), .002, 3 if hi else 1)), ('plastic', box((w * .72, .006, .014), (0, -.0035, -.016), .0018, 3 if hi else 1))]
    if hi: o += [('plastic', box((w * 1.02, .0045, .003), (0, -.004, z), .001, 2)) for z in (.006, -.022)]
    return o
def at(make, loc, rot=None, pre=None):
    def f(hi):
        r = make(hi)
        for m, o in r:
            if pre: place(o, *pre)
            place(o, loc, rot)
        return r
    return f
def many(*ms): return lambda hi: [x for m in ms for x in m(hi)]
def one(m, fn): return lambda hi: [(m, fn(hi))]

# ---- body-derived ---------------------------------------------------------------------------------------------------
def pants(k, S, mt='camo', pads=True, seed=1, blouse=True, cargo=True):
    o = loadcloth('pants'); mod(o, 'SUBSURF', levels=2); freeze(o); recalc(o, 0); folds.trousers(o, seed, pads, blouse)
    for sx in (-1, 1) if cargo else ():               # cargo pockets become part of the trouser leg
        c = np.array([sx * .235, -.0, .74]); h, nn = S['pants'].ray(c + [sx * .2, 0, 0], (-sx, 0, 0)); ang = 90 * sx
        q = k.add(f'cargo{sx}', 'body', at(pouch((.15, .024, .17), .007, (mt, mt), .055, 0, .0035, 11 + sx, n=3), h - [sx * .001, 0, 0], (0, sx * -5, ang))); folds.tag(q, np.zeros(len(q.data.vertices)), np.full(len(q.data.vertices), 10. + (sx > 0)))
    k.add('pants', 'body', [(mt, o)], 8200, cull=True)
def shirt(k, mt='camo', seed=1, S=None, pockets=False):
    o = cutz(loadcloth('shirt'), 1.0); mod(o, 'SUBSURF', levels=2); freeze(o); recalc(o, 0); folds.combat_shirt(o, seed); k.add('shirt', 'body', [(mt, o)], 8000, cull=True)
    if pockets:
        for s, sg in (('Left', 1), ('Right', -1)):
            a, b = J[s + 'Arm']['head'], J[s + 'ForeArm']['head']; ax = (b - a) / np.linalg.norm(b - a); out = np.array([sg, .0, .0]) - ax * ax[0] * sg; out /= np.linalg.norm(out); c = a + ax * .125; h, nn = S['shirt'].ray(c + out * .2, -out); R = np.stack([np.cross(-ax, out) * -1, -out, -ax], 1)
            def mk(hi, h=h, R=R, sg=sg):
                r = pouch((.082, .016, .115), .004, (mt, mt), .038, 0, .0025, 30 + sg, r=.005, n=3)(hi) + [('velcro', softbox((.06, .003, .05), .001, (8, 1, 8) if hi else (2, 1, 1), 2 if hi else 1, lambda P: P + [0, -.0125, -.012]))]
                if sg > 0: r.append(('patch', softbox((.048, .003, .034), .001, (8, 1, 6) if hi else (2, 1, 1), 2 if hi else 1, lambda P: P + [0, -.0145, -.012])))
                for m, o in r: a_ = co(o).astype(float); a_[:, 1] += (a_[:, 0] ** 2) * 7; setco(o, a_ @ R.T + h + out * .004)
                return r
            k.add(s + 'ArmPocket', 'body', mk)
def gloves(k, S, m='glove', plate=True):
    hi_ = [NAMES.index(n) for n in NAMES if 'Hand' in n]
    for s, sg in (('Left', 1), ('Right', -1)):
        o = bodypart('glove', lambda v: V[v][0] * sg > 0 and (V[v] - J[s + 'Hand']['head']) @ (J[s + 'HandMiddle1']['head'] - J[s + 'Hand']['head']) > -.004 and W[v, hi_].sum() > .02); smooth(o, 2, .35); mod(o, 'SUBSURF', levels=2); freeze(o); recalc(o, 0); a = co(o); n = normals(o)
        hj, mj, ij, pj = J[s + 'Hand']['head'], J[s + 'HandMiddle1']['head'], J[s + 'HandIndex1']['head'], J[s + 'HandPinky1']['head']; ax = mj - hj; ax /= np.linalg.norm(ax); sd = ij - pj; sd -= ax * (sd @ ax); sd /= np.linalg.norm(sd); bk = np.cross(ax, sd) * sg; bk = bk if bk @ np.array([sg, 0, 1.]) > 0 else -bk
        t = (a - hj) @ ax; cuff = ss(.012, -.004, t); setco(o, a + n * (.0021 + .0022 * cuff + fbm(a, 60, 3) * .0011 + .0012 * np.sin(t * 900) * cuff * .5)[:, None])
        parts = [(m, o)]
        if plate:
            R = np.stack([sd, -bk, ax], 1); SS = Surf([o]); 
            def plt(hi, R=R, SS=SS):
                r = []
                for j in ('Index', 'Middle', 'Ring', 'Pinky'):
                    c = J[f'{s}Hand{j}1']['head']; p, _ = SS.ray(c + bk * .05, -bk); p = c + bk * .012 if p is None else p; b = softbox((.0165, .009, .024), .004, (4, 2, 5) if hi else (1, 1, 1), 3 if hi else 1); setco(b, co(b) @ R.T + p + bk * .0005); r.append(('rubber', b))
                return r
            k.add(s + 'Knuckle', {s + 'Hand': .75, s + 'HandMiddle1': .25}, plt)
        k.add(s + 'Glove', 'body', parts, 1700)
        c = hj + ax * .006; SS = Surf([o]); lp, ln = SS.loop(c, ax, .08, 32, 2, .0005); k.add(s + 'Wrist', {s + 'Hand': .45, s + 'ForeArm': .55}, one('webbing', lambda hi: ribbon(lp[::1 if hi else 3], ln[::1 if hi else 3], .024, .003, True, k=2 if hi else 1, ridges=5)))
def boots(k, m='leather', sm='rubber'):
    for s, sg in (('Left', 1), ('Right', -1)):
        o = bodypart('boot', lambda v: V[v][0] * sg > 0 and V[v][2] < .2); n = normals(o); a = co(o); t = J[s + 'ToeBase']['head']; an = J[s + 'Foot']['head']
        setco(o, a + n * (.003 + .011 * ss(.135, .08, a[:, 2]))[:, None]); mod(o, 'SOLIDIFY', thickness=.012, offset=-1); mod(o, 'REMESH', mode='VOXEL', voxel_size=.0045); mod(o, 'SMOOTH', iterations=22, factor=.6); freeze(o); a = co(o)
        toe = a[:, 1].min(); a[:, 2] = np.where(a[:, 2] < .012, .012 + (a[:, 2] - .012) * .1, a[:, 2]); q = ss(toe + .07, toe, a[:, 1]); a[:, 2] += q * .006; setco(o, a); mod(o, 'SMOOTH', iterations=4); freeze(o)
        a = co(o); n = normals(o); ht = np.zeros(len(a)); yy = a[:, 1] - toe
        ht += .0014 * ss(.075, .07, yy) * (a[:, 2] < .075); ht += .0013 * (np.abs(yy - .26) < .06) * ss(.1, .092, a[:, 2]) * (yy > .2); ht -= .0011 * np.exp(-((yy - .072) / .0018) ** 2) * (a[:, 2] < .08); ht += fbm(a, 45, 3) * .0009 - .0012 * np.abs(fbm(a * [.4, 1.6, 1], 22, 2, 4)) * ss(.03, .1, yy) * ss(.2, .12, yy); up = dup(o); setco(o, a + n * ht[:, None])
        SS = Surf([up]); 
        cx = lambda y: np.interp(y, [t[1], an[1]], [t[0], an[0]])
        laces = []
        for i in range(8):
            y = toe + .098 + i * .0135; l = []
            for q in (-1, 1): h, _ = SS.ray((cx(y) + q * .017, y - .06 + i * .004, .3), (0, .22 + i * .055, -1.), .5); l.append(h)
            laces.append(l)
        def mk(hi):
            r = []
            if hi:
                for i, (l, q) in enumerate(laces):
                    if l is None or q is None: continue
                    mid = (l + q) / 2; hh, nn = SS.near(mid); r.append(('elastic', tube([l, hh + nn * .0045, q], .0034, 8, 8)))
                    if i + 1 < len(laces) and laces[i + 1][1] is not None: r.append(('elastic', tube([l, SS.near((l + laces[i + 1][1]) / 2)[0] + SS.near((l + laces[i + 1][1]) / 2)[1] * .0045, laces[i + 1][1]], .0032, 8, 8)))
                    for p in (l, q): e, en = SS.near(p); r.append(('steel', lathe([(-.001, .005), (.0022, .0055), (.003, .004)], 10, e, 'z')))
            return r
        from scipy.spatial import ConvexHull
        low = co(up); low = low[low[:, 2] < .05][:, :2]; hv = low[ConvexHull(low).vertices]; c = hv.mean(0); ang = np.linspace(0, 2 * np.pi, 41)[:-1]; rr = []
        def outline(n):
            p = np.concatenate([hv, hv[:1]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); q = np.stack([np.interp(np.linspace(0, L[-1], n + 1)[:-1], L, p[:, i]) for i in (0, 1)], 1)
            for _ in range(2): q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
            return q
        def sole(hi):
            q = outline(96 if hi else 26); w = 1 - .13 * np.exp(-((q[:, 1] - toe - .17) / .035) ** 2); mid = np.interp(q[:, 1], [toe, toe + .3], [c[0], c[0]]); q[:, 0] = mid + (q[:, 0] - mid) * w; d = q - c; d /= np.linalg.norm(d, axis=1, keepdims=True); lift = lambda q: .014 * ss(toe + .075, toe, q[:, 1]); arch = lambda q: .008 * np.exp(-((q[:, 1] - toe - .17) / .02) ** 2); L = []
            for off, z in ((-.004, .019), (.0025, .016), (.0035, .006), (.0025, -.004), (.001, -.013), (-.004, -.019)): e = q + d * off; L.append(np.column_stack([e, z + lift(q) + (arch(q) if z < 0 else 0)]))
            m = len(q); P = np.concatenate(L); Fc = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(L) - 1) for j in range(m)] + [tuple(range(m)), tuple(range((len(L) - 1) * m, len(L) * m))]; o = sharpen(recalc(obj('sole', P, Fc)), 45)
            if hi:
                r = [o]; q2 = outline(38); d2 = q2 - c; d2 /= np.linalg.norm(d2, axis=1, keepdims=True)
                for i in range(len(q2)): r.append(place(box((.0045, .009, .009), (0, 0, 0), .001, 2), (*(q2[i] + d2[i] * .0025 * 1), -.0125 + lift(q2[i:i + 1])[0]), (0, 0, math.degrees(math.atan2(d2[i][1], d2[i][0])))))
                return [(sm, x) for x in r]
            return [(sm, o)]
        bpy.data.objects.remove(up); fw = {s + 'Foot': 1}
        # suede vamp and heel, dark nylon quarters and tongue, rubber toe bumper
        o.data.materials.clear(); o.data.materials.append(mat(m)); assign(o, 'bungee', lambda c: (c[:, 2] > .088 + .03 * ss(.17, .11, c[:, 1] - toe)) & (c[:, 1] - toe > .1) & (c[:, 1] - toe < .262) & (np.abs(c[:, 1] - toe - .2) > .011) | (np.abs(c[:, 0] - cx(c[:, 1])) < .015) & (c[:, 1] - toe > .088) & (c[:, 1] - toe < .2) & (c[:, 2] > .06)); assign(o, sm, lambda c: (c[:, 1] - toe < .05) & (c[:, 2] < .052) | (c[:, 1] - toe > .262) & (c[:, 2] < .06))
        k.add(s + 'Boot', 'boot' + s, [(None, o)] + mk(True), 1500); k.add(s + 'Sole', 'boot' + s, sole)

# ---- limbs and belt ----------------------------------------------------------------------------------------------------
def strap(k, name, w, S, c, axis, R, width=.03, thick=.0028, off=.003, n=48, m='webbing', step=4, ref=None, bk=None):
    lp, ln = S.loop(c, axis, R, n, 3, off, ref=ref); k.add(name, w, lambda hi: [(m, ribbon(lp[::1 if hi else step], ln[::1 if hi else step], width, thick, True, k=2 if hi else 1, ridges=5))]); return lp, ln
def kneepads(k, S, shell='plastic'):
    for s, sg in (('Left', 1), ('Right', -1)):
        kn = J[s + 'Leg']['head']; ax = J[s + 'Foot']['head'] - J[s + 'UpLeg']['head']; ax /= np.linalg.norm(ax); w = {s + 'Leg': .52, s + 'UpLeg': .48}; ss_ = S['pants']; fr, _ = ss_.ray(kn + [0, -.3, 0], (0, 1, 0)); R = np.linalg.norm(fr[:2] - kn[:2]) * .92 + .005
        def bend(P, r0): a = P[:, 0] / r0; r = r0 - P[:, 1]; return np.column_stack([np.sin(a) * r, -np.cos(a) * r, P[:, 2]])
        def pad(hi, R=R):
            sz = np.array((.165, .016, .215)); H = sz / 2
            def h(P, N): f = N[:, 1] < -.5; return f * (seam(P, H, .008, .0014) + .0012 * np.cos(P[:, 0] * 260) * np.cos(P[:, 2] * 260) * (np.abs(P[:, 0]) > .05)) + fbm(P, 30, 3) * .001
            def d(P): P = P.copy(); P[:, 0] *= 1 - .22 * np.abs(P[:, 2] / H[2]) ** 2.5; P[:, 1] -= .008 * (1 - (P[:, 2] / H[2]) ** 2); P[:, 1] += .012 * ss(.05, .107, np.abs(P[:, 2])) + .010 * ss(.045, .082, np.abs(P[:, 0])); return bend(P, R + .001)
            r = [('cordura', softbox(sz, .006, (52, 3, 66) if hi else (5, 1, 3), 4 if hi else 1, d, h if hi else None))]
            sz2 = np.array((.118, .016, .15)); H2 = sz2 / 2
            def h2(P, N): f = (N[:, 1] < -.4); e = (P[:, 0] / H2[0]) ** 2 + (P[:, 2] / H2[2]) ** 2; g = np.abs(((P[:, 2] + np.abs(P[:, 0]) * .45) / .021) % 1 - .5); return f * (-.0022 * ss(.12, .03, g) * (e < .62) * (e > .12) + .0018 * ss(.95, .8, e))
            def d2(P): P = P.copy(); P[:, 0] *= 1 - .34 * np.abs(P[:, 2] / H2[2]) ** 2.2; P[:, 1] -= .013 + .015 * (1 - (P[:, 2] / H2[2]) ** 2) * (1 - (P[:, 0] / H2[0]) ** 2);  return bend(P, R + .006)
            r.append((shell, softbox(sz2, .007, (60, 4, 74) if hi else (4, 1, 4), 4 if hi else 1, d2, h2 if hi else None)))
            for m, o in r:                              # align with the leg
                q = Vector((0, 0, -1)).rotation_difference(Vector(ax)).to_matrix(); setco(o, co(o) @ np.array(q).T + kn + [0, .0, .0])
            return r
        k.add(s + 'Knee', w, pad)
        strap(k, s + 'KneeStrapA', {s + 'UpLeg': .75, s + 'Leg': .25}, ss_, kn - ax * .068, ax, .16, .026); strap(k, s + 'KneeStrapB', {s + 'Leg': 1}, ss_, kn + ax * .078, ax, .16, .026)
def belt(k, S, right='holster'):
    z = 1.028; lp, ln = S['torso'].loop((0, -.02, z), (0, 0, 1), .32, 96, 3, .002, ref=(0, 1, 0)); w = {'Hips': 1}
    k.add('belt', w, lambda hi: [('webbing', ribbon(lp[::1 if hi else 4], ln[::1 if hi else 4], .046, .006, True, k=2 if hi else 1, ridges=9))])
    def spot(a): i = int(round((a % 360) / 360 * 96)) % 96; return i
    def on(ang, dz=0, out=0):                           # ang: 0 front, + to the character's left
        d = np.array([math.sin(math.radians(ang)), -math.cos(math.radians(ang)), 0]); h, _ = S['torso'].ray(np.array([0, -.02, z]) + d * .4, -d); return h + d * (.008 + out) + [0, 0, dz], (0, 0, ang)
    f, r = on(0); k.add('beltbuckle', w, at(lambda hi: [('gun', box((.05, .011, .036), (0, -.004, 0), .003, 3 if hi else 1)), ('gun', box((.034, .008, .044), (0, -.006, 0), .003, 3 if hi else 1))], f, r))
    def add(name, ang, size, dz=0, **kw): p, r = on(ang, dz, size[1] / 2); k.add(name, w, at(pouch(size, **kw), p, r))
    add('bpouchL1', 48, (.075, .034, .11), -.01, flap=.035, seed=1); add('bpouchL2', 78, (.08, .042, .13), -.02, flap=.04, webs=0, seed=2); add('dump', 128, (.15, .045, .13), -.03, puff=.012, wr=.004, flap=.03, seed=3, n=3); add('ifak', 180, (.17, .06, .11), .0, puff=.009, webs=2, seed=4, n=3); add('bpouchR2', -128, (.085, .04, .12), -.01, flap=.04, seed=5)
    p, r = on(-48, 0, .016); k.add('mags2', w, at(many(at(pouch((.034, .026, .085), .002, seed=7), (-.02, 0, 0)), at(pouch((.034, .026, .085), .002, seed=8), (.02, 0, 0)), lambda hi: [('plastic', box((.026, .016, .03), (sx, 0, .05), .003, 3 if hi else 1)) for sx in (-.02, .02)]), p, r))
    if right == 'holster':
        th = J['RightUpLeg']['head']; c = np.array([-.13, 0, .80]); h, _ = S['pants'].ray(c + [-.3, -.01, 0], (1, 0, 0)); w2 = {'RightUpLeg': .92, 'Hips': .08}
        def hol(hi):
            b = 3 if hi else 1; r = [('plastic', extrude([(-.045, -.085), (.012, -.1), (.03, -.02), (.05, .035), (.045, .06), (-.048, .055)], .036, .007, b + 1)), ('cordura', box((.012, .13, .2), (.02, 0, .0), .004, b))]
            r += [('gun', extrude([(-.05, .05), (-.05, .088), (.052, .088), (.056, .07), (.048, .05)], .026, .003, b)), ('plastic', place(extrude([(.012, .06), (.02, .062), (.055, .062), (.078, .0), (.04, -.004)], .027, .006, b + 1), (0, 0, 0)))]
            if hi: r += [('steel', x) for x in guns.screws([(-.0185, -.02, -.05), (-.0185, .01, .02), (-.0185, -.03, .03)], .004)] + [('plastic', box((.0375, .05, .004), (0, -.005, z), .001, 2)) for z in (-.03, -.045, -.06)]
            r.append(('webbing', box((.004, .04, .14), (.024, 0, .14), .001, 1))); return r
        k.add('holster', w2, at(hol, h + [-.026, 0, .01], (0, -4, 0)))
        for i, zz in enumerate((.845, .755)): strap(k, f'thigh{i}', w2, S['pants'], (-.14, 0, zz), (-.1, 0, -1), .18, .032)

# ---- plate carrier -----------------------------------------------------------------------------------------------------
YF, YB, ZC, CF, CB = -.176, .1, 1.283, 1.5, 1.25
def onfront(x, z, d): t = math.atan(2 * CF * x); return np.array([x, YF - .0175 + CF * x * x, z]) + np.array([math.sin(t), -math.cos(t), 0]) * (d / 2 + .001), (0, 0, math.degrees(t))
def onback(x, z, d): t = math.atan(2 * CB * x); return np.array([x, YB + .0165 - CB * x * x, z]) + np.array([math.sin(t), math.cos(t), 0]) * (d / 2 + .001), (0, 0, 180 - math.degrees(t))
def carrier(k, S, side='webbing', thick=.034, cord='cordura'):
    sz = np.array((.316, thick, .36)); H = sz / 2; tp = lambda z: 1 - .36 * ss(.075, .178, z) - .05 * ss(-.12, -.178, z)
    def bag(front):
        def make(hi):
            def h(P, N):
                f = N[:, 1] < -.5; m, _ = molle(P, -.158, .03); v = (np.abs(P[:, 0]) < .1) * (P[:, 2] > .045) * (P[:, 2] < .115); return f * (m * (np.abs(P[:, 0]) < .135) + seam(P, H, .008) + v * .0012) + fbm(P, 26, 3, 2) * .0018 + fbm(P, 9, 2, 6) * .003
            def d(P): P = P.copy(); P[:, 0] *= tp(P[:, 2]); P[:, 1] -= .006 * (1 - (P[:, 0] / H[0]) ** 2) * (P[:, 1] < 0); c = CF if front else CB; P[:, 1] += c * P[:, 0] ** 2; P[:, 1] += .02 * ss(.06, .178, P[:, 2]) * (1 if front else .3); return P
            o = softbox(sz, .011, (90, 6, 110) if hi else (6, 1, 5), 5 if hi else 1, None, h if hi else None)
            m = None
            if hi: m = two(o, cord, 'webbing', lambda c, n: (n[:, 1] < -.4) & (np.abs(c[:, 0]) < .135) & molle(c, -.158, .03)[1]); o.data.materials.append(mat('velcro')); q = np.empty(len(o.data.polygons) * 3); o.data.polygons.foreach_get('center', q); q = q.reshape(-1, 3); mi = np.empty(len(q), np.int32); o.data.polygons.foreach_get('material_index', mi); mi[(np.abs(q[:, 0]) < .1) & (q[:, 2] > .045) & (q[:, 2] < .115) & (q[:, 1] < -.012)] = 2; o.data.polygons.foreach_set('material_index', mi)
            setco(o, d(co(o).astype(float))); place(o, (0, 0, 0), None if front else (0, 0, 180)); place(o, (0, YF if front else YB, ZC)); return [m or (cord, o)]
        return make
    k.add('platefront', VEST, bag(True)); k.add('plateback', VEST, bag(False))
    for sx in (-1, 1):                                   # cummerbund
        def cb(hi, sx=sx):
            z0, z1 = 1.112, 1.262
            def fn(U, Vv):
                a = np.radians(-58 + 118 * U); per = Vv * 2; out = per <= 1; vv = np.where(out, per, 2 - per); z = z0 + (z1 - z0) * vv; e = 2 / 2.4; rx, ry = .172, .137; ca, sa = np.cos(a), np.sin(a); x = np.sign(ca) * np.abs(ca) ** e * rx; y = -.036 + np.sign(sa) * np.abs(sa) ** e * ry; P = np.column_stack([x, y, z]); n = np.column_stack([ca / rx, sa / ry, 0 * ca]); n /= np.linalg.norm(n, axis=1, keepdims=True); t = np.where(out, .0095, 0.)
                if hi: L = U * .33; m, _ = molle(np.column_stack([L, 0 * L, z - z0]), .012, .13); t = t + out * (m + fbm(P, 30, 3, 8) * .0015)
                t = t * np.minimum(1, np.minimum(vv, 1 - vv) * 14 + .35); P = P + n * t[:, None]; P[:, 0] *= sx; return P
            P, Fq = grid(fn, 90 if hi else 9, 96 if hi else 6, False, True); m = 96 if hi else 6; Fq += [tuple(range(m)), tuple(range(len(P) - m, len(P)))]; o = recalc(obj('cb', P, Fq)); return [two(o, 'cordura', 'webbing', lambda c, n: molle(np.column_stack([np.arctan2(c[:, 1] + .036, np.abs(c[:, 0])) * .16, 0 * c[:, 0], c[:, 2] - z0]), .012, .13)[1])] if hi else [('cordura', o)]
        k.add(f'cummer{sx}', VEST, cb)
        pts = [np.array([sx * .088, YF + .012, 1.435])]; nr = [np.array([0, -1, .1])]
        for y in np.linspace(-.105, .075, 9): h, n = S['shirt'].ray((sx * .095, y, 1.8), (0, 0, -1)); pts.append(h + [0, 0, .005]); nr.append(n)
        pts.append(np.array([sx * .088, YB - .004, 1.435])); nr.append(np.array([0, 1, .1])); p = spline(pts, 40); nn = spline(nr, 40); p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        k.add(f'shoulder{sx}', {'Spine2': .92, s_(sx) + 'Shoulder': .08}, lambda hi, p=p, nn=nn: [(cord, ribbon(p[::1 if hi else 4], nn[::1 if hi else 4], .078, .021, k=2 if hi else 1)), ('webbing', ribbon(p[::1 if hi else 4] + nn[::1 if hi else 4] * .0205, nn[::1 if hi else 4], .044, .004, k=2 if hi else 1, ridges=7))])
        q, qn = p[6] + nn[6] * .024, nn[6]; pit = math.degrees(math.atan2(-qn[1], qn[2])); k.add(f'sbuckle{sx}', {'Spine2': 1}, at(lambda hi: buckle(hi, .036), q, (pit - 90, 0, 0)))
    k.add('drag', VEST, lambda hi: [('webbing', tube([(-.05, YB + .022, 1.44), (-.04, YB + .04, 1.462), (.04, YB + .04, 1.462), (.05, YB + .022, 1.44)], .006, 16 if hi else 6, 10 if hi else 5))])
def s_(sx): return 'Left' if sx > 0 else 'Right'
def magtops(hi, n=1, w=.066):
    r = []
    for i in range(n):
        y = (i - (n - 1) / 2) * .026; r.append(('polymag', softbox((w, .022, .062), .004, (3, 1, 3) if hi else (1, 1, 1), 3 if hi else 1)));place(r[-1][1], (0, y, .03)); r.append(('polymag', box((w + .005, .027, .011), (0, y, .06), .003, 3 if hi else 1)))
        if hi: r += [('polymag', box((w * .8, .0245, .0025), (0, y, z), .0008, 2)) for z in (.028, .036, .044)] + [('webbing', box((.012, .003, .05), (.01, y - .013, .035), .001, 2))]
    return r
def frontmags(k, z=1.182, doubled=False):
    for i, x in enumerate((-.096, 0, .096)):
        d = .056 if doubled else .046; p, r = onfront(x, z, d); k.add(f'magp{i}', VEST, at(many(pouch((.086, d, .128), .003, seed=20 + i, wr=.0014, webs=2), at(lambda hi: magtops(hi, 2 if doubled else 1), (0, 0, .05)), lambda hi: [('bungee', tube([(-.03, -d / 2 - .001, .05), (-.028, -.008 - d / 4, .1), (0, -.0, .121), (.028, -.008 - d / 4, .1), (.03, -d / 2 - .001, .05)], .0026, 20 if hi else 8, 8 if hi else 4)), ('plastic', box((.016, .006, .022), (0, -.004, .125), .002, 3 if hi else 1))]), p, r))
def admin(k, extra=True):
    p, r = onfront(0, 1.352, .036); k.add('admin', VEST, at(many(pouch((.18, .036, .1), .006, flap=.028, seed=31, webs=0, n=3), lambda hi: [('patch', place(softbox((.072, .004, .04), .0015, (12, 1, 6) if hi else (1, 1, 1), 2 if hi else 1), (.0, -.0235, -.012)))]), p, r))
    if not extra: return
    p, r = onfront(-.112, 1.33, .02); k.add('chem', VEST, at(lambda hi: [('chem', lathe([(-.045, .003), (-.042, .006), (.04, .006), (.044, .0045)], 14 if hi else 6, (dx, -.002, 0), 'z')) for dx in (-.007, .008)] + [('webbing', box((.034, .012, .012), (0, 0, z), .002, 2 if hi else 1)) for z in (-.02, .018)], p, (0, 8, r[2])))
    p, r = onfront(.108, 1.375, .02); k.add('ptt', VEST, at(lambda hi: [('plastic', box((.036, .017, .05), (0, 0, 0), .004, 3 if hi else 1)), ('rubber', lathe([(0, .011), (.004, .011), (.0055, .009)], 20 if hi else 8, (0, -.0145, .004), 'y'))], p, r))
def radio(k, sx=1, ang=118):
    a = math.radians(ang - 90); c = np.array([sx * .186 * math.cos(a), -.036 + .152 * math.sin(a), 1.215]); rot = (0, 0, sx * ang)
    k.add('radio', VEST, at(many(pouch((.072, .042, .14), .003, seed=40, webs=2), lambda hi: [('plastic', place(softbox((.06, .034, .06), .005, (6, 3, 6) if hi else (1, 1, 1), 3 if hi else 1), (0, 0, .075))), ('plastic', lathe([(.1, .009), (.118, .009), (.12, .007)], 16 if hi else 7, (.017, 0, 0), 'z')), ('rubber', tube([(-.016, 0, .1), (-.016, 0, .14), (-.018, .004, .24), (-.03, .02, .36)], .0045, 14 if hi else 6, 10 if hi else 5, radii=[.0065, .0065, .004, .0032, .0028]))]), c, rot)); return c
def cable(k, name, pts, r=.0032, w=VEST): k.add(name, w, lambda hi: [('rubber', tube(pts, r, 48 if hi else 14, 8 if hi else 4))])
def sidepouches(k, sx, frag=True, seed=50):
    a = math.radians(-14); c = np.array([sx * .196 * math.cos(a), -.036 + .16 * math.sin(a), 1.185]); k.add(f'side{sx}', VEST, at(pouch((.105, .058, .15), .009, flap=.045, seed=seed, webs=0), c, (0, 0, sx * 78)))
    if frag:
        a = math.radians(-46); c = np.array([sx * .178 * math.cos(a), -.036 + .15 * math.sin(a), 1.2])
        def fr(hi):
            r = [('cordura', place(softbox((.058, .05, .07), .012, (10, 8, 12) if hi else (1, 1, 1), 4 if hi else 1), (0, 0, -.02))), ('olive', lathe([(-.03, .016), (-.02, .026), (.0, .0305), (.018, .028), (.03, .018), (.036, .011)], 24 if hi else 9, (0, 0, .012), 'z')), ('steel', lathe([(.034, .0085), (.055, .0085), (.057, .006)], 14 if hi else 6, (0, 0, .012), 'z')), ('steel', extrude([(-.012, .066), (.006, .07), (.02, .062), (.032, .02), (.028, .02), (.016, .055), (-.012, .06)], .011, .001, 2 if hi else 0))]
            if hi: r += [('steel', tube([(.0 + .012 * math.cos(t), -.012, .064 + .012 * math.sin(t)) for t in np.linspace(0, 5.6, 8)], .0011, 24, 6)), ('webbing', box((.02, .058, .003), (0, 0, .05), .001, 1))]
            return r
        k.add(f'frag{sx}', VEST, at(fr, c, (0, 0, sx * 44)))
def pack(k, size=(.27, .115, .40), z=1.29, big=False):
    y0 = YB + .02; p = np.array([0, y0 + size[1] / 2, z]); w = {'Spine2': .78, 'Spine1': .22}; k.add('pack', w, at(pouch(size, .018, ('packcloth', 'webbing'), .1, 2 if not big else 3, .0055, 60, .022, n=4), p, (0, 0, 180)))
    k.add('packfront', w, at(pouch((size[0] * .78, .05, size[2] * .5), .012, ('packcloth', 'webbing'), .0, 3, .004, 61, .014, n=3), p + [0, size[1] / 2 + .028, -size[2] * .17], (0, 0, 180)))
    k.add('packtop', w, at(pouch((size[0] * .7, .035, size[2] * .2), .01, ('packcloth', 'webbing'), .0, 0, .004, 62, .012, n=2), p + [0, size[1] / 2 + .022, size[2] * .3], (0, 0, 180)))
    for sx in (-1, 1):
        for zz in (-.1, .06): 
            yb = y0 + .004; x = sx * (size[0] / 2 + .004); pts = [(x * .97, yb, z + zz), (x + sx * .006, yb + size[1] * .5, z + zz), (x * .96, yb + size[1] + .004, z + zz), (sx * size[0] * .36, yb + size[1] + .03, z + zz)]; q = spline(pts, 20); t = tangents(q, False); nn = np.cross(t, [0, 0, 1.]) * sx; k.add(f'pstrap{sx}{zz}', w, lambda hi, q=q, nn=nn: [('webbing', ribbon(q[::1 if hi else 5], nn[::1 if hi else 5], .022, .003, k=2 if hi else 1, ridges=5))])
            k.add(f'pbuck{sx}{zz}', w, at(lambda hi: buckle(hi, .024), (x + sx * .008, yb + size[1] * .45, z + zz), (0, 90, sx * 90)))
        k.add(f'pside{sx}', w, at(pouch((size[1] * .8, .045, size[2] * .45), .01, ('packcloth', 'webbing'), .05 if sx > 0 else 0, 0, .004, 63 + sx, .012, n=2), (sx * (size[0] / 2 + .02), y0 + size[1] / 2, z - size[2] * .22), (0, 0, 90 * sx)))
    if big: k.add('roll', w, lambda hi: [('packcloth', tube([(-.16, y0 + .07, z - .24), (0, y0 + .075, z - .243), (.16, y0 + .07, z - .24)], .052, 40 if hi else 4, 40 if hi else 10))] + [('webbing', lathe([(x - .011, .054), (x + .011, .054)], 32 if hi else 10, (0, y0 + .074, z - .242), 'x')) for x in (-.09, .09)])
def gaiter(k, seed=1, big=1., m='knit'):
    c = np.array([0, -.047, 1.562])
    def mk(hi):
        def fn(U, Vv):
            a, b = U * 2 * np.pi, Vv * 2 * np.pi; rx, ry = .083, .093; r = .031 * big; fold = np.zeros(len(a))
            for i, (f, g, ph, am) in enumerate(((1, 3, .4, .006), (2, 4, 1.7, .005), (3, 5, 2.9, .003))): fold += am * np.sin(f * a + g * b + ph + seed + 1.2 * np.sin(a * 2 + i))
            fold = fold * .7 + .015 * big * (np.abs(np.sin(1.5 * b + a + .7 * np.sin(2 * a + seed))) - .62) + .005 * (np.abs(np.sin(2.5 * b - 2 * a + 1.3 * np.sin(a + seed))) - .6)   # wrapped layers: round crests, sharp valleys
            P0 = np.column_stack([np.cos(a), np.sin(a), 0 * a]); rr = r + fold; h = 1.45 + .35 * (np.sin(a) < 0) * -np.sin(a); P = c + P0 * np.column_stack([rx + rr * np.cos(b), ry + rr * np.cos(b), 0 * a]); P[:, 2] += rr * np.sin(b) * h - .022 * -np.sin(a) * (np.sin(a) < 0); fr = np.clip(-np.sin(a), 0, 1) ** 5 * np.clip(-np.sin(b) + .25, 0, 1); P[:, 2] -= .055 * big * fr; P[:, 1] -= .012 * fr; return P
        P, Fq = grid(fn, 260 if hi else 30, 110 if hi else 12, True, True); o = recalc(obj('ga', P, Fq))
        if hi: a = co(o); n = normals(o); setco(o, a + n * (fbm(a, 34, 4, seed) * .003)[:, None])
        return [(m, o)]
    k.add('gaiter', {'Neck': .45, 'Spine2': .55}, mk)

# ---- street clothes: jacket skirt, hoods, beanie, armbands ---------------------------------------------------------------
def skirt(k, S, m='plain', z0=.895, seed=1, ease=0):
    A = np.linspace(0, 2 * np.pi, 145)[:-1]; Zs = np.linspace(1.125, z0, 12); R_ = np.zeros((12, 144)); c = np.array([0, -.03, 0])
    for i, z in enumerate(Zs):
        for j, a in enumerate(A): d = np.array([math.sin(a), -math.cos(a), 0]); h, _ = S['torso'].ray(c + d * .45 + [0, 0, z], -d); R_[i, j] = np.linalg.norm((h - c)[:2]) if h is not None else .15
    for i in range(1, 12): R_[i] = np.maximum(R_[i], R_[i - 1] * .985)
    for _ in range(10): R_ = (np.roll(R_, 1, 1) + 2 * R_ + np.roll(R_, -1, 1)) / 4
    from scipy.ndimage import map_coordinates
    def mk(hi):
        nv = 90 if hi else 12
        def fn(U, Vv):
            per = Vv * 2; out = per <= 1; v = np.where(out, per, 2 - per); r = map_coordinates(R_, [v * 11, (U * 144) % 144], order=1, mode='grid-wrap') if False else map_coordinates(np.concatenate([R_, R_[:, :1]], 1), [v * 11, (U % 1) * 144], order=1)
            a = U * 2 * np.pi; z = Zs[0] + (z0 - Zs[0]) * v; r = r + .009 + ease * np.minimum(1, v * 3) + .013 * np.sin(np.pi * np.minimum(v / .86, 1)) - .001 * v - np.where(out, 0, .005); d = np.column_stack([np.sin(a), -np.cos(a), 0 * a]); P = c + d * r[:, None]; P[:, 2] = z - .018 * v * (d[:, 1] > 0) * d[:, 1]
            if hi: P += d * (out * ((np.abs(np.sin(a * 7 + 5 * v + 2 * np.sin(a * 3 + seed))) - .6) * .006 * ss(.0, .3, v) * ss(1, .8, v) + fbm(P * [1, 1, .6], 14, 3, seed) * .006 - .0022 * np.exp(-((v - .86) / .012) ** 2) + (.001 + .0014 * np.sin(a * 110)) * (v > .87) - .003 * np.exp(-(np.abs(((a + np.pi) % (2 * np.pi)) - np.pi) / .02) ** 2)))[:, None]
            return P
        P, Fq = grid(fn, 300 if hi else 34, nv, True, True); o = recalc(obj('skirt', P, Fq))
        if hi: folds.tag(o, np.zeros(len(o.data.vertices)), np.full(len(o.data.vertices), 12.))
        return [(m, o)]
    k.add('skirt', 'body', mk)
def hoodown(k, m='plain', seed=1, big=1.):              # collar at the throat, hood lying in folds on the back
    c = np.array([0, -.035, 1.548])
    def mk(hi):
        def fn(U, Vv):
            a, b = U * 2 * np.pi, Vv * 2 * np.pi; bk = np.clip(np.sin(a), 0, 1) ** 1.3; fr = np.clip(-np.sin(a), 0, 1); r = .019 + .034 * bk * big; r = r + (.004 + .012 * bk) * (np.abs(np.sin(1.5 * b + a + .8 * np.sin(2 * a + seed))) - .6)
            P0 = np.column_stack([np.cos(a), np.sin(a), 0 * a]); P = c + P0 * np.column_stack([.078 + r * np.cos(b), .086 + r * np.cos(b) + .022 * bk, 0 * a]); P[:, 2] += r * np.sin(b) * (1.75 - .1 * bk) - .034 * bk - .012 * fr; return P
        P, Fq = grid(fn, 240 if hi else 28, 90 if hi else 11, True, True); o = recalc(obj('hd', P, Fq))
        if hi: a = co(o); n = normals(o); setco(o, a + n * (fbm(a, 26, 3, seed) * .003)[:, None]); folds.tag(o, np.zeros(len(o.data.vertices)), np.full(len(o.data.vertices), 13.))
        return [(m, o)]
    k.add('hood', {'Neck': .3, 'Spine2': .7}, mk)
def hoodup(k, m='plain', seed=2):
    o = headmesh(34, .024, 1.555); a = co(o); a[:, 1] += .02 * ss(-.02, .06, a[:, 1]) * ss(1.6, 1.8, a[:, 2]); a[:, 2] += .016 * ss(1.76, 1.84, a[:, 2]); a[:, 1] += .012 * ss(1.7, 1.8, a[:, 2]) * ss(-.04, .04, a[:, 1]); setco(o, a); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda p: p.y < -.055 and (abs(p.x) / .070) ** 2.6 + (abs(p.z - 1.683) / .098) ** 2.6 < 1)(f.calc_center_median())], context='FACES'); bm.to_mesh(o.data); bm.free(); mod(o, 'SMOOTH', iterations=3); mod(o, 'SUBSURF', levels=1); freeze(o); a = co(o); n = normals(o); d = (np.abs(a[:, 0]) / .070) ** 2.6 + (np.abs(a[:, 2] - 1.683) / .098) ** 2.6; h = fbm(a * [1, 1, .8], 13, 3, seed) * .008 + (np.abs(np.sin(a[:, 1] * 46 + a[:, 2] * 24 + 3 * a[:, 0] * 9)) - .6) * .0045 * ss(-.08, .0, a[:, 1]) + .005 * np.exp(-((d - 1.12) / .16) ** 2) * (a[:, 1] < -.03)
    setco(o, a + n * h[:, None]); mod(o, 'SOLIDIFY', thickness=.007, offset=-1); freeze(o); recalc(o, 0); folds.tag(o, np.zeros(len(o.data.vertices)), np.full(len(o.data.vertices), 14.)); k.add('hoodup', 'head', [(m, o)], 1500)
def beanie(k, m='accent', seed=3):
    o = headmesh(16, .0065, 1.6); bm = bmesh.new(); bm.from_mesh(o.data); lim = lambda p: 1.7485 - .23 * (p.y + .04)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if (lambda p: p.z < lim(p))(f.calc_center_median())], context='FACES'); bm.to_mesh(o.data); bm.free(); mod(o, 'SUBSURF', levels=2); freeze(o); a = co(o); n = normals(o); e = a[:, 2] - (1.7485 - .23 * (a[:, 1] + .04)); ph = np.arctan2(a[:, 0], -(a[:, 1] + .04)); cuff = ss(.031, .027, e); T = folds.Folds(a, seed); T.many(6, e, ph, .036, .075, 0, 3.1, 1.1, .02, .0055, .0075); h = .0042 * cuff - .003 * np.exp(-((e - .031) / .003) ** 2) + (np.abs(np.sin(ph * 26)) - .5) * .0028 * ss(1.86, 1.83, a[:, 2]) + (T.h + fbm(a, 20, 3, seed) * .003) * (1 - cuff)
    a = a + n * h[:, None]; a[:, 2] -= .004 * ss(1.8, 1.87, a[:, 2]); a[:, 1] += .012 * ss(1.8, 1.87, a[:, 2]); setco(o, a); mod(o, 'SOLIDIFY', thickness=.005, offset=-1); freeze(o); recalc(o, 0); k.add('beanie', HW, [(m, o)], 900)
def armbands(k, S, sides=('Left', 'Right'), m='accent'):
    for s in sides: a, b = J[s + 'Arm']['head'], J[s + 'ForeArm']['head']; ax = (b - a) / np.linalg.norm(b - a); strap(k, s + 'Band', {s + 'Arm': 1}, S['shirt'], tuple(a + ax * .135), tuple(ax), .13, .046, .003, .0045, n=48, m=m, step=4, ref=(0, 1, 0))
# ---- head --------------------------------------------------------------------------------------------------------------
HC = np.array([0, -.052, 1.735]); HW = {'Head': 1}; EYE = 1.712
def headmesh(it=10, inf=.003, zlo=1.53): 
    o = bodypart('head', lambda v: V[v][2] > zlo and abs(V[v][0]) < .13 and V[v][1] > -.2); a = co(o); ear = (np.abs(a[:, 0]) > .07) & (np.abs(a[:, 2] - 1.70) < .05); a[ear, 0] = np.sign(a[ear, 0]) * (.07 + (np.abs(a[ear, 0]) - .07) * .25); setco(o, a); smooth(o, it, .5); mod(o, 'SUBSURF', levels=2); freeze(o); recalc(o, 0); a = co(o); n = normals(o); setco(o, a + n * inf); return o
EYES = np.array([np.mean([V[v] for i, x in enumerate(G) if x == g for v in F[i]], 0) for g in ('helper-l-eye', 'helper-r-eye')])
def balaclava(k, S, m='knit', skin=False):
    o = headmesh(14, .0035); bm = bmesh.new(); bm.from_mesh(o.data); mv = [v for v in bm.verts if 1.6 < v.co.z < 1.672 and v.co.y < -.1 and abs(v.co.x) < .05 and not v.is_boundary]
    ns = [v for v in bm.verts if 1.668 < v.co.z < 1.69 and v.co.y < -.1 and abs(v.co.x) < .024 and not v.is_boundary]
    for _ in range(26): bmesh.ops.smooth_vert(bm, verts=ns, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for _ in range(60): bmesh.ops.smooth_vert(bm, verts=mv, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data); bm.free()
    if skin:                                          # bare face in an eye slot, with real lids and eyes behind the knit
        f = bodypart('face', lambda v: abs(V[v][0]) < .078 and 1.655 < V[v][2] < 1.775 and V[v][1] < -.075); mod(f, 'SUBSURF', levels=3); freeze(f); recalc(f, 0); T = Surf([f]); a = co(o); n = normals(o)
        for i in np.nonzero((a[:, 1] < -.085) & (np.abs(a[:, 0]) < .074) & (a[:, 2] > 1.66) & (a[:, 2] < 1.77))[0]:
            h, _ = T.ray(a[i] + [0, -.08, 0], (0, 1, 0), .16)
            if h is not None: a[i, 1] = min(a[i, 1], h[1] - .0028)
        setco(o, a); mod(o, 'SMOOTH', iterations=2, factor=.5); mod(o, 'SUBSURF', levels=1); freeze(o)
        bm = bmesh.new(); bm.from_mesh(o.data); hole = lambda p: (abs(p.x) / .060) ** 3 + (abs(p.z - EYE - .001) / (.0205 - .004 * math.exp(-(p.x / .014) ** 2) * (p.z < EYE))) ** 2.6
        bmesh.ops.delete(bm, geom=[x for x in bm.faces if x.calc_center_median().y < -.07 and hole(x.calc_center_median()) < 1], context='FACES'); e = [x for x in bm.edges if x.is_boundary and x.verts[0].co.y < -.07 and x.verts[0].co.z > 1.66]; 
        for it, (dy, sc) in enumerate(((.0, 1.0), (.006, .985))):
            q = bmesh.ops.extrude_edge_only(bm, edges=e)['geom']; vs = [v for v in q if isinstance(v, bmesh.types.BMVert)]; e = [x for x in q if isinstance(x, bmesh.types.BMEdge)]
            for v in vs: v.co.y += dy; v.co.x *= sc
        bm.to_mesh(o.data); bm.free(); recalc(o, 0); mat_eye = [place(e_, tuple(c)) for c in EYES for e_ in (lathe([(-.0117 * math.cos(t), .0117 * math.sin(t) + 1e-5) for t in np.linspace(0, math.pi, 24)], 32, (0, 0, 0), 'y'),)]
        fa = co(f)                                    # relaxed lids, and nothing of the face left beyond the slot to poke through the knit
        for c in EYES: fa[:, 2] -= .0024 * np.exp(-((fa[:, 0] - c[0]) / .013) ** 2 - ((fa[:, 2] - c[2] - .0065) / .0045) ** 2) * (fa[:, 1] < -.07)
        setco(f, fa); bm = bmesh.new(); bm.from_mesh(f.data); bmesh.ops.delete(bm, geom=[x for x in bm.faces if hole(x.calc_center_median()) > 1.9], context='FACES'); bm.to_mesh(f.data); bm.free()
        k.add('face', HW, [('skin', f)], 1300, cull=True)
        k.add('eyes', HW, lambda hi: [('eye', place(lathe([(-.0117 * math.cos(t), .0117 * math.sin(t) + 1e-5) for t in np.linspace(0, math.pi, 24 if hi else 8)], 40 if hi else 12, (0, 0, 0), 'y'), tuple(c))) for c in EYES]); [bpy.data.objects.remove(x) for x in mat_eye]
    a = co(o); n = normals(o); h = folds.knit_folds(o, 3); rim = 0
    if skin: d = (np.abs(a[:, 0]) / .060) ** 3 + (np.abs(a[:, 2] - EYE - .001) / .0205) ** 2.6; rim = .0022 * np.exp(-((d - 1.35) / .3) ** 2) * (a[:, 1] < -.07)
    setco(o, a + n * (h + fbm(a * [1, 1, 1.7], 34, 3, 2) * .0012 + rim)[:, None])
    k.add('balaclava', 'head', [(m, o)], 2000, cull=True); S['head'] = Surf([k.p[-1]['hi']])
RH = np.array([.107, .1345, .118]); E2 = 2 / 2.25
def hdir(phi, el): ce, se = np.cos(el), np.sin(el); f = lambda x: np.sign(x) * np.abs(x) ** E2; cc = f(ce); return np.column_stack([f(np.sin(phi)) * cc * RH[0], -f(np.cos(phi)) * cc * RH[1], f(se) * RH[2]])
def hedge(phi): c = np.cos(phi); s = np.abs(np.sin(phi)); return np.interp(np.abs((phi + np.pi) % (2 * np.pi) - np.pi), np.radians([0, 35, 60, 78, 100, 125, 150, 180]), [.13, .14, .16, .25, .24, .02, -.22, -.3])
def helmpt(phi, el, off=0.): P = hdir(np.atleast_1d(phi), np.atleast_1d(el)); n = P / RH ** 2; n /= np.linalg.norm(n, axis=1, keepdims=True); return HC + P + n * off, n
def helmet(k, m='camo', cover=True, shroud=True):
    def mk(hi):
        def fn(U, Vv):
            phi = U * 2 * np.pi; t = Vv; e0 = hedge(phi); out = t < .72; te = np.where(out, 1 - t / .72, np.where(t < .8, 0, (t - .8) / .2 * .7)); el = e0 + (np.pi / 2 - .0005 - e0) * te; P, n = helmpt(phi, el); off = np.where(out, .0, np.where(t < .76, -.004, -.0095)) + .0022 * np.exp(-((te * (np.pi / 2 - e0)) / .035) ** 2) * out
            if hi and cover: off = off + out * (fbm(P, 24, 4, 5) * .0022 + fbm(P, 9, 2, 1) * .002 - .0016 * np.exp(-((np.abs(P[:, 0]) - .045) / .0016) ** 2) * (P[:, 2] > 1.76))
            elif hi: off = off + out * (-.0014 * np.exp(-((np.abs(P[:, 0]) - .052) / .0015) ** 2) + .0012 * (np.abs(P[:, 0]) < .03) * (P[:, 2] > 1.8))
            return P + n * off[:, None]
        P, Fq = grid(fn, 200 if hi else 26, 100 if hi else 12, True); o = recalc(obj('helm', P, Fq)); return [two(o, m, 'foam', lambda c, n: ((c - HC) * n).sum(1) < 0)] if hi else [(m, o)]
    k.add('helmet', HW, mk)
    def rails(hi):
        r = []
        for sx in (-1, 1):
            ph = np.radians(np.linspace(52, 128, 24 if hi else 6)) * sx; el = np.interp(np.degrees(np.abs(ph)), [52, 75, 100, 128], [.27, .36, .35, .16]); P, n = helmpt(ph, el, .001); r.append(('plastic', ribbon(P, n, .021, .0085, k=2 if hi else 1)))
            if hi: r += [('plastic', ribbon(*[x for x in (lambda q: helmpt(q, np.interp(np.degrees(np.abs(q)), [52, 75, 100, 128], [.27, .36, .35, .16]), .0085))(np.radians(np.linspace(a, a + 7, 4)) * sx)], .015, .0018, k=2)) for a in range(56, 122, 11)]
        return r
    k.add('rails', HW, rails); p, n = helmpt(0., .62, .001); pit = math.degrees(math.atan2(n[0][2], -n[0][1]))
    if shroud: k.add('shroud', HW, at(lambda hi: [('gun', softbox((.042, .009, .046), .004, (8, 2, 8) if hi else (1, 1, 1), 3 if hi else 1)), ('gun', box((.022, .008, .03), (0, -.0065, 0), .002, 3 if hi else 1))] + ([('foam', box((.012, .004, .014), (0, -.0108, .0), .001, 1))] if hi else []), p[0] - n[0] * -.003, (-pit, 0, 0)))
    p, n = helmpt(np.pi, .28, .012); pit = math.degrees(math.atan2(n[0][2], n[0][1])); k.add('battery', HW, at(pouch((.075, .026, .045), .003, seed=70, r=.006), p[0], (-pit, 0, 180)))
    p, n = helmpt(np.pi * .82, 1.0, .006); k.add('strobe', HW, at(lambda hi: [('plastic', softbox((.026, .012, .05), .005, (4, 2, 6) if hi else (1, 1, 1), 3 if hi else 1))], p[0], (-math.degrees(math.atan2(n[0][2], n[0][1])), 0, 180 - 22)))
    if not cover:
        for sx in (-1, 1): p, n = helmpt(np.radians(90) * sx, .85, .0005); k.add(f'hvel{sx}', HW, at(lambda hi: [('velcro', softbox((.07, .004, .05), .0015, (10, 1, 8) if hi else (3, 1, 1), 2 if hi else 1, lambda P: P + np.column_stack([0 * P[:, 0], P[:, 0] ** 2 * 3.2, 0 * P[:, 0]])))], p[0], (-math.degrees(math.asin(n[0][2])), 0, sx * 90)))
def chinstrap(k, S):
    for sx in (-1, 1):
        a, b, c = np.array([sx * .083, -.095, 1.755]), np.array([sx * .088, .01, 1.74]), np.array([0, -.148, 1.592]); j = np.array([sx * .066, -.075, 1.648])
        for i, pts in enumerate(((a, (a + j) / 2, j, (j + c) / 2 + [sx * .012, 0, -.004], c), (b, (b + j) / 2, j))):
            q = spline(pts, 24); s = [S['head'].near(x) for x in q]; q2 = np.array([h + n * .0015 for h, n in s]); nn = np.array([n for _, n in s]); q2[:2] = q[:2] * .5 + q2[:2] * .5
            for _ in range(3): q2[1:-1] = (q2[:-2] + 2 * q2[1:-1] + q2[2:]) / 4
            k.add(f'chin{sx}{i}', HW, lambda hi, q2=q2, nn=nn: [('webbing', ribbon(q2[::1 if hi else 4], nn[::1 if hi else 4], .018, .0040, k=2 if hi else 1, ridges=3))])
def headset(k, mic=1, band=False, x=.092):
    for sx in (-1, 1):
        def cup(hi):
            o = [('plastic', softbox((.058, .028, .078), .013, (14, 5, 18) if hi else (1, 1, 1), 5 if hi else 2, None, (lambda P, N: (N[:, 1] < -.5) * (.0018 * ((np.abs(P[:, 0]) < .017) & (np.abs(P[:, 2]) < .027)) - .0012 * (np.abs(P[:, 2]) < .0012))) if hi else None)), ('foam', place(softbox((.066, .018, .086), .0085, (10, 2, 14) if hi else (1, 1, 1), 4 if hi else 1), (0, .02, 0)))]
            if hi: o += [('plastic', lathe([(-.018, .0055), (-.0145, .006)], 14, (0, 0, -.018), 'y'))]
            return o
        k.add(f'cup{sx}', HW, at(cup, (sx * (x + .012), -.012, 1.697), (0, sx * 4, sx * 90)))
        k.add(f'arm{sx}', HW, lambda hi, sx=sx: [('steel', tube([(sx * (x + .016), -.012, 1.73), (sx * (x + .021), -.014, 1.755), (sx * (x + .012), -.02, 1.79)] if not band else [(sx * (x + .016), -.012, 1.73), (sx * (x + .012), -.012, 1.79), (sx * .06, -.012, 1.846), (0, -.012, 1.862)], .0032 if not band else .006, 16 if hi else 6, 8 if hi else 5))])
    k.add('mic', HW, lambda hi: [('plastic', tube([(mic * (x + .018), -.035, 1.675), (mic * .09, -.09, 1.655), (mic * .062, -.15, 1.64), (mic * .03, -.182, 1.637)], .0026, 24 if hi else 9, 8 if hi else 4)), ('foam', place(softbox((.026, .014, .014), .0065, (4, 2, 2) if hi else (1, 1, 1), 4 if hi else 1), (mic * .024, -.186, 1.636), (0, 0, mic * -18)))])
def bendface(P, R): a = P[:, 0] / R; r = R - P[:, 1]; return np.column_stack([np.sin(a) * r, -np.cos(a) * r, P[:, 2]])
def goggles(k, S, up=0.):
    def lift(P):                                      # parked on the front of the helmet
        if not up: return P
        q = P - HC + [0, -.011, .024]; c_, s_ = math.cos(up), math.sin(up); return HC + np.column_stack([q[:, 0], q[:, 1] * c_ + q[:, 2] * s_, -q[:, 1] * s_ + q[:, 2] * c_])
    R = .098; c = np.array([0, -.068, EYE - .001])
    def mk(hi):
        sz = np.array((.186, .034, .078)); H = sz / 2; shape = lambda x, z: np.where(z < 0, 1, 1); nose = lambda P: .016 * np.exp(-(P[:, 0] / .017) ** 2) * ss(.0, -.036, P[:, 2])
        def d(P): P = P.copy(); P[:, 2] += nose(P); P[:, 2] *= 1 - .2 * np.abs(P[:, 0] / H[0]) ** 3; return bendface(P, R)
        def h(P, N):
            e = np.maximum(np.abs(P[:, 0]) / .082, np.abs(P[:, 2] - .001) / .0285); f = N[:, 1] < -.5; return f * (-.0045 * ss(1.0, .97, e) + .0006 * (np.abs(e - 1.08) < .03)) + (np.abs(N[:, 2]) > .6) * -.0022 * ss(.3, .15, np.abs((P[:, 0] / .011) % 1 - .5)) * (np.abs(P[:, 0]) < .075)
        o = softbox(sz, .008, (120, 8, 56) if hi else (8, 1, 2), 5 if hi else 1, None, h if hi else None); r = None
        if hi: r = two(o, 'rubber', 'lens', lambda q, n: (n[:, 1] < -.7) & (np.maximum(np.abs(q[:, 0]) / .082, np.abs(q[:, 2] - .001) / .0285) < .97))
        setco(o, lift(d(co(o).astype(float)) + c)); return [r or ('rubber', o)]
    k.add('goggles', HW, mk)
    pts, nr = [], []
    for a in np.radians(np.linspace(68, 292, 40)): 
        z = np.interp(math.degrees(a), [68, 100, 180, 260, 292], [EYE + .004, 1.76, 1.768, 1.76, EYE + .004] if not up else [1.785, 1.775, 1.765, 1.775, 1.785]); el = math.asin(np.clip((z - HC[2]) / RH[2], -.3, .9)); p, n = helmpt(a, el, .0032); q = p[0] + n[0] * (.006 if 75 < math.degrees(a) < 130 or 230 < math.degrees(a) < 285 else 0); pts.append(q); nr.append(n[0])
    pts = np.array(pts); pts[0] = [math.sin(math.radians(56)) * .112, -.068 - math.cos(math.radians(56)) * .112, EYE]; pts[0] = lift(pts[:1])[0]; pts[-1] = pts[0] * [-1, 1, 1]
    for _ in range(4): pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
    nr = np.array(nr); k.add('gstrap', HW, lambda hi: [('elastic', ribbon(pts[::1 if hi else 3], nr[::1 if hi else 3], 0.032, .0042, k=2 if hi else 1, ridges=7))])
def glasses(k):
    R = .083; c = np.array([0, -.082, EYE + .001])
    def mk(hi):
        H = np.array((.158, .0035, .046)) / 2
        def d(P): P = P.copy(); P[:, 2] += .012 * np.exp(-(P[:, 0] / .012) ** 2) * ss(.004, -.02, P[:, 2]); P[:, 2] *= 1 - .28 * np.abs(P[:, 0] / H[0]) ** 2.5; P[:, 2] += .004 * (P[:, 0] / H[0]) ** 2; return bendface(P, R) + c
        o = [('lens', softbox(H * 2, .0016, (60, 1, 20) if hi else (10, 1, 2), 3 if hi else 1, d)), ('plastic', softbox((.158, .0065, .006), .002, (60, 1, 1) if hi else (10, 1, 1), 3 if hi else 1, lambda P: bendface(P + np.column_stack([0 * P[:, 0], 0 * P[:, 0], .0225 - .0035 * (P[:, 0] / H[0]) ** 2]), R) + c))]
        for sx in (-1, 1): a = .158 / 2 / R; s = np.array([sx * math.sin(a) * R, -math.cos(a) * R, 0]) + c + [0, 0, .012]; o.append(('plastic', tube([s, s + [sx * .006, .025, .002], [sx * .087, .0, EYE + .012]], .0035, 12 if hi else 4, 8 if hi else 4)))
        return o
    k.add('glasses', HW, mk)
def cap(k, m='camo2'):
    C = np.array([0, -.052, 1.757]); r = np.array([.094, .118, .098])
    def mk(hi):
        def fn(U, Vv):
            phi = U * 2 * np.pi; t = Vv; out = t < .8; el = np.where(out, -.08 + (np.pi / 2 + .079) * (1 - t / .8), -.08 + (t - .8) * 2); d = np.column_stack([np.sin(phi) * np.cos(el), -np.cos(phi) * np.cos(el), np.sin(el)]); s = 1 + np.where(out, 0, -.04) ; P = C + d * r * s[:, None]; P[:, 2] += .008 * (d[:, 1] < 0) * -d[:, 1] * (1 - d[:, 2])
            if hi: P += d * (out * (fbm(P, 22, 3, 9) * .0022 - .0016 * np.exp(-((np.abs(((phi / (2 * np.pi) * 6) % 1) - .5) - .5) / .012) ** 2) - .0015 * np.exp(-((el - .16) / .012) ** 2)))[:, None]
            return P
        P, Fq = grid(fn, 160 if hi else 20, 70 if hi else 9, True); o = [(m, recalc(obj('cap', P, Fq)))]
        def d(P): P = P.copy(); q = P[:, 1] / .04; w = .078 * np.sqrt(np.clip(1 - np.clip(-(P[:, 1] + .0) / .075, 0, 1) ** 2.4 * .75, .05, 1)); x = P[:, 0] / .08 * w; y = P[:, 1] + 0; back = np.sqrt(np.clip(1 - (x / .098) ** 2, 0, 1)); return np.column_stack([x, C[1] + .012 - back * r[1] + (y - .04) * 1.0, P[:, 2] + C[2] + .006 - 2.7 * x * x + .25 * (y - .04) * .6])
        o.append((m, softbox((.16, .08, .006), .0026, (50, 30, 1) if hi else (6, 2, 1), 3 if hi else 1, d, (lambda P, N: (np.abs(N[:, 2]) > .5) * -.0007 * (np.abs((P[:, 1] / .008) % 1 - .5) < .1)) if hi else None))); return o
    k.add('cap', HW, mk)
def gasmask(k, S):
    def face(v): p = V[v]; return p[2] > 1.585 and p[2] < 1.775 and p[1] < -.055 and abs(p[0]) < .085
    o = bodypart('mask', face); smooth(o, 25, .5); mod(o, 'SUBSURF', levels=2); freeze(o); recalc(o, 0); a = co(o); n = normals(o); bm = bmesh.new(); bm.from_mesh(o.data)
    setco(o, a + n * (.011 + fbm(a, 30, 2) * .0008 + .0015 * np.cos(a[:, 2] * 420) * (a[:, 2] < 1.655) * (np.abs(a[:, 0]) > .035))[:, None]); mod(o, 'SOLIDIFY', thickness=.009, offset=-1); freeze(o); bm.free(); recalc(o, 0); k.add('mask', HW, [('rubber', o)], 1100)
    R = .098; c = np.array([0, -.076, EYE + .001])
    def lens(hi):
        sz = np.array((.176, .02, .088)); H = sz / 2
        def h(P, N): e = np.maximum(np.abs(P[:, 0]) / .08, np.abs(P[:, 2]) / .0345); return (N[:, 1] < -.5) * (-.003 * ss(1, .965, e))
        o = softbox(sz, .007, (110, 5, 56) if hi else (8, 1, 2), 4 if hi else 1, None, h if hi else None); r = two(o, 'plastic', 'lens', lambda q, n: (n[:, 1] < -.7) & (np.maximum(np.abs(q[:, 0]) / .08, np.abs(q[:, 2]) / .0345) < .965)) if hi else None
        P = co(o).astype(float); P[:, 2] *= 1 - .24 * np.abs(P[:, 0] / H[0]) ** 2.6; P[:, 2] += .012 * np.exp(-(P[:, 0] / .02) ** 2) * ss(0, -.04, P[:, 2]); setco(o, bendface(P, R) + c); return [r or ('plastic', o)]
    k.add('visor', HW, lens)
    k.add('voice', HW, at(lambda hi: [('plastic', lathe([(.02, .032), (0, .034), (-.012, .034), (-.017, .029), (-.018, .02), (-.014, .018)], 36 if hi else 12, (0, 0, 0), 'y'))] + ([('gun', box((.044, .003, .0028), (0, -.0172, z), .0008, 1)) for z in (-.012, -.006, 0, .006, .012)] if hi else []), (0, -.181, 1.637), (22, 0, 0)))
    for sx in (1, -1): k.add(f'filter{sx}', HW, at(lambda hi: [('olive', lathe([(.0, .016), (-.012, .017), (-.013, .037), (-.018, .041), (-.05, .041), (-.055, .038), (-.056, .012)], 40 if hi else 14, (0, 0, 0), 'y'))] + ([('olive', lathe([(y, .041), (y - .001, .0424), (y - .003, .0424), (y - .004, .041)], 40, (0, 0, 0), 'y')) for y in (-.024, -.032, -.04)] if hi else []), (sx * .058, -.135, 1.63), (12, 0, sx * 58)))
def nvg(k):
    p, n = helmpt(0., .62, .02); p = p[0]
    def mk(hi):
        o = [('gun', box((.026, .03, .02), (0, -.004, .004), .003, 3 if hi else 1)), ('gun', box((.07, .022, .018), (0, -.022, .03), .004, 3 if hi else 1))]
        for sx in (-1, 1): o += [('gun', lathe([(-.03, .0155), (-.028, .0185), (.0, .0185), (.006, .0165), (.034, .0165), (.04, .0195), (.052, .0195), (.053, .016)], 28 if hi else 10, (sx * .033, -.024, .045), 'z')), ('glass', lathe([(-.0285, .015), (-.028, .015)], 28 if hi else 8, (sx * .033, -.024, .045), 'z')), ('glass', lathe([(.0495, .0155), (.05, .0155)], 28 if hi else 8, (sx * .033, -.024, .045), 'z'))]
        if hi: o += [('gun', lathe([(z, .0165), (z + .001, .0175), (z + .003, .0175), (z + .004, .0165)], 28, (sx * .033, -.024, .045), 'z')) for sx in (-1, 1) for z in (.01, .016, .022)]
        return o
    k.add('nvg', HW, at(mk, p + [0, .004, -.004], (-52, 0, 0)))
# ---- breacher armour --------------------------------------------------------------------------------------------------
def heavy(k, S):
    for s, sg in (('Left', 1), ('Right', -1)):
        a, b = J[s + 'Arm']['head'], J[s + 'ForeArm']['head']; ax = (b - a) / np.linalg.norm(b - a); R = .078; out = np.cross(ax, [0, 1, 0]); out *= np.sign(out[0] * sg); fw = np.cross(ax, out); M = np.stack([fw * -1, -out, -ax], 1); M[:, 0] *= np.sign(np.linalg.det(M))
        def pad(hi, M=M, a=a, ax=ax):
            r = []
            for i, (z, w, h, rr) in enumerate(((-.035, .2, .13, R + .012), (-.115, .17, .075, R - .002))):
                H = np.array((w, .016, h)) / 2; o = softbox(H * 2, .006, (50, 3, 36) if hi else (5, 1, 2), 4 if hi else 1, None, (lambda P, N: (N[:, 1] < -.5) * (seam(P, H, .008, .0014) + molle(P, -.05, .03)[0] * (i == 0)) + fbm(P, 30, 3, 4 + i) * .0016) if hi else None); rec = two(o, 'cordura', 'webbing', lambda c, n: (n[:, 1] < -.4) & molle(c, -.05, .03)[1] & (i == 0)) if hi else ('cordura', o); P = co(o).astype(float); q = bendface(P, rr); top = ss(.0, .065, P[:, 2] + (0 if i == 0 else -9)); q[:, 1] += top * .042 * (1 if i == 0 else 0); q[:, 2] -= .0; setco(o, (q + [0, 0, z]) @ M.T + a); r.append(rec)
            return r
        k.add(s + 'Pauldron', {s + 'Arm': .82, s + 'Shoulder': .18}, pad)
    def collar(hi):
        def fn(U, Vv): a = np.radians(-125 + 250 * U); per = Vv * 2; out = per <= 1; v = np.where(out, per, 2 - per); r = .118 + .014 * v + np.where(out, .012, 0) * np.minimum(1, np.minimum(v, 1 - v) * 8 + .3); P = np.column_stack([np.sin(a) * r, -.03 + np.cos(a) * r * 1.02, 1.515 + .085 * v - .02 * np.cos(a)]); return P + (np.column_stack([np.sin(a), np.cos(a), 0 * a]) * (out * (fbm(P, 28, 3, 3) * .002))[:, None] if hi else 0)
        m = 40 if hi else 4; P, Fq = grid(fn, 110 if hi else 14, m, False, True); Fq += [tuple(range(m)), tuple(range(len(P) - m, len(P)))]; return [('cordura', recalc(obj('col', P, Fq)))]
    k.add('collar', {'Spine2': .9, 'Neck': .1}, collar)
    k.add('groin', {'Hips': 1}, at(pouch((.17, .024, .2), .006, webs=3, taper=.35, seed=80, n=3), (0, -.172, .925), (4, 0, 0)))
    for sx in (-1, 1):                                    # shells on the chest rig
        a = math.radians(-20); 
    for i, x in enumerate((-.088, 0, .088)):
        p, r = onfront(x, 1.182, .046); k.add(f'bmag{i}', VEST, at(many(pouch((.084, .046, .13), .004, seed=90 + i, webs=2), at(lambda hi: magtops(hi, 1, .074), (0, 0, .05))), p, r))
    p, r = onfront(0, 1.36, .02)
    def shells(hi):
        o = [('webbing', box((.2, .006, .04), (0, .004, 0), .002, 2 if hi else 1))]
        for i in range(7): x = (i - 3) * .0265; y = 1.4 * x * x; o += [('shell', lathe([(-.034, .0085), (-.03, .0101), (.022, .0101), (.024, .009)], 18 if hi else 7, (x, -.008 + y, 0), 'z')), ('brass', lathe([(.0215, .0107), (.032, .0107), (.033, .0112), (.036, .0112)], 18 if hi else 7, (x, -.008 + y, 0), 'z'))]
        for i in range(7): x = (i - 3) * .0265; o.append(('elastic', place(softbox((.0245, .0235, .02), .009, (4, 3, 2) if hi else (1, 1, 1), 3 if hi else 1), (x, -.008 + 1.4 * x * x, -.006))))
        return o
    k.add('shells', VEST, at(shells, p, r))

def build(kind):
    reset(); k = Kit(); S = {}; pn, sh = loadcloth('pants'), loadcloth('shirt'); S['pants'] = Surf([pn]); S['shirt'] = Surf([sh]); bm = bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .19], context='VERTS'); bm.to_mesh(sh.data); bm.free(); S['torso'] = Surf([sh, pn]); bpy.data.objects.remove(pn); bpy.data.objects.remove(sh)
    sd = {'rifle': 1, 'breach': 5, 'marks': 9}[kind]; heavyset = kind == 'breach'; pants(k, S, 'denim', heavyset, sd, blouse=heavyset, cargo=kind != 'rifle'); shirt(k, 'plain', sd, S, False); gloves(k, S); boots(k, sm='rubber' if heavyset else 'solew'); armbands(k, S, ('Left', 'Right') if heavyset else ('Left',) if kind == 'rifle' else ('Right',)); balaclava(k, S, skin=kind != 'breach')
    if kind == 'rifle':                                   # softshell, jeans, light plates, beanie
        skirt(k, S, z0=.948, seed=1); hoodown(k); carrier(k, S); frontmags(k); admin(k, False); radio(k, 1); sidepouches(k, -1, False, 52); beanie(k)
    if kind == 'breach':                                  # the heavy: bump helmet, mask, thick vest, pads
        belt(k, S); kneepads(k, S); carrier(k, S, thick=.044); heavy(k, S); radio(k, -1); sidepouches(k, 1, True, 54); sidepouches(k, -1, True, 55); helmet(k, 'shell', False); headset(k, x=.094); k.p = [p for p in k.p if p['name'] != 'mic']; gasmask(k, S)
    if kind == 'marks':                                   # grey hoodie with the hood up, slim chest rig, day pack
        skirt(k, S, z0=.915, seed=4, ease=.013); hoodown(k, seed=4, big=.55); hoodup(k); carrier(k, S, thick=.028); frontmags(k, 1.175); radio(k, 1); pack(k, (.26, .10, .38), 1.29)
    pts = None
    def gun(which): 
        def f(hi): nonlocal pts; A, B, pts = guns.rifle(kind, hi); D = (A, B)[which]; other = (B, A)[which]; [bpy.data.objects.remove(o) for l in other.values() for o in l]; return [(m, place(o, GUNREST)) for m, l in D.items() for o in l]
        return f
    k.add('gun', {'weapon': 1}, gun(0)); k.add('gunmag', {'mag': 1}, gun(1)); keep = {x[n].name for x in k.p for n in ('hi', 'lo')}
    for o in list(bpy.data.objects):
        if o.name not in keep: bpy.data.objects.remove(o)
    return k, pts
if __name__ == '__main__':
    pal = {'camo': (.17, .16, .11), 'camo2': (.12, .12, .085), 'plain': (.045, .06, .085), 'cordura': (.014, .015, .017), 'webbing': (.03, .032, .035), 'knit': (.05, .05, .045), 'leather': (.2, .15, .09), 'rubber': (.02, .02, .02), 'glove': (.06, .055, .045), 'packcloth': (.12, .11, .08), 'skin': (.5, .32, .24), 'lens': (.02, .025, .03), 'shell': (.05, .05, .052), 'eye': (.6, .6, .58), 'velcro': (.1, .09, .07), 'patch': (.4, .1, .04), 'accent': (.4, .1, .04), 'denim': (.07, .1, .18), 'solew': (.55, .54, .5), 'polyt': (.22, .17, .11), 'brass': (.6, .4, .15), 'olive': (.09, .1, .06), 'chem': (.3, .7, .3), 'elastic': (.05, .05, .05), 'lace': (.08, .07, .05), 'foam': (.02, .02, .02), 'bungee': (.05, .05, .04)}
    for kind in sys.argv[1:] or ['rifle', 'breach', 'marks']:
        t = time.time(); k, P = build(kind); print(kind, 'built', round(time.time() - t), 'tris', sum(sum(len(p.vertices) - 2 for p in x['lo'].data.polygons) for x in k.p), 'hi', sum(len(x['hi'].data.polygons) for x in k.p)); print(sorted(((x['name'], sum(len(p.vertices) - 2 for p in x['lo'].data.polygons)) for x in k.p), key=lambda x: -x[1])[:24])
        for m in bpy.data.materials: m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*pal.get(m.name, (.03, .03, .033)), 1); b.inputs['Roughness'].default_value = .12 if m.name in ('lens', 'glass') else .45 if m.name in ('gun', 'steel', 'plastic', 'shell') else .85
        for x in k.p: x['lo'].hide_render = True
        for n, a in (('a', {}), ('b', {'yaw': 205}), ('h', {'target': (0, -.03, 1.45), 'dist': 1.7, 'yaw': 35}), ('l', {'target': (0, 0, .35), 'dist': 1.9, 'yaw': 30})): preview(f'{WORK}/{kind}_{n}.png', **{**dict(target=(0, 0, .92), dist=4.1, res=(800, 1100), samples=20), **a})
        for x in k.p: x['lo'].hide_render = False; x['hi'].hide_render = True
        preview(f'{WORK}/{kind}_lo.png', target=(0, 0, .92), dist=4.1, res=(800, 1100), samples=20)
