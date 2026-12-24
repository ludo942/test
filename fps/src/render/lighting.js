import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
export async function createLighting(ctx) {
  const { scene, viewScene, renderer } = ctx, dir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(72), THREE.MathUtils.degToRad(120));
  const sky = new Sky(); sky.scale.setScalar(800); const u = sky.material.uniforms; u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = .005; u.mieDirectionalG.value = .8; u.sunPosition.value.copy(dir);
  sky.material.fragmentShader = sky.material.fragmentShader.replace(/gl_FragColor = vec4\( ([^,]+), 1\.0 \)/, 'gl_FragColor = vec4( min( $1 * 0.35, vec3( 6.0 ) ), 1.0 )');
  const env = new THREE.Scene(); env.add(sky); const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(env, .02); scene.environment = viewScene.environment = rt.texture; scene.environmentIntensity = viewScene.environmentIntensity = 1; scene.add(sky);
  scene.fog = new THREE.FogExp2(0xb7a68e, .0025);
  const mk = (size, ext) => { const l = new THREE.DirectionalLight(0xffd9a8, 5); l.castShadow = true; l.shadow.mapSize.setScalar(size); Object.assign(l.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: .1, far: 200 }); l.shadow.normalBias = .04; return l; };
  const sun = mk(2048, 45); scene.add(sun, sun.target);
  const vsun = mk(1024, .8); vsun.shadow.camera.far = 6; vsun.shadow.normalBias = .002; viewScene.add(vsun, vsun.target);
  const inv = new THREE.Quaternion(), v = new THREE.Vector3();
  return { sun, sunDirection: dir, update() {
    const p = ctx.camera.getWorldPosition(v); const s = 90 / 2048; sun.target.position.set(Math.round(p.x / s) * s, 0, Math.round(p.z / s) * s); sun.position.copy(sun.target.position).addScaledVector(dir, 90);
    ctx.camera.getWorldQuaternion(inv); viewScene.environmentRotation.setFromQuaternion(inv.clone().invert()); inv.invert(); vsun.position.copy(dir).applyQuaternion(inv).multiplyScalar(2.5); vsun.position.z -= .4; vsun.target.position.set(0, 0, -.4); } };
}
