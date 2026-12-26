import * as THREE from 'three';
// Hard-surface kit. Authoring units are millimetres in gun space: bore on the X=Y=0 axis, muzzle towards -Z, right side +X.
// Every solid carries weighted normals (flat faces stay flat, bevels carry the highlight) and an edge flag that drives wear.
const { ShapeUtils, Matrix4, Vector3 } = THREE;
export const RAD = Math.PI / 180;
const _v = new Vector3(), _n = new Vector3();

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.x = new Matrix4(); this.nx = new THREE.Matrix3(); this.flip = false; this.mat = null; this.stack = []; }
  set(m) { this.mat = m; return this; }
  push(m) { this.stack.push(this.x.clone()); this.x.multiply(m); this.#sync(); return this; }
  pop() { this.x.copy(this.stack.pop()); this.#sync(); return this; }
  #sync() { this.nx.getNormalMatrix(this.x); this.flip = this.x.determinant() < 0; }
  at(x, y, z, fn, rx = 0, ry = 0, rz = 0, s = 1) { this.push(new Matrix4().compose(new Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ')), new Vector3(s, s, s))); fn(); return this.pop(); }
  mirror(fn) { fn(1); this.push(new Matrix4().makeScale(-1, 1, 1)); fn(-1); return this.pop(); }
  vert(x, y, z, nx, ny, nz, e = 0) {
    const M = this.mat; _v.set(x, y, z).applyMatrix4(this.x); _n.set(nx, ny, nz).applyMatrix3(this.nx).normalize();
    this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z, e); this.c.push(M.col[0], M.col[1], M.col[2], M.camo || 0); this.m.push(M.rough, M.metal, M.wear ?? .5, (M.type || 0) / 15); return this.p.length / 3 - 1;
  }
  tri(a, b, c) { if (this.flip) this.i.push(a, c, b); else this.i.push(a, b, c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  get tris() { return this.i.length / 3; }
  build() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, P = new Float32Array(this.p.length), N = new Int16Array(n * 4), C = new Uint8Array(n * 4), M = new Uint8Array(n * 4);
    for (let i = 0; i < P.length; i++) P[i] = this.p[i] * .001;
    for (let i = 0; i < n * 4; i++) { N[i] = Math.round(THREE.MathUtils.clamp(this.n[i], -1, 1) * 32767); C[i] = Math.round((i % 4 < 3 ? Math.sqrt(this.c[i]) : this.c[i]) * 255); M[i] = Math.round(THREE.MathUtils.clamp(this.m[i], 0, 1) * 255); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const nb = new THREE.InterleavedBuffer(N, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('aEdge', new THREE.InterleavedBufferAttribute(nb, 1, 3, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 4, true));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }

  // Imports any BufferGeometry (already in mm).
  geom(g, e = 0) { const p = g.attributes.position, n = g.attributes.normal, b = this.p.length / 3; for (let i = 0; i < p.count; i++) this.vert(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), e); const ix = g.index; const c = ix ? ix.count : p.count; for (let i = 0; i < c; i += 3) { const f = (k) => b + (ix ? ix.getX(i + k) : i + k); this.tri(f(0), f(1), f(2)); } return this; }

  // Extrude a 2D outline with rounded or chamfered rims. plane: side (u forward, v up, depth X), front (u=x, v=y, depth Z), top (u forward, v left, depth Y).
  prism(out, { d = 10, b = .5, bs = 1, holes = [], w = 0, plane = 'side', crease = 52, r, bore } = {}) {
    const map = plane === 'side' ? (u, v, k) => [k, v, -u] : plane === 'front' ? (u, v, k) => [u, v, k] : (u, v, k) => [-v, k, -u];
    b = Math.min(b, d * .45); const rr = r ?? Math.max(b * 1.3, .15), loops = [orient(fillet(out, true, rr), 1), ...holes.map((h) => orient(fillet(h, true, rr), -1))];
    const rows = []; if (b > 0) { for (let j = 0; j <= bs; j++) { const a = j / bs * Math.PI / 2; rows.push([b * (1 - Math.sin(a)), d / 2 - b * (1 - Math.cos(a)), Math.cos(a)]); } for (let j = bs; j >= 0; j--) { const q = rows[j]; rows.push([q[0], -q[1], -q[2]]); } } else rows.push([0, d / 2, 0], [0, -d / 2, 0]);
    const caps = [];
    const own = this.mat; for (const L of loops) { if (bore && L !== loops[0]) this.mat = bore;
      const E = edges(L, true, crease), N = L.length; caps.push(L.map((p, i) => [p[0] - E[i].mx * b, p[1] - E[i].my * b]));
      for (let i = 0; i < N; i++) { const p = L[i], q = L[(i + 1) % N], ea = E[i], eb = E[(i + 1) % N];
        for (let k = 0; k < rows.length - 1; k++) { const A = rows[k], B = rows[k + 1], side = b > 0 ? k === bs : true, e = side ? (p.f || 0) : 1; const V = (pt, ed, nn, R) => { const c = Math.sqrt(1 - R[2] * R[2]); return this.vert(...map(pt[0] - ed.mx * R[0], pt[1] - ed.my * R[0], w + R[1]), ...map(nn[0] * c, nn[1] * c, R[2]), e); };
          this.quad(V(p, ea, ea.out, B), V(q, eb, eb.in, B), V(q, eb, eb.in, A), V(p, ea, ea.out, A)); } }
    }
    this.mat = own; const tr = ShapeUtils.triangulateShape(caps[0].map((p) => new THREE.Vector2(...p)), caps.slice(1).map((h) => h.map((p) => new THREE.Vector2(...p)))), flat = caps.flat();
    for (const s of [1, -1]) { const base = flat.map((p) => this.vert(...map(p[0], p[1], w + s * d / 2), ...map(0, 0, s), 0)); for (const t of tr) s > 0 ? this.tri(base[t[0]], base[t[1]], base[t[2]]) : this.tri(base[t[0]], base[t[2]], base[t[1]]); }
    return this;
  }
  // Rounded box centred at x,y,z.
  box(w, h, d, x, y, z, b = .5, r) { return this.at(x, y, z, () => this.prism([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], { d, b, r, plane: 'front' })); }

  // Revolve [u, r] around an axis parallel to the bore. Points run front to back or back to front, corners are auto-chamfered.
  lathe(pts, { seg = 32, b = .4, x = 0, y = 0, crease = 52, arc = 1 } = {}) {
    let L = fillet(pts, false, b); if (L[0][0] > L[L.length - 1][0]) { const f = L.map((p) => p.f); L = L.slice().reverse(); const n = L.length; L.forEach((p, i) => { p.f = i < n - 1 ? f[n - 2 - i] : 0; }); }
    const E = edges(L, false, crease);
    for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], na = E[i].out, nb = E[i + 1].in; let pa, pb; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2 * arc, c = Math.cos(a), s = Math.sin(a); const A = this.vert(x + c * p[1], y + s * p[1], -p[0], -c * na[1], -s * na[1], na[0], p.f || 0), B = this.vert(x + c * q[1], y + s * q[1], -q[0], -c * nb[1], -s * nb[1], nb[0], p.f || 0); if (k) this.quad(pb, B, A, pa); pa = A; pb = B; } }
    return this;
  }
  // Skin through rings of [x,y,z]; each ring has the same count. cap: bevel in mm on both ends, or false.
  loft(rings, { cap = .6, edge = 0, closed = true } = {}) {
    rings = rings.map((r) => r.map((p) => p.slice())); const n = rings[0].length, cen = (r) => { const c = [0, 0, 0]; for (const p of r) for (let k = 0; k < 3; k++) c[k] += p[k] / n; return c; };
    let capTag = 0;
    if (cap) { capTag = 1; const ends = [[0, 1], [rings.length - 1, rings.length - 2]].map(([a, b]) => { const c = cen(rings[a]), o = cen(rings[b]), dir = [0, 1, 2].map((k) => c[k] - o[k]), l = Math.hypot(...dir) || 1; const R = rings[a]; const inner = R.map((p) => { const q = [0, 1, 2].map((k) => c[k] - p[k]), m = Math.hypot(...q) || 1; return [0, 1, 2].map((k) => p[k] + q[k] / m * cap + dir[k] / l * cap); }); return inner; }); rings.unshift(ends[0]); rings.push(ends[1]); }
    const m = rings.length, F = [], nor = rings.map(() => Array.from({ length: n }, () => [0, 0, 0])); let vol = 0;
    const col = closed ? n : n - 1;
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < col; i++) { const k = (i + 1) % n, a = rings[j][i], b = rings[j][k], c = rings[j + 1][k], d = rings[j + 1][i]; const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; F.push([j, i, k, N]); const cc = cen(rings[j]); vol += N[0] * (a[0] - cc[0]) + N[1] * (a[1] - cc[1]) + N[2] * (a[2] - cc[2]); }
    const s = vol < 0 ? -1 : 1; for (const [j, i, k, N] of F) for (const [a, b] of [[j, i], [j, k], [j + 1, k], [j + 1, i]]) for (let q = 0; q < 3; q++) nor[a][b][q] += N[q] * s;
    const id = rings.map((r, j) => r.map((p, i) => this.vert(...p, ...nor[j][i], (capTag && (j < 1 || j > m - 2)) ? 1 : typeof edge === 'function' ? edge(j, i) : edge)));
    for (const [j, i, k] of F) { const a = id[j][i], b = id[j][k], c = id[j + 1][k], d = id[j + 1][i]; s > 0 ? this.quad(a, b, c, d) : this.quad(d, c, b, a); }
    if (cap) for (const [j, o] of [[0, 1], [m - 1, m - 2]]) { const c = cen(rings[j]), q = cen(rings[o]), N = [c[0] - q[0], c[1] - q[1], c[2] - q[2]], C = this.vert(...c, ...N), R = rings[j].map((p) => this.vert(...p, ...N)); const fw = (j === 0) === (s > 0); for (let i = 0; i < n; i++) { const k = (i + 1) % n; fw ? this.tri(C, R[k], R[i]) : this.tri(C, R[i], R[k]); } }
    return this;
  }
  tube(pts, r, { seg = 10, n = 24, closed = false } = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new Vector3(...p)), closed, 'centripetal'); return this.geom(new THREE.TubeGeometry(c, n, r, seg, closed)); }
}

