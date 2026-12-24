import * as THREE from 'three';
export async function createMaterials() {
  const c = new Map(), def = { concrete: [0x8a8780, .9, 0], asphalt: [0x3a3b3d, .85, 0], container_red: [0x8c3024, .55, .3], container_blue: [0x24507a, .55, .3], container_green: [0x3d5b46, .55, .3], metal: [0x777a7d, .45, .9], wood: [0x7a5a3a, .8, 0], rust: [0x7a4226, .9, .3] };
  // get(name, {repeat}) -> shared MeshStandardMaterial; UVs are in metres / tile size
  return { get(n) { if (!c.has(n)) { const d = def[n] || def.concrete; c.set(n, new THREE.MeshStandardMaterial({ name: n, color: d[0], roughness: d[1], metalness: d[2] })); } return c.get(n); }, names: Object.keys(def) };
}
