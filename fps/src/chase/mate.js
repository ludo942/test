import * as THREE from 'three';
// The player's partner in the van: kneels at the left door post, covers the road, takes the odd shot that keeps heads down and never steals a kill.
export function createMate(ctx) {
  const P = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), seat = new THREE.Vector3(.74, .64, 2.02); let e = null, cool = 1, left = 0, next = 0, yaw = 0, band = null;
  const flat = (x, z, y) => y;
  function build() {
    e = ctx.enemies.spawn(P.set(0, -50, 0), { frozen: true, kind: 'rifle', pose: { aim: 1, crouch: .8 } }); ctx.enemies.list.splice(ctx.enemies.list.indexOf(e), 1); const mat = new THREE.MeshStandardMaterial({ color: 0xc8f03c, roughness: .8, emissive: 0x2a3608 });          // out of the list: nothing can aim at her or count her
    band = ['LeftArm', 'RightArm'].map((n) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.079, .074, .085, 12, 1, true), mat); m.userData.bone = e.rig.sh.ix[n]; m.userData.end = e.rig.sh.ix[n.replace('Arm', 'ForeArm')]; m.frustumCulled = false; ctx.scene.add(m); return m; });
  }
  const set = (v) => { if (!e) return; for (const [i, m] of e.meshes.entries()) { m.visible = v && i === 0; m.castShadow = false; } for (const b of band) b.visible = v; };
  return {
    show() { if (!e) build(); set(true); yaw = 0; cool = 1.6; left = 0; }, hide() { set(false); },
    update(dt, van, marks) {
      if (!e) return; const r = e.rig; P.copy(seat).applyMatrix4(van.mat); E.setFromQuaternion(van.quat); const base = E.y + Math.PI; r.place(P, base); let best = null, bd = 60; for (const m of marks) { const d = m.aim.distanceTo(P); if (m.alive && d < bd) { bd = d; best = m; } }
      let want = 0; if (best) { D.subVectors(best.aim, P); want = Math.atan2(-D.x, -D.z) - base; want = Math.atan2(Math.sin(want), Math.cos(want)); r.aimPitch = Math.max(-.4, Math.min(.3, Math.atan2(D.y - 1.1, Math.hypot(D.x, D.z)))); } yaw += (Math.max(-.7, Math.min(.7, want)) - yaw) * (1 - Math.exp(-6 * dt)); r.aimYaw = base + yaw; r.aim = 1; r.crouch = .8; r.lean = .12; r.vel.set(0, 0, 0); e.root.position.copy(P); e.position.copy(P); r.update(dt, flat);
      e.meshes[0].boundingSphere.center.copy(P).y += .8; for (const b of band) { const a = r.P[b.userData.bone], c = r.P[b.userData.end]; b.position.copy(a).lerp(c, .42); b.quaternion.setFromUnitVectors(M.set(0, 1, 0), D.subVectors(c, a).normalize()); }
      cool -= dt; if (!left && cool < 0 && best && bd < 40) { left = 3 + Math.floor(Math.random() * 3); next = 0; }
      if (left && (next -= dt) <= 0) { next = .1; if (!--left) cool = 1.4 + Math.random() * 1.8; if (!best) return; r.recoil(1); r.point('muzzle', M); D.copy(best.aim); D.x += (Math.random() - .5) * 2.4; D.y += (Math.random() - .3) * 1.2; ctx.fx.enemyMuzzle?.({ origin: M.clone(), end: D.clone() }); ctx.audio.play('weapon.marten', { position: M.clone(), volume: .7 }); if (Math.random() < .3) best.c.zones[0].damage(3, { point: D.clone().copy(best.c.pos).setY(.8), direction: P.clone().subVectors(best.c.pos, M).normalize(), normal: new THREE.Vector3(0, .4, 1).normalize() }); best.wind = Math.max(best.wind, .2); }
    },
  };
}