function orient(L, s) { let a = 0; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a * s >= 0) return L; const f = L.map((p) => p.f), n = L.length, R = L.slice().reverse(); R.forEach((p, i) => { p.f = f[(2 * n - 2 - i) % n]; }); return R; }
// Rounds corners. A point is [u, v, radius?]; the flag f marks segments created by the rounding.
export function fillet(pts, closed, r0) {
  const out = [], n = pts.length; for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; if (!closed && (i === 0 || i === n - 1)) { out.push([p[0], p[1]]); continue; }
    let ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1]; const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (la < 1e-6) continue; ax /= la; ay /= la; bx /= lb || 1; by /= lb || 1;
    const turn = Math.PI - Math.acos(THREE.MathUtils.clamp(ax * bx + ay * by, -1, 1)), r = p[2] ?? r0; if (turn < .3 && p[2] === undefined || r <= 0) { out.push([p[0], p[1]]); continue; }
    const t = Math.min(r * Math.tan(turn / 2), la * .48, lb * .48), R = t / Math.tan(turn / 2), hx = ax + bx, hy = ay + by, hl = Math.hypot(hx, hy) || 1, D = Math.hypot(R, t), cx = p[0] + hx / hl * D, cy = p[1] + hy / hl * D;
    const k = R < .9 ? 1 : Math.max(2, Math.ceil(turn / (R > 6 ? .2 : .32))), s = [p[0] + ax * t - cx, p[1] + ay * t - cy], cr = ax * by - ay * bx, sg = cr > 0 ? -1 : 1;
    for (let j = 0; j <= k; j++) { const g = sg * turn * j / k, c = Math.cos(g), q = Math.sin(g), o = [cx + s[0] * c - s[1] * q, cy + s[0] * q + s[1] * c]; o.f = j < k ? (R <= 1.6 ? 1 : R <= 4 ? .45 : 0) : 0; out.push(o); }
  } return out;
}
// Per-vertex incoming/outgoing normals with length weighting, plus the mitre used for insetting.
function edges(L, closed, crease) {
  const n = L.length, m = closed ? n : n - 1, en = []; for (let i = 0; i < m; i++) { const p = L[i], q = L[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1e-9; en.push([dy / l, -dx / l, l]); }
  const cs = Math.cos(crease * RAD), r = []; for (let i = 0; i < n; i++) {
    const a = closed ? en[(i + m - 1) % m] : en[Math.max(0, i - 1)], b = closed ? en[i] : en[Math.min(m - 1, i)], dt = a[0] * b[0] + a[1] * b[1]; let I = a, O = b; if (dt > cs) { if (a[2] > b[2] * 2.2) O = a; else if (b[2] > a[2] * 2.2) I = b; else { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); I = O = [x / l, y / l]; } }
    const k = 1 / Math.max(.35, 1 + dt); r.push({ in: I, out: O, mx: (a[0] + b[0]) * k, my: (a[1] + b[1]) * k });
  } return r;
}

// 2D helpers
export const circle = (r, n = 24, cx = 0, cy = 0, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2, p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]; return p; });
export const rect = (u0, v0, u1, v1, r) => { const p = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; if (r !== undefined) p.forEach((q) => q.push(r)); return p; };
export const slot = (u, v, len, h, ang = 0) => { const c = Math.cos(ang * RAD), s = Math.sin(ang * RAD), r = h / 2 - .01, l = len / 2, k = h / 2; return [[-l, -k], [l, -k], [l, k], [-l, k]].map(([x, y]) => [u + x * c - y * s, v + x * s + y * c, r]); };
// Closed superellipse ring for lofts: half extents a,b, exponent e; optional asymmetric front/back handled by callers.
export const sring = (n, a, b, e, f) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return f(Math.sign(c) * Math.abs(c) ** (2 / e) * a, Math.sign(s) * Math.abs(s) ** (2 / e) * b, i); });

const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mat = (hex, rough, metal, wear, type, camo = 0) => ({ col: lin(hex), rough, metal, wear, type, camo });
