# Simulates a jacket sleeve bunching on a forearm and writes the settled grid (rows x segments x xyz, metres, float32).
# usage: python sleeve.py <out.bin>
import bpy, sys, math, struct
import numpy as np
OUT = sys.argv[-1]; ROWS, SEG, LEN, SLACK, S = 132, 88, .36, .115, 10.0   # simulated at 10x scale, collisions behave better
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def taper(t, a, b): return a + (b - a) * t ** .8
def oval(g): return 1 - .15 * math.cos(2 * g)
def tube(name, rows, seg, L, r0, r1, z0=0.):
    v = [(math.cos(g) * r * oval(g) * S, math.sin(g) * r * oval(g) * S, (z0 + L * j / rows) * S) for j in range(rows + 1) for r in [taper(j / rows, r0, r1)] for g in [i / seg * 2 * math.pi for i in range(seg)]]
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(rows) for i in range(seg)]
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); o = bpy.data.objects.new(name, m); sc.collection.objects.link(o); return o
arm = tube('arm', 60, 48, LEN + .3, .0245, .052, -.05); arm.modifiers.new('c', 'COLLISION'); arm.collision.thickness_outer = .02; arm.collision.cloth_friction = 12
sl = tube('sleeve', ROWS, SEG, LEN + SLACK, .0295, .055); n = SEG
rng = np.random.default_rng(5)
for i, v in enumerate(sl.data.vertices):
    k = 1 + .02 * math.sin(i * .37) * rng.random(); v.co.x *= k; v.co.y *= k
g = sl.vertex_groups.new(name='pin'); g.add([j * n + i for j in list(range(0, 9)) + list(range(ROWS - 3, ROWS + 1)) for i in range(n)], 1, 'REPLACE')
sl.shape_key_add(name='b'); k = sl.shape_key_add(name='k'); tw = math.radians(16)
for i in range(n * (ROWS + 1)):
    if i // n >= ROWS - 3: c = k.data[i].co; a = tw; c.x, c.y = c.x * math.cos(a) - c.y * math.sin(a), c.x * math.sin(a) + c.y * math.cos(a); c.z -= SLACK * S
k.value = 0; k.keyframe_insert('value', frame=1); k.value = 1; k.keyframe_insert('value', frame=45)
m = sl.modifiers.new('cloth', 'CLOTH'); c = m.settings; c.quality = 5; c.mass = .35; c.vertex_group_mass = 'pin'; c.tension_stiffness = c.compression_stiffness = 28; c.shear_stiffness = 14; c.bending_stiffness = 1.6; c.air_damping = 2; c.tension_damping = c.compression_damping = c.shear_damping = 12; c.bending_damping = 1.2
m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .022; m.collision_settings.distance_min = .02; m.collision_settings.collision_quality = 2; m.point_cache.frame_end = 64
sc.gravity = (-9.8, 0, 0); sc.frame_end = 64
for f in range(1, 65): sc.frame_set(f); print(f, flush=True)
sm = sl.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = 2
dg = bpy.context.evaluated_depsgraph_get(); ev = sl.evaluated_get(dg).to_mesh(); P = np.array([v.co[:] for v in ev.vertices], np.float32) / S
P = P.reshape(ROWS + 1, n, 3); Q = np.stack([P[..., 0], P[..., 2], P[..., 1]], -1)   # axis to +Y
r = np.hypot(Q[..., 0], Q[..., 2]); print('radius', r.min(), r.max(), 'len', Q[..., 1].min(), Q[..., 1].max(), 'fold depth', (r - r.mean(1, keepdims=True)).std())
with open(OUT, 'wb') as fh: fh.write(struct.pack('<2I', ROWS + 1, n)); fh.write((np.clip(Q, -.6, .6) / .6 * 32767).astype('<i2').tobytes())
