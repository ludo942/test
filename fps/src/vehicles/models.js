import * as THREE from 'three';
import { sheen } from './sheen.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';

// Baked vehicles (see build/): one atlas each, a near and a far level, panes and lamps. The colour map holds everything but the paint; its alpha says how much paint shows, so one instance colour tints every panel alike.
const files = import.meta.glob('./assets/*.{bin,webp}', { query: '?url', import: 'default', eager: true }), url = (n) => files[`./assets/${n}`];
export const LAMP = { low: 7, high: 9 };                                // brightness of the lamp lenses over their own colour

// Models are stored gzipped. Some servers already unpack them on the way, so look first.
export async function fetchModel(path) { const r = await fetch(path); if (!r.ok) throw new Error(`model ${path}: ${r.status}`); const b = await r.arrayBuffer(), u = new Uint8Array(b); return u[0] === 0x1f && u[1] === 0x8b ? gunzipSync(u).slice().buffer : b; }
export function readMeshes(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {};
  for (const k in head.meshes) {
    const m = head.meshes[k]; let o = 4 + n + m.o; const take = (T, c) => { const a = new T(buf.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += Math.ceil(c * T.BYTES_PER_ELEMENT / 4) * 4; return a; }, g = new THREE.BufferGeometry();
    const q = take(Uint16Array, m.v * 3), pos = new Float32Array(m.v * 3), N = take(Int8Array, m.v * 4), nrm = new Float32Array(m.v * 3), U = take(Uint16Array, m.v * 2), uv = new Float32Array(m.v * 2), idx = take(Uint16Array, m.i);
    for (let i = 0; i < m.v; i++) { for (let a = 0; a < 3; a++) { pos[i * 3 + a] = m.lo[a] + q[i * 3 + a] / 65535 * (m.hi[a] - m.lo[a]); nrm[i * 3 + a] = N[i * 4 + a] / 127; } uv[i * 2] = U[i * 2] / 65535; uv[i * 2 + 1] = U[i * 2 + 1] / 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (m.c) { const c = take(Uint8Array, m.v * 4), v = new Float32Array(m.v * 3); for (let i = 0; i < m.v; i++) for (let a = 0; a < 3; a++) v[i * 3 + a] = c[i * 4 + a] / 255; g.setAttribute('color', new THREE.BufferAttribute(v, 3)); } g.computeBoundingSphere(); g.computeBoundingBox(); out[k] = g;
  }
  return { ...head, meshes: out };
}
export async function loadAtlas(ctx, name, o = {}) {
  const tl = new THREE.TextureLoader(), aniso = Math.min(ctx.settings.quality === 'low' ? 2 : 8, ctx.renderer.capabilities.getMaxAnisotropy()), tex = async (s, srgb) => { const t = await tl.loadAsync(url(`${name}_${s}.webp`)); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const [map, normalMap, orm] = await Promise.all([tex('c', true), tex('n'), tex('m')]); return painted(new THREE.MeshStandardMaterial({ name, map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...o }));
}
// Tint only where paint shows. Works with an instance colour or, without one, with material.color.
export function painted(m) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 pt = texture2D(map, vMapUv); vec3 tint = diffuse;\n#ifdef USE_COLOR\n tint *= vColor.rgb;\n#endif\ndiffuseColor = vec4(pt.rgb + pt.a * tint, 1.);').replace('#include <color_fragment>', ''); sheen(s, 'pt.a * (1. - smoothstep(.35, .75, roughnessFactor))'); };
  m.customProgramCacheKey = () => 'baked-paint-night'; return m;
}
export async function loadMeshes(name) { return readMeshes(await fetchModel(url(`${name}.bin`))); }
// The parked fleet (build/fleet.py): two sheets of four vehicles, half-size maps on phones. → { berline: { near, far, material }, ... }
const SHEETS = ['fleet_a', 'fleet_b'];
export async function loadFleet(ctx) {
  const out = {}, s = ctx.settings.quality === 'low' ? '_s' : ''; await Promise.all(SHEETS.map(async (k) => { const [m, material] = await Promise.all([loadMeshes(k), loadAtlas(ctx, k + s, { envMapIntensity: 1.25, side: THREE.DoubleSide })]); for (const n in m.size) out[n] = { near: m.meshes[n], far: m.meshes[`${n}_far`], material }; })); return out;
}
export async function loadVehicles(ctx, kinds) {                          // kinds: names of the atlases, 'street' holds the panel van, the moped and the car wheel
  const out = {}; await Promise.all(kinds.map(async (k) => { const [m, material] = await Promise.all([loadMeshes(k), loadAtlas(ctx, k, { envMapIntensity: 1.25 })]); out[k] = { ...m, material }; }));
  const q = LAMP[ctx.settings.quality === 'low' ? 'low' : 'high']; out.lamp = new THREE.MeshBasicMaterial({ name: 'car_lamps', vertexColors: true, color: new THREE.Color(q, q, q), side: THREE.DoubleSide }); return out;
}
