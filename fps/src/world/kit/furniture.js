import * as THREE from 'three';
import { readMeshes, fetchModel } from '../../vehicles/models.js';

// Models made by the owner of the game (see ../build/furniture.py): the candelabra of the square, the newspaper kiosks and the houses that close the streets.
// The alpha of a colour map says how much a texel shines: globes, magazines under their lamps, windows with somebody at home.
const files = import.meta.glob('../assets/*.{bin,webp}', { query: '?url', import: 'default', eager: true }), url = (n) => files[`../assets/${n}`];
const GLOW = 3.2, CLOSE = { low: { lamp: [1, 8], kiosk: [1, 9] }, high: { lamp: [3, 22], kiosk: [2, 40] } }, EVERY = .25;      // brightness of a globe; how many show the near model and within how many metres
export const HEIGHT = { lamp: 5.6, kiosk: 3.9 };
async function sheet(ctx, name) {
  const low = ctx.settings.quality === 'low', tl = new THREE.TextureLoader(), aniso = Math.min(low ? 2 : 8, ctx.renderer.capabilities.getMaxAnisotropy());
  const [map, normalMap, orm] = await Promise.all(['c', 'n', 'm'].map(async (k) => { const t = await tl.loadAsync(url(`${name}${low ? '_s' : ''}_${k}.webp`)); t.flipY = false; t.anisotropy = aniso; if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; return t; }));
  const m = new THREE.MeshStandardMaterial({ name: `furniture_${name}`, map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 pt = texture2D(map, vMapUv); diffuseColor = vec4(pt.rgb * (1. - pt.a * .6), 1.);').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += pt.rgb * pt.a * ${GLOW.toFixed(2)};`); };
  m.customProgramCacheKey = () => 'furniture-glow'; return m;
}
export async function loadFurniture(ctx) { const [m, kiosk, street] = await Promise.all([fetchModel(url('furniture.bin')).then(readMeshes), sheet(ctx, 'kiosk'), sheet(ctx, 'street')]); return { ...m, kiosk, street }; }
// spots: { lamp: [[x, z, ry]], kiosk: [...] }. houses: [{ kind, x, y, z, ry, from: (x, z) => seen from there }]
export function furniture(ctx, f, spots, houses) {
  const tier = ctx.settings.quality === 'low' ? 'low' : 'high', root = new THREE.Group(), own = [], sets = [], v = new THREE.Vector3(); root.name = 'furniture';
  for (const k of ['lamp', 'kiosk']) {
    const L = spots[k].map(([x, z, ry]) => ({ x, z, m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), d: 0 })), mk = (g, name) => { const q = new THREE.InstancedMesh(g, k === 'lamp' ? f.street : f.kiosk, L.length); L.forEach((s, i) => q.setMatrixAt(i, s.m)); q.computeBoundingSphere(); q.computeBoundingBox(); q.name = name; q.castShadow = tier === 'high'; q.receiveShadow = true; own.push(q); root.add(q); return q; };
    sets.push({ L, near: mk(f.meshes[k], `f_${k}`), far: mk(f.meshes[`${k}_far`], `f_${k}_far`), many: CLOSE[tier][k][0], reach: CLOSE[tier][k][1] ** 2 });
  }
  const H = houses.map((h) => { const q = new THREE.Mesh(f.meshes[h.kind], f.street); q.name = `f_${h.kind}`; q.position.set(h.x, h.y, h.z); q.rotation.y = h.ry; q.updateMatrixWorld(); q.matrixAutoUpdate = false; root.add(q); return { q, from: h.from }; });
  let next = -1; const seen = new THREE.Vector3(1e9, 0, 0), rank = (a, b) => a.d - b.d;
  const api = { root, update() {
    const c = ctx.camera.getWorldPosition(v); if (ctx.time < next && next - ctx.time < 1 && seen.distanceToSquared(c) < 4) return; next = ctx.time + EVERY; seen.copy(c);
    for (const { L, near, far, many, reach } of sets) { for (const s of L) s.d = (s.x - c.x) ** 2 + (s.z - c.z) ** 2; L.sort(rank); let n = 0, m = 0; for (const s of L) if (n < many && s.d < reach) near.setMatrixAt(n++, s.m); else far.setMatrixAt(m++, s.m); near.count = n; far.count = m; near.visible = n > 0; far.visible = m > 0; near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true; }
    for (const h of H) h.q.visible = h.from(c.x, c.z);
  }, dispose() { for (const o of own) o.dispose(); root.removeFromParent(); } };
  api.update(); return api;
}
