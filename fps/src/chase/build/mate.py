"""The companion, built with the tools of src/enemies/build (folds, kit, bake, paint, pack) from her own clothes and colours: WORK_DIR=... MH_DIR=... python mate.py [look]
WORK_DIR holds body.pkl and cloth_*.pkl from that build. `look` stops after preview renders of the dense model."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, f'{HERE}/../../enemies/build'); ARGS, sys.argv = sys.argv[1:], sys.argv[:1]
from kit import *; import kit, bake, paint, pack, guns
bake.MATS += ['scarf', 'cuff', 'back']                                    # her own cloths, after those the tools know
OUT = f'{HERE}/../assets'; TRIS = 13000; KIND = 'rifle'                # the tools know her under the name of the kind whose rifle she carries
WEAR = {'scarf': ('173a37', .96, 0, .9), 'plain': ('3b3d37', .88, 0, .85), 'denim': ('20242b', .93, 0, .95), 'cordura': ('24282a', .6, 0, 1), 'cuff': ('4b4a40', .85, 0, .9), 'back': ('4a443a', .6, 0, .25), 'webbing': ('35352f', .62, 0, .9), 'packcloth': ('32362f', .85, 0, 1), 'knit': ('2c2c2d', .97, 0, .9), 'accent': ('1d6b62', .9, 0, .9), 'glove': ('26282b', .62, 0, .5), 'leather': ('3a2817', .6, 0, .25), 'bungee': ('8a7b58', .9, 0, .6), 'solew': ('1b1a19', .8, 0, 0), 'elastic': ('3a3a38', .9, 0, .5), 'velcro': ('1f2022', .97, 0, .3), 'patch': ('1d6b62', .9, 0, .5), 'olive': ('3e4436', .5, 0, 0)}
# Sleeves: cloth pushed up into ridges round the elbow, drawn into slanting creases above and below it. Ridges are round, valleys sharp.
_shirt, _tag, _seen = kit.folds.combat_shirt, kit.folds.tag, {}
kit.folds.tag = lambda o, h, panel: (_seen.update(h=h, panel=panel), _tag(o, h, panel))[1]
def sleeves(o, seed):
    _shirt(o, seed); a = co(o).astype(float); n = normals(o); d = np.zeros(len(a))
    for s, sg in (('Left', 1), ('Right', -1)):
        A, B, C = J[s + 'Arm']['head'], J[s + 'ForeArm']['head'], J[s + 'Hand']['head']; L1, L2 = np.linalg.norm(B - A), np.linalg.norm(C - B); u, v = (B - A) / L1, (C - B) / L2; t1, t2 = (a - A) @ u, (a - B) @ v; low = t1 > L1; t = np.where(low, L1 + t2, t1); ax = np.where(low[:, None], v, u); r = a - np.where(low[:, None], B + np.outer(t2, v), A + np.outer(t1, u)); near = np.linalg.norm(r, axis=1) < .13; r /= np.linalg.norm(r, axis=1, keepdims=True) + 1e-9
        e1 = np.cross(u, (0, 0, 1.)); e1 /= np.linalg.norm(e1); ph = np.arctan2(r @ np.cross(u, e1), r @ e1); wob = fbm(a, 16, 3, seed + 90 + sg) * .5
        ridge = lambda k, sl, p0: (1 - np.abs(2 * ((t * k + sl * np.sin(ph + p0) + wob) % 1) - 1)) ** .7 - .55
        elbow = np.exp(-((t - L1) / .055) ** 2); up = ss(-.01, .035, t) * ss(L1 - .02, L1 - .07, t); down = ss(L1 + .03, L1 + .07, t) * ss(L1 + L2 - .035, L1 + L2 - .07, t)
        w = near * ss(.155, .195, a[:, 0] * sg); d += w * (.0115 * elbow * ridge(30, .55, .4) + .0095 * up * ridge(17, .8, 1.9 + sg) + .0065 * down * ridge(23, .7, .9) + .004 * (up + down)) * (1 - np.exp(-((t - .135) / .03) ** 4))
    setco(o, a + n * d[:, None]); _tag(o, _seen['h'] * .5 + d * 1.4, _seen['panel']); return o  # the paint darkens the valleys of these too
kit.folds.combat_shirt = sleeves
def cuffs(k, S):                                        # turned back twice over the glove, with a stitched edge
    for s in ('Left', 'Right'):
        b, h = J[s + 'ForeArm']['head'], J[s + 'Hand']['head']; L = np.linalg.norm(h - b); ax = (h - b) / L
        for i, (t, wd, off) in enumerate(((L - .052, .046, .006), (L - .046, .030, .0105))): strap(k, f'{s}Cuff{i}', {s + 'ForeArm': 1}, S['shirt'], tuple(b + ax * t), tuple(ax), .12, wd, .004, off, n=48, m='cuff' if i else 'plain', step=3, ref=(0, 1, 0))
def tails(k):                                           # the knot of the scarf at the nape and its two short ends over the shoulder
    def mk(hi):
        q = []
        for i, (x, l, a) in enumerate(((-.050, .20, .30), (-.012, .15, .08))):
            b = softbox((.062 - .01 * i, .010, l), .004, (10, 2, 26) if hi else (2, 1, 5), 2 if hi else 1, lambda P: P); P = co(b).astype(float); v = np.clip(.5 - P[:, 2] / l, 0, 1); P[:, 0] = P[:, 0] * (.55 + .6 * v) + x - a * l * v; P[:, 1] += .088 + .075 * v + .012 * np.sin(v * 7 + i * 2) + .006 * np.sin(P[:, 0] * 190 + v * 5) * v; P[:, 2] = 1.545 - l * .86 * v + .010 * np.sin(v * 5 + i); setco(b, P); q.append(('scarf', b))
        b = softbox((.058, .040, .046), .016, (8, 6, 7) if hi else (2, 1, 2), 3 if hi else 1); P = co(b).astype(float); setco(b, P + [-.030, .094, 1.545]); q.append(('scarf', b)); return q
    k.add('Tails', {'Neck': .3, 'Spine2': .7}, mk)
def backs(k):                                           # pale leather panel on the back of each glove, a dark seam left round it
    for s in ('Left', 'Right'):
        for x in k.p:
            if x['name'] != s + 'Glove': continue
            hj, mj, ij, pj = (J[s + n]['head'] for n in ('Hand', 'HandMiddle1', 'HandIndex1', 'HandPinky1')); ax = mj - hj; l = np.linalg.norm(ax); ax /= l; sd = ij - pj; sd -= ax * (sd @ ax); w = np.linalg.norm(sd); sd /= w; mid = (hj + (ij + pj) / 2) / 2; up = np.cross(ax, sd); up *= np.sign(up[2]) or 1
            assign(x['hi'], 'back', lambda q: (np.abs((q - mid) @ ax) < l * .36) & (np.abs((q - mid) @ sd) < w * .52) & ((q - mid) @ up > .004))
def build(kind):
    reset(); k = Kit(); S = {}; pn, sh = loadcloth('pants'), loadcloth('shirt'); S['pants'] = Surf([pn]); S['shirt'] = Surf([sh]); bm = bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .19], context='VERTS'); bm.to_mesh(sh.data); bm.free(); S['torso'] = Surf([sh, pn]); bpy.data.objects.remove(pn); bpy.data.objects.remove(sh)
    pants(k, S, 'denim', True, 3, blouse=True, cargo=True); shirt(k, 'plain', 7, S, True); gloves(k, S); cuffs(k, S); backs(k); boots(k); armbands(k, S, ('Left', 'Right')); balaclava(k, S, skin=True); kneepads(k, S); belt(k, S); carrier(k, S); frontmags(k); admin(k, True); radio(k, 1); sidepouches(k, -1, True, 52); sidepouches(k, 1, False, 53); pack_(k); gaiter(k, 5, 1.22, 'scarf'); tails(k); helmet(k, 'packcloth', True); headset(k); chinstrap(k, S); goggles(k, S, 1.)
    pts = None
    def gun(which):
        def f(hi): nonlocal pts; A, B, pts = guns.rifle(kind, hi); D = (A, B)[which]; other = (B, A)[which]; [bpy.data.objects.remove(o) for l in other.values() for o in l]; return [(m, place(o, GUNREST)) for m, l in D.items() for o in l]
        return f
    k.add('gun', {'weapon': 1}, gun(0)); k.add('gunmag', {'mag': 1}, gun(1)); keep = {x[n].name for x in k.p for n in ('hi', 'lo')}
    for o in list(bpy.data.objects):
        if o.name not in keep: bpy.data.objects.remove(o)
    return k, pts
pack_ = lambda k: kit.pack(k, (.22, .085, .30), 1.31)
if 'look' in ARGS:
    k, P = build(KIND); print('tris', sum(sum(len(p.vertices) - 2 for p in x['lo'].data.polygons) for x in k.p)); lin = lambda h: tuple(float(v) for v in paint.lin(paint.srgb(h)))
    for m in bpy.data.materials: m.use_nodes = True; h, r, mt, _ = {**paint.COMMON, 'shell': ('33363a', .5, 0, 0), **WEAR}.get(m.name, ('303030', .7, 0, 0)); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*lin(h), 1); b.inputs['Roughness'].default_value = r
    for x in k.p: x['lo'].hide_render = True
    preview(f'{WORK}/look_a.png', target=(0, 0, 1.15), dist=3.1, yaw=205, res=(700, 900), samples=16); preview(f'{WORK}/look_b.png', target=(0, 0, 1.15), dist=3.1, yaw=-60, res=(700, 900), samples=16); sys.exit()
os.makedirs(OUT, exist_ok=True); tmp = f'{WORK}/out'; os.makedirs(tmp, exist_ok=True); bake.build = build; bake.LODS = (TRIS, 6000); bake.bake(KIND, 1024, 3)
# Broad blotches read as smears at the size she is seen: halve them.
_fbm = paint.fbm; paint.fbm = lambda P, s, o=4, seed=0: (lambda x: .5 + (x - .5) * .5)(_fbm(P, s, o, seed)) if seed in (50, 60) else _fbm(P, s, o, seed)
paint.OUT = tmp; paint.VAR[KIND] = WEAR; paint.run(KIND)
d = pickle.load(open(f'{WORK}/{KIND}.pkl', 'rb')); keep = d['lods'][1:3]; d['lods'] = [d['lods'][0], {}, *keep]; pack.OUT = tmp; one = pack.write; pack.write = lambda kd, lods, *a: one(kd, lods, *a) if kd.endswith('_s') else None; pack.pack.__globals__['write'] = pack.write; d['lods'] = [keep[0], {}, *keep]; pickle.dump(d, open(f'{WORK}/{KIND}.pkl', 'wb')); pack.pack(KIND)
from PIL import Image
import struct, gzip
b = open(f'{tmp}/{KIND}_s.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); j = json.dumps({'bones': [x['n'] for x in h['bones']], 'lods': h['lods'][:1]}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(f'{OUT}/mate.bin', 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + b[4 + n:4 + n + h['lods'][1]['o']], 9, mtime=0))
for x, q in (('c', 78), ('n', 72), ('m', 62)): Image.open(f'{tmp}/{KIND}_{x}.webp').convert('RGB').save(f'{OUT}/mate_{x}.webp', quality=q, method=6)
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT)}, 'KB')
