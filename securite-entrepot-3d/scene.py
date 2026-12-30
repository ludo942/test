"""Entrepôt en 3D réaliste (Blender Cycles).  usage :
python scene.py <assets> <out> --frames 1,60,120 [--size 1080x1920] [--spp 64] [--range a-b]"""
import bpy, sys, os, math, random, json, argparse
from mathutils import Vector, Matrix, Euler
from bpy_extras.object_utils import world_to_camera_view
ap = argparse.ArgumentParser(); ap.add_argument('assets'); ap.add_argument('out')
ap.add_argument('--frames'); ap.add_argument('--range'); ap.add_argument('--size', default='1080x1920')
ap.add_argument('--spp', type=int, default=64); ap.add_argument('--passe', default='image'); ap.add_argument('--threads', type=int, default=0); ap.add_argument('--track', action='store_true')
A = ap.parse_args(); AS = os.path.abspath(A.assets); OUT = os.path.abspath(A.out); os.makedirs(OUT, exist_ok=True)
FPS = 24; N = int(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'duree.txt')).read())   # images 3D
NS = N - 48                                              # trajet caméra d'origine ; 2 s ajoutées par un ralenti après la question
def tps(o, a=42, b=138, r=20):
    if o <= a: return float(o)
    if o >= b: return o - 48.0
    sm = lambda x: x ** 3 - x ** 4 / 2; u = o - a; w = b - a      # intégrale d'une rampe douce
    I = r * sm(min(u / r, 1)) + max(0, min(u, w - r) - r) + (r * (.5 - sm(1 - (u - w + r) / r)) if u > w - r else 0)
    return a + u - I * 48 / (w - r)
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection
S.render.fps = FPS; S.frame_start, S.frame_end = 1, N

# ------------------------------------------------------------------ matières
def img(p, data=False):
    i = bpy.data.images.load(p, check_existing=True)
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def mat(name, color=(.5, .5, .5), rough=.5, metal=0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit[0], 1); b.inputs['Emission Strength'].default_value = emit[1]
    return m
def pbr(name, tex, scale, metal=0, tint=None, nor=1.0, axes='XY', grey=0):
    m = mat(name, metal=metal); nt = m.node_tree; L = nt.links; nd = nt.nodes; b = nd['Principled BSDF']
    g = nd.new('ShaderNodeNewGeometry'); sp = nd.new('ShaderNodeSeparateXYZ'); cb = nd.new('ShaderNodeCombineXYZ'); mp = nd.new('ShaderNodeMapping')
    L.new(g.outputs['Position'], sp.inputs[0])
    for k, a in enumerate(axes): L.new(sp.outputs[a], cb.inputs[k])
    L.new(cb.outputs[0], mp.inputs[0]); mp.inputs['Scale'].default_value = (1 / scale,) * 3
    def T(s, data):
        t = nd.new('ShaderNodeTexImage'); t.image = img(f'{AS}/tex/{tex}_{s}.jpg', data); L.new(mp.outputs[0], t.inputs[0]); return t
    d, r, n = T('Diffuse', 0), T('Rough', 1), T('nor_gl', 1); col = d.outputs[0]
    if grey:
        hs = nd.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0; hs.inputs['Value'].default_value = grey; L.new(col, hs.inputs['Color']); col = hs.outputs[0]
    if tint:
        mx = nd.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); col = mx.outputs[2]
    nm = nd.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nor; L.new(n.outputs[0], nm.inputs['Color'])
    L.new(col, b.inputs['Base Color']); L.new(r.outputs[0], b.inputs['Roughness']); L.new(nm.outputs[0], b.inputs['Normal'])
    m['col'] = 0; return m, col, r.outputs[0], nm.outputs[0], g
