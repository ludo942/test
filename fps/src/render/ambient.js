import * as THREE from 'three';
import { pass, blit, target } from './fullscreen.js';
import { shared } from './patch.js';

const LAYER = 29, DIRS = 48, VERSION = 4;

// The volume ships precomputed (src/render/assets/ambient.bin, written by bake/ambient.mjs) and is used while its key still matches the level.
// Colliders and lamps only: decoration differs between quality tiers, and one file must serve them all (so the height of thin posts and trunks is ignored).
function key(ctx, lamps) { let h = 2166136261; const add = (v) => { h = Math.imul(h ^ Math.round(v * 100), 16777619) >>> 0; }; add(VERSION); for (const s of ctx.level?.solids ?? []) { add(s.pos.x); add(s.pos.z); add(s.half.x); add(s.half.z); if (s.half.x > .3 || s.half.z > .3) { add(s.pos.y); add(s.half.y); } } for (const l of lamps ?? []) { add(l.position.x); add(l.position.y); add(l.position.z); add(l.intensity); add(l.color.r + l.color.g * 3 + l.color.b * 7); } return h; }
const pipe = (buf, s) => new Response(new Blob([buf]).stream().pipeThrough(s)).arrayBuffer();
export async function loadAmbient(url) { try { const r = await fetch(url); if (!r.ok) return null; return await pipe(await r.arrayBuffer(), new DecompressionStream('gzip')); } catch { return null; } }
export function applyAmbient(ctx, buf, lamps) {
  if (!buf) return null; const f = new Float32Array(buf, 0, 12); if (f[0] !== VERSION || (f[11] || 2) !== (lamps ? 3 : 2) || new Uint32Array(buf, 4, 1)[0] !== key(ctx, lamps)) return null; const [, , nx, ny, nz, x, y, z, sx, sy, sz] = f, total = nx * ny * nz, slabs = f[11] || 2, q = new Uint8Array(buf, 48, total * 4 * slabs), out = new Uint16Array(total * 4 * slabs), H = THREE.DataUtils.toHalfFloat, V = Array.from({ length: 256 }, (_, i) => H((i - 128) / 127)), B = Array.from({ length: 256 }, (_, i) => H((i / 255) ** 2 * 8));
  for (let i = 0; i < total * 4; i++) { out[i] = V[q[i]]; out[total * 4 + i] = B[q[total * 4 + i]]; if (slabs > 2) out[total * 8 + i] = V[q[total * 8 + i]]; } upload(out, nx, ny, nz, [x, y, z], [sx, sy, sz], slabs); return { nx, ny, nz, file: true };
}
export function packAmbient(ctx, lamps) { const t = shared.btVolume.value, slabs = shared.btNight.value[1], { data, width: nx, height: nz } = t.image, ny = t.image.depth / slabs, total = nx * ny * nz, buf = new ArrayBuffer(48 + total * 4 * slabs), f = new Float32Array(buf, 0, 12), q = new Uint8Array(buf, 48), F = THREE.DataUtils.fromHalfFloat, m = shared.btVolMin.value, s = shared.btVolSize.value; f.set([VERSION, 0, nx, ny, nz, m[0], m[1], m[2], s[0], s[1], s[2], slabs > 2 ? slabs : 0]); new Uint32Array(buf, 4, 1)[0] = key(ctx, slabs > 2 ? lamps : null);
  for (let i = 0; i < total * 4; i++) { q[i] = Math.round(F(data[i]) * 127 + 128); q[total * 4 + i] = Math.round(Math.sqrt(Math.min(1, F(data[total * 4 + i]) / 8)) * 255); if (slabs > 2) q[total * 8 + i] = Math.round(F(data[total * 8 + i]) * 127 + 128); } return pipe(buf, new CompressionStream('gzip')); }
