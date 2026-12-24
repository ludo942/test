import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
export const G = { STATIC: 1, PLAYER: 2, ENEMY: 4, PROP: 8, DEBRIS: 16, ALL: 0xffff };
export const groups = (member, filter) => ((member & 0xffff) << 16) | (filter & 0xffff);
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

export async function createPhysics() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -18, z: 0 });
  const info = new Map();     // collider.handle -> { surface, kind, object, ...}
  const dynamics = [];        // { body, object }
  const H = 1 / 60; let acc = 0;
  const api = {
    RAPIER, world, info,
    tag(collider, data) { info.set(collider.handle, data); return collider; },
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
      for (let i = 0; i < a.count; i++) { _s.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld); v.set([_s.x, _s.y, _s.z], i * 3); }
      const idx = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: a.count }, (_, i) => i);
      const d = (shape === 'hull' ? RAPIER.ColliderDesc.convexHull(v) : RAPIER.ColliderDesc.trimesh(v, idx)).setCollisionGroups(groups(G.STATIC, G.ALL));
      return api.tag(world.createCollider(d), { surface, kind: 'static', object: mesh });
    },
    // Dynamic prop. object's transform is driven by the body from now on.
    dynamic(object, colliderDesc, { surface = 'metal', mass = 10, member = G.PROP, filter = G.ALL, ...data } = {}) {
      const p = object.position, q = object.quaternion;
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q));
      const c = world.createCollider(colliderDesc.setMass(mass).setCollisionGroups(groups(member, filter)), body);
      const rec = { body, object, prev: { p: p.clone(), q: q.clone() } };
      api.tag(c, { surface, kind: 'dynamic', object, body, ...data }); dynamics.push(rec); return rec;
    },
    remove(rec) { const i = dynamics.indexOf(rec); if (i >= 0) dynamics.splice(i, 1); for (let k = 0; k < rec.body.numColliders(); k++) info.delete(rec.body.collider(k).handle); world.removeRigidBody(rec.body); },
    // -> { distance, point, normal, collider, surface, kind, object, body } or null. `filter` is a mask of G groups to hit.
    raycast(origin, dir, max = 500, filter = G.STATIC | G.PROP, excludeCollider = null) {
      const hit = world.castRayAndGetNormal(new RAPIER.Ray(origin, dir), max, true, undefined, groups(G.ALL, filter), excludeCollider || undefined);
      if (!hit) return null;
      const t = hit.timeOfImpact, d = info.get(hit.collider.handle) || {};
      return { surface: 'concrete', kind: 'static', object: null, ...d, distance: t, collider: hit.collider,
        point: new THREE.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t), normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z) };
    },
    lineOfSight(a, b) { _p.subVectors(b, a); const l = _p.length(); if (l < 1e-4) return true; return !api.raycast(a, _p.clone().divideScalar(l), l - .05, G.STATIC); },
    impulseSphere(center, radius, strength) {
      for (const d of dynamics) { const t = d.body.translation(); _p.set(t.x - center.x, t.y - center.y + .4, t.z - center.z); const l = _p.length(); if (l < radius) { _p.multiplyScalar(strength * d.body.mass() * (1 - l / radius) / Math.max(l, .3)); d.body.applyImpulse(_p, true); d.body.applyTorqueImpulse({ x: _p.z * .2, y: _p.x * .1, z: -_p.x * .2 }, true); } }
    },
    update(dt) {
      acc = Math.min(acc + dt, H * 5);
      while (acc >= H) { for (const d of dynamics) { d.prev.p.copy(d.body.translation()); d.prev.q.copy(d.body.rotation()); } world.timestep = H; world.step(); acc -= H; }
      const k = acc / H;
      for (const d of dynamics) { d.object.position.copy(d.prev.p).lerp(_p.copy(d.body.translation()), k); d.object.quaternion.copy(d.prev.q).slerp(_q.copy(d.body.rotation()), k); }
    },
  };
  world.step(); return api;
}
