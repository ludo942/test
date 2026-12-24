import * as THREE from 'three';
import { pass, blit, target } from './fullscreen.js';
import { shared, AMBIENT_GLSL } from './patch.js';

const LAYER = 29, DIRS = 48;
// Bakes, once per level, a volume holding directional sky visibility (from depth maps around the hemisphere) and one bounce of sunlight
// (from a reflective shadow map). It is what makes interiors, alleys and the undersides of things dark and warm without per-frame cost.
export function bakeAmbient(ctx, sun, bounds) {
  const { renderer, scene } = ctx, box = bounds.clone(); box.min.y = Math.min(box.min.y, 0) - .25; box.max.y = Math.min(box.max.y, 22); box.expandByVector(new THREE.Vector3(1.5, 0, 1.5));
  const size = box.getSize(new THREE.Vector3()); let cell = 1; while (Math.ceil(size.z / cell) * Math.ceil(size.y / cell) * 2 > Math.min(4096, renderer.capabilities.maxTextureSize) || size.x * size.y * size.z / cell ** 3 > 260000) cell += .1;
  const nx = Math.ceil(size.x / cell), ny = Math.ceil(size.y / cell), nz = Math.ceil(size.z / cell); size.set(nx * cell, ny * cell, nz * cell);
  const marked = []; scene.traverse((o) => { if (!o.isMesh || !o.castShadow || o.isSkinnedMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.transparent || !m.visible) return; o.layers.enable(LAYER); marked.push(o); });
  const lit = []; scene.traverse((o) => { if (o.isLight) { o.layers.enable(LAYER); lit.push(o); } });
  const center = box.getCenter(new THREE.Vector3()), R = size.length() * .5 + 2, cam = new THREE.OrthographicCamera(-R, R, R, -R, 0, 2 * R + 60); cam.layers.set(LAYER);
  const aim = (d) => { cam.up.set(0, Math.abs(d.y) > .99 ? 0 : 1, Math.abs(d.y) > .99 ? 1 : 0); cam.position.copy(center).addScaledVector(d, R + 60); cam.lookAt(center); cam.updateMatrixWorld(true); };
  const auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear, override = scene.overrideMaterial, fog = scene.fog, envI = scene.environmentIntensity, old = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
  renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 0); scene.updateMatrixWorld(true);

  const S = 512, depthRt = target(S, S, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); depthRt.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType);
  const vis = target(nx, nz * ny, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), vp = new THREE.Matrix4(), dir = new THREE.Vector3();
  const CELL = 'uniform vec3 mn, sz, n; vec3 cell() { ivec2 c = ivec2( gl_FragCoord.xy ); return mn + ( vec3( float( c.x ), float( c.y / int( n.z ) ), float( c.y % int( n.z ) ) ) + 0.5 ) * sz / n; }';
  const cu = { mn: { value: box.min }, sz: { value: size }, n: { value: new THREE.Vector3(nx, ny, nz) } };
  const acc = pass(`${CELL} uniform sampler2D dm; uniform mat4 vp; uniform vec3 d; void main() { vec3 q = ( vp * vec4( cell(), 1.0 ) ).xyz * 0.5 + 0.5; float v = 0.0; ivec2 b = ivec2( floor( q.xy * ${S}.0 - 0.5 ) ); for ( int i = 0; i < 4; i ++ ) v += step( q.z - 0.0008, texelFetch( dm, b + ivec2( i & 1, i >> 1 ), 0 ).r ) * 0.25; o = vec4( d * v, v ) / ${DIRS}.0; }`,
    { ...cu, dm: { value: depthRt.depthTexture }, vp: { value: vp }, d: { value: dir } }, {}, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  renderer.setRenderTarget(vis); renderer.clear();
  for (let i = 0; i < DIRS; i++) {
    const y = (i + .5) / DIRS, a = i * 2.39996323, r = Math.sqrt(1 - y * y); dir.set(Math.cos(a) * r, y, Math.sin(a) * r); aim(dir); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    scene.overrideMaterial = depthMat; renderer.setRenderTarget(depthRt); renderer.render(scene, cam); scene.overrideMaterial = override; blit(renderer, acc, vis);
  }

  // Reflective shadow map: what the sun sees, shaded by the real materials with only the sun on.
  const N = 40, L = 4, rsm = target(N * L, N * L, { depthBuffer: true, minFilter: THREE.LinearFilter }); rsm.depthTexture = new THREE.DepthTexture(N * L, N * L, THREE.UnsignedIntType);
  const inten = sun.shadow.intensity; sun.shadow.intensity = 0; scene.fog = null; scene.environmentIntensity = 0; aim(sun.position.clone().normalize()); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const others = lit.filter((l) => l !== sun).map((l) => { const v = l.intensity; l.intensity = 0; return [l, v]; });
  renderer.setRenderTarget(rsm); renderer.render(scene, cam);
  sun.shadow.intensity = inten; scene.fog = fog; scene.environmentIntensity = envI; for (const [l, v] of others) l.intensity = v;
  const area = (2 * R / N) ** 2, half = target(nx, nz * ny, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), ni = new Float32Array(nx * nz * ny * 4), nb = new Float32Array(nx * nz * ny * 4), inv = vp.clone().invert();
  const vpl = target(N, N, { count: 3, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const vplMat = pass(/* glsl */`layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; uniform sampler2D c, dm; uniform mat4 inv;
    vec3 at( vec2 u ) { vec4 p = inv * vec4( vec3( u, textureLod( dm, u, 0.0 ).r ) * 2.0 - 1.0, 1.0 ); return p.xyz; }
    void main() { float e = 1.0 / ${N * L}.0; vec3 p = at( vUv ), a = at( vUv + vec2( e, 0.0 ) ) - p, a2 = p - at( vUv - vec2( e, 0.0 ) ), b = at( vUv + vec2( 0.0, e ) ) - p, b2 = p - at( vUv - vec2( 0.0, e ) ); if ( dot( a2, a2 ) < dot( a, a ) ) a = a2; if ( dot( b2, b2 ) < dot( b, b ) ) b = b2;
      vec3 f = vec3( 0.0 ); for ( int i = 0; i < 16; i ++ ) f += min( textureLod( c, vUv + ( vec2( i & 3, i >> 2 ) - 1.5 ) * e, 0.0 ).rgb, vec3( 4.0 ) ) / 16.0; float ok = step( textureLod( dm, vUv, 0.0 ).r, 0.9999 );
      o = vec4( p, 1.0 ); o1 = vec4( normalize( cross( a, b ) ), 1.0 ); o2 = vec4( f * ok, 1.0 ); }`, { c: { value: rsm.texture }, dm: { value: rsm.depthTexture }, inv: { value: inv } });
  blit(renderer, vplMat, vpl);
  // emitted flux through the visible (projected) texel area already contains the emitter cosine toward the sun: divide it out per receiver
  const gather = pass(/* glsl */`${CELL} uniform sampler2D P, Nm, F; uniform vec3 s; void main() { vec3 x = cell(), e = vec3( 0.0 ); for ( int j = 0; j < ${N}; j ++ ) for ( int i = 0; i < ${N}; i ++ ) { ivec2 t = ivec2( i, j ); vec3 f = texelFetch( F, t, 0 ).rgb; vec3 l = x - texelFetch( P, t, 0 ).xyz, n = texelFetch( Nm, t, 0 ).xyz; float d2 = dot( l, l ), c = max( 0.0, dot( n, l ) / sqrt( d2 ) ); e += f * c * ${area.toFixed(4)} / ( max( 0.15, dot( n, s ) ) * ( d2 + ${(area * .6).toFixed(3)} ) ); } o = vec4( e * 0.7, 1.0 ); }`,
    { ...cu, P: { value: vpl.textures[0] }, Nm: { value: vpl.textures[1] }, F: { value: vpl.textures[2] }, s: { value: sun.position.clone().normalize() } });
  blit(renderer, gather, half);
  renderer.readRenderTargetPixels(vis, 0, 0, nx, ny * nz, ni); renderer.readRenderTargetPixels(half, 0, 0, nx, ny * nz, nb);

  const total = nx * ny * nz, out = new Uint16Array(total * 8), H = THREE.DataUtils.toHalfFloat, steps = [4, -4, nx * 4, -nx * 4, nx * nz * 4, -nx * nz * 4], src = ni.slice();
  // cells buried in solids would leak darkness through walls: refill them from open neighbours
  for (let k = 0; k < 2; k++) { const from = k ? ni.slice() : src; for (let i = 0; i < total; i++) { const c = i * 4; if (from[c + 3] > .012) continue; let w = 0, a = [0, 0, 0, 0]; for (const s of steps) { const q = c + s; if (q >= 0 && q < from.length && from[q + 3] > .012) { w++; for (let j = 0; j < 4; j++) a[j] += from[q + j]; } } if (w) for (let j = 0; j < 4; j++) ni[c + j] = a[j] / w * .8; } }
  for (let i = 0; i < total * 4; i++) { out[i] = H(ni[i]); out[total * 4 + i] = H(Math.min(nb[i], 50) * (.35 + .65 * Math.sqrt(ni[(i & ~3) + 3]))); }
  const t = shared.btVolume.value; t.dispose(); t.image = { data: out, width: nx, height: nz, depth: ny * 2 }; t.needsUpdate = true;
  shared.btVolMin.value.set([box.min.x, box.min.y, box.min.z, 1]); shared.btVolSize.value.set([size.x, size.y, size.z, ny]);

  for (const o of marked) o.layers.disable(LAYER); for (const l of lit) l.layers.disable(LAYER);
  renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear; renderer.setClearColor(old, oldA); renderer.setRenderTarget(null);
  for (const d of [depthRt.depthTexture, depthRt, rsm.depthTexture, rsm, vis, half, vpl, acc, depthMat, vplMat, gather]) d.dispose();
  return { nx, ny, nz, cell };
}
