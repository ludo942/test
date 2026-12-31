"""Original rifles. Local space: barrel along -Y, up +Z, origin at the top of the pistol grip. hi=True adds bake-only detail."""
from forms import *
def rail(y0, y1, z, hi, w=.0212):
    n = int((y1 - y0) / .01); base = box((w * .74, y1 - y0, .0045), (0, (y0 + y1) / 2, z), .0005, 1); out = [base]
    if hi: out += [box((w, .0052, .0055), (0, y0 + .005 + i * .01, z + .0042), .0008, 2) for i in range(n)]
    else: out += [box((w, y1 - y0, .0052), (0, (y0 + y1) / 2, z + .004), .0014, 1)]
    return out
def screws(pts, r=.003): return [place(lathe([(0, r), (.0012, r), (.0016, r * .8), (.0016, r * .45), (.0004, r * .42)], 12, axis='x'), p) for p in pts]
def magazine(hi, L=.17, w=.022, d=.062, curve=.03, ribs=True, z0=0.0):
    n = 8; f = lambda t, s: (s * d / 2 - curve * t * t, z0 - L * t); pts = [f(t, -1) for t in np.linspace(0, 1, n)] + [f(t, 1) for t in np.linspace(1, 0, n)]
    o = [extrude(pts, w, .003, 3 if hi else 1)]
    b0, b1 = f(1, -1), f(1, 1); o.append(extrude([(b0[0] - .004, b0[1] + .006), (b0[0] - .004, b0[1] - .008), (b1[0] + .004, b1[1] - .005), (b1[0] + .004, b1[1] + .009)], w + .005, .002, 3 if hi else 1))
    if hi and ribs:
        for t in np.linspace(.3, .86, 8): a, b = f(t, -.8), f(t + .012, .8); o.append(extrude([(a[0], a[1]), (a[0], a[1] - .006), (b[0], b[1] - .006), (b[0], b[1])], w + .0028, .0012, 2))
    return o
def grip(hi, w=.031):
    p = [(-.022, .004), (-.019, -.02), (-.013, -.035), (-.011, -.05), (-.006, -.068), (.004, -.103), (.046, -.095), (.036, -.06), (.03, -.03), (.03, -.006), (.036, .004)]; o = [extrude(p, w, .009, 4 if hi else 2)]
    if hi: o += [extrude([(y0 := -.004 + i * .0045, z := -.04 - i * .008), (y0 + .026, z + .004), (y0 + .026, z + .0008), (y0, z - .0032)], w + .0016, .0008, 1) for i in range(6)]
    return o
def guard_trigger(hi):
    g = tube([(0, -.024, .0), (0, -.03, -.018), (0, -.05, -.026), (0, -.07, -.022), (0, -.078, .002)], .0032, 20 if hi else 8, 8 if hi else 4)
    return [g, tube([(0, -.047, .004), (0, -.045, -.006), (0, -.05, -.017)], .003, 8 if hi else 3, 8 if hi else 4)]