def worn_paint(name, color, chip=(.32, .31, .30), amt=.60):
    """peinture industrielle écaillée : bruit → métal nu"""
    m = mat(name, color, .42); nt = m.node_tree; nd, L = nt.nodes, nt.links; b = nd['Principled BSDF']
    tc = nd.new('ShaderNodeNewGeometry'); n = nd.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 14; n.inputs['Detail'].default_value = 9
    L.new(tc.outputs['Position'], n.inputs['Vector']); r = nd.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = amt; r.color_ramp.elements[1].position = amt + .03
    L.new(n.outputs[0], r.inputs[0]); mx = nd.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs[0])
    mx.inputs[6].default_value = (*color, 1); mx.inputs[7].default_value = (*chip, 1); L.new(mx.outputs[2], b.inputs['Base Color'])
    n2 = nd.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 5; L.new(tc.outputs['Position'], n2.inputs['Vector'])
    mr = nd.new('ShaderNodeMapRange'); mr.inputs[3].default_value = .28; mr.inputs[4].default_value = .62; L.new(n2.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], b.inputs['Roughness'])
    return m

# ------------------------------------------------------------------ géométrie
def add(name, me, m, loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1)):
    o = bpy.data.objects.new(name, me); C.objects.link(o); o.location, o.rotation_euler, o.scale = loc, rot, sc
    if m and not me.materials: me.materials.append(m)
    return o
def boxmesh(name, x, y, z, bev=.004):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(x, y, z), verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES', profile=.5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
def box(name, x, y, z, m, loc, rot=(0, 0, 0), bev=.004): return add(name, boxmesh(name, x, y, z, bev), m, loc, rot)
def plane(name, pts, m):
    me = bpy.data.meshes.new(name); me.from_pydata(pts, [], [tuple(range(len(pts)))]); return add(name, me, m)
