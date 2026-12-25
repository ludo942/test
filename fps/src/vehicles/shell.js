import * as THREE from 'three';

// Triangles of one kind of car in its own frame, so that a round lands on the metal or the pane that is really drawn there.
// parts: [{ geometry, tag(vertexIndex) }]; tag 0 is bodywork, 1 + n is pane n.
export function createShell(parts) {
  let n = 0; for (const p of parts) n += p.geometry.index.count / 3; const T = new Float32Array(n * 9), tag = new Uint8Array(n), src = new Uint16Array(n), idx = new Uint32Array(n * 3); let k = 0;
  parts.forEach((p, q) => { const I = p.geometry.index.array, P = p.geometry.attributes.position.array; for (let i = 0; i < I.length; i += 3, k++) { for (let j = 0; j < 3; j++) { const v = I[i + j]; idx[k * 3 + j] = v; for (let a = 0; a < 3; a++) T[k * 9 + j * 3 + a] = P[v * 3 + a]; } tag[k] = p.tag ? p.tag(I[i]) : 0; src[k] = q; } });
  const hit = { t: 0, tag: 0, u: 0, v: 0, a: 0, b: 0, c: 0, part: 0, normal: new THREE.Vector3() };
  // Nearest triangle along a ray given in the frame of the car. skip: bit n set leaves out pane n (it is gone); solid(x, y, z, ny) false lets the ray through bodywork that has come off.
  return { count: n, trace(o, d, max, skip = 0, solid = null) {
    let best = max, at = -1, bu = 0, bv = 0; const ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
    for (let i = 0, j = 0; i < n; i++, j += 9) {
      const t0 = tag[i]; if (t0 && skip >> (t0 - 1) & 1) continue; const ax = T[j], ay = T[j + 1], az = T[j + 2], ex = T[j + 3] - ax, ey = T[j + 4] - ay, ez = T[j + 5] - az, fx = T[j + 6] - ax, fy = T[j + 7] - ay, fz = T[j + 8] - az;
      const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-9 && det < 1e-9) continue; const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue;
      const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const t = (fx * qx + fy * qy + fz * qz) * f; if (t <= 1e-4 || t >= best) continue;
      if (solid && !t0) { const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; if (!solid(ox + dx * t, oy + dy * t, oz + dz * t, Math.abs(ny) / Math.hypot(nx, ny, nz))) continue; }
      best = t; at = i; bu = u; bv = v;
    }
    if (at < 0) return null; const j = at * 9, ex = T[j + 3] - T[j], ey = T[j + 4] - T[j + 1], ez = T[j + 5] - T[j + 2], fx = T[j + 6] - T[j], fy = T[j + 7] - T[j + 1], fz = T[j + 8] - T[j + 2]; hit.normal.set(ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx).normalize(); if (hit.normal.dot(d) > 0) hit.normal.negate();
    hit.t = best; hit.tag = tag[at]; hit.u = bu; hit.v = bv; hit.part = src[at]; hit.a = idx[at * 3]; hit.b = idx[at * 3 + 1]; hit.c = idx[at * 3 + 2]; return hit;
  } };
}
