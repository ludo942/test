import * as THREE from 'three';
// Owns everything visual about the first-person weapon. Lives in ctx.viewScene; ctx.viewCamera sits at the origin looking down -Z.
export async function createViewmodel(ctx) {
  const root = new THREE.Group(); ctx.viewScene.add(root); const mat = new THREE.MeshStandardMaterial({ color: 0x222326, roughness: .45, metalness: .7 }); const muzzle = new THREE.Object3D(); let kick = 0;
  const b = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; root.add(m); };
  b(.05, .08, .35, 0, 0, 0); b(.02, .02, .3, 0, .015, -.3); b(.035, .16, .06, 0, -.1, -.05); muzzle.position.set(0, .015, -.46); root.add(muzzle);
  const hip = new THREE.Vector3(.12, -.13, -.35), ads = new THREE.Vector3(0, -.075, -.3);
  return { root, setWeapon(def) {}, fire() { kick = 1; }, reload(duration, empty) {}, inspect() {},
    muzzleWorld(o = new THREE.Vector3()) { muzzle.getWorldPosition(o); return o.applyMatrix4(ctx.camera.matrixWorld); },   // approximate world position for tracers, lights
    update(dt, s) { kick *= Math.exp(-14 * dt); root.position.lerpVectors(hip, ads, s.ads); root.position.z += kick * .03; } };
}
