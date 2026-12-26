"""The companion, built with the tools of src/enemies/build (folds, kit, bake, paint, pack) from her own clothes and colours: WORK_DIR=... MH_DIR=... python mate.py [look]
WORK_DIR holds body.pkl and cloth_*.pkl from that build. `look` stops after preview renders of the dense model."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, f'{HERE}/../../enemies/build'); ARGS, sys.argv = sys.argv[1:], sys.argv[:1]
from kit import *; import kit, bake, paint, pack, guns
OUT = f'{HERE}/../assets'; TRIS = 13000; KIND = 'rifle'                # the tools know her under the name of the kind whose rifle she carries
WEAR = {'plain': ('5b4c36', .88, 0, .85), 'denim': ('27304a', .93, 0, .95), 'cordura': ('24282a', .6, 0, 1), 'webbing': ('6c5f45', .62, 0, .9), 'packcloth': ('4b5044', .85, 0, 1), 'knit': ('1f2023', .97, 0, .9), 'accent': ('1d6b62', .9, 0, .9), 'glove': ('6a5238', .8, 0, .5), 'leather': ('3a2817', .6, 0, .25), 'bungee': ('8a7b58', .9, 0, .6), 'solew': ('1b1a19', .8, 0, 0), 'elastic': ('3a3a38', .9, 0, .5), 'velcro': ('1f2022', .97, 0, .3), 'patch': ('1d6b62', .9, 0, .5), 'olive': ('3e4436', .5, 0, 0)}
def build(kind):
    reset(); k = Kit(); S = {}; pn, sh = loadcloth('pants'), loadcloth('shirt'); S['pants'] = Surf([pn]); S['shirt'] = Surf([sh]); bm = bmesh.new(); bm.from_mesh(sh.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.x) > .19], context='VERTS'); bm.to_mesh(sh.data); bm.free(); S['torso'] = Surf([sh, pn]); bpy.data.objects.remove(pn); bpy.data.objects.remove(sh)
    pants(k, S, 'denim', True, 3, blouse=True, cargo=True); shirt(k, 'plain', 7, S, True); gloves(k, S); boots(k); armbands(k, S, ('Left', 'Right')); balaclava(k, S, skin=True); kneepads(k, S); belt(k, S); carrier(k, S); frontmags(k); admin(k, True); radio(k, 1); sidepouches(k, -1, True, 52); sidepouches(k, 1, False, 53); pack_(k); hoodown(k, 'plain', 5, .6); helmet(k, 'packcloth', True); headset(k); chinstrap(k, S); goggles(k, S, 1.)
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
paint.OUT = tmp; paint.VAR[KIND] = WEAR; paint.run(KIND)
d = pickle.load(open(f'{WORK}/{KIND}.pkl', 'rb')); keep = d['lods'][1:3]; d['lods'] = [d['lods'][0], None, *keep]; pack.OUT = tmp; one = pack.write; pack.write = lambda kd, lods, *a: one(kd, lods, *a) if kd.endswith('_s') else None; pack.pack.__globals__['write'] = pack.write; d['lods'] = [keep[0], None, *keep]; pickle.dump(d, open(f'{WORK}/{KIND}.pkl', 'wb')); pack.pack(KIND)
from PIL import Image
import struct, gzip
b = open(f'{tmp}/{KIND}_s.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); j = json.dumps({'bones': [x['n'] for x in h['bones']], 'lods': h['lods'][:1]}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(f'{OUT}/mate.bin', 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + b[4 + n:4 + n + h['lods'][1]['o']], 9, mtime=0))
for x, q in (('c', 78), ('n', 72), ('m', 62)): Image.open(f'{tmp}/{KIND}_{x}.webp').convert('RGB').save(f'{OUT}/mate_{x}.webp', quality=q, method=6)
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT)}, 'KB')
