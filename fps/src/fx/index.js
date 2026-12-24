import * as THREE from 'three';
export async function createFx(ctx) {
  const light = new THREE.PointLight(0xffb060, 0, 9, 2); ctx.scene.add(light); let t = 0;
  ctx.events.on('weapon:fire', (e) => { light.position.copy(e.muzzle); light.intensity = 40; t = .05; });
  return { explosion(pos, radius = 6) { ctx.physics.impulseSphere(pos, radius, 8); }, update(dt) { t -= dt; if (t < 0) light.intensity = 0; } };
}
