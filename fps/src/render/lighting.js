import * as THREE from 'three';
import { CascadedSun } from './sun.js';
import { createSky, SUN_DIR } from './sky.js';
import { bakeAmbient, applyAmbient, loadAmbient, sampleAmbient } from './ambient.js';
import { blit, pass, target } from './fullscreen.js';
import { shared, enableReflections } from './patch.js';
import { shadeSurroundings } from './surroundings.js';
import { ZeroFactor, OneFactor, CustomBlending, NormalBlending, SrcAlphaFactor, OneMinusSrcAlphaFactor } from 'three';

const SUN_INTENSITY = 10;
export async function createLighting(ctx) {
  const { scene, viewScene, renderer, events } = ctx, dir = SUN_DIR.clone(), sky = createSky(renderer), sunColor = sky.sunColor.clone();
  const band = await new THREE.TextureLoader().loadAsync(new URL('./assets/clouds.webp', import.meta.url).href).catch(() => null); sky.uniforms.sunTint.value.copy(sunColor);
  if (band) {
    band.flipY = false; band.generateMipmaps = false; band.minFilter = band.magFilter = THREE.NearestFilter; band.colorSpace = THREE.NoColorSpace; const ch = band.image.height / 3, clouds = target(band.image.width, ch, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping });
    const pack = pass(`uniform sampler2D t; void main() { ivec2 p = ivec2( gl_FragCoord.xy ); o = vec4( texelFetch( t, p, 0 ).r, texelFetch( t, p + ivec2( 0, ${ch} ), 0 ).r, texelFetch( t, p + ivec2( 0, ${2 * ch} ), 0 ).r, 1.0 ); }`, { t: { value: band } }); blit(renderer, pack, clouds); band.dispose(); pack.dispose();
    sky.uniforms.clouds.value = clouds.texture; sky.uniforms.cloudsOn.value = 1;
  }

  // The environment is a capture of the very same sky, minus the sun disc (the directional light carries that energy).
  const envScene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); envScene.add(sky.mesh); sky.uniforms.disc.value = 0; const env = pm.fromScene(envScene, 0, .1, 100, { size: 256 }); sky.uniforms.disc.value = 1; pm.dispose();
  scene.environment = viewScene.environment = env.texture; scene.environmentIntensity = viewScene.environmentIntensity = 1; scene.add(sky.mesh);

  const stored = loadAmbient(new URL('./assets/ambient.bin', import.meta.url).href);
  const sun = new CascadedSun(sunColor, SUN_INTENSITY); sun.position.copy(dir); sun.name = 'sun'; scene.add(sun);
  shared.btSun.value.set([dir.x, dir.y, dir.z, 1]);

  const vsun = new THREE.DirectionalLight(sunColor, SUN_INTENSITY); vsun.castShadow = true; Object.assign(vsun.shadow.camera, { left: -.62, right: .62, top: .62, bottom: -.62, near: .1, far: 5 }); vsun.shadow.normalBias = .0015; vsun.shadow.bias = -.0002; vsun.shadow.radius = 1.6; vsun.shadow.autoUpdate = false; viewScene.add(vsun, vsun.target);
  // Cheats every shooter uses: a sky rim from beyond the weapon and warm light returned by the ground, both dimmed by the room the player stands in.
  const rim = new THREE.DirectionalLight(0xbcd4ff, 0), fill = new THREE.DirectionalLight(0xffd9b0, 0); rim.position.set(-.55, .75, -.8); viewScene.add(rim, fill, rim.target, fill.target); let openness = 1, bounce = 0;
  // Stamps the world's sun shadow into the viewmodel's own shadow map, so crane and container shadows sweep across the weapon.
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }', fragmentShader: 'void main() { discard; }', colorWrite: false, depthWrite: false }));
  const su = { sunMap: { value: null }, m: { value: new THREE.Matrix4() }, casc: { value: new THREE.Matrix4() }, shape: { value: new THREE.Vector4() } };
  stamp.customDepthMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, uniforms: su, vertexShader: 'out vec2 vP; void main() { vP = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: /* glsl */`in vec2 vP; out vec4 o; uniform sampler2DShadow sunMap; uniform mat4 m, casc; uniform vec4 shape; void main() { vec3 p = ( m * vec4( vP, 0.0, 1.0 ) ).xyz; vec3 q = ( casc * vec4( p, 1.0 ) ).xyz; float s = texture( sunMap, vec3( q.xy, q.z - 0.0006 ) ); if ( s > 0.5 ) discard; o = vec4( 0.0 ); gl_FragDepth = 0.0; }` });
  stamp.castShadow = true; stamp.frustumCulled = false; stamp.renderOrder = -1000; stamp.name = 'world-shadow-stamp'; viewScene.add(stamp);

  const inv = new THREE.Quaternion(), m = new THREE.Matrix4(); const precomputed = await stored, eye = new THREE.Vector3(); let baked = false, scanned = 0;
  const clock = { get value() { return ctx.time || 0; } };
  // Lit see-through surfaces (glass, decals, tarps) must not count as particles in the temporal mask, so they leave alpha alone; skinned bodies do count.
  const mark = (o, x) => { if (!x?.isMeshStandardMaterial) return; if (o.isSkinnedMesh && !x.defines?.BT_MOVING) { x.defines = { ...x.defines, BT_MOVING: '' }; x.needsUpdate = true; } if (!x.transparent) return; if (x.blending === NormalBlending) { x.blending = CustomBlending; x.blendSrc = x.premultipliedAlpha ? OneFactor : SrcAlphaFactor; x.blendDst = OneMinusSrcAlphaFactor; } else if (x.blending !== CustomBlending) return; x.blendSrcAlpha = ZeroFactor; x.blendDstAlpha = OneFactor; };
  const scan = () => { shadeSurroundings(scene, clock); scene.traverse((o) => { if (!o.isMesh) return; for (const x of Array.isArray(o.material) ? o.material : [o.material]) mark(o, x), reflective(x); }); };
  const reflective = (x) => { if (x?.userData && (x.userData.reflective || (x.userData.reflective !== false && /asphalt|puddle|water|wet|ground|tarmac/i.test(x.name)))) enableReflections(x); };
  const api = { sun, sunDirection: dir, viewSun: vsun, sky: sky.mesh, skyUniforms: sky.uniforms, sunColor, environment: env.texture, viewRim: 2.2, viewFill: 1.8, viewEnv: 1.35,
    // Call after large static geometry changes; costs a few hundred milliseconds.
    rebake(force = true) { const b = ctx.level?.bounds ?? new THREE.Box3(new THREE.Vector3(-50, 0, -40), new THREE.Vector3(50, 20, 40)); sun.shadow.bounds.copy(b).expandByScalar(2); sun.shadow.bounds.max.y = Math.max(b.max.y, 22); sun.shadow.invalidate(); api.ambient = (!force && applyAmbient(ctx, precomputed)) || bakeAmbient(ctx, sun, b, ctx.settings.quality === 'low' && !force ? 12 : undefined); },
    refreshReflections: scan,
    update() {
      if (!baked && ctx.ready) { baked = true; scan(); api.rebake(false); }
      if (++scanned % 240 === 0) scan();
      ctx.camera.updateMatrixWorld(); inv.setFromRotationMatrix(ctx.camera.matrixWorld).invert(); viewScene.environmentRotation.setFromQuaternion(inv);
      const a = sampleAmbient(eye.setFromMatrixPosition(ctx.camera.matrixWorld)), k = 1 - Math.exp(-6 * (ctx.dt || 1 / 60)); openness += (Math.min(1, a[0] * 1.25) - openness) * k; bounce += (Math.min(1, (a[1] + a[2] + a[3]) * .5) - bounce) * k;
      rim.intensity = api.viewRim * (.12 + .88 * openness); fill.intensity = api.viewFill * (.15 * openness + bounce); fill.position.set(-dir.x, -.35, -dir.z).applyQuaternion(inv); viewScene.environmentIntensity = api.viewEnv;
      vsun.target.position.set(0, -.08, -.34); vsun.position.copy(dir).applyQuaternion(inv).multiplyScalar(2.5).add(vsun.target.position);
    },
    // Runs between the world pass (fresh sun cascades) and the viewmodel pass.
    beforeView() {
      const map = sun.shadow.map; stamp.visible = !!map; if (!map) return; const due = vsun.shadow.needsUpdate = (ctx.pipeline.tier.soft ? sun.shadow.mask !== 1 : sun.shadow.mask === 2 || sun.shadow.mask === 7) || !vsun.shadow.map; if (!due) return; vsun.updateMatrixWorld(); vsun.target.updateMatrixWorld(); vsun.shadow.updateMatrices(vsun); const c = vsun.shadow.camera;
      su.sunMap.value = map.depthTexture; su.casc.value.copy(sun.shadow.getMatrix(0)); su.m.value.copy(ctx.camera.matrixWorld).multiply(c.matrixWorld).multiply(m.copy(c.projectionMatrix).invert());
    } };
  events.on('load:done', () => { if (!baked) { baked = true; scan(); api.rebake(false); } });
  return api;
}
