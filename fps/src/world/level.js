import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
export async function createLevel(ctx) {
  const { scene, physics, materials } = ctx, rng = makeRng(9), root = new THREE.Group(); scene.add(root); const navMeshes = [], cover = [];
  const box = (w, h, d, x, y, z, mat, surf, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.get(mat)); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; root.add(m); physics.staticMesh(m, surf); m.updateMatrixWorld(true); navMeshes.push(m); return m; };
  box(100, 1, 80, 0, -1, 0, 'asphalt', 'concrete');
  for (const [w, d, x, z] of [[100, 1, 0, -40], [100, 1, 0, 40], [1, 80, -50, 0], [1, 80, 50, 0]]) box(w, 6, d, x, 0, z, 'concrete', 'concrete');
  for (let i = 0; i < 22; i++) { const x = -40 + (i % 6) * 16 + rng.range(-2, 2), z = -28 + Math.floor(i / 6) * 17, ry = rng() < .5 ? 0 : Math.PI / 2; if (Math.hypot(x, z - 30) < 9) continue; const n = rng() < .4 ? 2 : 1; for (let k = 0; k < n; k++) box(2.44, 2.59, 6.06, x, k * 2.6, z, rng.pick(['container_red', 'container_blue', 'container_green']), 'metal', ry); }
  return { root, navMeshes, coverPoints: cover, bounds: new THREE.Box3(new THREE.Vector3(-50, 0, -40), new THREE.Vector3(50, 20, 40)), playerSpawns: [{ position: new THREE.Vector3(0, 0, 32), yaw: 0 }], enemySpawns: [[-40, -34], [0, -36], [40, -34], [-44, 6], [44, 6]].map(([x, z]) => new THREE.Vector3(x, 0, z)), update() {} };
}
