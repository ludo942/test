"""Shared Blender helpers. Blender space: Z up, character faces -Y, character's left is +X, metres."""
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
MH = os.environ.get('MH_DIR', '')          # checkout of makehuman + mpfb2 (CC0 assets only)
WORK = os.environ.get('WORK_DIR', '/tmp/blacktide-foes'); os.makedirs(WORK, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 16; s.cycles.use_denoising = False
    return s

def obj(name, verts, faces, smooth=True, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces]); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def co(o, world=False):
    a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3)
    if world: m = np.array(o.matrix_world); a = a @ m[:3, :3].T + m[:3, 3]
    return a
def setco(o, a): o.data.vertices.foreach_set('co', np.asarray(a, np.float32).ravel()); o.data.update()
def normals(o):
    a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def activate(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o, m=None):
    activate(o)
    for x in ([m] if m else list(o.modifiers)): bpy.ops.object.modifier_apply(modifier=x if isinstance(x, str) else x.name)
def mod(o, type, **k):
    m = o.modifiers.new(type, type)
    for a, b in k.items(): setattr(m, a, b)
    return m
def freeze(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def dup(o, name=None):
    n = o.copy(); n.data = o.data.copy(); bpy.context.scene.collection.objects.link(n)
    if name: n.name = name
    return n
def join(objs, name):
    objs = [o for o in objs if o]
    for o in objs:
        if o.modifiers: freeze(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; 
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def preview(path, target=(0, 0, .95), dist=3.2, yaw=25, pitch=5, res=(700, 1000), lens=60, samples=24):
    s = bpy.context.scene; cd = bpy.data.cameras.get('pv') or bpy.data.cameras.new('pv'); cam = bpy.data.objects.get('pv') or bpy.data.objects.new('pv', cd)
    if cam.name not in s.collection.objects: s.collection.objects.link(cam)
    cd.lens = lens; y, p = math.radians(yaw), math.radians(pitch); t = Vector(target)
    cam.location = t + Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p))) * dist; cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); s.camera = cam
    if not s.world: s.world = bpy.data.worlds.new('w'); 
    s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .75, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .5
    if 'sun' not in bpy.data.objects:
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = 4; l.angle = .03; lo = bpy.data.objects.new('sun', l); lo.rotation_euler = (math.radians(50), 0, math.radians(-40)); s.collection.objects.link(lo)
    s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = res; s.render.filepath = path; s.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True)
