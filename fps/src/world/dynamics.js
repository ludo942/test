import * as THREE from 'three';
import { Builder, lowDetail, shadowProxy } from './builder.js';
import { drumPrim, crate } from './kit/props.js';
const _m = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0), _d = new THREE.Vector3();

// Loose props: physics drives plain transforms, which are copied into instanced meshes only while the body is awake.
const PORT = {
  drum_red: [[-13.9, 0, -.8], [-13.3, 0, -1.3], [4.6, 0, 11.6], [22.6, 0, 5.2], [39.4, 0, 6.2], [-21.34, 0, -36.5], [5.2, 0, -21.4], [-36.4, 1, 13.6], [-29.2, 1, -8.6], [30.4, -5.5, -17.7], [31, 0, 28.4], [-47, 0, 19.6]],
  drum_blue: [[-13.2, 0, -.5], [5.2, 0, 11.1], [23.2, 0, 4.7], [-21.36, 0, -37.14], [1.6, 0, -21.4], [-36.9, 1, 14.3], [31.6, 0, 28.7], [-21.4, 0, 20.2], [46.6, 0, 12.2], [29.7, -5.5, -17.5], [-47.7, 0, 20], [12.8, 0, 26.8]],
  crate: [[-7.7, 1.05, 6.6, .3], [-10.5, 1.1, 27.4, .5], [4.6, 0, 26.8, .3], [12.4, 0, -4.4, .2], [38.4, 0, 20.8, .7], [-24.8, 0, 24.4, .1], [-27.4, 1, 12.6, .4], [-27.2, 1.55, 12.55, .9], [-28.1, 1, 12.9, 1.2], [-3.6, 0, -23.4, .4], [16.4, -5.5, -19.4, .2]],
  cone: [[1.4, 0, 21.6], [-1.6, 0, 20.4], [6.2, 0, 26], [27.2, 0, -2.6], [31.2, 0, 3.8], [47.4, 0, 9.2], [16.2, 0, -14.4], [-18.4, 0, -11.6], [-19.6, 0, 9.2], [-24.4, 0, -28], [14, 0, 30.8], [38.2, 0, 1.2]],
};
export function createDynamics(ctx, A, resolve, alias, L = PORT) {
  const { physics, events } = ctx, { RAPIER } = physics, root = new THREE.Group(), types = [], props = [], byBody = new Map(), queue = [];
  const proto = (fn) => { const b = new Builder(3, { alias }); fn(b); return b.bake((n) => resolve(n, { local: true })).children.map((m) => ({ g: m.geometry, m: m.material, shadow: m.castShadow })); };
  const lid = (b) => { b.cyl('metal_dark', .03, .014, [.17, .425, 0], { seg: 8 }); b.cyl('metal_dark', .018, .012, [-.16, .425, .05], { seg: 8 }); };
  const def = (name, list, build, desc, o) => { if (!list?.length) return;
    const parts = proto(build), meshes = parts.map((p) => { const im = new THREE.InstancedMesh(p.g, p.m, list.length); im.castShadow = p.shadow; im.receiveShadow = true; im.frustumCulled = false; im.name = 'dyn_' + name; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(im); return im; }), t = { name, meshes };
    if (lowDetail()) for (const m of meshes) m.castShadow = false; if (lowDetail() && o.shade) { const g = o.shade(), im = shadowProxy(g, 'dyn_shadow', new THREE.InstancedMesh(g, meshes[0].material, list.length)); im.frustumCulled = false; root.add(im); meshes.push(im); im.onBeforeShadow = (r, m, cam, sun) => { g.drawRange.count = sun.right - sun.left < 40 ? Infinity : -1; }; } types.push(t);
    list.forEach(([x, y, z, ry = 0], i) => { const ob = new THREE.Object3D(); ob.position.set(x, y + o.half, z); ob.rotation.y = ry; ob.name = 'dyn_' + name; const p = { t, i, ob, home: ob.position.clone(), quat: ob.quaternion.clone(), hp: 3, red: !!o.explosive, alive: true, fuse: 0, rec: null, make: () => { p.rec = physics.dynamic(ob, desc(), { surface: o.surface, mass: o.mass, prop: name }); p.rec.body.setLinearDamping(.25); p.rec.body.setAngularDamping(o.damp ?? .9); p.rec.body.sleep(); byBody.set(p.rec.body.handle, p); } }; ob.userData.prop = p; props.push(p); p.make(); write(p, ONE); });
    meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  };
  const write = (p, s) => { _m.compose(p.ob.position, p.ob.quaternion, s); for (const m of p.t.meshes) { m.setMatrixAt(p.i, _m); m.instanceMatrix.needsUpdate = true; } };
  const cyl = (h, r) => () => RAPIER.ColliderDesc.cylinder(h, r).setFriction(.7).setRestitution(.12), box = (x, y, z) => () => RAPIER.ColliderDesc.cuboid(x, y, z).setFriction(.8);

  def('drum_red', L.drum_red, (b) => { b.at(0, -.44, 0, 0, () => b.add(drumPrim(), 'metal_painted_red')); lid(b); for (const s of [-1, 1]) A.put(b, 's_flam', [0, .0, s * .305], { ry: s > 0 ? 0 : Math.PI, s: .72 }); }, cyl(.44, .3), { half: .44, mass: 24, surface: 'metal', explosive: true });
  def('drum_blue', L.drum_blue, (b) => { b.at(0, -.44, 0, 0, () => b.add(drumPrim(), 'metal_painted_blue')); lid(b); }, cyl(.44, .3), { half: .44, mass: 20, surface: 'metal' });
  def('crate', L.crate, (b) => crate(b, A, 0, -.275, 0, 0, [.7, .55, .55], { solid: false }), box(.35, .275, .275), { half: .275, mass: 7, surface: 'wood', shade: () => new THREE.BoxGeometry(.7, .55, .55) });
  def('cone', L.cone, (b) => { b.box('rubber', [.4, .035, .4], [0, -.35, 0], { c: .012 }); b.lathe('plastic_orange', [[.155, -.315], [.15, -.29], [.105, -.12]], [0, 0, 0], { seg: 16 }); b.lathe('plastic_white', [[.105, -.12], [.076, 0]], [0, 0, 0], { seg: 16 }); b.lathe('plastic_orange', [[.076, 0], [.052, .1]], [0, 0, 0], { seg: 16 }); b.lathe('plastic_white', [[.052, .1], [.038, .16]], [0, 0, 0], { seg: 16 }); b.lathe('plastic_orange', [[.038, .16], [.024, .34], [.012, .35], [0, .35]], [0, 0, 0], { seg: 16 }); }, () => RAPIER.ColliderDesc.cone(.35, .19).setFriction(.8), { half: .35, mass: 3, surface: 'concrete', damp: 1.6, shade: null });

  const RAD = 5.5; let busy = false;
  const detonate = (p) => {
    if (!p.alive) return; p.alive = false; p.fuse = 0; const at = p.ob.position.clone(); byBody.delete(p.rec.body.handle); physics.remove(p.rec); p.rec = null; p.t.meshes.length && write(p, ZERO);
    busy = true; ctx.fx?.explosion?.(at, RAD); events.emit('explosion', { point: at, radius: RAD, source: 'drum', kind: 'drum' }); busy = false; prime(at, RAD * .85);
    const hurt = (pos) => { const l = _d.subVectors(pos, at).length(); if (l > RAD) return 0; const eye = pos.clone(); return physics.lineOfSight(at.clone().setY(at.y + .3), eye) ? 150 * (1 - l / RAD) ** .8 : 0; };
    for (const e of ctx.enemies?.list || []) if (e.alive) { const c = e.position.clone(); c.y += 1.1; const n = hurt(c); if (n > 4) e.damage(n, { part: 'torso', point: c, direction: c.clone().sub(at).normalize(), kind: 'explosion' }); }
    if (ctx.player?.alive) { const n = hurt(ctx.player.eyePosition(new THREE.Vector3())); if (n > 4) ctx.player.damage(n * .75, at, 'explosion'); }
  };
  const prime = (at, r) => { for (const q of props) if (q.red && q.alive && !q.fuse && q.ob.position.distanceTo(at) < r) q.fuse = .12 + .22 * q.ob.position.distanceTo(at) / r; };
  events.on('bullet:impact', (e) => { const p = e.body && byBody.get(e.body.handle); if (p?.red && p.alive && --p.hp <= 0 && !p.fuse) p.fuse = .06; });
  events.on('explosion', (e) => { if (!busy && e.point) prime(e.point, (e.radius || 6) * .8); });
  const reset = () => { for (const p of props) { p.hp = 3; p.fuse = 0; p.ob.position.copy(p.home); p.ob.quaternion.copy(p.quat); if (!p.alive) { p.alive = true; p.make(); } else { p.rec.body.setTranslation(p.home, false); p.rec.body.setRotation(p.quat, false); p.rec.body.setLinvel({ x: 0, y: 0, z: 0 }, false); p.rec.body.setAngvel({ x: 0, y: 0, z: 0 }, false); p.rec.prev.p.copy(p.home); p.rec.prev.q.copy(p.quat); p.rec.body.sleep(); } write(p, ONE); } };
  events.on('match:wave', (e) => { if (e.wave === 1) reset(); });
  // low tier: a kind of loose prop is drawn only while one of them is within 26 m
  const cull = lowDetail() && ctx.camera ? () => { const c = ctx.camera.position; for (const t of types) t.close = false; for (const p of props) if (p.alive && !p.t.close && p.ob.position.distanceToSquared(c) < 676) p.t.close = true; for (const t of types) for (const m of t.meshes) m.visible = t.close; } : null;
  return { root, props, detonate, reset, update(dt) { cull?.(); for (const p of props) { if (!p.alive) continue; if (p.fuse && (p.fuse -= dt) <= 0) { detonate(p); continue; } if (!p.rec.body.isSleeping()) { p.awake = true; if (p.ob.position.y < -12) { p.rec.body.setTranslation(p.home, true); p.rec.body.setLinvel({ x: 0, y: 0, z: 0 }, true); } write(p, ONE); } else if (p.awake) { p.awake = false; write(p, ONE); } } } };
}
