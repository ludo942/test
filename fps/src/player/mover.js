import * as THREE from 'three';
import { G, groups } from '../core/physics.js';
import { T } from './tuning.js';
// Capsule collide-and-slide on Rapier shape casts. Positions are feet positions; the capsule floats `skin` above them.
const ID = { x: 0, y: 0, z: 0, w: 1 }, WALK = .64, R = T.radius, SKIN = T.skin, STEP = .42, SNAP = .4, FILTER = groups(G.PLAYER, G.STATIC | G.PROP | G.CLIP), DOWN = { x: 0, y: -1, z: 0 };

export function createMover(physics) {
  const { world, RAPIER } = physics, shapes = new Map(), c = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, rem = new THREE.Vector3(), n = new THREE.Vector3(), first = new THREE.Vector3(), trial = new THREE.Vector3(), from = new THREE.Vector3(), q = new THREE.Vector3(), block = new THREE.Vector3();
  let shape = null, half = 0;
  const res = { grounded: false, blocked: false, ceiling: false, stepped: false, steep: false, normals: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], count: 0, normal: new THREE.Vector3(0, 1, 0), surface: 'concrete' };
  const centre = (p) => { c.x = p.x; c.y = p.y + half + R + SKIN; c.z = p.z; return c; };
  const cast = (p, x, y, z, len) => { d.x = x; d.y = y; d.z = z; return world.castShape(centre(p), ID, d, shape, 0, len, true, undefined, FILTER); };

  function push(hit, speed) {
    const b = hit.collider.parent(); if (!b || !b.isDynamic()) return; const m = hit.normal1, l = Math.hypot(m.x, m.z); if (l < .3) return;
    const v = b.linvel(), want = Math.min(speed, 3) + (v.x * m.x + v.z * m.z) / l; if (want <= 0) return; const j = -want * Math.min(b.mass(), 45) * .3 / l; b.applyImpulseAtPoint({ x: m.x * j, y: 0, z: m.z * j }, hit.witness1, true);
  }
  // Moves p by delta, sliding along what it meets. On the ground, steep faces act as vertical walls.
  function slide(p, delta, ground, record, speed) {
    rem.copy(delta); let hitWall = false;
    for (let i = 0; i < 4; i++) {
      const len = rem.length(); if (len < 1e-6) break; const x = rem.x / len, y = rem.y / len, z = rem.z / len, h = cast(p, x, y, z, len + SKIN * 6);
      if (!h) { p.add(rem); break; }
      n.set(h.normal1.x, h.normal1.y, h.normal1.z); const cos = -(x * n.x + y * n.y + z * n.z); if (cos < .002 && h.time_of_impact > 0) { p.add(rem); break; }
      const go = Math.min(len, Math.max(0, h.time_of_impact - SKIN / Math.max(cos, .08))); p.x += x * go; p.y += y * go; p.z += z * go; if (go >= len) break;
      rem.multiplyScalar(1 - go / len); if (record) push(h, speed);
      if (ground && n.y < WALK) { if (n.y > -.05 || Math.hypot(n.x, n.z) > .3) { n.y = 0; n.normalize(); } if (!hitWall) block.copy(n); hitWall = true; }
      if (record && res.count < 5) res.normals[res.count++].copy(n);
      if (ground && n.y >= WALK) { rem.y = -(n.x * rem.x + n.z * rem.z) / n.y; if (i === 0) first.copy(n); continue; }   // walkable: keep horizontal pace
      const into = rem.dot(n); if (into < 0) rem.addScaledVector(n, -into);
      if (i === 0) first.copy(n); else { const back = rem.dot(first); if (back < -1e-7) { n.cross(first); const l = n.lengthSq(); if (l < 1e-6) break; rem.copy(n.multiplyScalar(rem.dot(n) / l)); } }
      if (rem.dot(delta) <= 0) break;
    }
    return hitWall;
  }
  function depenetrate(p) {
    for (let i = 0; i < 4; i++) {
      let worst = 1e-4, found = false; world.intersectionsWithShape(centre(p), ID, shape, (col) => { const k = col.contactShape(shape, c, ID, .01); if (k && -k.distance > worst) { worst = -k.distance; n.set(k.normal1.x, k.normal1.y, k.normal1.z); found = true; } return true; }, undefined, FILTER);
      if (!found) return; p.addScaledVector(n, worst + SKIN * .5);
    }
  }
  return {
    result: res, depenetrate,
    setHalf(h) { half = h; let s = shapes.get(h); if (!s) shapes.set(h, s = new RAPIER.Capsule(h, R)); shape = s; },
    // vx, vz: horizontal displacement; dy: vertical displacement when airborne.
    move(p, vx, vz, dy, grounded, speed) {
      res.count = 0; res.blocked = res.ceiling = res.stepped = res.steep = false; from.copy(p); const hz = Math.hypot(vx, vz);
      if (grounded) {
        const g = res.normal; q.set(vx, g.y > WALK ? -(g.x * vx + g.z * vz) / g.y : 0, vz);
        if (hz > 1e-6 && slide(p, q, true, true, speed)) {
          res.blocked = true; const bx = -block.x, bz = -block.z, made = (p.x - from.x) * vx + (p.z - from.z) * vz;
          q.set(from.x + bx * (R + hz + .05), from.y + STEP + .02, from.z + bz * (R + hz + .05)); const t = physics.raycast(q, DOWN, STEP + .01);   // is there a tread to stand on beyond the riser?
          if (t && t.distance > .005 && t.normal.y > WALK) {
            const up = cast(from, 0, 1, 0, STEP + SKIN), rise = up ? Math.max(0, up.time_of_impact - SKIN) : STEP; trial.copy(from); trial.y += rise; q.set(vx, 0, vz); slide(trial, q, true, false, 0);
            if ((trial.x - from.x) * vx + (trial.z - from.z) * vz > made - hz * hz * .02) { const dn = cast(trial, 0, -1, 0, rise + SKIN * 2);  trial.y -= dn ? Math.max(0, dn.time_of_impact - SKIN) : rise; p.copy(trial); res.stepped = true; res.blocked = false; res.count = 0; }
          }
        }
      } else { q.set(vx, dy, vz); slide(p, q, false, true, speed); for (let i = 0; i < res.count; i++) if (res.normals[i].y < -.5) res.ceiling = true; }
      // ground
      res.grounded = false; if (!grounded && dy > 0) return res;
      const reach = grounded ? SNAP : .012, h = cast(p, 0, -1, 0, reach + SKIN); q.set(p.x, p.y + .3, p.z); const under = physics.raycast(q, DOWN, .3 + STEP + .1);
      if (h) {
        const ny = h.normal1.y, flat = ny >= WALK || (under && under.normal.y >= WALK);
        if (flat) { const go = h.time_of_impact - SKIN / Math.max(ny, .5); if (go > 0 || (ny > .9 && go > -SKIN * 1.02)) p.y -= go; res.grounded = true; const s = under && under.normal.y >= WALK ? under : null; res.normal.copy(s ? s.normal : h.normal1); res.surface = s ? s.surface : physics.info.get(h.collider.handle)?.surface ?? 'concrete'; }
        else { res.steep = true; if (res.count < 5) res.normals[res.count++].copy(h.normal1); }
      }
      if (!res.grounded) res.normal.set(0, 1, 0);
      return res;
    },
  };
}
