"""Simulated clothing: trousers bloused into boots, combat shirt. Writes work/cloth_*.npz {v,f}."""
from common import *
import pickle, time; LV = 2
V, F, G, J, names, W = pickle.load(open(f'{WORK}/body.pkl', 'rb'))
def part(name, group, keep):
    f = [x for i, x in enumerate(F) if G[i] == group and all(keep(V[v], v) for v in x)]; o = obj(name, V, f); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def seg(p, a, b):
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return t, p - (a + t[:, None] * d)
def simulate(o, body, pin, frames, grow, bend=.6, gravity=1., pressure=0.):
    g = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > 0: g.add([i], float(w), 'REPLACE')
    c = mod(o, 'CLOTH'); s = c.settings; s.quality = 6; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 6; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 8; s.shear_damping = 6; s.bending_damping = .6; s.air_damping = 3
    s.shrink_min = -grow; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.effector_weights.gravity = gravity
    if pressure: s.use_pressure = True; s.uniform_pressure_force = pressure
    k = c.collision_settings; k.collision_quality = 3; k.distance_min = .003; k.use_self_collision = True; k.self_distance_min = .003; k.self_friction = 6
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames; c.point_cache.frame_end = frames
    t = time.time()
    for f in range(1, frames + 1):
        sc.frame_set(f)
        if f % 10 == 0: print('frame', f, round(time.time() - t), flush=True)
    freeze(o)
def collider(objs):
    for o in objs: m = mod(o, 'COLLISION'); o.collision.thickness_outer = .004; o.collision.cloth_friction = 12
def finish(o, name, thick=.0016):
    a = co(o); f = [list(p.vertices) for p in o.data.polygons]; pickle.dump((a, f), open(f'{WORK}/cloth_{name}.pkl', 'wb')); print(name, len(a), len(f))

def trousers():
    reset(); body = part('body', 'body', lambda p, i: p[2] < 1.25); sub = mod(body, 'SUBSURF', levels=1); freeze(body)
    o = part('pants', 'helper-tights', lambda p, i: .1 < p[2] < 1.07 and W[i, [names.index(n) for n in names if 'Arm' in n or 'Hand' in n]].sum() < .3)
    mod(o, 'SUBSURF', levels=LV); freeze(o); a = co(o); n = normals(o); z = a[:, 2]
    knee = J['LeftLeg']['head'][2]; ank = J['LeftFoot']['head'][2]
    inflate = np.interp(z, [.1, .125, .17, .3, knee - .11, knee - .08, knee - .05, knee + .04, knee + .07, knee + .1, .75, .9, 1.0, 1.07], [.018, .018, .03, .026, .021, .012, .02, .02, .012, .02, .023, .018, .013, .006])
    n2 = n.copy(); n2[:, 2] *= .3; n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-9; a = a + n2 * inflate[:, None]
    rng = np.random.default_rng(3); a += n * (np.array([noise.noise(Vector(p * 14)) for p in a])[:, None] * .004)
    setco(o, a); collider([body])
    pin = np.where((z > 1.045) | (z < .125), 1., 0); pin = np.maximum(pin, .75 * ((np.abs(z - knee - .07) < .008) | (np.abs(z - knee + .08) < .008))); simulate(o, body, pin, 60, .11, bend=.3); finish(o, 'pants'); return o
def shirt():
    reset(); body = part('body', 'body', lambda p, i: p[2] > .8 and p[2] < 1.72); mod(body, 'SUBSURF', levels=1); freeze(body)
    hz = J['LeftHand']['head']
    ai = [names.index(n) for n in names if 'Hand' in n]
    o = part('shirt', 'helper-tights', lambda p, i: (p[2] > .93 and abs(p[0]) < .24) or (abs(p[0]) >= .2 and W[i, ai].sum() < .5 and p[2] > .8))
    mod(o, 'SUBSURF', levels=LV); freeze(o); a = co(o); n = normals(o); t = np.zeros(len(a)); arm = np.zeros(len(a))
    for s in ('Left', 'Right'):
        e, h, sh = J[s + 'ForeArm']['head'], J[s + 'Hand']['head'], J[s + 'Arm']['head']; sg = 1 if s == 'Left' else -1
        t1, d1 = seg(a, sh, e); t2, d2 = seg(a, e, h); near = (np.minimum(np.linalg.norm(d1, axis=1), np.linalg.norm(d2, axis=1)) < .1) & (a[:, 0] * sg > .15); u = np.where(np.linalg.norm(d1, axis=1) < np.linalg.norm(d2, axis=1), t1, 1 + t2); t = np.where(near, u, t); arm = np.maximum(arm, near)
    inf = np.where(arm > 0, np.interp(t, [0, .3, .8, 1.2, 1.7, 1.95, 2], [.012, .02, .02, .02, .016, .008, .005]), np.interp(a[:, 2], [.93, 1.1, 1.4, 1.55], [.02, .016, .01, .006]))
    a = a + n * inf[:, None]; a += n * (np.array([noise.noise(Vector(p * 16)) for p in a])[:, None] * .004); setco(o, a); collider([body])
    b = bmesh.new(); b.from_mesh(o.data); bd = np.zeros(len(a), bool)
    for v in b.verts: bd[v.index] = v.is_boundary
    pin = bd | ((arm < 1) & (a[:, 2] > 1.5) & (np.abs(a[:, 0]) < .1)); simulate(o, body, pin.astype(float), 70, .08, bend=.3); finish(o, 'shirt')
if __name__ == '__main__':
    which = sys.argv[1:] or ['trousers', 'shirt']
    for w in which: globals()[w]()
    reset()
    for n in ('pants', 'shirt'):
        v, f = pickle.load(open(f'{WORK}/cloth_{n}.pkl', 'rb')); obj(n, v, f)
    part('body', 'body', lambda p, i: True)
    preview(f'{WORK}/cloth.png', target=(0, 0, .92), dist=4.2, res=(700, 1000)); preview(f'{WORK}/cloth_b.png', target=(0, 0, .92), yaw=200, dist=4.2, res=(700, 1000))
