import * as THREE from 'three';
// Signed distance volume of a whole weapon in its rest pose. Shaders use it for occlusion, cavity dust and edge wear, the finger solver for contact.
export function buildVolume(geos, cell = .003) {
  const box = new THREE.Box3(); for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); } const pad = .024; box.expandByScalar(pad);
  const s = box.getSize(new THREE.Vector3()), nx = Math.ceil(s.x / cell), ny = Math.ceil(s.y / cell), nz = Math.ceil(s.z / cell), N = nx * ny * nz, S = new Uint8Array(N), o = box.min, sx = 1, sy = nx, sz = nx * ny;
  const mark = (x, y, z) => { const i = Math.floor((x - o.x) / cell), j = Math.floor((y - o.y) / cell), k = Math.floor((z - o.z) / cell); S[i + j * sy + k * sz] = 1; }, st = cell * .7;
  for (const g of geos) { const P = g.attributes.position.array, I = g.index.array; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n1 = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / st)), n2 = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / st)); for (let i = 0; i <= n1; i++) { const f = i / n1, m = Math.max(1, Math.ceil(n2 * (1 - f))); for (let j = 0; j <= m; j++) { const h = j / m * (1 - f); mark(P[a] + ux * f + vx * h, P[a + 1] + uy * f + vy * h, P[a + 2] + uz * f + vz * h); } } } }
  const q = new Int32Array(N); let h = 0, t = 0; q[t++] = 0; S[0] = 2;
  while (h < t) { const c = q[h++], z = Math.floor(c / sz), r = c - z * sz, y = Math.floor(r / sy), x = r - y * sy; if (x > 0 && !S[c - 1]) S[c - 1] = 2, q[t++] = c - 1; if (x < nx - 1 && !S[c + 1]) S[c + 1] = 2, q[t++] = c + 1; if (y > 0 && !S[c - sy]) S[c - sy] = 2, q[t++] = c - sy; if (y < ny - 1 && !S[c + sy]) S[c + sy] = 2, q[t++] = c + sy; if (z > 0 && !S[c - sz]) S[c - sz] = 2, q[t++] = c - sz; if (z < nz - 1 && !S[c + sz]) S[c + sz] = 2, q[t++] = c + sz; }
  const D = new Float32Array(N), off = [], w = []; for (let k = -1; k <= 0; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (k === 0 && (j > 0 || (j === 0 && i >= 0))) continue; off.push(i + j * sy + k * sz); w.push(Math.hypot(i, j, k)); }
  const chamfer = (inside) => { const A = new Float32Array(N); for (let i = 0; i < N; i++) A[i] = (S[i] === 2) === inside ? 0 : 99; const K = off.length;
    for (let c = sz + sy + 1; c < N; c++) { let v = A[c]; if (!v) continue; for (let e = 0; e < K; e++) { const u = A[c + off[e]] + w[e]; if (u < v) v = u; } A[c] = v; } for (let c = N - sz - sy - 2; c >= 0; c--) { let v = A[c]; if (!v) continue; for (let e = 0; e < K; e++) { const u = A[c - off[e]] + w[e]; if (u < v) v = u; } A[c] = v; } return A; };
  const A = chamfer(false), B = chamfer(true); for (let i = 0; i < N; i++) D[i] = (A[i] ? A[i] - .5 : -(B[i] - .5)) * cell * 1000;
  const T = new Uint8Array(N); for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const c = x + y * sy + z * sz; let v; if (x && y && z && x < nx - 1 && y < ny - 1 && z < nz - 1) v = (D[c] * 2 + D[c - 1] + D[c + 1] + D[c - sy] + D[c + sy] + D[c - sz] + D[c + sz]) / 8; else v = D[c]; T[c] = THREE.MathUtils.clamp(Math.round((v + 8) * 8), 0, 255); }
  const tex = new THREE.Data3DTexture(T, nx, ny, nz); tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const inv = new THREE.Vector3(1 / (nx * cell), 1 / (ny * cell), 1 / (nz * cell));
  // distance in mm at a gun-space point in metres
  const dist = (x, y, z) => { const fx = (x - o.x) / cell - .5, fy = (y - o.y) / cell - .5, fz = (z - o.z) / cell - .5; if (fx < 0 || fy < 0 || fz < 0 || fx >= nx - 1 || fy >= ny - 1 || fz >= nz - 1) return 24; const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b = fy - j, c = fz - k, m = i + j * sy + k * sz, L = (p, q, r) => p + (q - p) * r;
    return L(L(L(T[m], T[m + 1], a), L(T[m + sy], T[m + sy + 1], a), b), L(L(T[m + sz], T[m + sz + 1], a), L(T[m + sz + sy], T[m + sz + sy + 1], a), b), c) / 8 - 8; };
  return { tex, min: o.clone(), inv, dist, dims: [nx, ny, nz] };
}
