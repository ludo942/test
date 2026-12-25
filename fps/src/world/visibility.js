import * as THREE from 'three';

// Low tier: a precomputed answer to "what can be seen from where a player can be". Written by tools/visibility.mjs after any change to a map's geometry.
// Two parts: triangles no reachable eye ever sees are cut from the meshes at load, and a table per 6 m zone hides whole meshes that are out of sight.
// File, all Uint32: magic, meshes, zones x, zones z, x0, z0 (Int32 metres), zone size; triangles per mesh; one bit per triangle (each mesh on a word boundary); per zone (street level, then below ground) one bit per mesh.
export const MAGIC = 0x53495631, ZONE = 6, FILES = import.meta.glob('./assets/vis-*.bin', { query: '?url', import: 'default', eager: true });
export const visMeshes = (...groups) => groups.flatMap((g) => g.children.filter((m) => m.isMesh && !m.name.startsWith('shadow')));
export const zoneOf = (h, p) => { const x = Math.floor((p.x - h.x0) / h.size), z = Math.floor((p.z - h.z0) / h.size); return x < 0 || z < 0 || x >= h.nx || z >= h.nz || p.y > 9 ? -1 : z * h.nx + x + (p.y < -1.2 ? h.nx * h.nz : 0); };

export async function loadVisibility(map) { const url = FILES[`./assets/vis-${map}.bin`]; if (!url) return null; try { const r = await fetch(url); return r.ok ? new Uint32Array(await r.arrayBuffer()) : null; } catch { return null; } }

// Returns { update(position), hidden } or null when the file was made for other geometry; the map is then drawn whole.
export function applyVisibility(meshes, f) {
  if (!f || f[0] !== MAGIC || f[1] !== meshes.length) return null; const M = f[1], h = { nx: f[2], nz: f[3], x0: f[4] | 0, z0: f[5] | 0, size: f[6] }; let at = 7 + M;
  for (let i = 0; i < M; i++) if (f[7 + i] !== meshes[i].geometry.index.count / 3) return null;
  let cut = 0;
  for (let i = 0; i < M; i++) {
    const n = f[7 + i], g = meshes[i].geometry, src = g.index.array, V = g.attributes.position.count, map = new Int32Array(V).fill(-1), out = []; let nv = 0;
    for (let t = 0; t < n; t++) if (f[at + (t >> 5)] >>> (t & 31) & 1) for (let k = 0; k < 3; k++) { const v = src[t * 3 + k]; out.push(map[v] < 0 ? map[v] = nv++ : map[v]); } at += (n + 31) >> 5; cut += n - out.length / 3;
    if (out.length === n * 3) continue; for (const name in g.attributes) { const a = g.attributes[name], s = a.itemSize, d = new a.array.constructor(nv * s); for (let v = 0; v < V; v++) if (map[v] >= 0) for (let c = 0; c < s; c++) d[map[v] * s + c] = a.array[v * s + c]; g.setAttribute(name, new THREE.BufferAttribute(d, s, a.normalized)); }
    g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); if (nv) { g.computeBoundingSphere(); g.computeBoundingBox(); }
  }
  const W = (M + 31) >> 5, base = at, empty = meshes.map((m) => !m.geometry.index.count), vis = new Uint8Array(M).fill(1); let zone = -2;
  return { cut, vis, update(p) { const z = zoneOf(h, p); if (z === zone) return; zone = z; let any = 0; if (z >= 0) for (let w = 0; w < W; w++) any |= f[base + z * W + w]; for (let i = 0; i < M; i++) { vis[i] = !empty[i] && (!any || f[base + z * W + (i >> 5)] >>> (i & 31) & 1) ? 1 : 0; meshes[i].visible = !!vis[i]; } } };
}
