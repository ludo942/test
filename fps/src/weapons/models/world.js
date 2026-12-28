import * as THREE from 'three';
import { Builder } from './geo.js';
import { coarsen } from '../lod.js';
// Models built with the weapon kit, prepared for the world scene: one mesh, plain material, colour per vertex.
let mat = null;
export const worldMaterial = () => mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .52, metalness: .28, name: 'ordnance' });
export const worldGeometry = (builder) => plain(builder.build());
export function plain(s) {
  const g = new THREE.BufferGeometry(), c = s.attributes.aCol, col = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { col[i * 3] = c.getX(i) ** 2; col[i * 3 + 1] = c.getY(i) ** 2; col[i * 3 + 2] = c.getZ(i) ** 2; }
  g.setAttribute('position', s.attributes.position); const n = s.attributes.normal, N = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { N[i * 3] = n.getX(i); N[i * 3 + 1] = n.getY(i); N[i * 3 + 2] = n.getZ(i); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(s.index); return g;
}
// A whole gun of the first-person view as one light mesh, for lying on the ground.
const LAID = {};
export function laidGun(gun) {
  if (LAID[gun.id]) return LAID[gun.id]; const list = Object.values(gun.parts).map((p) => coarsen(plain(p.children[0].geometry), .0042)), g = new THREE.BufferGeometry(), nv = list.reduce((a, q) => a + q.attributes.position.count, 0), idx = [];
  let at = 0; const out = Object.fromEntries(['position', 'normal', 'color'].map((k) => [k, new Float32Array(nv * 3)])); for (const q of list) { for (const k in out) out[k].set(q.attributes[k].array, at * 3); for (let i = 0; i < q.index.count; i++) idx.push(q.index.getX(i) + at); at += q.attributes.position.count; }
  for (const k in out) g.setAttribute(k, new THREE.BufferAttribute(out[k], 3)); g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return LAID[gun.id] = g;
}
let dot = null;
export function glowMap() { if (dot) return dot; const n = 32, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 15.5, y - 15.5) / 15.5, v = Math.max(0, 1 - r) ** 2.6, o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = v * 255; } dot = new THREE.DataTexture(d, n, n); dot.magFilter = dot.minFilter = THREE.LinearFilter; dot.needsUpdate = true; return dot; }
export { Builder };
