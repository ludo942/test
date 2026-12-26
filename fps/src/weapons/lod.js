import { BufferGeometry, BufferAttribute, Mesh, SkinnedMesh, MeshBasicMaterial } from 'three';

// Coarser copy of a dense mesh by vertex clustering: points in one cell move to a shared position, so no cracks open; normals and UVs stay split where faces turn or UV islands meet.
export function coarsen(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, inv = 1 / cell, seen = new Map(), at = new Int32Array(n), keys = new Map(), to = new Int32Array(n), src = [], pos = [];
  const q = (v) => Math.round(v * inv) + 4096;
  for (let i = 0; i < n; i++) {
    const c = (q(P.getX(i)) * 8192 + q(P.getY(i))) * 8192 + q(P.getZ(i)); let p = seen.get(c); if (p === undefined) seen.set(c, p = i); at[i] = p;
    const k = `${p}|${N ? Math.round(N.getX(i) * 1.4) + ',' + Math.round(N.getY(i) * 1.4) + ',' + Math.round(N.getZ(i) * 1.4) : ''}|${U ? Math.round(U.getX(i) * 12) + ',' + Math.round(U.getY(i) * 12) : ''}`; let t = keys.get(k); if (t === undefined) { keys.set(k, t = src.length); src.push(i); pos.push(p); } to[i] = t;
  }
  const I = g.index, m = I ? I.count : n, out = [], done = new Set(), id = (j) => I ? I.getX(j) : j;
  for (let j = 0; j < m; j += 3) { const a = id(j), b = id(j + 1), c = id(j + 2), A = at[a], B = at[b], C = at[c]; if (A === B || B === C || A === C) continue; const lo = Math.min(A, B, C), k = A === lo ? `${A},${B},${C}` : B === lo ? `${B},${C},${A}` : `${C},${A},${B}`; if (done.has(k)) continue; done.add(k); out.push(to[a], to[b], to[c]); }
  const r = new BufferGeometry(); r.name = g.name; r.userData = g.userData;
  for (const name in g.attributes) { const a = g.attributes[name], s = a.itemSize, d = new a.array.constructor(src.length * s), from = /^(position|skin)/.test(name) ? pos : src, raw = a.isInterleavedBufferAttribute; for (let i = 0; i < src.length; i++) for (let c = 0; c < s; c++) d[i * s + c] = raw ? a.data.array[from[i] * a.data.stride + a.offset + c] : a.array[from[i] * s + c]; r.setAttribute(name, new BufferAttribute(d, s, a.normalized)); }
  r.setIndex(new BufferAttribute(src.length > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); r.computeBoundingSphere(); r.computeBoundingBox(); return r;
}

// Lets a coarse stand-in throw the shadow of a dense mesh: one texel of the weapon's shadow map is 2.4 mm. The stand-in is drawn by shadow passes only.
const PROXY = new MeshBasicMaterial({ name: 'weapon_shadow' }), CACHE = new WeakMap();
export function shadowLod(mesh, cell = .0055) {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); if (mesh.geometry.boundingSphere.radius < .022) mesh.castShadow = false; // pins and levers
  if (!mesh.castShadow || (mesh.geometry.index?.count ?? 0) < 1800) return mesh; let g = CACHE.get(mesh.geometry); if (!g) { g = coarsen(mesh.geometry, cell); g.drawRange.count = -1; CACHE.set(mesh.geometry, g); }
  const p = mesh.isSkinnedMesh ? new SkinnedMesh(g, PROXY) : new Mesh(g, PROXY); if (mesh.isSkinnedMesh) p.bind(mesh.skeleton, mesh.bindMatrix); p.castShadow = true; p.frustumCulled = false; mesh.castShadow = false; mesh.add(p);
  p.onBeforeShadow = () => { g.drawRange.count = Infinity; }; p.onAfterShadow = () => { g.drawRange.count = -1; }; return mesh;
}
