import * as THREE from 'three';

// Triangles of one kind of car in its own frame, so that a round lands on the metal or the pane that is really drawn there.
// parts: [{ geometry, tag(vertexIndex) }]; tag 0 is bodywork, 1 + n is pane n.
// Triangles are sorted along a space-filling curve and boxed in small groups: a round tests the boxes and only the few groups it crosses.
const GROUP = 20;
const spread = (x) => { x = (x | x << 16) & 0x30000ff; x = (x | x << 8) & 0x300f00f; x = (x | x << 4) & 0x30c30c3; return (x | x << 2) & 0x9249249; };
export function createShell(parts) {
  let n = 0; for (const p of parts) n += p.geometry.index.count / 3; const T = new Float32Array(n * 9), tag = new Uint8Array(n), src = new Uint16Array(n), idx = new Uint32Array(n * 3); let k = 0;
  parts.forEach((p, q) => { const I = p.geometry.index.array, P = p.geometry.attributes.position.array; for (let i = 0; i < I.length; i += 3, k++) { for (let j = 0; j < 3; j++) { const v = I[i + j]; idx[k * 3 + j] = v; for (let a = 0; a < 3; a++) T[k * 9 + j * 3 + a] = P[v * 3 + a]; } tag[k] = p.tag ? p.tag(I[i]) : 0; src[k] = q; } });
  { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 9; i++) { const a = i % 3; if (T[i] < lo[a]) lo[a] = T[i]; if (T[i] > hi[a]) hi[a] = T[i]; }
    const key = new Uint32Array(n); for (let i = 0; i < n; i++) { let c = 0; for (let a = 0; a < 3; a++) c |= spread(Math.min(1023, (T[i * 9 + a] + T[i * 9 + 3 + a] + T[i * 9 + 6 + a] - 3 * lo[a]) / (3 * (hi[a] - lo[a]) + 1e-9) * 1024 | 0)) << a; key[i] = c; }
    const order = Uint32Array.from(key, (_, i) => i).sort((a, b) => key[a] - key[b]), T0 = T.slice(), t0 = tag.slice(), s0 = src.slice(), i0 = idx.slice(); order.forEach((o, i) => { for (let a = 0; a < 9; a++) T[i * 9 + a] = T0[o * 9 + a]; tag[i] = t0[o]; src[i] = s0[o]; for (let a = 0; a < 3; a++) idx[i * 3 + a] = i0[o * 3 + a]; }); }
  const groups = Math.ceil(n / GROUP), box = new Float32Array(groups * 6); for (let g = 0; g < groups; g++) for (let a = 0; a < 3; a++) { let lo = 1e9, hi = -1e9; for (let j = g * GROUP * 9 + a, e = Math.min(n, (g + 1) * GROUP) * 9; j < e; j += 3) { if (T[j] < lo) lo = T[j]; if (T[j] > hi) hi = T[j]; } box[g * 6 + a] = lo - 1e-4; box[g * 6 + 3 + a] = hi + 1e-4; }
  const hit = { t: 0, tag: 0, u: 0, v: 0, a: 0, b: 0, c: 0, part: 0, normal: new THREE.Vector3() };
  // Nearest triangle along a ray given in the frame of the car. skip: bit n set leaves out pane n (it is gone); solid(x, y, z, ny) false lets the ray through bodywork that has come off.
  return { count: n, trace(o, d, max, skip = 0, solid = null) {
    let best = max, at = -1, bu = 0, bv = 0; const ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
    const wx = 1 / (dx || 1e-12), wy = 1 / (dy || 1e-12), wz = 1 / (dz || 1e-12);
    for (let g = 0; g < groups; g++) {
      const b = g * 6, x0 = (box[b] - ox) * wx, x1 = (box[b + 3] - ox) * wx, y0 = (box[b + 1] - oy) * wy, y1 = (box[b + 4] - oy) * wy, z0 = (box[b + 2] - oz) * wz, z1 = (box[b + 5] - oz) * wz, near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), far = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best); if (near > far) continue;
      for (let i = g * GROUP, j = i * 9, e = Math.min(n, i + GROUP); i < e; i++, j += 9) {
      const t0 = tag[i]; if (t0 && skip >> (t0 - 1) & 1) continue; const ax = T[j], ay = T[j + 1], az = T[j + 2], ex = T[j + 3] - ax, ey = T[j + 4] - ay, ez = T[j + 5] - az, fx = T[j + 6] - ax, fy = T[j + 7] - ay, fz = T[j + 8] - az;
      const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-9 && det < 1e-9) continue; const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue;
      const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const t = (fx * qx + fy * qy + fz * qz) * f; if (t <= 1e-4 || t >= best) continue;
      if (solid && !t0) { const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; if (!solid(ox + dx * t, oy + dy * t, oz + dz * t, Math.abs(ny) / Math.hypot(nx, ny, nz))) continue; }
      best = t; at = i; bu = u; bv = v;
    } }
    if (at < 0) return null; const j = at * 9, ex = T[j + 3] - T[j], ey = T[j + 4] - T[j + 1], ez = T[j + 5] - T[j + 2], fx = T[j + 6] - T[j], fy = T[j + 7] - T[j + 1], fz = T[j + 8] - T[j + 2]; hit.normal.set(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx).normalize(); if (hit.normal.dot(d) > 0) hit.normal.negate();
    hit.t = best; hit.tag = tag[at]; hit.u = bu; hit.v = bv; hit.part = src[at]; hit.a = idx[at * 3]; hit.b = idx[at * 3 + 1]; hit.c = idx[at * 3 + 2]; return hit;
  } };
}
