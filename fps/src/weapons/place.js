import * as THREE from 'three';
// What the gun metal mirrors: the sky's tint and the side the lamps stand on. Looked up a few times a second and eased, so it costs nothing per shot.
export function createPlace(ctx, U) {
  const eye = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), d = new THREE.Vector3(), dir = new THREE.Vector3(0, .5, -1), aim = new THREE.Vector3(0, .5, -1), warm = new THREE.Color(), cool = new THREE.Color(), q = new THREE.Quaternion(); let tick = 0;
  function look() {
    aim.set(0, .02, 0); warm.setRGB(0, 0, 0); const Li = ctx.lighting, night = Li?.skyUniforms?.night.value ?? 0;
    if (ctx.chase?.active) { aim.set(0, .8, .6); warm.setRGB(.30, .20, .11); cool.setRGB(.11, .15, .22); return; }
    for (const l of Li?.lamps?.list || []) { if (l.intensity <= 0) continue; d.subVectors(l.position, eye); const s = d.lengthSq(); if (s > 1600) continue; const w = l.intensity * (l.kind === 'window' ? .35 : 1) * (.3 + .7 * l.open) / (s + 14); aim.addScaledVector(d.normalize(), w); warm.r += l.color.r * w; warm.g += l.color.g * w; warm.b += l.color.b * w; }
    const m = Math.max(warm.r, warm.g, warm.b); warm.multiplyScalar(m > 1e-4 ? .95 * m / (m + 2.6) / m : 0); if (night > .5) { warm.r += .10; warm.g += .062; warm.b += .03; cool.setRGB(.13, .175, .26); } else { warm.r += .36; warm.g += .27; warm.b += .18; cool.setRGB(.55, .66, .82); if (Li?.sunDirection) aim.addScaledVector(Li.sunDirection, .6); }
  }
  return (dt) => {
    ctx.camera.getWorldPosition(eye); const jump = eye.distanceToSquared(last) > 9; if (jump || tick++ % 10 === 0) { last.copy(eye); look(); aim.normalize(); } const k = jump ? 1 : 1 - Math.exp(-5 * dt); dir.lerp(aim, k); U.uWarm.value.lerp(warm, k); U.uCool.value.lerp(cool, k);
    ctx.camera.getWorldQuaternion(q).invert(); U.uUp.value.set(0, 1, 0).applyQuaternion(q); U.uWarmDir.value.copy(dir).normalize().applyQuaternion(q);
  };
}
