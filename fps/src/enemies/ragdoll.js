import * as THREE from 'three';
import { G } from '../core/physics.js';
// Twelve bodies: pelvis, chest, head, limbs and the dropped rifle. Knees and elbows are held to a hinge range, the other joints to a cone, so nothing folds backwards.
const v = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const PART = [['pelvis', 'Hips', 'Spine1', .135, 11, -1], ['chest', 'Spine1', 'Neck', .16, 24, 0], ['head', 'Neck', 'Head', .115, 6, 1], ['LUp', 'LeftArm', 'LeftForeArm', .055, 2.6, 1], ['LLo', 'LeftForeArm', 'LeftHand', .045, 2.2, 3], ['RUp', 'RightArm', 'RightForeArm', .055, 2.6, 1], ['RLo', 'RightForeArm', 'RightHand', .045, 2.2, 5], ['LTh', 'LeftUpLeg', 'LeftLeg', .085, 8.5, 0], ['LSh', 'LeftLeg', 'LeftFoot', .06, 5, 7], ['RTh', 'RightUpLeg', 'RightLeg', .085, 8.5, 0], ['RSh', 'RightLeg', 'RightFoot', .06, 5, 9], ['gun', 'weapon', null, 0, 3.6, -1]];
const CONE = [0, .55, .75, 1.5, 0, 1.5, 0, 1.25, 0, 1.25, 0, 0];
export function boneOwners(sh) {
  const own = sh.B.map(() => 0), ix = sh.ix, set = (n, k) => { own[ix[n]] = k; }; for (const [n, k] of [['Hips', 0], ['Spine', 0], ['Spine1', 1], ['Spine2', 1], ['Neck', 2], ['Head', 2], ['LeftShoulder', 1], ['RightShoulder', 1], ['LeftArm', 3], ['RightArm', 5], ['LeftUpLeg', 7], ['LeftLeg', 8], ['LeftFoot', 8], ['LeftToeBase', 8], ['RightUpLeg', 9], ['RightLeg', 10], ['RightFoot', 10], ['RightToeBase', 10], ['weapon', 11], ['mag', 11]]) set(n, k);
  sh.B.forEach((b, i) => { if (/^Left(ForeArm|Hand)/.test(b.n)) own[i] = 4; if (/^Right(ForeArm|Hand)/.test(b.n)) own[i] = 6; }); return own;
}
export class Ragdoll {
  constructor(ctx, rig, vel, hit) {
    const { physics } = ctx, { RAPIER, world } = physics, S = rig.sh, { P, Q } = rig, ix = S.ix; this.ctx = ctx; this.rig = rig; this.recs = []; this.t = 0; this.still = 0; this.done = false; this.joints = []; const own = S.owners;
    PART.forEach(([name, A, B, r, mass], k) => {
      const a = P[ix[A]], o = new THREE.Object3D(); let desc, len = 0;
      if (k === 11) { o.position.copy(rig.W); o.quaternion.copy(rig.R); const mz = S.pts.muzzle, bt = S.pts.butt; v.set(0, .02, (mz.z + bt.z) / 2).applyQuaternion(rig.R); o.position.add(v); desc = RAPIER.ColliderDesc.cuboid(.022, .055, (bt.z - mz.z) / 2); }
      else { w.copy(P[ix[B]]); if (k === 2) w.copy(P[ix.Head]).add(v.set(0, .13, 0).applyQuaternion(Q[ix.Head])); d.subVectors(w, a); len = d.length(); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); if (k === 8 || k === 10) len += .05; desc = k < 2 ? RAPIER.ColliderDesc.cuboid(k ? .17 : .155, len / 2 + .05, .125) : RAPIER.ColliderDesc.capsule(Math.max(.01, len / 2 - r * .5), r); if (k < 2) { d.set(1, 0, 0).applyQuaternion(Q[ix[A]]); v.set(0, 1, 0).applyQuaternion(o.quaternion); d.addScaledVector(v, -d.dot(v)).normalize(); w.crossVectors(d, v); m.makeBasis(d, v, w); o.quaternion.setFromRotationMatrix(m); } }
      const rec = physics.dynamic(o, desc.setFriction(.95).setRestitution(k === 11 ? .15 : .02), { surface: k === 11 ? 'metal' : 'flesh', mass, member: G.DEBRIS, filter: G.STATIC | G.PROP, kind: 'corpse' }); rec.body.setLinearDamping(k === 11 ? .15 : .35); rec.body.setAngularDamping(k === 11 ? .6 : 3.2); if (k !== 11) rec.body.setAdditionalSolverIterations?.(6); if (k === 11 || k === 2) rec.body.enableCcd(true);
      rec.body.setLinvel({ x: vel.x * .85, y: 0, z: vel.z * .85 }, true); this.recs.push(rec);
    });
    this.bind = own.map((k, i) => { const o = this.recs[k].object, inv = o.quaternion.clone().invert(); return { k, p: P[i].clone().sub(o.position).applyQuaternion(inv), q: inv.multiply(Q[i].clone()) }; });
    PART.forEach(([, A, , , , parent], k) => {
      if (parent < 0) return; const pb = this.recs[parent], cb = this.recs[k], at = P[ix[A]], a1 = v.copy(at).sub(pb.object.position).applyQuaternion(qi.copy(pb.object.quaternion).invert()).clone(), a2 = v.copy(at).sub(cb.object.position).applyQuaternion(qi.copy(cb.object.quaternion).invert()).clone(); let j;
      if (k === 4 || k === 6 || k === 8 || k === 10) {
        // a ball joint held to a hinge axis by limit()
        const up = PART[parent], u1 = d.subVectors(at, P[ix[up[1]]]).normalize().clone(), u2 = w.subVectors(P[ix[PART[k][2]]], at).normalize().clone(), ax = new THREE.Vector3().crossVectors(u1, u2); if (ax.length() < .05) ax.set(k < 8 ? 1 : -1, 0, 0).applyQuaternion(Q[ix[up[1]]]); ax.normalize();
        (this.hinges ||= []).push({ p: pb, c: cb, l1: ax.clone().applyQuaternion(qi.copy(pb.object.quaternion).invert()), l2: ax.clone().applyQuaternion(qi.copy(cb.object.quaternion).invert()) });
      }
      j = world.createImpulseJoint(RAPIER.JointData.spherical(a1, a2), pb.body, cb.body, true);
      j.setContactsEnabled?.(false); this.joints.push(j); if (CONE[k]) (this.cones ||= []).push({ k, parent, max: CONE[k], rel: k === 7 || k === 9 ? new THREE.Vector3(0, -1, -.35).normalize() : k === 3 || k === 5 ? new THREE.Vector3(k === 3 ? -.45 : .45, -.6, -.65).normalize() : new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3(), pq: Q[ix[PART[parent][1]]].clone().invert().multiply(pb.object.quaternion).invert() });
    });
    if (hit?.direction) this.push(hit);
    this.recs[11].body.setAngvel({ x: (Math.random() - .5) * 3, y: (Math.random() - .5) * 3, z: (Math.random() - .5) * 2 }, true);
  }
  push(hit) { const k = { head: 2, torso: 1, arms: Math.random() < .5 ? 3 : 5, legs: Math.random() < .5 ? 7 : 9 }[hit.part] ?? 1, b = this.recs[k].body, s = hit.kind === 'explosion' ? 0 : { head: 16, torso: 62, arms: 20, legs: 34 }[hit.part] ?? 50, D = hit.direction, p = hit.point || this.recs[k].object.position; b.applyImpulseAtPoint({ x: D.x * s, y: D.y * s * .5 + (hit.part === 'head' ? 4 : 2), z: D.z * s }, p, true);
    if (hit.kind === 'explosion') for (const r of this.recs) { const m = r.body.mass(), g = 4.6 + Math.random() * 2; r.body.applyImpulse({ x: D.x * m * g, y: m * (2.6 + Math.random() * 1.6), z: D.z * m * g }, true); }
    else if (hit.part === 'head') { this.recs[0].body.applyImpulse({ x: D.x * 10, y: -8, z: D.z * 10 }, true); } }
  // limits are applied as velocity corrections on the relative rotation; mild enough never to explode
  limit(dt) {
    for (const h of this.hinges || []) {
      const pq = q.copy(h.p.body.rotation()), a1 = v.copy(h.l1).applyQuaternion(pq), u1 = d.copy(UP).applyQuaternion(pq); qi.copy(h.c.body.rotation()); const a2 = w.copy(h.l2).applyQuaternion(qi), u2 = t1.copy(UP).applyQuaternion(qi), ang = Math.atan2(t2.crossVectors(u1, u2).dot(a1), u1.dot(u2)), lo = .04, hi = 2.3;
      t2.crossVectors(a2, a1).multiplyScalar(14); const over = ang < lo ? lo - ang : ang > hi ? hi - ang : 0; if (over) t2.addScaledVector(a1, over * 14); const va = h.c.body.angvel(), vb = h.p.body.angvel(), rx = va.x - vb.x, ry = va.y - vb.y, rz = va.z - vb.z, along = rx * a1.x + ry * a1.y + rz * a1.z, f = 1 - Math.exp(-22 * dt), keep = over ? 0 : along * .97; t2.addScaledVector(a1, keep);
      const dx = (t2.x - rx) * f, dy = (t2.y - ry) * f, dz = (t2.z - rz) * f; h.c.body.setAngvel({ x: va.x + dx * .8, y: va.y + dy * .8, z: va.z + dz * .8 }, false); h.p.body.setAngvel({ x: vb.x - dx * .2, y: vb.y - dy * .2, z: vb.z - dz * .2 }, false);
    }
    for (const c of this.cones || []) { const pb = this.recs[c.parent].body, cb = this.recs[c.k].body; q.copy(pb.rotation()).multiply(c.pq); v.copy(c.rel).applyQuaternion(q); w.copy(UP).applyQuaternion(qi.copy(cb.rotation())); const an = Math.acos(THREE.MathUtils.clamp(v.dot(w), -1, 1)); if (an <= c.max) continue; t2.crossVectors(w, v).normalize().multiplyScalar(Math.min(7, (an - c.max) * 9)); const va = cb.angvel(), f = 1 - Math.exp(-18 * dt); cb.setAngvel({ x: va.x + (t2.x - va.x) * f, y: va.y + (t2.y - va.y) * f, z: va.z + (t2.z - va.z) * f }, false); }
  }
  update(dt) {
    if (this.done) return false; this.t += dt; if (dt > 0) this.limit(Math.min(dt, .034)); let e = 0; for (const r of this.recs) { const l = r.body.linvel(), a = r.body.angvel(); e = Math.max(e, l.x * l.x + l.y * l.y + l.z * l.z + .05 * (a.x * a.x + a.y * a.y + a.z * a.z)); }
    this.still = e < .015 ? this.still + dt : 0; const { P, Q } = this.rig; this.bind.forEach((b, i) => { const o = this.recs[b.k].object; P[i].copy(b.p).applyQuaternion(o.quaternion).add(o.position); Q[i].copy(o.quaternion).multiply(b.q); }); this.rig.W.copy(P[this.rig.sh.ix.weapon]); this.rig.R.copy(Q[this.rig.sh.ix.weapon]); this.rig.flush(); if (this.still > .8 || this.t > 7) this.free(); return true;
  }
  free() { if (this.done) return; this.done = true; for (const r of this.recs) this.ctx.physics.remove(r); this.recs.length = 0; this.joints.length = 0; }
}
const m = new THREE.Matrix4(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
