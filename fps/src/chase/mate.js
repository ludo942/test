import * as THREE from 'three';
// Sarcelle dresses like someone who left home in a hurry: canvas jacket under a dark plate carrier, jeans, grey knit cap, a strip of cloth on each arm.
const WEAR = { torso: 0x16181b, sleeve: 0x453a2e, legs: 0x232a36, head: 0x35363a }, BAND = 0x24393a;
const PART = (n) => /Head|Neck/.test(n) ? 4 : /Hand/.test(n) ? 0 : /Arm|Shoulder/.test(n) ? 2 : /Spine/.test(n) ? 1 : /Hips|Leg/.test(n) ? 3 : 0;
function dress(mesh, bones) {
  const m = mesh.material, keep = m.userData; m.userData = {}; const c = m.clone(); m.userData = keep; c.userData = Object.fromEntries(Object.entries(keep).filter(([, v]) => typeof v !== 'object')); c.name = 'companion'; c.defines = { ...m.defines }; const part = new Float32Array(96); bones.forEach((b, i) => { part[i] = PART(b.n); }); const u = { uPart: { value: part }, uWear: { value: ['torso', 'sleeve', 'legs', 'head'].map((k) => new THREE.Color(WEAR[k])) } }, prev = m.onBeforeCompile, was = m.customProgramCacheKey.call(m);
  c.onBeforeCompile = function (s, r) {
    prev.call(this, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPart[96]; flat varying float vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = uPart[int(skinIndex.x + .5)];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uWear[4]; flat varying float vPart;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ int p = int(vPart + .5); if (p > 0) { vec3 a = texture2D(map, vMapUv).rgb; float l = dot(a, vec3(.3, .59, .11)), skin = p == 4 ? smoothstep(1.3, 1.6, a.r / max(a.g, .01)) * smoothstep(.12, .2, a.r) * (1. - smoothstep(.02, .1, gWeave)) : 0.; diffuseColor.rgb = mix(uWear[p - 1] * (.72 + 1.7 * min(l, .3)) * gThread, diffuseColor.rgb, skin); } }`); };
  c.customProgramCacheKey = () => `${was}|companion`; mesh.material = c;
}
// The player's partner in the van: kneels at the left door post, covers the road, takes the odd shot that keeps heads down and never steals a kill.
export function createMate(ctx) {
  const P = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), seat = new THREE.Vector3(.76, .74, 2.52); let e = null, cool = 1, left = 0, next = 0, yaw = 0, band = null;
  const flat = (x, z, y) => y;
  function build() {
    e = ctx.enemies.spawn(P.set(0, -50, 0), { frozen: true, kind: 'rifle', pose: { aim: 1, crouch: .8 } }); ctx.enemies.list.splice(ctx.enemies.list.indexOf(e), 1); const mat = new THREE.MeshStandardMaterial({ color: BAND, roughness: .95 }); dress(e.mesh, e.rig.sh.B);          // out of the list: nothing can aim at her or count her
    band = ['LeftArm', 'RightArm'].map((n) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.077, .073, .05, 12, 1, true), mat); m.userData.bone = e.rig.sh.ix[n]; m.userData.end = e.rig.sh.ix[n.replace('Arm', 'ForeArm')]; m.frustumCulled = false; ctx.scene.add(m); return m; });
  }
  const set = (v) => { if (!e) return; e.mesh.visible = v; e.mesh.castShadow = false; for (const b of band) b.visible = v; };
  return {
    show() { if (!e) build(); set(true); yaw = 0; cool = 1.6; left = 0; }, hide() { set(false); },
    update(dt, van, marks) {
      if (!e) return; const r = e.rig; P.copy(seat).applyMatrix4(van.mat); E.setFromQuaternion(van.quat); const base = E.y + Math.PI; r.place(P, base); let best = null, bd = 60; for (const m of marks) { const d = m.aim.distanceTo(P); if (m.alive && d < bd) { bd = d; best = m; } }
      let want = 0; if (best) { D.subVectors(best.aim, P); want = Math.atan2(-D.x, -D.z) - base; want = Math.atan2(Math.sin(want), Math.cos(want)); r.aimPitch = Math.max(-.4, Math.min(.3, Math.atan2(D.y - 1.1, Math.hypot(D.x, D.z)))); } yaw += (Math.max(-.7, Math.min(.7, want)) - yaw) * (1 - Math.exp(-6 * dt)); r.aimYaw = base + yaw; r.aim = 1; r.crouch = .8; r.lean = .12; r.vel.set(0, 0, 0); e.root.position.copy(P); e.position.copy(P); r.update(dt, flat);
      e.mesh.boundingSphere.center.copy(P).y += .8; for (const b of band) { const a = r.P[b.userData.bone], c = r.P[b.userData.end]; b.position.copy(a).lerp(c, .42); b.quaternion.setFromUnitVectors(M.set(0, 1, 0), D.subVectors(c, a).normalize()); }
      cool -= dt; if (!left && cool < 0 && best && bd < 40) { left = 3 + Math.floor(Math.random() * 3); next = 0; }
      if (left && (next -= dt) <= 0) { next = .1; if (!--left) cool = 1.4 + Math.random() * 1.8; if (!best) return; r.recoil(1); r.point('muzzle', M); D.copy(best.aim); D.x += (Math.random() - .5) * 2.4; D.y += (Math.random() - .3) * 1.2; ctx.fx.enemyMuzzle?.({ origin: M.clone(), end: D.clone() }); ctx.audio.play('weapon.marten', { position: M.clone(), volume: .7 }); if (Math.random() < .3) { const h = ctx.vehicles?.raycast(M, P.subVectors(D, M).normalize(), 60); if (h) ctx.chase.cars.damage(h.vehicle, h.vehicle.zones[0], 3, { ...h, direction: P.clone(), by: 'mate' }); } best.wind = Math.max(best.wind, .2); }
    },
  };
}
