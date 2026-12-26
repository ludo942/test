import * as THREE from 'three';

// Letters that are never issued together, so that none of them is anybody's plate.
const PLATES = ['UO-417-IB', 'OI-062-UK', 'IU-938-OQ', 'UU-251-OI', 'IO-704-UB', 'OU-386-IT', 'UI-519-OO', 'OO-873-IU'];
const CROWN = .03, V3 = THREE.Vector3;

// Number plates of the pursuers, one instanced quad.
export function createPlates(kinds, cap) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d9d8cf'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 46px "Arial Narrow","Liberation Sans Narrow",Arial,sans-serif';
  PLATES.forEach((t, i) => { const x = i % 2 * 256, y = (i >> 1) * 64; g.fillStyle = '#d9d8cf'; g.fillRect(x, y, 256, 64); g.fillStyle = '#1d3f86'; g.fillRect(x + 3, y + 3, 20, 58); g.fillRect(x + 233, y + 3, 20, 58); g.fillStyle = '#17181a'; g.fillText(t, x + 128, y + 34, 200); g.strokeStyle = '#4a4a46'; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, 252, 60); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(48,40,30,${.05 + .2 * Math.random()})`; const h = 2 + Math.random() * 16; g.fillRect(x + Math.random() * 250, y + 64 - Math.random() * 26, 2 + Math.random() * 14, h); } });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const mat = new THREE.MeshStandardMaterial({ name: 'chase_plates', map, roughness: .45, metalness: 0 }), geo = new THREE.PlaneGeometry(.516, .108).rotateY(Math.PI), at = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aCell', at);
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vec2(mod(aCell, 2.), 3. - floor(aCell * .5)) + uv) * vec2(.5, .25);'); }; mat.customProgramCacheKey = () => 'chase-plates';
  const mesh = new THREE.InstancedMesh(geo, mat, cap), T = new THREE.Matrix4(), W = new THREE.Matrix4(), spots = {}; mesh.name = 'chase_plates'; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; mesh.userData.moving = true;
  for (const k in kinds) { const s = kinds[k].spec; const p = kinds[k].plate; if (p && !s.armor) spots[k] = new V3(0, p[0], -(s.len || s.L) / 2 - .003); else if (s.top && !s.noPlate && !s.armor) spots[k] = new V3(0, s.sill + (s.top[0][1] + CROWN - s.sill) * .4 + .055, -(s.len || s.L) / 2 - .017); else if (s.armor) spots[k] = new V3(-.58, .53, -s.L / 2 - .018); }
  let n = 0; return { mesh, begin() { n = 0; }, add(kind, mat4, id, part) { const p = spots[kind]; if (!p || n >= cap) return; W.copy(mat4); if (part) W.multiply(part); mesh.setMatrixAt(n, W.multiply(T.makeTranslation(p.x, p.y, p.z))); at.array[n++] = id % PLATES.length; }, end() { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = at.needsUpdate = true; }, dispose() { map.dispose(); mat.dispose(); } };
}
