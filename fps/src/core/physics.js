import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
export const G = { STATIC: 1, PLAYER: 2, ENEMY: 4, PROP: 8, DEBRIS: 16, CLIP: 32, ALL: 0xffff };
export const groups = (member, filter) => ((member & 0xffff) << 16) | (filter & 0xffff);
const UP = { x: 0, y: 0, z: 0, w: 1 };
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  const info = new Map();     // collider.handle -> { surface, kind, object, ...}
  const dynamics = [];        // { body, object }
  const hooks = new Set();
  const H = 1 / 60; let acc = 0;
  const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), shapes = new Map();
  const setRay = (o, d) => { const a = ray.origin, b = ray.dir; a.x = o.x; a.y = o.y; a.z = o.z; b.x = d.x; b.y = d.y; b.z = d.z; return ray; };
  const capsule = (half, radius) => { const k = `${half}|${radius}`; let c = shapes.get(k); if (!c) shapes.set(k, c = new RAPIER.Capsule(half, radius)); return c; };
  const api = {
    RAPIER, world, info,
    tag(collider, data) {
      info.set(collider.handle, data);
      if (data.kind === 'clip') collider.setCollisionGroups(groups(G.CLIP, G.PLAYER | G.ENEMY | G.PROP));   // invisible walls stop bodies; sight, bullets and thrown grenades pass
      return collider;
    },
    staticBox(pos, half, quat, surface = 'concrete', object = null) {
      const d = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(pos.x, pos.y, pos.z).setCollisionGroups(groups(G.STATIC, G.ALL));
      if (quat) d.setRotation(quat);
      return api.tag(world.createCollider(d), { surface, kind: 'static', object });
    },
    // Adds a collider for a mesh in world space. shape: 'box' (bounding box) | 'trimesh' | 'hull'
    staticMesh(mesh, surface = 'concrete', shape = 'box') {
      mesh.updateWorldMatrix(true, false); mesh.matrixWorld.decompose(_p, _q, _s);
      const g = mesh.geometry;
      if (shape === 'box') {
        g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), h = g.boundingBox.getSize(new THREE.Vector3()).multiply(_s).multiplyScalar(.5);
        return api.staticBox(c, new THREE.Vector3(Math.abs(h.x), Math.abs(h.y), Math.abs(h.z)), _q.clone(), surface, mesh);
      }
      const a = g.attributes.position, v = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) _s.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld).toArray(v, i * 3);
      const idx = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: a.count }, (_, i) => i);
      const d = (shape === 'hull' ? RAPIER.ColliderDesc.convexHull(v) : RAPIER.ColliderDesc.trimesh(v, idx)).setCollisionGroups(groups(G.STATIC, G.ALL));
      return api.tag(world.createCollider(d), { surface, kind: 'static', object: mesh });
    },
    // Dynamic prop. object's transform is driven by the body from now on. ccd stops small fast bodies passing through thin walls.
    dynamic(object, colliderDesc, { surface = 'metal', mass = 10, member = G.PROP, filter = G.ALL, ccd = false, linearDamping = 0, angularDamping = 0, ...data } = {}) {
      const p = object.position, q = object.quaternion;
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setCcdEnabled(ccd).setLinearDamping(linearDamping).setAngularDamping(angularDamping));
      const c = world.createCollider(colliderDesc.setMass(mass).setCollisionGroups(groups(member, filter)), body);
      const rec = { body, object, prev: { p: p.clone(), q: q.clone() } };
      api.tag(c, { surface, kind: 'dynamic', object, body, ...data }); dynamics.push(rec); return rec;
    },
    remove(rec) { const i = dynamics.indexOf(rec); if (i >= 0) dynamics.splice(i, 1); for (let k = 0; k < rec.body.numColliders(); k++) info.delete(rec.body.collider(k).handle); world.removeRigidBody(rec.body); },
    // -> { distance, point, normal, collider, surface, kind, object, body } or null. `filter` is a mask of G groups to hit.
    raycast(origin, dir, max = 500, filter = G.STATIC | G.PROP, excludeCollider = null) {
      const hit = world.castRayAndGetNormal(setRay(origin, dir), max, true, undefined, groups(G.ALL, filter), excludeCollider || undefined);
      if (!hit) return null;
      const t = hit.timeOfImpact, d = info.get(hit.collider.handle) || {};
      return { surface: 'concrete', kind: 'static', object: null, ...d, distance: t, collider: hit.collider,
        point: new THREE.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t), normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z) };
    },
    // Allocation-free distance to the first surface, or Infinity.
    rayDistance(origin, dir, max, filter = G.STATIC | G.PROP) { const h = world.castRay(setRay(origin, dir), max, true, undefined, groups(G.ALL, filter)); return h ? h.timeOfImpact : Infinity; },
    // From a surface hit, how much of `collider` lies ahead along dir. Works for solids and for closed or double-walled trimeshes. null when thicker than max.
    thickness(collider, point, dir, max) {
      _p.copy(point).addScaledVector(dir, .001); const h = collider.castRayAndGetNormal(setRay(_p, dir), max, false);
      return h ? { depth: h.timeOfImpact + .001, normal: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z) } : null;
    },
    // Upright capsule overlap test. center is the capsule centre.
    capsuleFree(center, half, radius, filter = G.STATIC | G.PROP) { return !world.intersectionWithShape(center, UP, capsule(half, radius), undefined, groups(G.ALL, filter)); },
    onStep(f) { hooks.add(f); return () => hooks.delete(f); },   // f(h) after each fixed physics step
    lineOfSight(a, b) { _p.subVectors(b, a); const l = _p.length(); if (l < 1e-4) return true; return !api.raycast(a, _p.clone().divideScalar(l), l - .05, G.STATIC); },
    impulseSphere(center, radius, strength) {
      for (const d of dynamics) { const t = d.body.translation(); _p.set(t.x - center.x, t.y - center.y + .4, t.z - center.z); const l = _p.length(); if (l < radius) { _p.multiplyScalar(strength * d.body.mass() * (1 - l / radius) / Math.max(l, .3)); d.body.applyImpulse(_p, true); d.body.applyTorqueImpulse({ x: _p.z * .2, y: _p.x * .1, z: -_p.x * .2 }, true); } }
    },
    update(dt) {
      acc = Math.min(acc + dt, H * 5);
      while (acc >= H) { for (const d of dynamics) { d.prev.p.copy(d.body.translation()); d.prev.q.copy(d.body.rotation()); } world.timestep = H; world.step(); acc -= H; for (const f of hooks) f(H); }
      const k = acc / H;
      for (const d of dynamics) { d.object.position.copy(d.prev.p).lerp(_p.copy(d.body.translation()), k); d.object.quaternion.copy(d.prev.q).slerp(_q.copy(d.body.rotation()), k); }
    },
  };
  world.step(); return api;
}