function upload(out, nx, ny, nz, mn, sz, slabs = 2) { const t = shared.btVolume.value; t.dispose(); t.image = { data: out, width: nx, height: nz, depth: ny * slabs }; shared.btNight.value[1] = slabs; t.needsUpdate = true; shared.btVolMin.value.set([...mn, 1]); shared.btVolSize.value.set([...sz, ny]); }
// Mean sky visibility and sun bounce at a point, read on the CPU for the viewmodel's fill lights.
const _o = [1, 0, 0, 0]; export function sampleAmbient(p) {
  const m = shared.btVolMin.value, s = shared.btVolSize.value, d = shared.btVolume.value.image; if (!m[3]) return _o; const nx = d.width, nz = d.height, ny = d.depth / shared.btNight.value[1], x = Math.floor((p.x - m[0]) / s[0] * nx), y = Math.floor((p.y - m[1]) / s[1] * ny), z = Math.floor((p.z - m[2]) / s[2] * nz); if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return _o;
  const i = ((y * nz + z) * nx + x) * 4, j = i + nx * ny * nz * 4, F = THREE.DataUtils.fromHalfFloat; _o[0] = F(d.data[i + 3]); _o[1] = F(d.data[j]); _o[2] = F(d.data[j + 1]); _o[3] = F(d.data[j + 2]); return _o;
}
// Bakes, once per level, a volume holding directional sky visibility (from depth maps around the hemisphere) and one bounce of sunlight
// (from a reflective shadow map). It is what makes interiors, alleys and the undersides of things dark and warm without per-frame cost.
// With `lamps`, a third slab and the bounce slab also carry every static lamp, shadowed by the real geometry when `shadowed`.
export function bakeAmbient(ctx, sun, bounds, dirs = DIRS, lamps = null, shadowed = true) {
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
  const acc = pass(`${CELL} uniform sampler2D dm; uniform mat4 vp; uniform vec3 d; void main() { vec3 q = ( vp * vec4( cell(), 1.0 ) ).xyz * 0.5 + 0.5; float v = 0.0; ivec2 b = ivec2( floor( q.xy * ${S}.0 - 0.5 ) ); for ( int i = 0; i < 4; i ++ ) v += step( q.z - 0.0008, texelFetch( dm, b + ivec2( i & 1, i >> 1 ), 0 ).r ) * 0.25; o = vec4( d * v, v ) / ${dirs}.0; }`,
    { ...cu, dm: { value: depthRt.depthTexture }, vp: { value: vp }, d: { value: dir } }, {}, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  renderer.setRenderTarget(vis); renderer.clear();
  for (let i = 0; i < dirs; i++) {
    const y = (i + .5) / dirs, a = i * 2.39996323, r = Math.sqrt(1 - y * y); dir.set(Math.cos(a) * r, y, Math.sin(a) * r); aim(dir); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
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

  let lc = null, ld = null;
  if (lamps) {
    const L6 = 128, face = target(L6, L6, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); face.depthTexture = new THREE.DepthTexture(L6, L6, THREE.UnsignedIntType); const sum = target(nx, nz * ny, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const pc = new THREE.PerspectiveCamera(90, 1, .3, 20); pc.layers.set(LAYER); const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], u = { ...cu, dm: { value: face.depthTexture }, vp: { value: new THREE.Matrix4() }, lp: { value: new THREE.Vector4() }, col: { value: new THREE.Vector4() }, ax: { value: new THREE.Vector4() } };
    const add = pass(/* glsl */`layout(location = 1) out vec4 o1; ${CELL} uniform sampler2D dm; uniform mat4 vp; uniform vec4 lp, col, ax;
      void main() { vec3 x = cell(), l = lp.xyz - x; float d2 = dot( l, l ); if ( d2 > lp.w * lp.w ) discard; vec4 q = vp * vec4( x, 1.0 ); float v = 1.0; if ( col.w > 0.5 ) { if ( q.w <= 0.0 || abs( q.x ) > q.w || abs( q.y ) > q.w ) discard; if ( q.w > 0.35 ) { vec2 t = ( q.xy / q.w * 0.5 + 0.5 ) * ${L6}.0 - 0.5; v = 0.0; for ( int i = 0; i < 4; i ++ ) { float z = texelFetch( dm, clamp( ivec2( floor( t ) ) + ivec2( i & 1, i >> 1 ), ivec2( 0 ), ivec2( ${L6 - 1} ) ), 0 ).r, w = 0.3 * lp.w / ( lp.w - z * ( lp.w - 0.3 ) ); v += step( q.w, w + 0.25 ) * 0.25; } } }
        float w = clamp( 1.0 - d2 * d2 / ( lp.w * lp.w * lp.w * lp.w ), 0.0, 1.0 ), e = v * w * w / ( d2 + 0.6 ); l /= sqrt( d2 + 1e-4 ); if ( ax.w > 0.5 ) e *= smoothstep( -0.15, 0.6, dot( -l, ax.xyz ) ); vec3 c = col.rgb * e; o = vec4( c, 0.0 ); o1 = vec4( l, 1.0 ) * dot( c, vec3( 0.3333 ) ); }`, u, {}, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    renderer.setRenderTarget(sum); renderer.clear();
    for (const l of lamps) { if (l.intensity <= 0 || !box.clone().expandByScalar(l.range).containsPoint(l.position)) continue; u.lp.value.set(l.position.x, l.position.y, l.position.z, l.range); u.col.value.set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, shadowed ? 1 : 0); if (l.direction) u.ax.value.set(l.direction.x, l.direction.y, l.direction.z, 1); else u.ax.value.set(0, 0, 0, 0);
      if (!shadowed) { blit(renderer, add, sum); continue; }
      pc.far = l.range; pc.updateProjectionMatrix(); for (const a of AX) { pc.position.copy(l.position); pc.up.set(0, a[1] ? 0 : 1, a[1] ? 1 : 0); pc.lookAt(l.position.x + a[0], l.position.y + a[1], l.position.z + a[2]); pc.updateMatrixWorld(true); u.vp.value.multiplyMatrices(pc.projectionMatrix, pc.matrixWorldInverse); scene.overrideMaterial = depthMat; renderer.setRenderTarget(face); renderer.render(scene, pc); scene.overrideMaterial = override; blit(renderer, add, sum); } }
    lc = new Float32Array(nx * nz * ny * 4); ld = new Float32Array(nx * nz * ny * 4); renderer.readRenderTargetPixels(sum, 0, 0, nx, ny * nz, lc, undefined, 0); renderer.readRenderTargetPixels(sum, 0, 0, nx, ny * nz, ld, undefined, 1);
    // light that left the first surface it hit: a few steps of diffusion through open cells, no direction
    const st = [4, -4, nx * 4, -nx * 4, nx * nz * 4, -nx * nz * 4]; let b = lc.slice(), t = new Float32Array(b.length); for (let k = 0; k < 6; k++) { for (let i = 0; i < b.length; i += 4) for (let j = 0; j < 3; j++) { let s = b[i + j] * 2; for (const d of st) { const q = i + j + d; s += q >= 0 && q < b.length ? b[q] : 0; } t[i + j] = s / 8; } [b, t] = [t, b]; }
    for (let i = 0; i < lc.length; i += 4) { const open = Math.min(1, ni[i + 3] * 6 + (lc[i] + lc[i + 1] + lc[i + 2] > 0 ? 1 : 0)); for (let j = 0; j < 3; j++) lc[i + j] += b[i + j] * .22 * open; const m = (lc[i] + lc[i + 1] + lc[i + 2]) / 3 + 1e-5; for (let j = 0; j < 3; j++) ld[i + j] = Math.max(-1, Math.min(1, ld[i + j] / m)); ld[i + 3] = 0; }
    for (const d of [face.depthTexture, face, sum, add]) d.dispose();
  }
  const slabs = lamps ? 3 : 2, total = nx * ny * nz, out = new Uint16Array(total * 4 * slabs), H = THREE.DataUtils.toHalfFloat, steps = [4, -4, nx * 4, -nx * 4, nx * nz * 4, -nx * nz * 4], src = ni.slice();
  // cells buried in solids would leak darkness through walls: refill them from open neighbours
  for (let k = 0; k < 2; k++) { const from = k ? ni.slice() : src; for (let i = 0; i < total; i++) { const c = i * 4; if (from[c + 3] > .012) continue; let w = 0, a = [0, 0, 0, 0]; for (const s of steps) { const q = c + s; if (q >= 0 && q < from.length && from[q + 3] > .012) { w++; for (let j = 0; j < 4; j++) a[j] += from[q + j]; } } if (w) for (let j = 0; j < 4; j++) ni[c + j] = a[j] / w * .8; } }
  for (let i = 0; i < total * 4; i++) { out[i] = H(ni[i]); out[total * 4 + i] = H(Math.min(nb[i], 50) * (.35 + .65 * Math.sqrt(ni[(i & ~3) + 3])) * (lamps ? .15 : 1) + (lc ? Math.min(lc[i], 8) : 0)); if (lamps) out[total * 8 + i] = H(ld[i]); }
  upload(out, nx, ny, nz, [box.min.x, box.min.y, box.min.z], [size.x, size.y, size.z], slabs);

  for (const o of marked) o.layers.disable(LAYER); for (const l of lit) l.layers.disable(LAYER);
  renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear; renderer.setClearColor(old, oldA); renderer.setRenderTarget(null);
  for (const d of [depthRt.depthTexture, depthRt, rsm.depthTexture, rsm, vis, half, vpl, acc, depthMat, vplMat, gather]) d.dispose();
  return { nx, ny, nz, cell };
}