def handguard(hi, y0, y1, z, r=.0205, slots=True):
    pts = [(math.cos(a) * r * 1.02, math.sin(a) * r * 1.12) for a in np.radians([22.5 + 45 * i for i in range(8)])]; bm = bmesh.new(); vs = [bm.verts.new((p[0], y0, z + p[1])) for p in pts]; f = bm.faces.new(vs); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, y1 - y0, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('hg'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('hg', me); bpy.context.scene.collection.objects.link(o)
    if hi and slots:
        c = []; n = int((y1 - y0 - .02) / .04)
        for i in range(n):
            y = y0 + .03 + i * .04
            for a in (0, 45, -45, 180, 135, 225, 270): v = Vector((math.cos(math.radians(a)), 0, math.sin(math.radians(a)))) * r; c.append(place(box((.012, .03, .0072), (0, 0, 0), .003, 3), (0, 0, 0), (0, -a, 0))); place(c[-1], (v.x * 1.02, y, z + v.z * 1.08))
        cut(o, c)
    mod(o, 'BEVEL', width=.0022, segments=3 if hi else 1, limit_method='ANGLE', angle_limit=math.radians(28)); freeze(o); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return [sharpen(o, 35)]
def stock(hi, y, z, L=.17):
    p = [(y + .02, z + .016), (y + L, z + .018), (y + L + .004, z - .1), (y + L - .02, z - .104), (y + L - .05, z - .062), (y + .035, z - .024), (y + .02, z - .02)]; body = extrude(p, .032, .006, 4 if hi else 1); o = []
    hole = lambda: extrude([(y + L - .032, z - .018), (y + L - .03, z - .074), (y + L - .052, z - .046), (y + .07, z - .02)], .06, .004, 3 if hi else 0)
    if not hi: body = cut(body, [hole()])
    if hi: body = cut(body, [hole(), box((.08, .05, .006), (0, y + .07, z + .003), .0025, 3)])
    pad = extrude([(y + L - .002, z + .021), (y + L + .02, z + .018), (y + L + .026, z - .05), (y + L + .022, z - .108), (y + L, z - .106)], .036, .006, 4 if hi else 1); o.append(pad)
    if hi: o += [box((.0375, .003, .0022), (0, y + L + .014, z + .01 - i * .009), .0008, 1) for i in range(13)]
    return [body], o
def woodstock(hi, y0, y1, z, drop=.03, w=.036):         # solid wooden stock, the clearest part of the outline from the side
    pts = [(y0, z + .012), (y0 + .05, z + .008), (y1 - .012, z + .004), (y1 - .012, z - .112 - drop * .2), (y1 - .05, z - .104), (y0 + .07, z - .052), (y0, z - .034)]
    a = extrude(pts, w, .011, 5 if hi else 2); b = extrude([(y1 - .014, z + .003), (y1, z), (y1, z - .112), (y1 - .014, z - .117)], w * .98, .005, 3 if hi else 1); o = [a]
    if hi: o += [box((w + .003, .003, .03), (0, y1 - .07, z - .05), .001, 1)]
    return o, [b]
def woodguard(hi, y0, y1, z, w=.044):                    # two-piece wooden handguard with finger grooves
    lo = extrude([(y0, z - .026), (y0, z - .004), (y1, z - .002), (y1, z - .036), (y1 - .05, z - .038), (y0 + .03, z - .032)], w, .010, 4 if hi else 2); up = extrude([(y0 + .02, z + .004), (y0 + .03, z + .022), (y1 - .02, z + .024), (y1, z + .004)], w * .82, .008, 4 if hi else 2)
    if hi: lo = cut(lo, [box((.006, (y1 - y0) * .7, .006), (sx * w / 2, (y0 + y1) / 2, z - .018), .002, 2) for sx in (-1, 1)])
    return [lo, up]
def optic_dot(hi, y, z):
    s = 28 if hi else 10; b = [box((.03, .05, .012), (0, y, z + .006), .002, 3 if hi else 1), box((.022, .036, .018), (0, y + .002, z + .02), .002, 2 if hi else 1), lathe([(y - .037, .0165), (y - .036, .0182), (y - .02, .0182), (y - .018, .0168), (y + .018, .0168), (y + .02, .018), (y + .034, .018), (y + .035, .0165), (y + .03, .0148)], s, (0, 0, z + .043), 'y'), lathe([(0, .008), (.012, .008), (.014, .0068)], 14 if hi else 7, (.015, y - .002, z + .043), 'x'), lathe([(0, .0075), (.009, .0075), (.011, .006)], 14 if hi else 7, (0, y - .002, z + .058), 'z')]
    g = [lathe([(y - .033, .0156), (y - .0325, .0156)], s, (0, 0, z + .043), 'y'), lathe([(y + .031, .0148), (y + .0315, .0148)], s, (0, 0, z + .043), 'y')]; return b, g
def optic_scope(hi, y, z, L=.27, ob=.025):
    s = 32 if hi else 12; zc = z + .044; b = [lathe([(y - L * .52, ob - .002), (y - L * .515, ob), (y - L * .3, ob), (y - L * .22, .0155), (y - .02, .0155), (y + L * .2, .0155), (y + L * .27, .021), (y + L * .4, .0215), (y + L * .475, .021), (y + L * .48, .0185)], s, (0, 0, zc), 'y'), lathe([(0, .012), (.005, .0135), (.017, .0135), (.019, .012)], 18 if hi else 9, (0, y, zc + .014), 'z'), lathe([(0, .012), (.005, .0135), (.015, .0135), (.017, .012)], 18 if hi else 9, (.014, y, zc), 'x'), lathe([(-.018, .012), (-.016, .0125), (0, .012)], 18 if hi else 9, (-.014, y, zc), 'x')]
    for yy in (y - .05, y + .045): b += [box((.036, .02, .02), (0, yy, z + .012), .002, 2 if hi else 1), lathe([(yy - .009, .0185), (yy + .009, .0185)], s, (0, 0, zc), 'y'), box((.012, .03, .009), (.02, yy, z + .006), .002, 2 if hi else 1)]
    if hi: b += [lathe([(y + L * .3 + i * .0045, .0222), (y + L * .3 + i * .0045 + .002, .0222)], s, (0, 0, zc), 'y') for i in range(6)] + screws([(.0175, yy + d, zc + e) for yy in (y - .05, y + .045) for d in (-.005, .005) for e in (-.006, .006)], .002)
    g = [lathe([(y - L * .505, ob - .0015), (y - L * .5, ob - .0015)], s, (0, 0, zc), 'y'), lathe([(y + L * .468, .0186), (y + L * .47, .0186)], s, (0, 0, zc), 'y')]; return b, g
def rifle(kind, hi):
    """-> {material: [objects]}, magazine {material: [objects]}, points"""
    M = {'gun': [], 'poly': [], 'steel': [], 'glass': [], 'rubber': []}; mg = {'poly': [], 'brass': []}; zb = .052; k = 3 if hi else 1; tan = 'polyt' if kind != 'breach' else 'poly'; M[tan] = M.get(tan, [])
    if kind == 'breach':                       # semi-automatic shotgun with a box magazine
        M['gun'] += [extrude([(-.17, .03), (-.17, .078), (.06, .078), (.085, .064), (.085, .028), (.03, .004), (-.03, .004), (-.075, .004), (-.082, .012), (-.17, .012)], .036, .003, k)]
        M['poly'] += grip(hi, .032); M['polyt'] = [extrude([(-.42, .030), (-.42, .078), (-.18, .08), (-.18, .010), (-.2, .004), (-.38, .006)], .05, .010, 4 if hi else 2)]
        if hi: M['polyt'] += [box((.0518, .006, .05), (0, -.4 + i * .016, .04), .002, 2) for i in range(13)]
        M['steel'] += [lathe([(-.62, .0098), (-.62, .0125), (-.17, .0135)], 24 if hi else 10, (0, 0, .062), 'y'), lathe([(-.59, .008), (-.59, .012), (-.42, .012)], 20 if hi else 8, (0, 0, .034), 'y'), lathe([(-.69, .0105), (-.69, .0175), (-.685, .0185), (-.625, .0185), (-.615, .016)], 24 if hi else 10, (0, 0, .062), 'y'), box((.014, .012, .046), (0, -.565, .048), .002, k)]
        if hi: M['steel'][2] = cut(M['steel'][2], [box((.05, .008, .012), (0, -.675 + i * .015, .066), .003, 2) for i in range(4)])
        M['gun'] += rail(-.17, .05, .08, hi); b, g = optic_dot(hi, -.055, .086); M['gun'] += b; M['glass'] += g
        s, p = woodstock(hi, .08, .262, .060); M['polyt'] += s; M['rubber'] += p; M['gun'] += [lathe([(.08, .0145), (.2, .0145)], 16 if hi else 8, (0, 0, .055), 'y')]; M['gun'] += guard_trigger(hi)
        if hi: M['steel'] += [box((.003, .062, .02), (-.0178, -.06, .054), .001, 2), box((.02, .012, .008), (-.024, -.085, .05), .003, 3)] + screws([(.0182, y, z) for y, z in ((-.15, .02), (.05, .04), (.0, .02))])
        mg['poly'] += [place(o, (0, -.118, .014)) for o in magazine(hi, .15, .03, .078, .012)]
        P = {'muzzle': (0, -.69, .062), 'butt': (0, .255, .01), 'left': (0, -.27, .012), 'sight': (0, 0, .129), 'mag': (0, -.118, .01), 'eject': (-.02, -.06, .06)}
    else:
        long = kind == 'marks'; hg = -.52 if long else -.36; bl = -.70 if long else -.60
        M['gun'] += [extrude([(-.128, .032), (-.128, .066), (-.12, .072), (.07, .072), (.074, .066), (.074, .036), (.06, .03)], .0305, .0025, k),
                     extrude([(-.118, .034), (-.121, -.02), (-.117, -.026), (-.052, -.02), (-.05, .001), (-.026, .003), (.036, .003), (.045, .018), (.078, .024), (.08, .05), (.066, .036)], .0255, .0022, k)]
        if hi: M['gun'] += [box((.0275, .002, .036), (0, -.108 + i * .012, .004), .0008, 1) for i in range(5)]
        M['gun'] += rail(-.125, .068, .072, hi) + (rail(hg + .004, -.13, .0725, hi) if long else []); M['polyt'] += woodguard(hi, hg + (.12 if long else 0), -.13, zb - .001)
        if long: M['gun'] += handguard(hi, hg, hg + .125, zb - .001)
        else: M['steel'] += [lathe([(bl + .10, .0085), (bl + .10, .0125), (-.13, .0125)], 18 if hi else 8, (0, 0, zb + .021), 'y'), box((.011, .02, .052), (0, bl + .10, zb + .012), .002, k), extrude([(bl + .02, zb + .006), (bl + .02, zb + .05), (bl + .032, zb + .052), (bl + .06, zb + .006)], .009, .002, k)]
        M['steel'] += [lathe([(bl, .0062), (bl, .0085), (hg + .04, .0092)], 20 if hi else 8, (0, 0, zb), 'y')]
        if long:                               # suppressor
            M['gun'] += [lathe([(bl - .17, .006), (bl - .17, .018), (bl - .165, .0205), (bl - .005, .0205), (bl + .002, .017), (bl + .012, .013)], 32 if hi else 12, (0, 0, zb), 'y')]; mz = bl - .17
            if hi: M['gun'] += [lathe([(bl - .15 + i * .022, .0205), (bl - .149 + i * .022, .0214), (bl - .14 + i * .022, .0214), (bl - .139 + i * .022, .0205)], 32, (0, 0, zb), 'y') for i in range(6)]
        else:
            h = lathe([(bl - .056, .0062), (bl - .056, .0105), (bl - .053, .0112), (bl - .012, .0112), (bl - .008, .0098), (bl, .0098)], 24 if hi else 10, (0, 0, zb), 'y'); mz = bl - .056
            if hi: h = cut(h, [box((.0045, .03, .04), (0, bl - .033, zb), .002, 2), box((.04, .03, .0045), (0, bl - .033, zb), .002, 2)])
            M['steel'] += [h]
        M['poly'] += grip(hi); s, p = woodstock(hi, .072, .27 if long else .25, .054); M['polyt'] += s; M['rubber'] += p; by = .27 if long else .25
        M['gun'] += guard_trigger(hi)
        if long: b, g = optic_scope(hi, -.045, .079); M['gun'] += b; sz = .123
        else: b, g = optic_dot(hi, -.055, .079); M['gun'] += b; sz = .122
        M['glass'] += g
        if hi:
            M['steel'] += [box((.0025, .058, .017), (-.0146, -.03, .056), .001, 2), lathe([(0, .0055), (.006, .0055), (.007, .004)], 14, (-.022, .03, .058), 'x'), box((.004, .012, .009), (-.0135, .012, .036), .001, 2)] + screws([(.0127, .045, .012), (.0127, -.022, .014), (.0127, .012, .022), (-.0147, .045, .012), (-.0147, -.022, .014)], .0032); M['poly'] += [box((.018, .034, .007), (0, .076, .066), .002, 3)]
        else: M['steel'] += [box((.0045, .058, .017), (-.0146, -.03, .056), .001, 1)]
        if long:                               # folded bipod
            for sx in (-1, 1): M['gun'] += [tube([(sx * .012, hg + .03, zb - .03), (sx * .02, hg + .17, zb - .036)], .0062, 1, 12 if hi else 6), lathe([(hg + .165, .009), (hg + .185, .009)], 12 if hi else 6, (sx * .021, 0, zb - .036), 'y')]
            M['gun'] += [box((.036, .03, .016), (0, hg + .035, zb - .03), .002, k)]; fy = -.24
        else:                                  # hand stop, laser unit, light
            fy = -.235
        mg['poly'] += [place(o, (0, -.085, .0)) for o in magazine(hi, .18 if not long else .14, .028, .066, .05 if not long else .01)]
        P = {'muzzle': (0, mz, zb), 'butt': (0, by, .008), 'left': (0, fy, zb - .034), 'sight': (0, 0, sz), 'mag': (0, -.085, -.02), 'eject': (-.018, -.03, .056)}
    return {a: b for a, b in M.items() if b}, {a: b for a, b in mg.items() if b}, P
if __name__ == '__main__':
    cols = {'gun': (.03, .032, .036, .5, .6), 'poly': (.02, .02, .022, .6, 0), 'polyt': (.25, .11, .045, .5, 0), 'steel': (.08, .08, .085, .35, 1), 'glass': (.05, .1, .12, .05, 0), 'rubber': (.012, .012, .012, .85, 0), 'brass': (.6, .4, .15, .3, 1)}
    reset()
    for r, hi in ((0, True), (1, False)):
        for i, k in enumerate(('rifle', 'breach', 'marks')):
            A, B, P = rifle(k, hi); tris = 0
            for D in (A, B):
                for m, os_ in D.items():
                    mt = bpy.data.materials.get(m)
                    if not mt: mt = bpy.data.materials.new(m); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; c = cols[m]; b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Roughness'].default_value = c[3]; b.inputs['Metallic'].default_value = c[4]
                    for o in os_: o.data.materials.clear(); o.data.materials.append(mt); place(o, (0, r * 0, -i * .3 - r * .95)); tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
            print(k, 'hi' if hi else 'lo', tris)
    preview(f'{WORK}/guns.png', target=(0, -.15, -.75), dist=5, yaw=78, pitch=8, res=(1100, 1700), lens=80, samples=32)
