import * as THREE from 'three';

// Keeps only the instances a player could see: `root` holds InstancedMeshes that somebody else fills, `masses` are solid blocks of houses as [x0, x1, z0, z1].
// An instance goes when every line from around the eye to its corners runs through a block, or (turned = true) when it stands outside the picture.
const AROUND = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]], REACH = 2.7, LOOK = .2;
export function createSight(root, masses, { turned = false } = {}) {
  const spots = [], where = new Map(), book = [], dir = new THREE.Vector3(); let next = -1;
  const cut = (ax, az, bx, bz) => { for (const [x0, x1, z0, z1] of masses) { let a = 0, b = 1; const dx = bx - ax, dz = bz - az; if (Math.abs(dx) < 1e-6) { if (ax <= x0 || ax >= x1) continue; } else { const p = (x0 - ax) / dx, q = (x1 - ax) / dx; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } if (Math.abs(dz) < 1e-6) { if (az <= z0 || az >= z1) continue; } else { const p = (z0 - az) / dz, q = (z1 - az) / dz; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } if (b - a > 1e-4) return true; } return false; };
  const sees = (c, s) => { for (const [ox, oz] of AROUND) for (let k = 0; k < 4; k++) if (!cut(c.x + ox, c.z + oz, s.x + (k & 1 ? REACH : -REACH) * .7, s.z + (k & 2 ? REACH : -REACH) * .7)) return true; return false; };
  // vehicles are found from the matrices; a wheel or a pane belongs to the nearest one
  const add = (x, z) => { for (let i = 0; i < spots.length; i++) if ((spots[i].x - x) ** 2 + (spots[i].z - z) ** 2 < 6.6) return i; spots.push({ x, z, seen: true, on: true }); return spots.length - 1; };
  const read = (e) => { const { m } = e; e.n = m.count; e.M.set(m.instanceMatrix.array); if (m.instanceColor) (e.C ||= new Float32Array(m.instanceColor.array.length)).set(m.instanceColor.array); for (let i = 0; i < e.n; i++) e.of[i] = add(e.M[i * 16 + 12], e.M[i * 16 + 14]); };
  const write = (e) => { const { m } = e, A = m.instanceMatrix.array, C = m.instanceColor?.array; let k = 0; for (let i = 0; i < e.n; i++) { if (!spots[e.of[i]].on) continue; for (let j = 0; j < 16; j++) A[k * 16 + j] = e.M[i * 16 + j]; if (C) for (let j = 0; j < 3; j++) C[k * 3 + j] = e.C[i * 3 + j]; k++; } m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; if (C) m.instanceColor.needsUpdate = true; e.v = m.instanceMatrix.version; };
  root.traverse((m) => { if (m.isInstancedMesh) { const n = m.instanceMatrix.count, e = { m, n: 0, v: -1, M: new Float32Array(n * 16), C: null, of: new Uint8Array(n) }; book.push(e); where.set(m, e); } }); for (const e of book) { read(e); e.v = e.m.instanceMatrix.version; }
  return { spots, update(camera, time) {
    let change = false; if (time >= next || next - time > 1) { next = time + LOOK; for (const s of spots) s.seen = sees(camera.position, s); }
    if (turned) camera.getWorldDirection(dir); const half = Math.atan(Math.tan(camera.fov * .00873) * camera.aspect / Math.max(.7, Math.hypot(dir.x, dir.z))) + .12; for (const s of spots) { let on = s.seen; if (on && turned) { const x = s.x - camera.position.x, z = s.z - camera.position.z, d = Math.hypot(x, z), l = Math.hypot(dir.x, dir.z); on = d < 5 || l < .7 || (x * dir.x + z * dir.z) / (d * l) > Math.cos(Math.min(3, half + Math.asin(3 / d))); } if (on !== s.on) { s.on = on; change = true; } }
    for (const e of book) { const fresh = e.v !== e.m.instanceMatrix.version; if (fresh) read(e); if (fresh || change) write(e); }
  } };
}