PROTO = {}
def load(a):
    """importe un modèle, le pose au sol, centré ; renvoie une liste (mesh, matrice)"""
    if a in PROTO: return PROTO[a]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{AS}/{a}/{a}.gltf'); bpy.context.view_layer.update()
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    pts = [o.matrix_world @ Vector(v) for o in ms for v in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
    sh = Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    PROTO[a] = ([(o.data, sh @ o.matrix_world.copy()) for o in ms], hi - lo)
    for o in new: bpy.data.objects.remove(o)
    return PROTO[a]
def put(a, loc, rz=0, sc=(1, 1, 1), parent=None):
    parts, dim = load(a); sc = (sc,) * 3 if isinstance(sc, (int, float)) else sc
    M = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((*sc, 1)); os_ = []
    for me, mw in parts:
        o = bpy.data.objects.new(a, me); C.objects.link(o); o.matrix_world = M @ mw
        o.color = (random.random(), 0, 0, 1); os_.append(o)
    return os_
CB = Vector(load('cardboard_box_01')[1])
for me, _ in load('cardboard_box_01')[0]:            # teinte légèrement différente d'un carton à l'autre
    for m in me.materials:
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); l = b.inputs['Base Color'].links[0]; src = l.from_socket
        oi = nt.nodes.new('ShaderNodeObjectInfo'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = .62; mr.inputs[4].default_value = 1.12
        hs = nt.nodes.new('ShaderNodeHueSaturation'); nt.links.new(oi.outputs['Random'], mr.inputs[0]); nt.links.new(mr.outputs[0], hs.inputs['Value'])
        hs.inputs['Saturation'].default_value = .85; nt.links.new(src, hs.inputs['Color']); nt.links.new(hs.outputs[0], b.inputs['Base Color'])
def carton(x, y, z, w, d, h, rz=0): return put('cardboard_box_01', (x, y, z), rz, (w / CB.x, d / CB.y, h / CB.z))

W, L0, L1, H = 1.55, -3.0, 19.0, 7.2     # demi-allée, début, fond, hauteur
BAYS = [(-2.6 + 2.8 * i) for i in range(7)]; DEP = 1.05
LV = [0.12, 2.05, 3.95]
steel_b = worn_paint('montant', (.035, .085, .19)); steel_o = worn_paint('lisse', (.62, .16, .025)); galva = mat('galva', (.52, .53, .54), .38, 1)
wood, *_ = pbr('palette', 'wood_planks_grey', .9, tint=(1.25, 1.02, .78), axes='YX')
PALLET = []
for i in range(6): PALLET.append(((1.0, .11, .02), (0, -.54 + i * .216, .134)))
for x in (-.44, 0, .44): PALLET.append(((.1, 1.18, .022), (x, 0, .012))); PALLET += [((.1, .14, .1), (x, y, .073)) for y in (-.5, 0, .5)]
PALM = [(boxmesh(f'pal{i}', *s, .003), p) for i, (s, p) in enumerate(PALLET)]
def pallet(x, y, z, rz=0):
    for me, p in PALM:
        v = Matrix.Rotation(rz, 3, 'Z') @ Vector(p); add('palette', me, wood, (x + v.x, y + v.y, z + v.z), (0, 0, rz))
white = mat('acier', (.55, .57, .58), .5, .3)
film = mat('film', (.9, .93, .95), .12); film.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = .0
film.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .16

def load_pallet(x, y, z, top, sgn, skip=False):
    pallet(x, y, z); z += .145; kind = random.random()
    if kind < .72:
        nx, ny = random.choice([(2, 2), (2, 3), (3, 3)]); w, d = .96 / nx, 1.14 / ny; h = random.choice([.28, .34, .42]); rows = max(1, int(top / h)); rows = rows if random.random() < .5 else max(1, rows - 1)
        for k in range(rows):
            for i in range(nx):
                for j in range(ny):
                    if k == rows - 1 and random.random() < .22: continue
                    carton(x - .48 + w * (i + .5) + random.uniform(-.008, .008), y - .57 + d * (j + .5) + random.uniform(-.008, .008), z + k * h, w * .975, d * .975, h * .99, random.choice([0, math.pi]) + random.uniform(-.025, .025))
        if random.random() < .35: box('film', 1.0, 1.18, rows * h, film, (x, y, z + rows * h / 2), bev=.03)
    elif kind < .88:
        dm = load('industrial_pastic_container')[1]
        for k in range(int(top / dm.z)):
            for i in range(2):
                for j in range(1): put('industrial_pastic_container', (x - .24 + .48 * i, y, z + k * dm.z * .97), 0)
    else:
        for i in range(2): put('wooden_crate_01', (x - .22 + .44 * i, y, z), math.pi / 2, 1.0); put('wooden_crate_01', (x - .22 + .44 * i, y, z + .35), math.pi / 2, 1.0) if i else None

for sgn in (-1, 1):
    cx = sgn * (W + DEP / 2)
    for i, y in enumerate(BAYS + [BAYS[-1] + 2.8]):
        for dx in (-DEP / 2 + .05, DEP / 2 - .05): box('montant', .09, .10, 6.1, steel_b, (cx + dx, y, 3.05), bev=.006)
        for k in range(7): box('croisillon', DEP - .1, .03, .035, steel_b, (cx, y, .4 + k * .85), (0, .5 * (-1) ** k, 0), 0)
        box('platine', .14, .16, .01, galva, (sgn * (W + .05), y, .005))
        # sabot de protection jaune
        box('sabot', .13, .17, .42, worn_paint('sabot', (.75, .50, .03), amt=.56), (sgn * (W + .02), y, .21), bev=.02)
    for i, y in enumerate(BAYS):
        for l, z in enumerate(LV):
            if l:
                for dx in (-DEP / 2 + .05, DEP / 2 - .05): box('lisse', .05, 2.7, .12, steel_o, (cx + dx, y + 1.4, z - .06), bev=.006)
                for k in range(3): box('traverse', DEP - .1, .05, .03, galva, (cx, y + .5 + k * .9, z - .015), bev=0)
            for j in (0, 1):
                py = y + .76 + j * 1.28
                if (sgn, i, l) == (1, 6, 0): continue                      # espace de l'extincteur
                if (sgn, i, l, j) == (-1, 3, 1, 1): pallet(cx, py, z); continue   # palette du carton en équilibre
                if random.random() < .07: continue
                load_pallet(cx, py, z if l else 0, 1.35 if l < 2 else random.choice([.8, 1.2]), sgn)

# ------------------------------------------------------------------ sol, flaque, marquage
floor, fcol, frou, fnor, geo = pbr('sol', 'concrete_floor_worn_001', 3.2, tint=(.92, .90, .87)); nt = floor.node_tree; nd, L = nt.nodes, nt.links; b = nd['Principled BSDF']
PUD = Vector((.18, 4.3, 0))
def math_(op, a, c=None, clamp=False):
    n = nd.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for k, v in enumerate((a, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[k].default_value = v
        else: L.new(v, n.inputs[k])
    return n.outputs[0]
sep = nd.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
def dist(cx, cy, sx=1, sy=1):
    dx = math_('DIVIDE', math_('SUBTRACT', sep.outputs[0], cx), sx); dy = math_('DIVIDE', math_('SUBTRACT', sep.outputs[1], cy), sy)
    return math_('SQRT', math_('ADD', math_('MULTIPLY', dx, dx), math_('MULTIPLY', dy, dy)))
no = nd.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.7; no.inputs['Detail'].default_value = 3; L.new(geo.outputs['Position'], no.inputs['Vector'])
edge = math_('ADD', dist(PUD.x, PUD.y, .78, 1.25), math_('MULTIPLY', math_('SUBTRACT', no.outputs[0], .5), 1.5))
wet = nd.new('ShaderNodeMapRange'); wet.interpolation_type = 'SMOOTHSTEP'; wet.inputs[1].default_value = 1.0; wet.inputs[2].default_value = .93; L.new(edge, wet.inputs[0])
damp = nd.new('ShaderNodeMapRange'); damp.interpolation_type = 'SMOOTHSTEP'; damp.inputs[1].default_value = 1.16; damp.inputs[2].default_value = .96; L.new(edge, damp.inputs[0])
wet, damp = wet.outputs[0], damp.outputs[0]
dk = nd.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; L.new(damp, dk.inputs[0]); L.new(fcol, dk.inputs[6]); dk.inputs[7].default_value = (.50, .49, .47, 1); L.new(dk.outputs[2], b.inputs['Base Color'])
rm = nd.new('ShaderNodeMix'); L.new(wet, rm.inputs[0]); L.new(math_('MULTIPLY', frou, .82), rm.inputs[2]); rm.inputs[3].default_value = .015; L.new(rm.outputs[0], b.inputs['Roughness'])
# gouttes : ondes concentriques animées
DROPS = [(.05, 4.0, f) for f in (10, 44, 92, 126, 160, 194, 228, 262)]; height = None
fr = nd.new('ShaderNodeValue'); d_ = fr.outputs[0].driver_add('default_value').driver; d_.expression = 'frame'
rr = dist(.05, 4.0)
for x, y, f0 in [d for d in DROPS if d[2] < N]:
    t = math_('DIVIDE', math_('SUBTRACT', fr.outputs[0], f0), FPS); front = math_('MULTIPLY', t, .42); u_ = math_('DIVIDE', math_('SUBTRACT', rr, front), .055)
    env = math_('EXPONENT', math_('MULTIPLY', math_('MULTIPLY', u_, u_), -1)); amp = math_('MULTIPLY', math_('EXPONENT', math_('MULTIPLY', t, -1.5)), math_('GREATER_THAN', t, 0))
    h = math_('MULTIPLY', math_('MULTIPLY', math_('SINE', math_('MULTIPLY', rr, 150)), env), amp); height = h if height is None else math_('ADD', height, h)
bu = nd.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 1; bu.inputs['Distance'].default_value = .0016; L.new(math_('MULTIPLY', height, wet), bu.inputs['Height'])
nm = nd.new('ShaderNodeMix'); nm.data_type = 'VECTOR'; L.new(wet, nm.inputs[0]); L.new(fnor, nm.inputs[4]); L.new(bu.outputs[0], nm.inputs[5]); L.new(nm.outputs[1], b.inputs['Normal'])
plane('sol', [(-9, L0 - 6, 0), (9, L0 - 6, 0), (9, L1, 0), (-9, L1, 0)], floor)
yel = worn_paint('marquage', (.72, .47, .03), (.24, .235, .23), .53); yel.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .3
for s in (-1, 1): plane('ligne', [(s * 1.28 - .045, L0 - 6, .0012), (s * 1.28 + .045, L0 - 6, .0012), (s * 1.28 + .045, L1 - .9, .0012), (s * 1.28 - .045, L1 - .9, .0012)], yel)
water = mat('eau', (1, 1, 1), 0); water.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 1; water.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.33
bpy.ops.mesh.primitive_uv_sphere_add(radius=.011, segments=16, ring_count=10); drop = bpy.context.object; drop.data.materials.append(water)
for x, y, f0 in DROPS:                                # chute libre : dernières images avant l'impact
    for k in range(9, -1, -1): drop.location = (x, y, 4.9 * (k / FPS) ** 2); drop.scale = (1, 1, 1.5); drop.keyframe_insert('location', frame=f0 - k)
    drop.location = (x, y, -1); drop.keyframe_insert('location', frame=f0 + 1)
for fc in (drop.animation_data.action.layers[0].strips[0].channelbags[0].fcurves):
    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

# ------------------------------------------------------------------ carton en équilibre
piv = bpy.data.objects.new('pivot', None); C.objects.link(piv); py = BAYS[3] + .76 + 1.28; pz = LV[1] + .145
carton(-W - .62, py + .05, pz, .62, .9, .36, .03)
piv.location = (-W + .05, py - .1, pz)                 # bord de la palette
bx = carton(-W + .13, py - .1, pz, .60, .46, .40, .10); 
for o in bx: o.parent = piv; o.matrix_parent_inverse = Matrix.Translation(piv.location).inverted()
bx2 = carton(-W + .19, py - .12, pz + .40, .46, .36, .28, -.16)
for o in bx2: o.parent = piv; o.matrix_parent_inverse = Matrix.Translation(piv.location).inverted()
for f in range(1, N + 1):
    t = tps(f) / FPS; piv.rotation_euler = (0, math.radians(12.0 + 2.2 * math.sin(2 * math.pi * t / 1.9) + .5 * math.sin(2 * math.pi * t / .83)), 0); piv.keyframe_insert('rotation_euler', frame=f)
BOXP = Vector((-W + .12, py - .1, pz + .32))

# ------------------------------------------------------------------ mur du fond, porte, extincteur masqué
wall, *_ = pbr('mur', 'concrete_wall_008', 3.0, tint=(1.0, .98, .95), axes='XZ'); clad, *_ = pbr('bardage', 'box_profile_metal_sheet', 2.4, tint=(.93, .97, 1.0), axes='XZ', grey=5)
plane('mur', [(-9, L1, 0), (9, L1, 0), (9, L1, 2.9), (-9, L1, 2.9)], wall); plane('bardage', [(-9, L1 + .02, 2.9), (9, L1 + .02, 2.9), (9, L1 + .02, H + 1), (-9, L1 + .02, H + 1)], clad)
sclad, *_ = pbr('bardage2', 'box_profile_metal_sheet', 2.4, tint=(.93, .97, 1.0), axes='YZ', grey=5)
for s in (-1, 1): plane('cote', [(s * 5.5, L0 - 6, 0), (s * 5.5, L1, 0), (s * 5.5, L1, H + 1), (s * 5.5, L0 - 6, H + 1)], sclad)
plane('arriere', [(-9, L0 - 6, 0), (9, L0 - 6, 0), (9, L0 - 6, H + 1), (-9, L0 - 6, H + 1)], clad)
door = worn_paint('porte', (.50, .53, .55), (.38, .38, .37), .66)
for k in range(28): box('lame', 2.5, .035, .092, door, (-1.35, L1 - .05, .05 + k * .095), bev=.012)
for x in (-2.66, -.04): box('rail', .12, .12, 2.75, galva, (x, L1 - .07, 1.37), bev=.006)
box('caisson', 2.86, .34, .36, white, (-1.35, L1 - .18, 2.86), bev=.02)
EX = Vector((1.02, L1 - .16, 1.02)); ed = load('korean_fire_extinguisher_01')[1]
put('korean_fire_extinguisher_01', (EX.x, L1 - ed.y / 2 + .02, EX.z - ed.z / 2), 0, 1.0)
from PIL import Image, ImageDraw
q = Image.new('RGB', (512, 512), (176, 18, 22)); g = ImageDraw.Draw(q); w = (245, 245, 242)      # pictogramme sans texte
g.rectangle((18, 18, 493, 493), outline=w, width=10); g.rounded_rectangle((190, 190, 320, 440), 42, fill=w); g.rectangle((232, 140, 278, 195), fill=w); g.line((205, 135, 330, 112), fill=w, width=22)
g.line((250, 150, 150, 170, 128, 250, 122, 330), fill=w, width=18, joint='curve'); g.polygon([(108, 325), (138, 325), (150, 385), (96, 385)], fill=w); q.save(f'{OUT}/picto.png')
pm = mat('picto', rough=.35); t = pm.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img(f'{OUT}/picto.png'); pm.node_tree.links.new(t.outputs[0], pm.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
p = plane('panneau', [(EX.x - .19, L1 - .02, 1.92), (EX.x + .19, L1 - .02, 1.92), (EX.x + .19, L1 - .02, 2.30), (EX.x - .19, L1 - .02, 2.30)], pm)
uv = p.data.uv_layers.new(); [setattr(uv.data[i], 'uv', c) for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
pallet(1.02, L1 - 1.0, 0)                             # l'encombrement devant l'extincteur
for x, y, z, w_, d_, h_, r in [(.80, -1.05, .145, .56, .5, .42, .05), (1.33, -1.0, .145, .46, .55, .40, -.08), (.86, -1.0, .565, .50, .46, .36, -.12), (1.34, -.98, .545, .42, .44, .30, .1), (.62, -1.75, 0, .5, .42, .38, .3), (.70, -1.72, .38, .40, .36, .28, -.2), (.98, -1.0, .925, .50, .42, .25, .16)]:
    carton(x, L1 + y, z, w_, d_, h_, r)
put('hand_truck', (.10, L1 - .75, 0), .35); put('barrel_03', (-2.9, L1 - .6, 0), .3); 
for i in range(3): put('industrial_pastic_container', (2.0, L1 - 1.3, i * .41), .06 * (i % 2))

# ------------------------------------------------------------------ toiture, verrières, lampes
roof, *_ = pbr('toit', 'box_profile_metal_sheet', 2.4, tint=(.95, .97, 1.0), grey=4); SKY = [2.2, 7.8, 13.4]; ys = [L0 - 6] + [v for y in SKY for v in (y - .75, y + .75)] + [L1]
for a, c in zip(ys[::2], ys[1::2]): plane('toit', [(-9, a, H), (9, a, H), (9, c, H), (-9, c, H)], roof)
for y in SKY:
    for s in (-1, 1): plane('toit', [(s * 9, y - .75, H), (s * 1.9, y - .75, H), (s * 1.9, y + .75, H), (s * 9, y + .75, H)], roof)
for y in range(-3, 20, 3): box('poutre', 18, .14, .34, white, (0, y + .3, H - .2), bev=0)
def area(name, loc, size, power, color, rot=(0, 0, 0), spread=math.pi):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = color; l.spread = spread
    o = bpy.data.objects.new(name, l); C.objects.link(o); o.location, o.rotation_euler = loc, rot; return o
for y in SKY: area('ciel', (0, y, H + .05), (3.7, 1.45), 300, (.80, .90, 1.0))
sun = bpy.data.lights.new('soleil', 'SUN'); sun.energy = 13; sun.angle = math.radians(.8); sun.color = (1, .86, .68)
so = bpy.data.objects.new('soleil', sun); C.objects.link(so); so.rotation_euler = Euler((math.radians(-16), math.radians(-14), 0))
tube = mat('tube', emit=((1, .95, .87), 9)); 
for y in (0, 5, 10.6, 16.4):
    box('réglette', .22, 1.5, .07, white, (0, y, 5.75), bev=.01); box('tube', .12, 1.42, .03, tube, (0, y, 5.70), bev=0); area('tube', (0, y, 5.66), (.16, 1.4), 105, (1, .93, .82))
    for k in (-.6, .6): box('câble', .008, .008, 1.4, galva, (0, y + k, 6.5), bev=0)
area('fond', (0, 17.2, 5.6), (2.5, .6), 120, (1, .95, .87), (math.radians(20), 0, 0))
ciel = mat('verriere', (0, 0, 0), emit=((.80, .90, 1), 5)); cp = plane('verriere', [(-2.2, -4, H + .4), (2.2, -4, H + .4), (2.2, L1, H + .4), (-2.2, L1, H + .4)], ciel); cp.visible_shadow = cp.visible_diffuse = False
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; e = wd.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = img(f'{AS}/tex/env.hdr')
wd.node_tree.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .35
# rais de lumière : volumes très fins sous les verrières
beam = bpy.data.materials.new('rais'); beam.use_nodes = True; nt = beam.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); ad = nt.nodes.new('ShaderNodeAddShader')
at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'a'; em.inputs[0].default_value = (1, .87, .70, 1); ml = nt.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = .018
nt.links.new(at.outputs['Fac'], ml.inputs[0]); nt.links.new(ml.outputs[0], em.inputs[1]); nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o_.inputs[0])
sd = so.rotation_euler.to_matrix() @ Vector((0, 0, -1)); sd = sd / -sd.z * H
for y in SKY:
    for k in range(7):                                  # tranches parallèles, fondu sur les bords et vers le bas
        yy = y - .66 + k * .22; me = bpy.data.meshes.new('rai'); X = [-1.9, -1.4, 0, 1.4, 1.9]; vs = []; al = []
        for z, az in ((0, 1), (.55, .5), (1, 0)):
            for i, x in enumerate(X): vs.append((x + sd.x * z, yy + sd.y * z, H + sd.z * z)); al.append(az * (0, 1, 1, 1, 0)[i])
        me.from_pydata(vs, [], [(r * 5 + i, r * 5 + i + 1, r * 5 + i + 6, r * 5 + i + 5) for r in range(2) for i in range(4)])
        at_ = me.attributes.new('a', 'FLOAT', 'POINT'); [setattr(at_.data[i], 'value', v) for i, v in enumerate(al)]
        r_ = add('rai', me, beam); r_.visible_shadow = r_.visible_diffuse = r_.visible_glossy = False

# ------------------------------------------------------------------ caméra : plan-séquence
cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); S.camera = co; cam.lens = 27; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36; cam.clip_start = .05
PATH = [  # t (0-1), position, point visé
 (0.00, (.10, -2.6, 1.72), (0, 9, 1.95)), (0.22, (.05, -.7, 1.66), (0, 8, 1.65)), (0.38, (-.10, 1.0, 1.62), (.12, 5.0, .55)), (0.52, (-.05, 2.4, 1.62), (.05, 6.4, .75)),
 (0.64, (.50, 4.2, 1.62), (-1.15, 7.9, 2.15)), (0.74, (.62, 5.4, 1.62), (-1.25, 8.0, 2.35)), (0.925, (.30, 13.2, 1.60), (.95, L1, 1.35)), (1.00, (.34, 14.3, 1.58), (1.0, L1, 1.32))]
def cr(p0, p1, p2, p3, t0, t1, t2, t3, t):              # Hermite cubique, pas non uniforme
    u = (t - t1) / (t2 - t1); m1 = (p2 - p0) / (t2 - t0) * (t2 - t1); m2 = (p3 - p1) / (t3 - t1) * (t2 - t1)
    return (2*u**3 - 3*u*u + 1) * p1 + (u**3 - 2*u*u + u) * m1 + (3*u*u - 2*u**3) * p2 + (u**3 - u*u) * m2
def at(t, k):
    P = PATH; i = max(j for j in range(len(P) - 1) if P[j][0] <= t); g = lambda j: P[min(max(j, 0), len(P) - 1)]
    return cr(Vector(g(i-1)[k]), Vector(g(i)[k]), Vector(g(i+1)[k]), Vector(g(i+2)[k]), *(g(i-1)[0] - (i == 0) * .1, g(i)[0], g(i+1)[0], g(i+2)[0] + (i + 2 >= len(P)) * .1), t)
prev = None; cam.dof.use_dof = True; cam.dof.aperture_fstop = 4.0; cam.sensor_width = 24
for f in range(1, N + 1):
    t = min(1, (tps(f) - 1) / (NS - 1)); s = tps(f) / FPS; p = at(t, 1); q_ = at(t, 2)
    p = p + Vector((.007 * math.sin(s * 2.1) + .004 * math.sin(s * 4.7), 0, .008 * math.sin(s * 3.3) + .003 * math.sin(s * 7.1)))
    r = (q_ - p).to_track_quat('-Z', 'Y').to_euler('XYZ', prev) if prev else (q_ - p).to_track_quat('-Z', 'Y').to_euler('XYZ'); prev = r.copy()
    r.y += .002 * math.sin(s * 1.7); co.location, co.rotation_euler = p, r; cam.dof.focus_distance = max(2.2, (q_ - p).length)
    co.keyframe_insert('location', frame=f); co.keyframe_insert('rotation_euler', frame=f); cam.dof.keyframe_insert('focus_distance', frame=f)

# ------------------------------------------------------------------ rendu
w, h = map(int, A.size.split('x')); S.render.resolution_x, S.render.resolution_y = w, h; S.render.engine = 'CYCLES'; cy = S.cycles; cy.device = 'CPU'
cy.samples = A.spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; cy.denoising_prefilter = 'ACCURATE'; cy.seed = 0; cy.use_animated_seed = True
cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transmission_bounces = 3; cy.transparent_max_bounces = 24; cy.use_light_tree = False; cy.texture_limit_render = '2048'; S.render.use_simplify = True; cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False; cy.blur_glossy = .6
S.render.use_motion_blur = True; S.render.motion_blur_shutter = .4; S.render.use_persistent_data = True
if A.threads: S.render.threads_mode = 'FIXED'; S.render.threads = A.threads
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .35
S.render.image_settings.file_format = 'PNG'
if A.track:
    out = {}
    for f in range(1, N + 1):
        S.frame_set(f); out[f] = [[round(c, 5) for c in world_to_camera_view(S, co, p)] for p in (PUD, BOXP, EX)]
    json.dump(out, open(f'{OUT}/track.json', 'w')); print('suivi ok')
fs = [int(x) for x in A.frames.split(',')] if A.frames else (list(range(int(A.range.split('-')[0]), int(A.range.split('-')[1]) + 1)) if A.range else [])
import time
if A.passe == 'rais':                                   # passe séparée : tout en noir sauf les rais, rayons caméra seuls
    for m in bpy.data.materials:
        if m.name == 'rais': continue
        nt = m.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs[1].default_value = 0; nt.links.new(em.outputs[0], o_.inputs[0])
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' or o.name.startswith('film'): bpy.data.objects.remove(o)
    bg.inputs[1].default_value = 0; cy.max_bounces = 0; cy.samples = 8; cy.use_denoising = False; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.view_settings.exposure = 0
else:
    for o in list(bpy.data.objects):
        if o.name.startswith('rai') and o.type == 'MESH' and o.name.split('.')[0] == 'rai': bpy.data.objects.remove(o)
for f in fs:
    p = f'{OUT}/f{f:04d}.png'
    if os.path.exists(p) and A.range: continue
    t0 = time.time(); S.frame_set(f); S.render.filepath = p; bpy.ops.render.render(write_still=True); print('IMG', f, round(time.time() - t0, 1), 's', flush=True)
